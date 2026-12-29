import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Info, Plus, Search, Trash2, X } from "lucide-react";
import { type DraftExercise, moves, newExercise, templates } from "@/lib/exercises";
import { foldFoodQuery } from "@/lib/food-localization";
import { type Session } from "@/lib/sports";
export function Strength({
  rows,
  change,
  history,
  title,
  setTitle,
  restUntil,
  rest,
  now,
}: {
  rows: DraftExercise[];
  change: (value: DraftExercise[]) => void;
  history: Session[];
  title: string;
  setTitle: (name: string) => void;
  restUntil: number;
  rest: (value: number) => void;
  now: number;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("Tümü");
  const [library, setLibrary] = useState(!rows.length);
  const [tip, setTip] = useState("");
  const [seconds, setSeconds] = useState(90);
  const [custom, setCustom] = useState("");
  function previous(name: string) {
    return history
      .flatMap((s) => s.exercises ?? [])
      .find((ex) => ex.name === name && ex.sets.some((set) => set.completed ?? set.done));
  }
  function add(name: string, muscle: string) {
    if (!name.trim()) return;
    change([...rows, newExercise(name.trim(), muscle, previous(name.trim()))]);
    setLibrary(false);
    setQuery("");
    setCustom("");
  }
  function update(i: number, sets: DraftExercise["sets"]) {
    change(rows.map((row, j) => (i === j ? { ...row, sets } : row)));
  }
  function move(i: number, offset: number) {
    const copy = [...rows];
    [copy[i], copy[i + offset]] = [copy[i + offset], copy[i]];
    change(copy);
  }
  const left = Math.max(0, Math.ceil((restUntil - now) / 1000));
  const count = rows.flatMap((r) => r.sets).filter((row) => row.done).length;
  return (
    <>
      <div className="duo">
        <label>
          Antrenman adı
          <input
            value={title}
            maxLength={90}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Fitness"
          />
        </label>
        <label>
          Set arası dinlenme
          <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
            {[0, 30, 60, 90, 120, 180].map((n) => (
              <option value={n} key={n}>
                {n ? n + " sn" : "Kapalı"}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!rows.length && (
        <div>
          <h3>Hazır programlar</h3>
          <div className="pills">
            {Object.entries(templates).map(([label, indices]) => (
              <button
                type="button"
                key={label}
                onClick={() => {
                  setTitle(label);
                  change(indices.map((i) => newExercise(moves[i][0], moves[i][1], previous(moves[i][0]))));
                  setLibrary(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <div className="set-bar">
          <b>
            {rows.length} hareket · {count} set bitti
          </b>
          {restUntil > 0 && (
            <button type="button" onClick={() => rest(0)}>
              {left ? "Dinlen · " + left + " sn" : "Hazırsın"} <X size={15} />
            </button>
          )}
        </div>
      )}
      {rows.map((row, i) => {
        const prev = previous(row.name)
          ?.sets.filter((s) => s.done ?? s.completed)
          .at(-1);
        const hint = moves.find((m) => m[0] === row.name)?.[2];
        return (
          <section key={i + row.name} className="move">
            <header>
              <div>
                <h3>{row.name}</h3>
                <small>
                  {row.muscle}
                  {prev
                    ? " · Son set " +
                      prev.reps +
                      (row.name === "Plank" ? " sn" : " tekrar") +
                      " · " +
                      (prev.weight_kg ?? prev.weight ?? 0) +
                      " kg"
                    : ""}
                </small>
              </div>
              <div className="row-tools">
                {hint && (
                  <button
                    type="button"
                    aria-label="Teknik ipucu"
                    onClick={() => setTip(tip === row.name ? "" : row.name)}
                  >
                    <Info size={16} />
                  </button>
                )}
                {i > 0 && (
                  <button type="button" aria-label="Yukarı taşı" onClick={() => move(i, -1)}>
                    <ChevronUp size={17} />
                  </button>
                )}
                {i < rows.length - 1 && (
                  <button type="button" aria-label="Aşağı taşı" onClick={() => move(i, 1)}>
                    <ChevronDown size={17} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={row.name + " hareketini kaldır"}
                  onClick={() => {
                    if (!row.sets.some((s) => s.done) || confirm("Tamamlanan setler de kaldırılsın mı?"))
                      change(rows.filter((_, j) => j !== i));
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </header>
            {tip === row.name && <p className="tip">{hint}</p>}
            <div className="set-row captions">
              <span>Set</span>
              <span>{row.name === "Plank" ? "Süre (sn)" : "Tekrar"}</span>
              <span>Ağırlık (kg)</span>
              <span>Bitti</span>
            </div>
            {row.sets.map((set, j) => {
              const patch = (values: Partial<typeof set>) =>
                update(
                  i,
                  row.sets.map((s, k) => (j === k ? { ...s, ...values } : s)),
                );
              return (
                <div key={j} className={"set-row" + (set.done ? " done" : "")}>
                  <b>{j + 1}</b>
                  <input
                    aria-label={row.name + " set " + (j + 1) + " tekrar"}
                    inputMode="numeric"
                    value={set.reps}
                    onChange={(e) => patch({ reps: e.target.value })}
                  />
                  <input
                    aria-label={row.name + " set " + (j + 1) + " kg"}
                    inputMode="decimal"
                    placeholder="0"
                    value={set.weight}
                    onChange={(e) => patch({ weight: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label={row.name + " set " + (j + 1) + " tamamlandı"}
                    aria-pressed={set.done}
                    onClick={() => {
                      patch({ done: !set.done });
                      rest(!set.done && seconds ? Date.now() + seconds * 1000 : 0);
                    }}
                  >
                    <Check size={18} />
                  </button>
                  {row.sets.length > 1 && (
                    <button
                      type="button"
                      aria-label="Seti kaldır"
                      onClick={() =>
                        update(
                          i,
                          row.sets.filter((_, k) => j !== k),
                        )
                      }
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              className="text-action"
              onClick={() => update(i, [...row.sets, { ...row.sets.at(-1)!, done: false }])}
            >
              <Plus size={15} /> Set ekle
            </button>
          </section>
        );
      })}
      <button type="button" className="soft" onClick={() => setLibrary(!library)}>
        {library ? <X size={16} /> : <Plus size={16} />}
        {library ? "Kütüphaneyi kapat" : "Hareket ekle"}
      </button>
      {library && (
        <div className="library">
          <label>
            <span className="inline-label">
              <Search size={15} /> Hareket ara
            </span>
            <input
              placeholder="Squat, göğüs, bacak…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="pills">
            {["Tümü", ...new Set(moves.map((m) => m[1]))].map((g) => (
              <button type="button" key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
          <div className="move-options">
            {moves
              .filter(
                (m) =>
                  (group === "Tümü" || group === m[1]) &&
                  foldFoodQuery(m[0] + " " + m[1]).includes(foldFoodQuery(query)),
              )
              .map(([name, muscle]) => (
                <button key={name} type="button" onClick={() => add(name, muscle)}>
                  <b>{name}</b>
                  <small>{muscle}</small>
                  <Plus size={16} />
                </button>
              ))}
          </div>
          <div className="custom-move">
            <input
              aria-label="Özel hareket adı"
              maxLength={64}
              placeholder="Kendi hareketini yaz"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button
              type="button"
              className="soft"
              disabled={!custom.trim()}
              onClick={() => add(custom, group === "Tümü" ? "Özel" : group)}
            >
              Ekle
            </button>
          </div>
        </div>
      )}
    </>
  );
}
