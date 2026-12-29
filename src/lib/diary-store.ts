import { createClient } from "./supabase/client";
import { readDemo, saveDemo } from "./demo";
import { type Diary, type Food, type Goals, type MealLog, type WaterLog } from "./diary";

const foodFields =
  "id,logged_at,created_at,meal_type,food_name,serving_size,serving_unit,calories,protein,carbs,fat,fiber,sugar,vitamins,source,external_id,barcode,brand,image_url,estimate_metadata";
const waterFields = "id,logged_at,created_at,amount_ml";

export async function loadDiary(start: string, end: string) {
  const sb = createClient();
  if (!sb) return { userId: null, diary: readDemo() };
  const { data, error } = await sb.auth.getUser();
  if (!data.user) {
    if (error && error.name !== "AuthSessionMissingError") throw error;
    return null;
  }
  const userId = data.user.id;
  const [profile, foods, water] = await Promise.all([
    sb
      .from("profiles")
      .select(
        "full_name,calorie_goal,tdee,bmr,goal_type,weight_kg,protein_goal_g,carbs_goal_g,fat_goal_g",
      )
      .eq("id", userId)
      .maybeSingle(),
    sb
      .from("food_logs")
      .select(foodFields)
      .eq("user_id", userId)
      .gte("logged_at", start)
      .lte("logged_at", end)
      .order("created_at", { ascending: false }),
    sb
      .from("water_logs")
      .select(waterFields)
      .eq("user_id", userId)
      .gte("logged_at", start)
      .lte("logged_at", end)
      .order("created_at", { ascending: false }),
  ]);
  if (profile.error || foods.error || water.error) throw new Error("Günlük yüklenemedi.");
  return {
    userId,
    diary: { profile: profile.data ?? {}, foods: foods.data, water: water.data } as Diary,
  };
}

export type Change =
  | { type: "add"; food: Food }
  | { type: "edit"; item: MealLog; food: Food }
  | { type: "delete"; id: string }
  | { type: "drink"; ml: number }
  | { type: "undo"; id: string }
  | { type: "goals"; goals: Goals };

export async function updateDiary(
  diary: Diary,
  userId: string | null,
  date: string,
  change: Change,
): Promise<Diary> {
  const sb = createClient();
  if (!!sb !== !!userId) throw new Error("Oturum değişti.");
  const next = { ...diary };
  const owner = { user_id: userId, logged_at: date };
  const localRow = () => ({
    id: crypto.randomUUID(),
    logged_at: date,
    created_at: new Date().toISOString(),
  });
  switch (change.type) {
    case "add": {
      const row = sb
        ? ((
            await sb
              .from("food_logs")
              .insert({ ...change.food, ...owner })
              .select(foodFields)
              .single()
              .throwOnError()
          ).data as MealLog)
        : { ...change.food, ...localRow() };
      next.foods = [row, ...diary.foods];
      break;
    }
    case "edit": {
      const { item, food } = change;
      const row = sb
        ? ((
            await sb
              .from("food_logs")
              .update(food)
              .match({ ...owner, id: item.id, serving_size: item.serving_size })
              .select(foodFields)
              .single()
              .throwOnError()
          ).data as MealLog)
        : { ...item, ...food };
      next.foods = diary.foods.map((entry) => (entry.id === item.id ? row : entry));
      break;
    }
    case "delete": {
      if (sb)
        await sb
          .from("food_logs")
          .delete()
          .match({ ...owner, id: change.id })
          .select("id")
          .single()
          .throwOnError();
      next.foods = diary.foods.filter((item) => item.id !== change.id);
      break;
    }
    case "drink": {
      const amount_ml = change.ml;
      const row = sb
        ? ((
            await sb
              .from("water_logs")
              .insert({ ...owner, amount_ml })
              .select(waterFields)
              .single()
              .throwOnError()
          ).data as WaterLog)
        : { ...localRow(), amount_ml };
      next.water = [row, ...diary.water];
      break;
    }
    case "undo": {
      if (sb)
        await sb
          .from("water_logs")
          .delete()
          .match({ ...owner, id: change.id })
          .select("id")
          .single()
          .throwOnError();
      next.water = diary.water.filter((entry) => entry.id !== change.id);
      break;
    }
    case "goals": {
      if (sb)
        await sb
          .from("profiles")
          .update({ ...change.goals, updated_at: new Date().toISOString() })
          .eq("id", userId)
          .select("id")
          .single()
          .throwOnError();
      next.profile = { ...diary.profile, ...change.goals };
      break;
    }
  }
  if (!sb) saveDemo(next);
  return next;
}

export async function addFood(food: Food, userId: string | null, date: string) {
  const sb = createClient();
  if (sb) {
    if (!userId) throw new Error("Oturum bulunamadı.");
    await sb
      .from("food_logs")
      .insert({ ...food, user_id: userId, logged_at: date })
      .throwOnError();
  } else {
    await updateDiary(readDemo(), null, date, { type: "add", food });
  }
}
