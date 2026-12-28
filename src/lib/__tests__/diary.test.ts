import { afterEach, describe, expect, it, vi } from "vitest";
import { dailySummary, portion, weekEnding } from "../diary";
import { exampleDiary, readDemo, resetDemo } from "../demo";
import { loadDiary, updateDiary } from "../diary-store";
import { toLocalDate } from "../dates";
import { createClient } from "../supabase/client";

vi.mock("../supabase/client", () => ({ createClient: vi.fn(() => null) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("nutrition diary", () => {
  const date = "2026-01-02";
  const example = exampleDiary(date);
  const original = example.foods[0];

  it("uses a local seven-day window across New Year", () => {
    expect(weekEnding(date)).toEqual([
      "2025-12-27",
      "2025-12-28",
      "2025-12-29",
      "2025-12-30",
      "2025-12-31",
      "2026-01-01",
      date,
    ]);
    expect(dailySummary(example, "2025-12-26")).toMatchObject({ calories: 0, water: 0, foods: [] });
  });

  it("sums all items before rounding, even with more than 30 entries", () => {
    const foods = Array.from({ length: 36 }, (_, i) => ({
      ...original,
      id: String(i),
      calories: 10.4,
      protein: 1.4,
    }));
    expect(dailySummary({ ...example, foods }, date)).toMatchObject({ calories: 374, protein: 50 });
  });

  it("scales a portion including vitamins without copying database identity or losing unknowns", () => {
    const food = {
      ...original,
      serving_size: 100,
      calories: 123,
      protein: 2.2,
      fiber: null,
      sugar: 2,
      barcode: "1234",
      vitamins: { iron: { value: 2.543, unit: "mg" } },
    };
    const edited = portion(food, 150, "lunch");
    expect(edited).toMatchObject({
      meal_type: "lunch",
      serving_size: 150,
      calories: 184.5,
      protein: 3.3,
      fiber: null,
      sugar: 3,
      barcode: "1234",
      vitamins: { iron: { value: 3.815, unit: "mg" } },
    });
    expect(edited).not.toHaveProperty("id");
    expect(edited).not.toHaveProperty("logged_at");
    expect(food.vitamins.iron.value).toBe(2.543);
    expect(() => portion(food, NaN, "lunch")).toThrow();
    expect(() => portion({ ...food, serving_size: 0 }, 1, "lunch")).toThrow();
  });

  it("repeats a saved portion without rounding the stored values", () => {
    const food = { ...original, calories: 120.456, vitamins: { iron: { value: 1.23456, unit: "mg" } } };
    expect(portion(food, food.serving_size, food.meal_type)).toMatchObject({
      calories: food.calories,
      vitamins: food.vitamins,
    });
  });

  it("preserves exact millilitres and undoes the latest entry on the selected day only", async () => {
    const storage = new Map();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => storage.get(k),
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    });
    const today = toLocalDate(new Date());
    const yesterday = weekEnding(today)[5];
    const diary = readDemo();
    const next = await updateDiary(diary, null, yesterday, { type: "drink", ml: 375 });
    const updated = dailySummary(next, yesterday);
    expect(updated.water).toBe(2125);
    expect(dailySummary(readDemo(), today).water).toBe(1250);
    const result = await updateDiary(next, null, yesterday, { type: "undo", id: updated.lastDrink.id });
    expect(dailySummary(result, yesterday).water).toBe(1750);
    expect(dailySummary(diary, yesterday).water).toBe(1750);
    resetDemo();
    expect(storage.size).toBe(0);
  });

  it("never falls back to the demo after a failed account read", async () => {
    const backend = {
      auth: { getUser: async () => ({ data: { user: null }, error: new Error("offline") }) },
    };
    vi.mocked(createClient).mockReturnValueOnce(backend as unknown as ReturnType<typeof createClient>);
    await expect(loadDiary(date, date)).rejects.toThrow("offline");
    await expect(updateDiary(example, "some-user", date, { type: "drink", ml: 250 })).rejects.toThrow(
      "Oturum",
    );
  });
});
