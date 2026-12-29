import React, { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { supabase, useAuth } from "@/auth";
import { estimateWorkout, type Intensity } from "@/estimates";
import { C, base } from "@/theme";
import { today, type Plan, sports, pace, apiBase } from "@/dot";
type Previous = {
  name: string;
  muscle: string;
  sets: { completed?: boolean; done?: boolean; reps: number; weight_kg?: number; weight?: number }[];
};
type Workout = {
  id: string;
  title: string;
  started_at: string;
  duration_minutes: number;
  estimated_kcal?:number|null;
  exercises: Previous[];
};
type SetState = { reps: string; weight: string; done: boolean };
type Exercise = { name: string; muscle: string; sets: SetState[] };
type Template = { name: string; detail: string; ex: [string, string][] };
type CardioRow = {
  id: string;
  activity: string;
  duration_minutes: number;
  estimated_kcal?:number|null;
  distance_km: number | null;
  started_at: string;
};
const templates: Template[] = [
  {
    name: "Push",
    detail: "Göğüs · Omuz · Triceps",
    ex: [
      ["Chest Press Machine", "Göğüs"],
      ["Shoulder Press", "Omuz"],
      ["Lateral Raise", "Omuz"],
      ["Cable Triceps Pushdown", "Triceps"],
    ],
  },
  {
    name: "Pull",
    detail: "Sırt · Biceps",
    ex: [
      ["Lat Pulldown", "Sırt"],
      ["Seated Row", "Sırt"],
      ["Biceps Curl", "Biceps"],
    ],
  },
  {
    name: "Legs",
    detail: "Quadriceps · Hamstring",
    ex: [
      ["Leg Press", "Bacak"],
      ["Leg Curl", "Arka bacak"],
      ["Leg Extension", "Ön bacak"],
    ],
  },
  {
    name: "Full Body",
    detail: "Tüm vücut",
    ex: [
      ["Leg Press", "Bacak"],
      ["Chest Press Machine", "Göğüs"],
      ["Lat Pulldown", "Sırt"],
      ["Shoulder Press", "Omuz"],
    ],
  },
];
export default function Training() {
  const { user } = useAuth();
  const router = useRouter();
  const [weight,setWeight]=useState("");
  const [intensity,setIntensity]=useState<Intensity|null>(null);
  const [dailySteps, setSteps] = useState("");
  const [stepBusy, setStepBusy] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState("fitness");
  const [rest, setRest] = useState(0);
  const [tick, setTick] = useState(0);
  React.useEffect(() => {
    if (!rest) return;
    function update() {
      const left = Math.ceil((rest - Date.now()) / 1000);
      if (left <= 0) setRest(0);
      setTick(Math.max(0, left));
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [rest]);
  async function saveSteps() {
    if (!user || !supabase || stepBusy) return;
    if (!/^\d{1,6}$/.test(dailySteps) || Number(dailySteps) > 200000) {
      Alert.alert("Adım sayısını kontrol et");
      return;
    }
    setStepBusy(true);
    const { error } = await supabase
      .from("habit_logs")
      .upsert(
        {
          user_id: user.id,
          habit_key: "daily_steps",
          logged_at: today(),
          value: Number(dailySteps),
          note: "Manuel",
          completed: Number(dailySteps) >= 10000,
        },
        { onConflict: "user_id,habit_key,logged_at" },
      );
    setStepBusy(false);
    Alert.alert(error ? "Adımlar kaydedilemedi" : "Adımlar kaydedildi");
  }
  const [history, setHistory] = useState<Workout[]>([]);
  const [selected, setSelected] = useState<Template | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardioHistory, setCardioHistory] = useState<CardioRow[]>([]);
  const [cardioActivity, setCardioActivity] = useState("swimming");
  const [cardioDuration, setCardioDuration] = useState("30");
  const [cardioDistance, setCardioDistance] = useState("");
  const [cardioBusy, setCardioBusy] = useState(false);
  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const [workouts, cardio, habits,profile] = await Promise.all([
      supabase
        .from("workout_sessions")
        .select("id,title,started_at,duration_minutes,exercises,estimated_kcal")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(8),
      supabase
        .from("cardio_logs")
        .select("id,activity,duration_minutes,distance_km,started_at,notes,estimated_kcal")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(8),
      supabase
        .from("habit_logs")
        .select("habit_key,logged_at,value,note")
        .eq("user_id", user.id)
        .gte("logged_at", today())
        .in("habit_key", ["dot_plan", "daily_steps"])
        .order("logged_at"),
      supabase.from("profiles").select("weight_kg").eq("id",user.id).maybeSingle(),
    ]);
    if(profile.data?.weight_kg!=null)setWeight(v=>v||String(profile.data!.weight_kg));
    const rows = habits.data ?? [];
    setSteps(String(rows.find((r) => r.habit_key === "daily_steps" && r.logged_at === today())?.value ?? ""));
    setPlans(
      rows.flatMap((r) => {
        if (r.habit_key !== "dot_plan") return [];
        try {
          const p = JSON.parse(r.note);
          return p.date === r.logged_at &&
            typeof p.detail === "string" &&
            typeof p.time === "string" &&
            Object.hasOwn(sports, p.sport)
            ? [p as Plan]
            : [];
        } catch {
          return [];
        }
      }),
    );
    setHistory(workouts.data ?? []);
    setCardioHistory(
      (cardio.data ?? []).map((r) => {
        const m = r.notes?.match(/\n\[FitApp:(\d{1,7})m\]$/);
        return m ? { ...r, distance_km: Number(m[1]) / 1000 } : r;
      }),
    );
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  function choose(t: Template, record?: Workout) {
    if (selected && exercises.length) {
      Alert.alert("Yeni antrenman başlatılsın mı?", "Mevcut setlerin silinecek.", [
        { text: "Vazgeç" },
        { text: "Başlat", onPress: () => start(t, record) },
      ]);
      return;
    }
    start(t, record);
  }
  function start(t: Template, record?: Workout) {
    setMode("fitness");
    setCustom("");
    setRest(0);
    setSelected(t);
    setStartedAt(new Date().toISOString());
    setExercises(
      t.ex.map(([name, muscle]) => {
        const prev = (record?.exercises ?? history.flatMap((h) => h.exercises ?? [])).find(
          (e) => e.name === name,
        );
        const sets = prev?.sets
          .filter((s) => s.completed ?? s.done)
          .map((s) => ({ reps: String(s.reps), weight: String(s.weight_kg ?? s.weight ?? ""), done: false }));
        return { name, muscle, sets: sets?.length ? sets : [{ reps: "10", weight: "", done: false }] };
      }),
    );
  }
  function updateSet(exIndex: number, setIndex: number, patch: Partial<SetState>) {
    setExercises((v) =>
      v.map((ex, i) =>
        i !== exIndex
          ? ex
          : { ...ex, sets: ex.sets.map((set, j) => (j === setIndex ? { ...set, ...patch } : set)) },
      ),
    );
  }
  function addSet(exIndex: number) {
    setExercises((v) =>
      v.map((ex, i) =>
        i !== exIndex
          ? ex
          : {
              ...ex,
              sets: [
                ...ex.sets,
                { reps: ex.sets.at(-1)?.reps ?? "10", weight: ex.sets.at(-1)?.weight ?? "", done: false },
              ],
            },
      ),
    );
  }
  async function save() {
    if (!supabase || !user || !selected || busy) return;
    const completed = exercises.reduce((n, ex) => n + ex.sets.filter((set) => set.done).length, 0);
    if (completed === 0) {
      Alert.alert("Setleri tamamla", "Kaydetmeden önce en az bir seti tamamlandı olarak işaretle.");
      return;
    }
    setBusy(true);
    const now = Date.now();
    const duration = Math.max(
      1,
      Math.round((now - Date.parse(startedAt ?? new Date().toISOString())) / 60000),
    );
    const payload = exercises
      .filter((ex) => ex.sets.some((s) => s.done))
      .map((ex) => ({
        ...ex,
        sets: ex.sets
          .filter((s) => s.done)
          .map((set) => ({
            reps: Number(set.reps) || 0,
            weight_kg: set.weight.trim() ? Number(set.weight.replace(",", ".")) : null,
            completed: true,
          })),
      }));
    if (
      duration > 600 ||
      payload.some((e) =>
        e.sets.some(
          (s) =>
            !Number.isInteger(s.reps) ||
            s.reps < 1 ||
            s.reps > 3600 ||
            (s.weight_kg !== null &&
              (!Number.isFinite(s.weight_kg) || s.weight_kg < 0 || s.weight_kg > 1000)),
        ),
      )
    ) {
      setBusy(false);
      Alert.alert("Süre, tekrar ve ağırlık değerlerini kontrol et.");
      return;
    }
    const { error } = await supabase.from("workout_sessions").insert({
      user_id: user.id,
      title: selected.name + " antrenmanı",
      started_at: startedAt ?? new Date().toISOString(),
      duration_minutes: duration,
      exercises: payload,
      ...(estimateWorkout({activity:"fitness",duration_minutes:duration,weight_kg:weight?Number(weight):null,intensity})??{}),
    });
    setBusy(false);
    if (error) {
      Alert.alert("Kaydedilemedi", error.message);
      return;
    }
    setRest(0);
    setSelected(null);
    setExercises([]);
    setStartedAt(null);
    await load();
    Alert.alert("Antrenman kaydedildi", duration + " dakika · " + completed + " tamamlanan set");
  }
  const km = Number(cardioDistance.replace(",", ".")) / (cardioActivity === "swimming" ? 1000 : 1);
  function activity(key: string) {
    setMode(key);
    if (key === "fitness") return;
    if (key !== cardioActivity) setCardioDistance("");
    setCardioActivity(key);
  }
  async function saveCardio() {
    if (!supabase || !user || cardioBusy) return;
    const duration = Number(cardioDuration);
    const distance = cardioDistance.trim() === "" ? null : km;
    if (
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 1440 ||
      (distance !== null && (!Number.isFinite(distance) || distance < 0.01 || distance > 1000))
    ) {
      Alert.alert("Değerleri kontrol et", "Süre 1–1440 dakika, mesafe 0–1000 km aralığında olmalı.");
      return;
    }
    setCardioBusy(true);
    const { error } = await supabase.from("cardio_logs").insert({
      user_id: user.id,
      activity: cardioActivity,
      duration_minutes: duration,
      distance_km: distance,
      ...(estimateWorkout({activity:cardioActivity,duration_minutes:duration,distance_km:distance,weight_kg:weight?Number(weight):null,intensity})??{}),
      started_at: new Date(Date.now() - duration * 60000).toISOString(),
      notes:
        distance && Math.round(distance * 1000) % 10
          ? "\n[FitApp:" + Math.round(distance * 1000) + "m]"
          : null,
    });
    setCardioBusy(false);
    if (error) {
      Alert.alert("Kardiyo kaydedilemedi", error.message);
      return;
    }
    setCardioDuration("30");
    setCardioDistance("");
    await load();
    Alert.alert("Kardiyo kaydedildi", "Aktivite geçmişine eklendi.");
  }
  return (
    <View style={base.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 30 }}
      >
        <Text style={base.title}>Antrenman</Text>
        <Text style={s.addSet} onPress={() => router.push("/coach")}>
          Dot ile planla →
        </Text>
        {plans.map((p) => (
          <Pressable
            key={p.date}
            style={[base.card, { marginVertical: 6 }]}
            onPress={() => {
              if (p.sport !== "rest") {
                activity(p.sport);
                setCardioDuration(String(p.minutes));
              }
            }}
          >
            <Text style={s.exname}>
              {p.date} · {sports[p.sport]} {p.minutes ? p.time + " · " + p.minutes + " dk" : ""}
            </Text>
            <Text style={base.muted}>{p.detail}</Text>
          </Pressable>
        ))}
        <View style={[s.grid, { marginVertical: 14 }]}>
          {(["swimming", "running", "cycling", "fitness"] as const).map((k) => (
            <Text key={k} onPress={() => activity(k)} style={[s.cardioType, mode === k && s.cardioActive]}>
              {sports[k]}
            </Text>
          ))}
        </View>
        <View style={[base.card,{gap:8}]}><Text style={s.exname}>Kalori tahmini (MET)</Text><TextInput value={weight} onChangeText={setWeight} style={s.cardioInput} keyboardType="decimal-pad" placeholder="Kilon (kg)"/><View style={{flexDirection:"row",gap:5,flexWrap:"wrap"}}>{(["light","moderate","vigorous"] as const).map((v,i)=><Text key={v} style={[s.cardioType,intensity===v&&s.cardioActive]} onPress={()=>setIntensity(v)}>{["Hafif","Orta","Yoğun"][i]}</Text>)}<Text onPress={()=>setIntensity(null)} style={s.cardioType}>Bilinmiyor</Text></View><Text style={base.muted}>Süre, kilo ve yoğunluk veya tempo uygunsa aktif kcal tahmini kaydedilir. Günlük kalori hedefine eklenmez.</Text></View>
        {mode === "fitness" ? (
          <>
            <Text style={s.addSet} onPress={() => choose({ name: "Özel", detail: "", ex: [] })}>
              + Kendi antrenmanını oluştur
            </Text>
            <Text style={base.section}>Program seç</Text>
            <View style={s.grid}>
              {templates.map((t) => (
                <Pressable
                  key={t.name}
                  onPress={() => choose(t)}
                  style={[base.card, s.template, selected?.name === t.name && s.selected]}
                >
                  <Text style={s.tag}>{t.name.toUpperCase()}</Text>
                  <Text style={s.tname}>{t.detail}</Text>
                  <Text style={base.muted}>{t.ex.length} hareket</Text>
                  <Text style={s.choose}>{selected?.name === t.name ? "Seçildi ✓" : "Programı seç +"}</Text>
                </Pressable>
              ))}
            </View>
            {selected ? (
              <View style={[base.card, { marginTop: 14, gap: 13 }]}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={s.session}>{selected.name} antrenmanı</Text>
                  <Text style={s.tag}>
                    {exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0)} SET
                  </Text>
                </View>
                {exercises.map((ex, i) => (
                  <View key={ex.name + i} style={s.exerciseCard}>
                    <Text style={s.exname}>
                      {String(i + 1).padStart(2, "0")} · {ex.name}
                    </Text>
                    <Text style={base.muted}>{ex.muscle}</Text>
                    {ex.sets.map((set, j) => (
                      <View key={j} style={s.setRow}>
                        <Text style={s.setLabel}>SET {j + 1}</Text>
                        <TextInput
                          value={set.reps}
                          onChangeText={(v) => updateSet(i, j, { reps: v })}
                          keyboardType="number-pad"
                          placeholder="Tekrar"
                          placeholderTextColor={C.subtle}
                          style={s.setInput}
                        />
                        <TextInput
                          value={set.weight}
                          onChangeText={(v) => updateSet(i, j, { weight: v })}
                          keyboardType="decimal-pad"
                          placeholder="kg"
                          placeholderTextColor={C.subtle}
                          style={s.setInput}
                        />
                        <Pressable
                          onPress={() => {
                            updateSet(i, j, { done: !set.done });
                            setRest(!set.done ? Date.now() + 90000 : 0);
                          }}
                          style={[s.check, set.done && s.checked]}
                        >
                          <Text style={{ color: set.done ? C.bg : C.muted, fontWeight: "900" }}>
                            {set.done ? "✓" : "○"}
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                    {!!rest && (
                      <Text style={s.addSet} onPress={() => setRest(0)}>
                        Dinlen · {tick} sn · Atla
                      </Text>
                    )}
                    <Text onPress={() => addSet(i)} style={s.addSet}>
                      + Set ekle
                    </Text>
                  </View>
                ))}
                <TextInput
                  style={base.field}
                  value={custom}
                  onChangeText={setCustom}
                  maxLength={64}
                  placeholder="Hareket adı"
                  placeholderTextColor={C.muted}
                />
                <Text
                  style={s.addSet}
                  onPress={() => {
                    if (custom.trim()) {
                      setExercises([
                        ...exercises,
                        {
                          name: custom.trim(),
                          muscle: "Özel",
                          sets: [{ reps: "10", weight: "", done: false }],
                        },
                      ]);
                      setCustom("");
                    }
                  }}
                >
                  + Hareket ekle
                </Text>
                <Pressable onPress={save} disabled={busy} style={base.button}>
                  <Text style={base.buttonText}>{busy ? "Kaydediliyor…" : "Antrenmanı kaydet"}</Text>
                </Pressable>
              </View>
            ) : null}
            <Text style={base.section}>Son antrenmanlar</Text>
            {history.length === 0 ? (
              <View style={base.card}>
                <Text style={base.muted}>Henüz kaydedilmiş antrenman yok.</Text>
              </View>
            ) : (
              history.map((x) => (
                <View key={x.id} style={[base.card, s.history]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.exname}>{x.title}</Text>
                    <Text style={base.muted}>
                      {new Date(x.started_at).toLocaleDateString("tr-TR")} · {x.duration_minutes ?? 0} dk{x.estimated_kcal!=null?" · ~"+x.estimated_kcal+" aktif kcal":""}
                    </Text>
                  </View>
                  {x.exercises?.length > 0 && (
                    <Text
                      style={s.addSet}
                      onPress={() =>
                        choose(
                          {
                            name: x.title.replace(/ antrenmanı$/, ""),
                            detail: "",
                            ex: x.exercises.map((e) => [e.name, e.muscle]),
                          },
                          x,
                        )
                      }
                    >
                      Tekrarla
                    </Text>
                  )}
                </View>
              ))
            )}
          </>
        ) : (
          <>
            <Text style={base.section}>Kardiyo kaydı</Text>
            <View style={[base.card, { gap: 11 }]}>
              <Text style={s.exname}>Aktivite türü</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {[
                  ["walking", "Yürüyüş"],
                  ["running", "Koşu"],
                  ["cycling", "Bisiklet"],
                  ["swimming", "Yüzme"],
                  ["rowing", "Kürek"],
                  ["elliptical", "Eliptik"],
                  ["other", "Diğer"],
                ].map(([key, label]) => (
                  <Text
                    key={key}
                    onPress={() => activity(key)}
                    style={[s.cardioType, cardioActivity === key && s.cardioActive]}
                  >
                    {label}
                  </Text>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardioLabel}>Süre (dk)</Text>
                  <TextInput
                    value={cardioDuration}
                    onChangeText={setCardioDuration}
                    keyboardType="number-pad"
                    style={s.cardioInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardioLabel}>Mesafe ({cardioActivity === "swimming" ? "m" : "km"})</Text>
                  <TextInput
                    value={cardioDistance}
                    onChangeText={setCardioDistance}
                    keyboardType="decimal-pad"
                    placeholder="İsteğe bağlı"
                    placeholderTextColor={C.subtle}
                    style={s.cardioInput}
                  />
                </View>
              </View>
              {km > 0 && <Text style={s.tag}>{pace(cardioActivity, Number(cardioDuration), km)}</Text>}
              <Pressable onPress={saveCardio} disabled={cardioBusy} style={base.button}>
                <Text style={base.buttonText}>{cardioBusy ? "Kaydediliyor…" : "Kardiyoyu kaydet"}</Text>
              </Pressable>
            </View>
            <Text style={base.section}>Son kardiyo kayıtları</Text>
            {cardioHistory.length === 0 ? (
              <View style={base.card}>
                <Text style={base.muted}>Henüz kardiyo kaydı yok.</Text>
              </View>
            ) : (
              cardioHistory.map((x) => (
                <View key={x.id} style={[base.card, s.history]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.exname}>
                      {(
                        {
                          walking: "Yürüyüş",
                          running: "Koşu",
                          cycling: "Bisiklet",
                          swimming: "Yüzme",
                          rowing: "Kürek",
                          elliptical: "Eliptik",
                          other: "Diğer",
                        } as Record<string, string>
                      )[x.activity] ?? x.activity}
                    </Text>
                    <Text style={base.muted}>
                      {x.duration_minutes} dk{x.estimated_kcal!=null?" · ~"+x.estimated_kcal+" aktif kcal":""} ·{" "}
                      {x.distance_km === null
                        ? "Mesafe yok"
                        : (x.activity === "swimming"
                            ? Math.round(x.distance_km * 1000) + " m"
                            : x.distance_km + " km") +
                          " · " +
                          pace(x.activity, x.duration_minutes, x.distance_km)}
                    </Text>
                  </View>
                  <Text style={s.tag}>{new Date(x.started_at).toLocaleDateString("tr-TR")}</Text>
                </View>
              ))
            )}
          </>
        )}
        <Text style={base.section}>Bugünkü adımlar</Text>
        <View style={[base.card, { gap: 12 }]}>
          <TextInput
            value={dailySteps}
            onChangeText={setSteps}
            keyboardType="number-pad"
            placeholder="Adım sayısı"
            placeholderTextColor={C.muted}
            style={base.field}
          />
          <Pressable onPress={saveSteps} style={base.button} disabled={stepBusy}>
            <Text style={base.buttonText}>Adımları kaydet</Text>
          </Pressable>
          <Text onPress={() => Linking.openURL(apiBase + "/health")} style={s.addSet}>
            Huawei Health · Web’de içe aktar ↗
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  kicker: { color: C.lime, fontSize: 9, fontWeight: "900", letterSpacing: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  template: { width: "48%", flexGrow: 1, minHeight: 132, padding: 14 },
  selected: { borderColor: C.lime, backgroundColor: "#19251B" },
  tag: { color: C.lime, fontSize: 9, fontWeight: "900", letterSpacing: 1.2 },
  tname: { color: C.text, fontSize: 13, fontWeight: "800", marginTop: 9, marginBottom: 4 },
  choose: { color: C.lime, fontSize: 11, fontWeight: "800", marginTop: 10 },
  session: { color: C.text, fontSize: 18, fontWeight: "900" },
  exerciseCard: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 12, gap: 8 },
  exname: { color: C.text, fontSize: 13, fontWeight: "800", marginBottom: 3 },
  setRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  setLabel: { color: C.muted, fontSize: 9, fontWeight: "800", width: 43 },
  setInput: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    paddingHorizontal: 9,
    fontSize: 12,
    textAlign: "center",
  },
  check: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { backgroundColor: C.lime, borderColor: C.lime },
  addSet: { color: C.lime, fontSize: 11, fontWeight: "800", paddingVertical: 5 },
  history: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  cardioType: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    color: C.muted,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 10,
    fontWeight: "800",
  },
  cardioActive: { backgroundColor: C.lime, borderColor: C.lime, color: C.bg },
  cardioLabel: { color: C.muted, fontSize: 10, fontWeight: "800", marginBottom: 5 },
  cardioInput: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    paddingHorizontal: 12,
  },
});
