import React, { useCallback, useState, useRef } from "react";
import { Alert, ScrollView, StyleSheet, Text, View, RefreshControl, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase, useAuth } from "@/auth";
import { C, base } from "@/theme";
const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export default function Dashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const request = useRef(0);
  const [day, setDay] = useState("");
  const [targets, setTargets] = useState<{
    p?: number;
    c?: number;
    f?: number;
  }>({});
  const [name, setName] = useState("Sporcu");
  const [steps, setSteps] = useState<number | null>(null);
  const [goal, setGoal] = useState(0);
  const [tot, setTot] = useState({ cal: 0, p: 0, c: 0, f: 0, water: 0 });
  const [refresh, setRefresh] = useState(false);
  const [waterBusy, setWaterBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const seq = ++request.current;
    setError("");
    const date = today();
    const [pr, fo, movement, wa] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name,calorie_goal,protein_goal_g,carbs_goal_g,fat_goal_g")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("food_logs")
        .select("calories,protein,carbs,fat")
        .eq("user_id", user.id)
        .eq("logged_at", date),
      supabase
        .from("habit_logs")
        .select("value")
        .match({ user_id: user.id, habit_key: "daily_steps", logged_at: date })
        .maybeSingle(),
      supabase.from("water_logs").select("amount_ml").eq("user_id", user.id).eq("logged_at", date),
    ]);
    if (seq !== request.current) return;
    if (pr.error || fo.error || wa.error) {
      setError("Günlük yüklenemedi. Yenilemek için aşağı çek.");
      return;
    }
    setSteps(movement.data?.value ?? null);
    setDay(date);
    if (pr.data) {
      setName(pr.data.full_name?.split(" ")[0] || "Sporcu");
      setGoal(Number(pr.data.calorie_goal) || 0);
      setTargets({
        p: pr.data.protein_goal_g,
        c: pr.data.carbs_goal_g,
        f: pr.data.fat_goal_g,
      });
    }
    const x = (fo.data ?? []).reduce(
      (a, v) => ({
        cal: a.cal + Number(v.calories || 0),
        p: a.p + Number(v.protein || 0),
        c: a.c + Number(v.carbs || 0),
        f: a.f + Number(v.fat || 0),
      }),
      { cal: 0, p: 0, c: 0, f: 0 },
    );
    setTot({
      ...x,
      water: (wa.data ?? []).reduce((a, v) => a + Number(v.amount_ml || 0), 0),
    });
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      void load();
      let current = today();
      const timer = setInterval(() => {
        if (current !== today()) {
          current = today();
          void load();
        }
      }, 30000);
      return () => {
        clearInterval(timer);
        request.current++;
      };
    }, [load]),
  );
  async function recordWater(amount?: number) {
    if (!supabase || !user || waterBusy || refresh) return;
    if (day !== today()) {
      await load();
      return;
    }
    setWaterBusy(true);
    try {
      const owner = { user_id: user.id, logged_at: day };
      if (amount) {
        await supabase
          .from("water_logs")
          .insert({ ...owner, amount_ml: amount })
          .throwOnError();
      } else {
        const { data } = await supabase
          .from("water_logs")
          .select("id")
          .match(owner)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
          .throwOnError();
        if (data)
          await supabase
            .from("water_logs")
            .delete()
            .match({ ...owner, id: data.id })
            .throwOnError();
      }
      await load();
    } catch {
      Alert.alert("Su kaydı güncellenemedi", "Bağlantını kontrol edip tekrar dene.");
    } finally {
      setWaterBusy(false);
    }
  }
  const pct = goal ? Math.round((tot.cal / goal) * 100) : 0;
  const remaining = goal - Math.round(tot.cal);
  return (
    <View style={base.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 30 }}
        refreshControl={
          <RefreshControl
            refreshing={refresh}
            tintColor={C.lime}
            onRefresh={async () => {
              setRefresh(true);
              await load();
              setRefresh(false);
            }}
          />
        }
      >
        <View style={s.top}>
          <View>
            <Text style={s.kicker}>FITAPP / GÜNLÜK ÖZET</Text>
            <Text style={s.greet}>Merhaba, {name}.</Text>
            <Text style={base.muted}>
              {new Date().toLocaleDateString("tr-TR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </Text>
          </View>
          <View style={s.avatar}>
            <Ionicons name="flash" color={C.lime} size={22} />
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
          <Pressable
            onPress={() => router.push("/(tabs)/training")}
            style={[base.card, { flex: 1, padding: 13 }]}
          >
            <Ionicons name="footsteps-outline" size={20} color={C.lime} />
            <Text style={{ color: C.text, fontWeight: "800", marginVertical: 6 }}>
              {steps == null ? "Adım gir" : Number(steps).toLocaleString("tr-TR") + " adım"}
            </Text>
            <Text style={base.muted}>Antrenman →</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/coach")} style={[base.card, { flex: 1, padding: 13 }]}>
            <Ionicons name="sparkles-outline" size={20} color={C.lime} />
            <Text style={{ color: C.text, fontWeight: "800", marginVertical: 6 }}>Dot</Text>
            <Text style={base.muted}>Koçla planla →</Text>
          </Pressable>
        </View>
        <View style={[base.card, s.hero]}>
          <View style={s.row}>
            <View>
              <Text style={s.label}>GÜNLÜK KALORİ</Text>
              <Text style={s.kcal}>
                {Math.round(tot.cal).toLocaleString("tr-TR")}
                <Text style={s.unit}> kcal</Text>
              </Text>
            </View>
            <Text style={s.goal}>{goal ? goal + " kcal hedef" : "Hedef ayarlanmadı"}</Text>
          </View>
          <View style={s.track}>
            <View style={[s.fill, { width: Math.min(pct, 100) + "%" }]} />
          </View>
          <View style={s.row}>
            <Text style={base.muted}>
              {goal ? Math.abs(remaining) + " kcal " + (remaining < 0 ? "fazla" : "kaldı") : ""}
            </Text>
            <Text style={s.percent}>{goal ? "%" + pct : ""}</Text>
          </View>
        </View>
        <Pressable
          style={[base.button, { marginTop: 12, flexDirection: "row", gap: 8 }]}
          onPress={() => router.push("/(tabs)/food")}
        >
          <Ionicons name="add" size={20} color={C.bg} />
          <Text style={base.buttonText}>Öğün ekle</Text>
        </Pressable>
        <Text style={base.section}>Makro dengesi</Text>
        <View style={s.macros}>
          {[
            { k: "PROTEİN", v: tot.p, goal: targets.p, color: "#bca2ff" },
            { k: "KARBONHİDRAT", v: tot.c, goal: targets.c, color: "#ffb261" },
            { k: "YAĞ", v: tot.f, goal: targets.f, color: "#62dcca" },
          ].map((m) => (
            <View key={m.k} style={[base.card, s.macro]}>
              <View style={[s.dot, { backgroundColor: m.color }]} />
              <Text style={s.mv}>
                {Math.round(m.v)}
                <Text style={s.unit}> g</Text>
              </Text>
              <Text style={s.ml}>{m.k}</Text>
              {m.goal != null ? (
                <>
                  <View style={[s.track, { height: 5, marginTop: 10, marginBottom: 6 }]}>
                    <View
                      style={[
                        s.fill,
                        {
                          backgroundColor: m.color,
                          width: Math.min(100, (m.v / Math.max(m.goal, 1)) * 100) + "%",
                        },
                      ]}
                    />
                  </View>
                  <Text style={s.unit}>Hedef {m.goal} g</Text>
                </>
              ) : null}
            </View>
          ))}
        </View>
        <Text style={base.section}>Günlük alışkanlıklar</Text>
        <View style={[base.card, s.water]}>
          <Ionicons name="water" color={C.lime} size={22} />
          <View style={{ flex: 1 }}>
            <Text style={s.wtitle}>Su takibi</Text>
            <Text style={base.muted}>{tot.water.toLocaleString("tr-TR")} / 2.000 ml</Text>
          </View>
          <Text style={s.percent}>%{Math.round((tot.water / 2000) * 100)}</Text>
        </View>
        <View style={s.waterActions}>
          <Pressable
            disabled={waterBusy || tot.water <= 0 || refresh}
            onPress={() => recordWater()}
            style={[s.waterButton, s.waterSecondary]}
            accessibilityLabel="Son su kaydını geri al"
          >
            <Text style={s.waterSecondaryText}>Geri al</Text>
          </Pressable>
          {[250, 500].map((ml) => (
            <Pressable
              key={ml}
              disabled={waterBusy || refresh || !day}
              onPress={() => recordWater(ml)}
              style={s.waterButton}
            >
              <Text style={s.waterButtonText}>+ {ml} ml</Text>
            </Pressable>
          ))}
        </View>
        {error ? <Text style={{ color: C.danger, marginTop: 12 }}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 23,
  },
  kicker: { color: C.lime, fontSize: 9, fontWeight: "900", letterSpacing: 2 },
  greet: {
    color: C.text,
    fontSize: 29,
    fontWeight: "900",
    letterSpacing: -1,
    marginTop: 7,
    marginBottom: 3,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: { backgroundColor: "#172119", padding: 21 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  kcal: { color: C.text, fontSize: 38, fontWeight: "900", marginTop: 7 },
  unit: { color: C.muted, fontSize: 11 },
  goal: {
    color: C.lime,
    fontSize: 10,
    fontWeight: "800",
    backgroundColor: "#263529",
    padding: 8,
    borderRadius: 20,
  },
  track: {
    height: 9,
    borderRadius: 20,
    backgroundColor: "#2A382D",
    marginTop: 20,
    marginBottom: 11,
    overflow: "hidden",
  },
  fill: { height: "100%", backgroundColor: C.lime, borderRadius: 20 },
  percent: { color: C.lime, fontSize: 12, fontWeight: "900" },
  macros: { flexDirection: "row", gap: 8 },
  macro: { flex: 1, padding: 12, minHeight: 100, justifyContent: "center" },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 8,
    backgroundColor: C.lime,
    marginBottom: 10,
  },
  mv: { color: C.text, fontSize: 22, fontWeight: "900" },
  ml: {
    color: C.muted,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginTop: 5,
  },
  water: { flexDirection: "row", alignItems: "center", gap: 13 },
  wtitle: { color: C.text, fontSize: 14, fontWeight: "800", marginBottom: 4 },
  waterActions: { flexDirection: "row", gap: 9, marginTop: 9 },
  waterButton: {
    flex: 1,
    minHeight: 43,
    borderRadius: 13,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  waterButtonText: { color: C.bg, fontSize: 12, fontWeight: "900" },
  waterSecondary: {
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
  },
  waterSecondaryText: { color: C.text, fontSize: 12, fontWeight: "800" },
  footer: {
    color: C.subtle,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.6,
    textAlign: "center",
    marginTop: 28,
  },
});
