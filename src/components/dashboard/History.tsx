import Image from "next/image";
import { useState } from "react";
import { ChartColumn, ChevronDown, Copy, Pencil, Plus, Trash2, Utensils } from "lucide-react";
import { type MealLog, type dailySummary, meals } from "@/lib/diary";

type Day = ReturnType<typeof dailySummary>;
type MealProps = {
  day: Day;
  busy: boolean;
  add: (meal: string) => void;
  edit: (item: MealLog) => void;
  repeat: (item: MealLog) => void;
  remove: (item: MealLog) => void;
};
export function MealList({ day, busy, add, edit, repeat, remove }: MealProps) {
  return (
    <section className="panel meal-list">
      <header>
        <h2>
          <Utensils />
          Öğünler
        </h2>
        <span>{day.foods.length} besin</span>
      </header>
      {meals.map(({ key, label }) => {
        const rows = day.foods.filter((row) => row.meal_type === key);
        const total = Math.round(rows.reduce((sum, row) => sum + Number(row.calories), 0));
        return (
          <div className="meal-group" key={key}>
            <details>
              <summary
                onClick={(e) => {
                  if (!rows.length) {
                    e.preventDefault();
                    add(key);
                  }
                }}
              >
                <Image alt="" src={"/meals/" + key + ".jpg"} width={54} height={54} unoptimized />
                <span className="meal-heading">
                  <b>{label}</b>
                  <small>
                    {rows.length ? rows.map((row) => row.food_name).join(", ") : "Besin ekle"}
                  </small>
                </span>
                <span className="meal-kcal">
                  {total.toLocaleString("tr-TR")} <small>kcal</small>
                </span>
                <ChevronDown size={17} />
              </summary>
              {rows.map((item) => (
                <div key={item.id} className="food-line">
                  <div>
                    <b>{item.food_name}{item.estimate_metadata?" · tahmin":""}</b>
                    <small>
                      {item.serving_size} {item.serving_unit === "piece" ? "adet" : item.serving_unit} ·{" "}
                      {Math.round(item.calories)} kcal · {Math.round(item.protein)} g protein
                    </small>
                  </div>
                  {(
                    [
                      [Copy, "tekrar ekle", repeat],
                      [Pencil, "düzenle", edit],
                      [Trash2, "sil", remove],
                    ] as const
                  ).map(([Icon, action, fn]) => (
                    <button
                      key={action}
                      className="plain-icon"
                      disabled={busy}
                      aria-label={item.food_name + " " + action}
                      title={action}
                      onClick={() => fn(item)}
                    >
                      <Icon size={16} />
                    </button>
                  ))}
                </div>
              ))}
            </details>
            <button
              className="meal-plus"
              aria-label={label + " için besin ekle"}
              onClick={() => add(key)}
            >
              <Plus size={19} />
            </button>
          </div>
        );
      })}
    </section>
  );
}

const metrics = { calories: ["Kalori", "kcal"], protein: ["Protein", "g"], water: ["Su", "ml"] };
export function History({
  days,
  selected,
  select,
  goals,
}: {
  days: Day[];
  selected: string;
  select: (date: string) => void;
  goals: Record<keyof typeof metrics, number>;
}) {
  const [metric, setMetric] = useState<keyof typeof metrics>("calories");
  const goal = goals[metric];
  const unit = metrics[metric][1];
  const data = days.filter((day) => (metric === "water" ? day.water > 0 : day.foods.length > 0));
  const avg = data.length
    ? Math.round(data.reduce((sum, day) => sum + day[metric], 0) / data.length)
    : 0;
  const max = Math.max(goal, ...days.map((day) => day[metric]), 1);
  const step = metric === "protein" ? 25 : 500;
  const ceiling = Math.ceil(max / step) * step;
  return (
    <section className="panel weekly">
      <header>
        <h2>
          <ChartColumn />
          Son 7 gün
        </h2>
        <label>
          <select
            aria-label="Grafik verisi"
            value={metric}
            onChange={(e) => setMetric(e.target.value as typeof metric)}
          >
            {Object.entries(metrics).map(([key, [label]]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      </header>
      <div className="average">
        <strong>
          {avg.toLocaleString("tr-TR")} <small>{unit}</small>
        </strong>
        <span>
          {data.length === 7
            ? "Günlük ortalama"
            : data.length
              ? data.length + " kayıtlı günün ortalaması"
              : "Henüz kayıt yok"}
        </span>
      </div>
      <div className="chart">
        {[0, 0.5, 1].map((t) => (
          <div className="grid-line" key={t} style={{ bottom: t * 100 + "%" }}>
            <span>{Math.round(t * ceiling).toLocaleString("tr-TR")}</span>
          </div>
        ))}
        {goal > 0 && <div className="goal-line" style={{ bottom: (goal / ceiling) * 100 + "%" }} />}
        {days.map((day) => {
          const date = new Date(day.date + "T12:00:00");
          const title =
            date.toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) +
            " · " +
            day[metric].toLocaleString("tr-TR") +
            " " +
            unit;
          return (
            <button
              key={day.date}
              onClick={() => select(day.date)}
              aria-label={title}
              aria-pressed={day.date === selected}
            >
              <span className="bar" style={{ height: (day[metric] / ceiling) * 100 + "%" }} />
              <span className="day-label">{date.toLocaleDateString("tr-TR", { weekday: "short" })}</span>
              <span className="chart-tip">
                {day[metric].toLocaleString("tr-TR")} {unit}
              </span>
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span>
          <i />
          Seçili gün
        </span>
        {goal > 0 && (
          <span>
            <em />
            Hedef {goal.toLocaleString("tr-TR")} {unit}
          </span>
        )}
      </div>
    </section>
  );
}
