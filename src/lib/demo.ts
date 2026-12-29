import { type Diary, type Food, meals, weekEnding } from "./diary";
import { toLocalDate } from "./dates";

const storageKey = "fitapp:demo:1";

export function exampleDiary(today: string): Diary {
  const profile = {
    full_name: "Deniz Kaya",
    calorie_goal: 2200,
    tdee: 2200,
    bmr: 1530,
    weight_kg: 70,
    protein_goal_g: 130,
    carbs_goal_g: 260,
    fat_goal_g: 70,
  };
  const foods: Diary["foods"] = [];
  const water: Diary["water"] = [];
  const menu: [string, number, number, number, number, number][] = [
    ["Avokadolu yumurtalı tost", 210, 420, 21, 39, 20],
    ["Izgara tavuklu salata", 360, 545, 48, 50, 17],
    ["Somon ve sebze", 280, 410, 32, 39, 14],
    ["Çilekli yoğurt", 180, 165, 9, 25, 3],
  ];
  weekEnding(today).forEach((logged_at, day) => {
    const factor = [1.18, 1.38, 1.07, 1.51, 1.21, 1.32, 1][day];
    menu.forEach(([food_name, g, kcal, p, c, f], index) => {
      const scaled = (n: number) => Math.round(n * factor);
      const food: Food = {
        meal_type: meals[index].key,
        food_name,
        serving_size: scaled(g),
        serving_unit: "g",
        calories: scaled(kcal),
        protein: scaled(p),
        carbs: scaled(c),
        fat: scaled(f),
        fiber: null,
        sugar: null,
        vitamins: {},
        source: "custom",
        external_id: null,
        barcode: null,
        image_url: null,
        brand: null,
      };
      foods.unshift({
        ...food,
        id: logged_at + index,
        logged_at,
        created_at: logged_at + "T" + ["08", "13", "19", "16"][index] + ":30:00",
      });
    });
    for (let i = 0; i < [6, 9, 5, 8, 6, 7, 5][day]; i++) {
      water.unshift({
        id: logged_at + "w" + i,
        logged_at,
        amount_ml: 250,
        created_at: logged_at + "T" + String(8 + i).padStart(2, "0") + ":00:00",
      });
    }
  });
  return { profile, foods, water };
}

// No account data is written here. The sandbox lasts only for this browser tab.
export function readDemo(): Diary {
  const stored = sessionStorage.getItem(storageKey);
  if (stored) return JSON.parse(stored);
  const diary = exampleDiary(toLocalDate(new Date()));
  saveDemo(diary);
  return diary;
}

export function saveDemo(diary: Diary) {
  sessionStorage.setItem(storageKey, JSON.stringify(diary));
}

export function resetDemo() {
  sessionStorage.removeItem(storageKey);
  sessionStorage.removeItem("fitapp:demo:training");
  sessionStorage.removeItem("fitapp:demo:sports:1");
  sessionStorage.removeItem("fitapp:workout:demo");
}
