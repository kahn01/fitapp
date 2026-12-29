import type { GoalType } from "./calculations";
import { shiftDate } from "./dates";
import type { EstimateMetadata } from "./estimates";
import type { NutrientValue } from "./nutrients";

export const meals = [
  { key: "breakfast", label: "Kahvaltı" },
  { key: "lunch", label: "Öğle yemeği" },
  { key: "dinner", label: "Akşam yemeği" },
  { key: "snack", label: "Ara öğün" },
] as const;

export type Macros = { calories: number; protein: number; carbs: number; fat: number };
export type Goals = {
  calorie_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fat_goal_g: number;
  goal_type: GoalType;
  goal_percentage: number;
};
export type Profile = Partial<{ [K in keyof Goals]: Goals[K] | null }> & {
  full_name?: string | null;
  weight_kg?: number | null;
  tdee?: number | null;
  bmr?: number | null;
};
export type Food = Macros & {
  food_name: string;
  meal_type: string;
  serving_size: number;
  serving_unit: string;
  fiber: number | null;
  sugar: number | null;
  vitamins: Record<string, NutrientValue>;
  source: string;
  external_id: string | null;
  brand: string | null;
  barcode: string | null;
  image_url: string | null;
  estimate_metadata?: EstimateMetadata | null;
};
type RecordInfo = { id: string; logged_at: string; created_at: string };
export type MealLog = Food & RecordInfo;
export type WaterLog = RecordInfo & { amount_ml: number };
export type Diary = { profile: Profile; foods: MealLog[]; water: WaterLog[] };

export function weekEnding(date: string) {
  return Array.from({ length: 7 }, (_, index) => shiftDate(date, index - 6));
}

export function dailySummary(diary: Diary, date: string) {
  const foods = diary.foods.filter((item) => item.logged_at === date);
  const drinks = diary.water.filter((item) => item.logged_at === date);
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const key of Object.keys(totals) as (keyof Macros)[]) {
    totals[key] = Math.round(foods.reduce((sum, item) => sum + Number(item[key]), 0));
  }
  const water = drinks.reduce((sum, item) => sum + Number(item.amount_ml), 0);
  return { date, foods, lastDrink: drinks[0], ...totals, water };
}

export function defaultMacros(kcal: number, weight = 72) {
  const protein = Math.round(weight * 1.6);
  const fat = Math.round((kcal * 0.25) / 9);
  return { protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
}

export function scaleVitamins(vitamins: Food["vitamins"], factor: number) {
  return Object.fromEntries(
    Object.entries(vitamins ?? {}).map(([key, n]) => [
      key,
      { ...n, value: Math.round(n.value * factor * 1000) / 1000 },
    ]),
  );
}

export function portion(item: Food, amount: number, meal: string): Food {
  if (!Number.isFinite(amount) || amount <= 0 || amount > 5000 || !(item.serving_size > 0))
    throw new Error("Porsiyon miktarını kontrol et.");
  const factor = amount / item.serving_size;
  const scale = (n: number) => (factor === 1 ? n : Math.round(n * factor * 10) / 10);
  return {
    food_name: item.food_name,
    meal_type: meal,
    serving_size: amount,
    serving_unit: item.serving_unit,
    calories: scale(item.calories),
    protein: scale(item.protein),
    carbs: scale(item.carbs),
    fat: scale(item.fat),
    fiber: item.fiber == null ? null : scale(item.fiber),
    sugar: item.sugar == null ? null : scale(item.sugar),
    vitamins: factor === 1 ? item.vitamins : scaleVitamins(item.vitamins, factor),
    source: item.source,
    barcode: item.barcode,
    external_id: item.external_id,
    brand: item.brand,
    image_url: item.image_url,
    estimate_metadata: item.estimate_metadata ? {...item.estimate_metadata,grams:item.estimate_metadata.grams*factor} : null,
  };
}

export function readMealType() {
  const meal = new URLSearchParams(window.location.search).get("meal");
  return meals.find((item) => item.key === meal)?.key ?? "breakfast";
}
