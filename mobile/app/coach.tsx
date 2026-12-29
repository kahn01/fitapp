import React, { useState, useEffect } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Linking,
  Text,
  TextInput,
  View,
  Pressable,
  Switch,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase, useAuth } from "@/auth";
import { C, base } from "@/theme";
import { type Plan, type LinkInfo, post, today, sports, overlaps } from "@/dot";
type Chat = { role: "user" | "assistant"; content: string };
const labels = {
  training: "Antrenman ve hareketler",
  steps: "Günlük adım",
  recovery: "Ruh hâli, enerji ve uyku",
  nutrition: "Kalori, makrolar ve su",
};
const link = { color: C.lime, fontWeight: "800" as const, paddingVertical: 9 };
export default function Coach() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, session } = useAuth();
  const token = session?.access_token;
  const [info, setInfo] = useState<LinkInfo>();
  const [messages, setMessages] = useState<Chat[]>([]);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [access, setAccess] = useState({ training: false, recovery: false, steps: false, nutrition: false });
  const ready = info?.direct || (info?.linked && info.configured);
  useEffect(() => {
    let active = true;
    if (token)
      post<LinkInfo>("ellem", token, { action: "status" })
        .then((r) => {
          if (active) setInfo(r);
        })
        .catch(() => {
          if (active) setNotice("Bağlantı durumu alınamadı.");
        });
    return () => {
      active = false;
    };
  }, [token]);
  function clear() {
    setMessages([]);
    setPlans([]);
    setNotice("");
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await work();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "İşlem başarısız oldu.");
    } finally {
      setBusy(false);
    }
  }
  function connect(action: "pair" | "sync" | "unlink") {
    if (!token) return;
    run(async () => {
      let result = await post<LinkInfo>("ellem", token, { action, code });
      clear();
      setCode("");
      setInfo(result);
      if (action === "pair" && result.sharing) {
        result = await post<LinkInfo>("ellem", token, { action: "sync" });
        setInfo(result);
      }
      setNotice(result.linked ? "ELLEM bağlantısı güncel." : "ELLEM bağlı değil.");
    });
  }
  function send() {
    if (!ready || !text.trim() || !token) return;
    run(async () => {
      const next = [...messages, { role: "user" as const, content: text.trim() }].slice(-10);
      const r = await post<{ answer: string; plans: Plan[]; warning?: string }>("coach", token, {
        messages: next,
        today: today(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Istanbul",
        access,
      });
      setMessages([...next, { role: "assistant", content: r.answer }]);
      setPlans(r.plans);
      setText("");
      setNotice(r.warning ?? "");
    });
  }
  function save() {
    if (!user || !token || !supabase || !plans.length) return;
    const db = supabase;
    run(async () => {
      const state = await post<LinkInfo>("ellem", token, { action: "status" });
      setInfo(state);
      if (plans.some((p) => overlaps(p, state) || p.date < today()))
        throw Error("Saatler değişti. Dot’tan yeni plan iste.");
      const rows = plans.map((p) => ({
        user_id: user.id,
        habit_key: "dot_plan",
        logged_at: p.date,
        completed: false,
        note: JSON.stringify(p),
      }));
      const { error } = await db
        .from("habit_logs")
        .upsert(rows, { onConflict: "user_id,habit_key,logged_at" });
      if (error) throw Error("Program kaydedilemedi.");
      setPlans([]);
      setNotice("Antrenman programına eklendi.");
      if (state.sharing)
        try {
          setInfo(await post<LinkInfo>("ellem", token, { action: "sync" }));
        } catch {
          setNotice("Plan kaydedildi. ELLEM saatlerini yeniden eşitle.");
        }
    });
  }
  return (
    <KeyboardAvoidingView
      style={[base.screen, { paddingTop: insets.top + 10 }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 14 }}
      >
        <Text onPress={() => router.back()} style={link}>
          ‹ Geri
        </Text>
        <Text style={base.title}>Dot</Text>
        <Text style={base.muted}>
          {ready ? "Spor koçun · DeepSeek" : "DeepSeek için ELLEM hesabını bağla."}
        </Text>
        <View style={[base.card, { gap: 10 }]}>
          <Text style={[base.section, { marginTop: 0 }]}>
            {info?.linked ? "ELLEM bağlı" : "ELLEM bağlantısı"}
          </Text>
          <Text style={base.muted}>
            {info?.sharing ? "Ders ve spor saatleri paylaşılıyor." : "Takvim paylaşımı kapalı."} Saatler
            Türkiye saatine göredir.
          </Text>
          <Text style={link} onPress={() => Linking.openURL("https://ellem-yks.vercel.app/fitapp")}>
            {info?.linked ? "İzinleri yönet" : "ELLEM’den kod al"} ↗
          </Text>
          {info?.linked ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={link} onPress={() => connect("sync")}>
                Eşitle
              </Text>
              <Text
                style={link}
                onPress={() =>
                  Alert.alert("ELLEM bağlantısı kaldırılsın mı?", "Paylaşılan saatler silinecek.", [
                    { text: "Vazgeç" },
                    { text: "Kaldır", onPress: () => connect("unlink") },
                  ])
                }
              >
                Bağlantıyı kes
              </Text>
            </View>
          ) : (
            <>
              <TextInput
                style={base.field}
                autoCapitalize="characters"
                autoCorrect={false}
                value={code}
                onChangeText={(v) =>
                  setCode(
                    v
                      .toUpperCase()
                      .replace(/[^A-F0-9]/g, "")
                      .slice(0, 16),
                  )
                }
                placeholder="16 haneli kod"
                placeholderTextColor={C.muted}
              />
              <Pressable
                style={base.button}
                disabled={busy || code.length !== 16}
                onPress={() => connect("pair")}
              >
                <Text style={base.buttonText}>Bağla</Text>
              </Pressable>
            </>
          )}
        </View>
        {!!notice && <Text style={{ color: C.lime }}>{notice}</Text>}
        <Text style={link} onPress={() => router.push("/recovery")}>
          Bugünkü durumumu kaydet →
        </Text>
        {ready && (
          <>
            <View style={[base.card, { gap: 10 }]}>
              <Text style={[base.section, { marginTop: 0 }]}>Dot’un veri izinleri</Text>
              {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                <View
                  key={k}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <Text style={{ color: C.text }}>{labels[k]}</Text>
                  <Switch
                    value={access[k]}
                    disabled={busy}
                    onValueChange={(v) => {
                      setAccess({ ...access, [k]: v });
                      clear();
                    }}
                  />
                </View>
              ))}
              <Text style={base.muted}>
                Son 10 mesaj ve seçilen son 7 günlük özetler DeepSeek’e gönderilir. Antrenman izni planlarını
                da içerir. İzin değişince sohbet temizlenir.
              </Text>
            </View>
            {!messages.length && <Text style={base.section}>Bugün nasıl hissediyorsun?</Text>}
            {messages.map((m, i) => (
              <View key={i} style={base.card}>
                <Text style={link}>{m.role === "user" ? "Sen" : "Dot"}</Text>
                <Text style={{ color: C.text, lineHeight: 21 }}>{m.content}</Text>
              </View>
            ))}
            {plans.map((p) => (
              <View key={p.date} style={base.card}>
                <Text style={link}>
                  {p.date} · {sports[p.sport]} {p.minutes ? p.time + " · " + p.minutes + " dk" : ""}
                </Text>
                <Text style={{ color: C.text }}>{p.detail}</Text>
              </View>
            ))}
            {!!plans.length && (
              <Pressable
                style={base.button}
                disabled={busy}
                onPress={() =>
                  Alert.alert("Programa eklensin mi?", "Aynı tarihteki mevcut planın değişir.", [
                    { text: "Vazgeç" },
                    { text: "Ekle", onPress: save },
                  ])
                }
              >
                <Text style={base.buttonText}>Programıma ekle</Text>
              </Pressable>
            )}
            <TextInput
              style={base.field}
              value={text}
              editable={!busy}
              maxLength={4000}
              onChangeText={setText}
              placeholder="Dot’a yaz…"
              placeholderTextColor={C.muted}
              multiline
            />
            <Pressable style={base.button} onPress={send} disabled={!text.trim() || busy}>
              <Text style={base.buttonText}>{busy ? "Bekle…" : "Gönder"}</Text>
            </Pressable>
            <Text disabled={busy} onPress={clear} style={link}>
              Sohbeti temizle
            </Text>
            <Text style={base.muted}>Öneriler tıbbi tavsiye değildir.</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
