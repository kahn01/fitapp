import { ChartPie, Droplet, Flame, Pencil, Plus, Target, Undo2 } from "lucide-react";
import { CalorieRing } from "../CalorieRing";
import Link from "next/link";
import { type Profile, type dailySummary } from "@/lib/diary";

type Day = ReturnType<typeof dailySummary>;
const macros = [
  { label: "Protein", key: "protein", goal: "protein_goal_g", color: "#bca2ff" },
  { label: "Karbonhidrat", key: "carbs", goal: "carbs_goal_g", color: "#ffb261" },
  { label: "Yağ", key: "fat", goal: "fat_goal_g", color: "#62dcca" },
] as const;

export function Nutrition({ day, profile, edit }: { day: Day; profile: Profile; edit: () => void }) {
  const goal = profile.calorie_goal;
  return (
    <>
      <section className="panel energy">
        <header>
          <h2>
            <Flame />
            Günlük kalori
          </h2>
          {goal ? (
            <button
              className="plain-icon"
              onClick={edit}
              aria-label="Hedefleri düzenle"
              title="Hedefleri düzenle"
            >
              <Pencil size={17} />
            </button>
          ) : null}
        </header>
        <div className="energy-body">
          {goal ? <CalorieRing consumed={day.calories} target={goal} /> : null}
          <div className="energy-stats">
            <div>
              <span>
                <i />
                Alınan
              </span>
              <strong>
                {day.calories.toLocaleString("tr-TR")} <small>kcal</small>
              </strong>
            </div>
            {goal ? (
              <div>
                <span>
                  <Target size={15} />
                  Hedef
                </span>
                <strong>
                  {goal.toLocaleString("tr-TR")} <small>kcal</small>
                </strong>
              </div>
            ) : (
              <Link className="primary-btn" href="/profile">
                Hedef belirle
              </Link>
            )}
          </div>
        </div>
      </section>
      <section className="panel macros">
        <header>
          <h2>
            <ChartPie />
            Makro dengesi
          </h2>
        </header>
        <div className="macro-list">
          {macros.map(({ label, key, goal, color }) => {
            const target = profile[goal];
            const progress = target ? Math.min(100, (day[key] * 100) / target) : 0;
            return (
              <div key={key}>
                <div className="macro-label">
                  <span>
                    <i style={{ background: color }} />
                    {label}
                  </span>
                  <span>
                    <b>{day[key]}</b>
                    {target != null ? " / " + target : ""} g
                  </span>
                </div>
                <div className="macro-track">
                  <div style={{ width: progress + "%", background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

export function Water({
  day,
  busy,
  add,
  undo,
}: {
  day: Day;
  busy: boolean;
  add: (ml: number) => void;
  undo: () => void;
}) {
  const ratio = day.water / 2000;
  const last = day.lastDrink;
  return (
    <section className="panel water">
      <header>
        <h2>
          <Droplet />
          Su takibi
        </h2>
        <button
          className="plain-icon"
          disabled={!last || busy}
          onClick={undo}
          aria-label="Son su kaydını geri al"
          title={last ? last.amount_ml + " ml geri al" : "Su kaydı yok"}
        >
          <Undo2 size={19} />
        </button>
      </header>
      <div className="water-amount">
        <strong>
          {day.water.toLocaleString("tr-TR")} <span>/ 2.000 ml</span>
        </strong>
        <b>%{Math.round(100 * ratio)}</b>
      </div>
      <svg
        className="waves"
        viewBox="0 0 360 160"
        aria-hidden="true"
        preserveAspectRatio="none"
        style={{
          transform: "translateY(" + (ratio ? 54 * Math.pow(1 - Math.min(1, ratio), 2) : 105) + "%)",
        }}
      >
        <defs>
          <linearGradient id="water-level" x2="0" y2="1">
            <stop stopColor="#338aea" stopOpacity=".5" />
            <stop offset="1" stopColor="#14395b" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <path fill="#1c5e94" opacity=".41" d="M0 27 Q69 -2 170 24 T360 14 V180H0Z" />
        <path fill="#348fc9" opacity=".36" d="M0 34 C98 68 226 -19 360 25 V180H0Z" />
        <path
          fill="url(#water-level)"
          stroke="#64c6ff"
          strokeOpacity=".7"
          d="M-1 26 C125 -14 213 76 361 18 V198H-1Z"
        />
        {[
          [24, 53, 3],
          [73, 34, 2],
          [188, 54, 3],
          [236, 30, 2],
          [331, 48, 4],
          [306, 34, 1.5],
          [135, 52, 1.5],
        ].map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} fill="#8ad2ff" opacity=".39" />
        ))}
      </svg>
      <div className="drink-actions">
        {[250, 500].map((ml) => (
          <button key={ml} disabled={busy} onClick={() => add(ml)}>
            <Plus size={16} />
            {ml} ml
          </button>
        ))}
      </div>
    </section>
  );
}
