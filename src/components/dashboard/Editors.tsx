import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search, X } from "lucide-react";
import { defaultMacros, meals, portion, type MealLog, type Profile } from "@/lib/diary";
import { type Change } from "@/lib/diary-store";
import { getGoalDetails, goalLabels } from "@/lib/calculations";
import { foldFoodQuery } from "@/lib/food-localization";

type Save = (action: Change, success: string) => void;

export function Dialog({
  title,
  error,
  busy,
  close,
  children,
}: {
  title: string;
  error: string;
  busy: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="editor"
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button disabled={busy} onClick={close} aria-label="Kapat" className="plain-icon">
            <X size={21} />
          </button>
        </header>
        <fieldset disabled={busy}>{children}</fieldset>
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}

export function MealEditor({
  meal,
  edit,
  foods,
  date,
  save,
}: {
  meal: string;
  edit?: MealLog;
  foods: MealLog[];
  date: string;
  save: Save;
}) {
  const [category, setCategory] = useState(meal);
  const [food, setFood] = useState(edit);
  const [amount, setAmount] = useState(String(edit?.serving_size ?? 100));
  const [query, setQuery] = useState("");
  const seen = new Set<string>();
  const recent = foods
    .filter((item) => {
      const name = foldFoodQuery(item.food_name);
      const key = name + ":" + item.serving_size + item.serving_unit;
      if (!name.includes(foldFoodQuery(query)) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);
  const qty = Number(amount);
  const valid = food && qty > 0 && qty <= 5000 && food.serving_size > 0;
  const values = valid ? portion(food, qty, category) : null;
  const params = new URLSearchParams({ date, meal: category, q: query.trim() });
  return (
    <>
      <label>
        Öğün
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          {meals.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {food ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!values) return;
            if (edit) save({ type: "edit", item: edit, food: values }, "Öğün güncellendi.");
            else save({ type: "add", food: values }, food.food_name + " eklendi.");
          }}
        >
          <div className="picked">
            <b>{food.food_name}</b>
            {!edit && (
              <button type="button" onClick={() => setFood(undefined)}>
                Değiştir
              </button>
            )}
          </div>
          <label>
            Miktar ({food.serving_unit === "piece" ? "adet" : food.serving_unit})
            <input
              className="field"
              type="number"
              min="0.1"
              max="5000"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <p>
            {values
              ? Math.round(values.calories) +
                " kcal · " +
                values.protein +
                " g protein · " +
                values.carbs +
                " g karbonhidrat · " +
                values.fat +
                " g yağ"
              : "Geçerli bir miktar gir."}
          </p>
          <button className="primary-btn" disabled={!values}>
            {edit ? "Değişikliği kaydet" : "Öğüne ekle"}
          </button>
        </form>
      ) : (
        <>
          <label className="recent-search">
            <Search size={17} />
            <input
              className="field"
              value={query}
              placeholder="Son besinlerde ara"
              aria-label="Son besinlerde ara"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <Link className="more-food" href={"/food/add?" + params}>
            Besin ara, barkod okut veya elle ekle <ArrowUpRight size={17} />
          </Link>
          <h3>Son 7 gündeki besinler</h3>
          <div className="recent">
            {recent.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setFood(item);
                  setAmount(String(item.serving_size));
                }}
              >
                <span>
                  {item.food_name}
                  <small>
                    {item.serving_size} {item.serving_unit === "piece" ? "adet" : item.serving_unit} ·{" "}
                    {Math.round(item.calories)} kcal
                  </small>
                </span>
                <Plus size={19} />
              </button>
            ))}
            {!recent.length && (
              <p>{query ? "Son kayıtlarda eşleşme yok." : "Bu dönemde kayıtlı besin yok."}</p>
            )}
          </div>
        </>
      )}
    </>
  );
}

export function GoalEditor({ profile, save }: { profile: Profile; save: Save }) {
  const [kcal, setKcal] = useState(String(profile.calorie_goal));
  const [manual, setManual] = useState(false);
  const [error, setError] = useState("");
  const fallback = defaultMacros(Number(kcal), profile.weight_kg ?? 72);
  const [grams, setGrams] = useState({
    protein: String(profile.protein_goal_g ?? fallback.protein),
    carbs: String(profile.carbs_goal_g ?? fallback.carbs),
    fat: String(profile.fat_goal_g ?? fallback.fat),
  });
  const energy = Number(grams.protein) * 4 + Number(grams.carbs) * 4 + Number(grams.fat) * 9;
  const info = getGoalDetails(profile.tdee ?? Number(kcal), Number(kcal));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (Math.abs(energy - Number(kcal)) > Math.max(100, Number(kcal) * 0.15)) {
          setError("Makroların toplam kalorisi hedeften çok uzak. Gramları kontrol et.");
          return;
        }
        save(
          {
            type: "goals",
            goals: {
              calorie_goal: Number(kcal),
              protein_goal_g: Number(grams.protein),
              carbs_goal_g: Number(grams.carbs),
              fat_goal_g: Number(grams.fat),
              goal_type: info.goalType,
              goal_percentage: info.percentage,
            },
          },
          "Hedefler güncellendi.",
        );
      }}
    >
      <label>
        Günlük kalori hedefi (kcal)
        <input
          type="number"
          min={1000}
          max={6000}
          required
          className="field"
          value={kcal}
          onChange={(e) => {
            const value = e.target.value;
            setKcal(value);
            if (!manual && Number(value) > 0) {
              const next = defaultMacros(Number(value), profile.weight_kg ?? 72);
              setGrams({
                protein: String(next.protein),
                carbs: String(next.carbs),
                fat: String(next.fat),
              });
            }
          }}
        />
      </label>
      <div className="goal-inputs">
        {(
          [
            ["protein", "Protein"],
            ["carbs", "Karbonhidrat"],
            ["fat", "Yağ"],
          ] as const
        ).map(([key, name]) => (
          <label key={key}>
            {name} (g)
            <input
              className="field"
              type="number"
              min={key === "carbs" ? 0 : 1}
              max={1000}
              required
              value={grams[key]}
              onChange={(e) => {
                setManual(true);
                setGrams({ ...grams, [key]: e.target.value });
              }}
            />
          </label>
        ))}
      </div>
      <p>Makrolardan gelen enerji · {energy.toLocaleString("tr-TR")} kcal</p>
      {profile.tdee && (
        <p>
          <b>{goalLabels[info.goalType]}</b> · Günlük enerji ihtiyacına göre %{info.percentage}
          <br />
          Tahmini ihtiyaç {profile.tdee} kcal · Bazal metabolizma {profile.bmr} kcal
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="primary-btn">Hedefleri kaydet</button>
    </form>
  );
}
