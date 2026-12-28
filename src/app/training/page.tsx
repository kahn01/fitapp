"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowLeft, Check, Clock3, Dumbbell, Plus, Save, Trash2 } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type SetRow = { reps: string; weight: string; done: boolean };
type ExerciseRow = { id: string; name: string; muscle: string; sets: SetRow[] };
type SessionRow = { id: string; title: string; started_at: string; duration_minutes: number | null; exercises: {sets:unknown[]}[] };
const programTemplates = [
  { name: "Push", exercises: ["Chest Press Machine","Shoulder Press","Lateral Raise","Cable Triceps Pushdown"] },
  { name: "Pull", exercises: ["Lat Pulldown","Seated Row","Biceps Curl"] },
  { name: "Legs", exercises: ["Leg Press","Leg Curl","Leg Extension"] },
  { name: "Upper", exercises: ["Chest Press Machine","Lat Pulldown","Seated Row","Shoulder Press","Biceps Curl","Cable Triceps Pushdown"] },
  { name: "Full Body", exercises: ["Leg Press","Chest Press Machine","Lat Pulldown","Shoulder Press","Plank"] },
];
const catalog = [
  { name: "Chest Press Machine", muscle: "Göğüs", equipment: "Makine" },
  { name: "Lat Pulldown", muscle: "Sırt", equipment: "Makine" },
  { name: "Seated Row", muscle: "Sırt", equipment: "Makine" },
  { name: "Shoulder Press", muscle: "Omuz", equipment: "Makine" },
  { name: "Lateral Raise", muscle: "Omuz", equipment: "Makine" },
  { name: "Leg Press", muscle: "Bacak", equipment: "Makine" },
  { name: "Leg Curl", muscle: "Arka bacak", equipment: "Makine" },
  { name: "Leg Extension", muscle: "Ön bacak", equipment: "Makine" },
  { name: "Cable Triceps Pushdown", muscle: "Triceps", equipment: "Kablo" },
  { name: "Biceps Curl", muscle: "Biceps", equipment: "Makine" },
  { name: "Dumbbell Bench Press", muscle: "Göğüs", equipment: "Dambıl" },
  { name: "Squat", muscle: "Bacak", equipment: "Serbest ağırlık" },
  { name: "Plank", muscle: "Karın", equipment: "Vücut ağırlığı" },
];
const uid = () => Math.random().toString(36).slice(2, 10);
const blankExercise = (name: string, muscle: string): ExerciseRow => ({ id: uid(), name, muscle, sets: [{ reps: "10", weight: "", done: false }] });

