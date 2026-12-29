import { useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { type Session, primarySports, sports, displayMetric, sessionDate } from "@/lib/sports";

export function ProgressPanel({ sessions }: { sessions: Session[] }) {
  const [key, select] = useState("");
  const [move, setMove] = useState("");
  const available = primarySports.filter((x) => sessions.some((s) => s.activity === x));
  if (!available.length) return null;
  const sport = available.find((s) => s === key) ?? available[0];
  const rows = sessions.filter((s) => s.activity === sport);
  const strength = sport === "fitness";
  const movements = Array.from(new Set(rows.flatMap((r) => r.exercises?.map((e) => e.name) ?? [])));
  const chosen = movements.includes(move) ? move : movements[0];
  const records = rows
    .flatMap((s) => {
      if (strength) {
        const sets =
          s.exercises?.flatMap((e) =>
            e.name === chosen ? e.sets.filter((set) => set.done ?? set.completed) : [],
          ) ?? [];
        if (!sets.length) return [];
        const max = Math.max(...sets.map((set) => set.weight_kg ?? set.weight ?? 0));
        return [
          {
            id: s.id,
            date: sessionDate(s),
            value: max || Math.max(...sets.map((set) => set.reps)),
            label: max
              ? max + " kg"
              : Math.max(...sets.map((set) => set.reps)) + (chosen === "Plank" ? " sn" : " tekrar"),
            detail: sets.length + " set",
          },
        ];
      }
      const distance = s.distance_km;
      if (!distance) return [];
      return [
        {
          id: s.id,
          date: sessionDate(s),
          value: distance,
          label:
            sport === "swimming"
              ? Math.round(distance * 1000) + " m"
              : distance.toLocaleString("tr-TR") + " km",
          detail: displayMetric(sport, s.duration_minutes, distance),
        },
      ];
    })
    .slice(0, 6);
  const best = Math.max(...records.map((r) => r.value));
  return (
    <section className="sport-card records">
      <header>
        <h2>
          <ChartNoAxesColumn />
          Performansım
        </h2>
      </header>
      <select aria-label="Performans sporu" value={sport} onChange={(e) => select(e.target.value)}>
        {available.map((s) => (
          <option key={s} value={s}>
            {sports[s]}
          </option>
        ))}
      </select>
      {strength && !!movements.length && (
        <select aria-label="İlerleme hareketi" value={chosen} onChange={(e) => setMove(e.target.value)}>
          {movements.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      )}
      <small>
        {records.length
          ? strength
            ? "Son kayıtlardaki en yüksek ağırlık veya tekrar"
            : "Son mesafeler ve " + (sport === "cycling" ? "hızlar" : "tempolar")
          : "Karşılaştırma için mesafeni veya tamamladığın setleri kaydet."}
      </small>
      {records.map((r) => (
        <div key={r.id}>
          <div className="stats-row">
            <small>
              {new Date(r.date + "T12:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}
            </small>
            <b>{r.label}</b>
            <small>{r.detail}</small>
          </div>
          {!strength && (
            <div className="motion-track">
              <div style={{ width: (100 * r.value) / best + "%" }} />
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
