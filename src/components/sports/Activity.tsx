import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Save, X } from "lucide-react";
import { estimateWorkout, type Intensity } from "@/lib/estimates";
import { toLocalDate } from "@/lib/dates";
import { displayMetric, hm, sports, type Sport, type Session } from "@/lib/sports";
import { type DraftExercise, recordedExercises } from "@/lib/exercises";
import { Strength } from "./Strength";

export type Draft = {
  activity: Sport;
  date: string;
  time: string;
  title: string;
  duration: string;
  distance: string;
  bpm: string;
  notes: string;
  rows: DraftExercise[];
  start: number;
  elapsed: number;
  rest: number;
  id?: string;
  estimateWeight?:string;
  intensity?:Intensity|"";
};
export function draftFor(activity: Sport, day: string, repeat?: Session, edit = false): Draft {
  const start = edit && repeat ? new Date(repeat.started_at) : new Date();
  const distance = repeat?.distance_km;
  return {
    activity,
    date: edit ? toLocalDate(start) : day,
    time: hm(start),
    title: repeat?.title || "",
    duration: repeat ? String(repeat.duration_minutes) : "",
    distance: distance ? String(activity === "swimming" ? Math.round(distance * 1000) : distance) : "",
    bpm: edit && repeat?.average_heart_rate ? String(repeat.average_heart_rate) : "",
    notes: edit ? (repeat?.notes ?? "") : "",
    rows:
      repeat?.exercises?.map((ex) => ({
        name: ex.name,
        muscle: ex.muscle,
        sets: ex.sets.map((s) => ({
          reps: String(s.reps),
          weight: String(s.weight_kg ?? s.weight ?? ""),
          done: edit && !!(s.completed ?? s.done),
        })),
      })) ?? [],
    start: 0,
    elapsed: 0,
    rest: 0,
    id: edit ? repeat?.id : undefined,
    estimateWeight:edit&&repeat?.estimate_weight_kg?String(repeat.estimate_weight_kg):undefined,
    intensity:edit?repeat?.estimate_intensity??"":undefined,
  };
}
export function Activity({
  initial,
  profileWeight,
  storeKey,
  history,
  close,
  save,
  busy,
}: {
  initial: Draft;
  profileWeight: number|null;
  storeKey: string;
  history: Session[];
  close: (keep: boolean) => void;
  save: (value: Session) => Promise<boolean>;
  busy: boolean;
}) {
  const [d, setD] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [length, setLength] = useState(25);
  const [laps, setLaps] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const [id] = useState(() => initial.id || crypto.randomUUID());
  const patch = (p: Partial<Draft>) => setD((v) => ({ ...v, ...p }));
  useEffect(() => {
    if (!d.start && !d.rest) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [d.start, d.rest]);
  useEffect(() => {
    if (!d.id)
      try {
        (storeKey.endsWith(":demo") ? sessionStorage : localStorage).setItem(storeKey, JSON.stringify(d));
      } catch {
        setError("Bu tarayıcı taslağı saklayamıyor. Sayfayı açık tut.");
      }
  }, [d, storeKey]);
  const elapsed = d.elapsed + (d.start ? Math.max(0, now - d.start) : 0);
  const clock = [
    Math.floor(elapsed / 3600000),
    Math.floor(elapsed / 60000) % 60,
    Math.floor(elapsed / 1000) % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  const minutes = elapsed ? Math.max(1, Math.round(elapsed / 60000)) : Number(d.duration);
  const swim = d.activity === "swimming";
  const fitness = d.activity === "fitness";
  const km = d.distance ? Number(d.distance.replace(",", ".")) / (swim ? 1000 : 1) : null;
  const metric = displayMetric(d.activity, minutes, km);
  const estimateWeight=d.estimateWeight??(profileWeight!==null?String(profileWeight):"");
  const estimate=estimateWorkout({activity:d.activity,duration_minutes:minutes,distance_km:km,weight_kg:estimateWeight?Number(estimateWeight):null,intensity:d.intensity||null});
  function toggle() {
    const stamp = Date.now();
    setNow(stamp);
    if (d.start) patch({ start: 0, elapsed: d.elapsed + stamp - d.start });
    else
      patch({ start: stamp, ...(!d.elapsed ? { date: toLocalDate(new Date()), time: hm(new Date()) } : {}) });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    try {
      const stamp = new Date(d.date + "T" + d.time);
      const limit = fitness ? 600 : 1440;
      if (!Number.isFinite(stamp.getTime()) || stamp.getTime() > Date.now())
        throw Error("Başlangıç tarihi ve saati gelecekte olamaz.");
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > limit)
        throw Error("Süre 1–" + limit + " dakika arasında olmalı. Kronometreyi de kullanabilirsin.");
      const heart = d.bpm ? Number(d.bpm) : null;
      if (heart !== null && (!Number.isInteger(heart) || heart < 30 || heart > 240))
        throw Error("Ortalama nabız 30–240 arasında olmalı.");
      if (km !== null && (!Number.isFinite(km) || km < 0.01 || km > 1000))
        throw Error("Mesafeyi kontrol et. En az 10 metre gir veya boş bırak.");
      const exercises = recordedExercises(d.rows);
      if (fitness && !exercises.length) throw Error("Kaydetmek için yaptığın en az bir seti işaretle.");
      const ok = await save({
        id,
        activity: d.activity,
        title: fitness ? d.title.trim() || "Fitness" : undefined,
        started_at: stamp.toISOString(),
        duration_minutes: minutes,
        exercises,
        distance_km: km,
        average_heart_rate: heart,
        notes: d.notes.trim() || null,
        ...(estimate??{estimated_kcal:null,estimated_gross_kcal:null,estimate_met:null,estimate_weight_kg:null,estimate_intensity:null}),
      });
      if (ok) close(false);
      else setError("Kayıt yapılamadı. İnternet bağlantını kontrol et. Bilgilerin bu ekranda duruyor.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bilgilerini kontrol et.");
    }
  }
  return (
    <form className="sport-card session-form" ref={form} onSubmit={submit}>
      <header>
        <h2>
          {sports[d.activity]} {d.id ? "kaydını düzenle" : "antrenmanı"}
        </h2>
        <button
          type="button"
          className="icon-action"
          disabled={busy}
          aria-label="Kapat"
          onClick={() => close(!d.id)}
        >
          <X size={19} />
        </button>
      </header>
      {!d.id && (
        <div className="stopwatch">
          <b>{clock}</b>
          <button type="button" className="soft" onClick={toggle}>
            {d.start ? <Pause size={15} /> : <Play size={15} />}
            {d.start ? "Duraklat" : d.elapsed ? "Sürdür" : "Başlat"}
          </button>
          {!!elapsed && (
            <button
              className="icon-action"
              type="button"
              aria-label="Süreyi sıfırla"
              onClick={() => patch({ start: 0, elapsed: 0 })}
            >
              <RotateCcw size={16} />
            </button>
          )}
        </div>
      )}
      <div className="duo">
        <label>
          Tarih
          <input
            type="date"
            required
            max={toLocalDate(new Date())}
            value={d.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </label>
        <label>
          Başlangıç
          <input type="time" required value={d.time} onChange={(e) => patch({ time: e.target.value })} />
        </label>
      </div>
      <div className="duo">
        <label>
          Süre (dk)
          <input
            inputMode="numeric"
            placeholder="30"
            value={elapsed ? minutes : d.duration}
            disabled={!!elapsed}
            onChange={(e) => patch({ duration: e.target.value })}
          />
        </label>
        {!fitness ? (
          <label>
            Mesafe ({swim ? "m" : "km"})
            <input
              inputMode="decimal"
              placeholder={swim ? "1000" : "5,2"}
              value={d.distance}
              onChange={(e) => {
                setLaps("");
                patch({ distance: e.target.value });
              }}
            />
          </label>
        ) : (
          <div className="hint">Sadece işaretlediğin setler kaydedilir.</div>
        )}
      </div>
      {swim && (
        <div className="duo">
          <label>
            Havuz boyu
            <select
              value={length}
              onChange={(e) => {
                setLength(Number(e.target.value));
                if (laps) patch({ distance: String(Number(e.target.value) * Number(laps)) });
              }}
            >
              {[20, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} m
                </option>
              ))}
            </select>
          </label>
          <label>
            Yüzülen boy sayısı
            <input
              inputMode="numeric"
              value={laps}
              placeholder="Örn. 40"
              onChange={(e) => {
                const value = e.target.value.replace(/[^0-9]/g, "");
                setLaps(value);
                patch({ distance: value ? String(Number(value) * length) : "" });
              }}
            />
          </label>
        </div>
      )}
      {!fitness && (
        <div className="duo">
          <label>
            Ort. nabız (bpm)
            <input
              inputMode="numeric"
              placeholder="İsteğe bağlı"
              value={d.bpm}
              onChange={(e) => patch({ bpm: e.target.value })}
            />
          </label>
          <div className="pace">
            <small>{d.activity === "cycling" ? "Hız" : "Tempo"}</small>
            <b>{metric || "—"}</b>
          </div>
        </div>
      )}
      {fitness && (
        <Strength
          rows={d.rows}
          title={d.title}
          change={(rows) => patch({ rows })}
          history={history}
          setTitle={(title) => patch({ title })}
          restUntil={d.rest}
          rest={(rest) => {
            setNow(Date.now());
            patch({ rest });
          }}
          now={now}
        />
      )}
      <div className="duo"><label>Tahmin kilosu (kg)<input type="number" min="20" max="350" step="0.1" value={estimateWeight} onChange={e=>patch({estimateWeight:e.target.value})}/></label><label>Yoğunluk (seans ortalaması)<select value={d.intensity??""} onChange={e=>patch({intensity:e.target.value as Intensity|""})}><option value="">Seçilmedi · varsa tempodan</option><option value="light">Hafif</option><option value="moderate">Orta</option><option value="vigorous">Yoğun</option></select></label></div>
      <p className="hint">{estimate?"Tahmini aktif "+estimate.estimated_kcal+" kcal · toplam "+estimate.estimated_gross_kcal+" kcal ("+estimate.estimate_met+" MET). Gerçek ölçüm değil, günlük hedefe ayrıca eklenmez.":"Tahmin için kilo, süre ve spor türüne uygun yoğunluk/tempo gerekli. Eksikse kalori tahmini kaydedilmez."}</p>
      <label>
        Not
        <input
          maxLength={320}
          placeholder="Nasıl geçti?"
          value={d.notes}
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="lime">
        <Save size={17} />
        {busy ? "Kaydediliyor…" : d.id ? "Değişiklikleri kaydet" : "Antrenmanı kaydet"}
      </button>
      {!d.id && (
        <button
          type="button"
          className="discard"
          disabled={busy}
          onClick={() => {
            if (confirm("Bu antrenman taslağını silmek istiyor musun?")) close(false);
          }}
        >
          Taslağı sil
        </button>
      )}
    </form>
  );
}