export default function TrainingPage() {
  const router = useRouter();
  const demo = !isSupabaseConfigured();
  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("Antrenman");
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [history, setHistory] = useState<SessionRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [cardio, setCardio] = useState({ activity: "walking", duration: "30", distance: "" });
  const [showCatalog, setShowCatalog] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const sb = createClient();
      if (!sb) {
        setHistory(JSON.parse(sessionStorage.getItem("fitapp:demo:training") ?? "[]"));
        return;
      }
      const { data } = await sb.auth.getUser();
      if (!active) return;
      if (!data.user) { router.replace("/auth"); return; }
      setUserId(data.user.id);
      const { data: rows, error: loadError } = await sb.from("workout_sessions").select("id,title,started_at,duration_minutes,exercises").eq("user_id", data.user.id).order("started_at", { ascending: false }).limit(12);
      if (!active) return;
      if (loadError) setError("Antrenman geçmişi yüklenemedi. Veritabanı migration'ı henüz uygulanmamış olabilir.");
      else setHistory((rows ?? []) as SessionRow[]);
    })();
    return () => { active = false; };
  }, [router]);

  const totalSets = useMemo(() => exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0), [exercises]);
  const completedSets = useMemo(() => exercises.reduce((sum, exercise) => sum + exercise.sets.filter(set => set.done).length, 0), [exercises]);

  function loadTemplate(templateName: string) {
    const template = programTemplates.find(item => item.name === templateName);
    if (!template) return;
    setTitle(template.name + " antrenmanı");
    setStartedAt(new Date().toISOString());
    setExercises(template.exercises.map(name => {
      const item = catalog.find(entry => entry.name === name);
      return blankExercise(name, item?.muscle ?? "Genel");
    }));
    setNotice(template.name + " şablonu yüklendi. Ağırlıkları kendi seviyene göre ayarla.");
  }
  function addExercise(name: string, muscle: string) {
    setStartedAt(current => current || new Date().toISOString());
    setExercises(current => [...current, blankExercise(name, muscle)]);
    setShowCatalog(false);
  }
  function addSet(exerciseId: string) {
    setExercises(current => current.map(ex => ex.id === exerciseId ? { ...ex, sets: [...ex.sets, { reps: ex.sets.at(-1)?.reps ?? "10", weight: ex.sets.at(-1)?.weight ?? "", done: false }] } : ex));
  }
  function updateSet(exerciseId: string, index: number, patch: Partial<SetRow>) {
    setExercises(current => current.map(ex => ex.id === exerciseId ? { ...ex, sets: ex.sets.map((set, i) => i === index ? { ...set, ...patch } : set) } : ex));
  }
  async function finishWorkout() {
    if ((!demo && !userId) || exercises.length === 0 || busy) return;
    const invalid = exercises.some(ex => ex.sets.some(set => !Number.isFinite(Number(set.reps)) || Number(set.reps) < 1 || (set.weight !== "" && (!Number.isFinite(Number(set.weight)) || Number(set.weight) < 0))));
    if (invalid) { setError("Setlerdeki tekrar ve ağırlık değerlerini kontrol et."); return; }
    const sb = createClient();
    setBusy(true); setError("");
    const start = startedAt || new Date().toISOString();
    const duration = Math.max(1, Math.round((Date.now() - new Date(start).getTime()) / 60000));
    const payload = exercises.map(({ name, muscle, sets }) => ({ name, muscle, sets: sets.map(set => ({ reps: Number(set.reps), weight_kg: set.weight === "" ? null : Number(set.weight), completed: set.done })) }));
    const workout = {title:title.trim()||"Antrenman",started_at:start,completed_at:new Date().toISOString(),duration_minutes:duration,exercises:payload};
    const { data, error: saveError } = sb
      ? await sb.from("workout_sessions").insert({user_id:userId,...workout}).select("id,title,started_at,duration_minutes,exercises").single()
      : {data:{...workout,id:uid()},error:null};
    setBusy(false);
    if (saveError) { setError("Antrenman kaydedilemedi: " + saveError.message); return; }
    const next = [data as SessionRow, ...history].slice(0,12);
    if (demo) sessionStorage.setItem("fitapp:demo:training",JSON.stringify(next));
    setHistory(next);
    setExercises([]); setStartedAt(""); setTitle("Antrenman"); setNotice("Antrenman geçmişine kaydedildi.");
  }
  async function saveCardio(e: React.FormEvent) {
    e.preventDefault();
    if (!userId&&!demo) return;
    const duration = Number(cardio.duration), distance = cardio.distance === "" ? null : Number(cardio.distance);
    if (!Number.isFinite(duration) || duration < 1 || duration > 1440 || (distance !== null && (!Number.isFinite(distance) || distance < 0 || distance > 1000))) { setError("Süre veya mesafe değerini kontrol et."); return; }
    const sb = createClient();
    const entry = {activity:cardio.activity,duration_minutes:duration,distance_km:distance};
    const {error:saveError} = sb ? await sb.from("cardio_logs").insert({user_id:userId,...entry}) : {error:null};
    if (demo) {
      const next = [{id:uid(),title:"Kardiyo · "+(e.currentTarget.querySelector("select")?.selectedOptions[0]?.textContent??cardio.activity),
        started_at:new Date().toISOString(),duration_minutes:duration,exercises:[]}, ...history].slice(0,12);
      sessionStorage.setItem("fitapp:demo:training",JSON.stringify(next));
      setHistory(next);
    }
    if (saveError) { setError("Kardiyo kaydedilemedi: " + saveError.message); return; }
    setNotice("Kardiyo kaydı eklendi."); setCardio({ activity: "walking", duration: "30", distance: "" });
  }

  return <main className="min-h-screen px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Bugün</Link>
    <header className="mb-7"><p className="text-xs tracking-[.2em] text-emerald-100">FİTAPP ANTRENMAN</p><h1 className="mt-2 text-3xl font-semibold">Antrenman merkezi</h1><p className="mt-2 text-sm text-slate-400">Setlerini kaydet, performansını takip et, kardiyo geçmişini biriktir.</p></header>
    {error && <div role="alert" className="mb-4 rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200/20 bg-emerald-200/5 p-3 text-sm text-emerald-100">{notice}</div>}
    <section className="glass rounded-3xl p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-100/10 p-3 text-emerald-100"><Dumbbell/></div><div><h2 className="font-semibold">Antrenman oluştur</h2><p className="text-xs text-slate-500">{exercises.length} egzersiz · {totalSets} set · {completedSets} tamamlandı</p></div></div><button className="secondary-btn text-sm" onClick={() => { setExercises([]); setStartedAt(new Date().toISOString()); setTitle("Full Body"); setNotice("Yeni antrenman başlatıldı."); }}>Yeni antrenman</button></div>
      <div className="mb-4"><p className="mb-2 text-xs text-slate-500">Hazır program şablonları</p><div className="flex flex-wrap gap-2">{programTemplates.map(template => <button key={template.name} onClick={() => loadTemplate(template.name)} className="secondary-btn text-xs">{template.name}</button>)}</div></div>
      <label className="mb-4 block text-sm text-slate-300">Antrenman adı<input className="field mt-2" value={title} onChange={e => setTitle(e.target.value)} placeholder="Örn. Göğüs + Triceps"/></label>
      {exercises.length === 0 ? <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center"><Dumbbell className="mx-auto mb-3 text-slate-500" size={26}/><p className="text-sm text-slate-300">Henüz egzersiz eklemedin.</p><p className="mt-1 text-xs text-slate-500">Kütüphaneden hareket seçerek antrenmanını oluştur.</p></div> : <div className="space-y-3">{exercises.map((exercise, index) => <article key={exercise.id} className="rounded-2xl border border-white/10 bg-white/[.02] p-4"><div className="mb-3 flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">{index + 1}. {exercise.name}</p><p className="text-xs text-slate-500">{exercise.muscle}</p></div><button aria-label="Egzersizi kaldır" onClick={() => setExercises(current => current.filter(x => x.id !== exercise.id))} className="rounded-lg p-2 text-slate-500 hover:bg-rose-400/10 hover:text-rose-200"><Trash2 size={16}/></button></div><div className="space-y-2">{exercise.sets.map((set, i) => <div key={i} className="grid grid-cols-[42px_1fr_1fr_40px] items-center gap-2"><span className="text-xs text-slate-500">Set {i + 1}</span><label className="text-[10px] text-slate-500">Tekrar<input aria-label="Tekrar" className="field mt-1 !p-2" type="number" min="1" max="300" value={set.reps} onChange={e => updateSet(exercise.id, i, { reps: e.target.value })}/></label><label className="text-[10px] text-slate-500">Kg<input aria-label="Ağırlık kg" className="field mt-1 !p-2" type="number" min="0" max="1000" step=".5" value={set.weight} onChange={e => updateSet(exercise.id, i, { weight: e.target.value })}/></label><button aria-label="Set tamamlandı" onClick={() => updateSet(exercise.id, i, { done: !set.done })} className={"mt-4 grid h-9 w-9 place-items-center rounded-lg border " + (set.done ? "border-emerald-200/40 bg-emerald-200/15 text-emerald-100" : "border-white/10 text-slate-500")}><Check size={16}/></button></div>)}</div><button onClick={() => addSet(exercise.id)} className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-100"><Plus size={14}/> Set ekle</button></article>)}</div>}
      <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => setShowCatalog(v => !v)} className="secondary-btn inline-flex items-center gap-2 text-sm"><Plus size={16}/> Egzersiz ekle</button><button onClick={finishWorkout} disabled={!exercises.length || busy} className="primary-btn inline-flex items-center gap-2 text-sm disabled:opacity-40"><Save size={16}/>{busy ? "Kaydediliyor…" : "Antrenmanı bitir ve kaydet"}</button></div>
      {showCatalog && <div className="mt-4 grid gap-2 sm:grid-cols-2">{catalog.map(item => <button key={item.name} onClick={() => addExercise(item.name, item.muscle)} className="rounded-xl border border-white/10 bg-white/[.025] p-3 text-left hover:border-emerald-100/30"><span className="block text-sm">{item.name}</span><span className="text-xs text-slate-500">{item.muscle} · {item.equipment}</span></button>)}</div>}
    </section>
    <section className="glass mt-5 rounded-3xl p-5 sm:p-6"><div className="mb-4 flex items-center gap-3"><Activity className="text-cyan-200"/><div><h2 className="font-semibold">Kardiyo kaydı</h2><p className="text-xs text-slate-500">Yürüyüş, koşu, bisiklet ve yüzme</p></div></div><form onSubmit={saveCardio} className="grid gap-3 sm:grid-cols-4"><label className="text-xs text-slate-400">Aktivite<select className="field mt-1" value={cardio.activity} onChange={e => setCardio(v => ({...v, activity:e.target.value}))}><option value="walking">Yürüyüş</option><option value="running">Koşu</option><option value="cycling">Bisiklet</option><option value="swimming">Yüzme</option><option value="rowing">Kürek</option><option value="elliptical">Eliptik</option><option value="other">Diğer</option></select></label><label className="text-xs text-slate-400">Süre (dk)<input className="field mt-1" type="number" min="1" max="1440" value={cardio.duration} onChange={e => setCardio(v => ({...v, duration:e.target.value}))}/></label><label className="text-xs text-slate-400">Mesafe (km)<input className="field mt-1" type="number" min="0" step=".01" value={cardio.distance} onChange={e => setCardio(v => ({...v, distance:e.target.value}))} placeholder="İsteğe bağlı"/></label><button className="primary-btn self-end text-sm">Kardiyoyu kaydet</button></form></section>
    <section className="mt-6"><div className="mb-3 flex items-center gap-2"><Clock3 size={18} className="text-slate-400"/><h2 className="font-semibold">Son antrenmanlar</h2></div>{history.length ? <div className="space-y-2">{history.map(item => <article key={item.id} className="glass rounded-2xl p-4"><div className="flex items-center justify-between gap-3"><div><p className="font-medium">{item.title}</p><p className="mt-1 text-xs text-slate-500">{new Date(item.started_at).toLocaleDateString("tr-TR")} · {item.duration_minutes ?? "?"} dk · {item.exercises?.length ?? 0} egzersiz</p></div><span className="text-xs text-emerald-100">{(item.exercises ?? []).reduce((s, ex) => s + (ex.sets?.length ?? 0), 0)} set</span></div></article>)}</div> : <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">Henüz antrenman kaydın yok. İlk seansını oluştur.</p>}</section>
  </div></main>;
}
