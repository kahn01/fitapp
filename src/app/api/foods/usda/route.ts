import { NextRequest, NextResponse } from "next/server";
import { expandFoodQueries, getTurkishFoodLabel } from "@/lib/food-localization";

const nutrientMap: Record<string, { key: string; unit: string }> = {
  "1106": { key: "vitamin_a", unit: "µg" }, "1162": { key: "vitamin_c", unit: "mg" },
  "1114": { key: "vitamin_d", unit: "µg" }, "1109": { key: "vitamin_e", unit: "mg" },
  "1165": { key: "vitamin_b1", unit: "mg" }, "1166": { key: "vitamin_b2", unit: "mg" },
  "1175": { key: "vitamin_b6", unit: "mg" }, "1177": { key: "vitamin_b9", unit: "µg" },
  "1178": { key: "vitamin_b12", unit: "µg" }, "1087": { key: "calcium", unit: "mg" },
  "1089": { key: "iron", unit: "mg" }, "1090": { key: "magnesium", unit: "mg" },
  "1092": { key: "potassium", unit: "mg" }, "1095": { key: "zinc", unit: "mg" },
};

type FoodNutrient = { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string };
type USDAFood = {
  fdcId: number; description?: string; brandOwner?: string; dataType?: string;
  foodNutrients?: FoodNutrient[]; servingSize?: number; servingSizeUnit?: string;
};

function normalize(food: USDAFood, query: string) {
  const nutrients = food.foodNutrients ?? [];
  const find = (id: string) => {
    const n = nutrients.find(item => String(item.nutrientId ?? item.nutrientNumber ?? "") === id);
    const value = n?.value;
    return typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;
  };
  const vitamins: Record<string, { value: number; unit: string }> = {};
  for (const [id, info] of Object.entries(nutrientMap)) {
    const value = find(id);
    if (value!==null&&value>0) vitamins[info.key] = { value, unit: info.unit };
  }
  const originalName = String(food.description ?? "").trim();
  return {
    code: String(food.fdcId),
    name: getTurkishFoodLabel(query, originalName),
    originalName,
    brand: String(food.brandOwner ?? "").trim(),
    source: "usda",
    nutritionComplete:[find("1008"),find("1003"),find("1005"),find("1004")].every(v=>v!==null),
    dataType: String(food.dataType ?? ""),
    servingSize: food.servingSize ?? null,
    servingUnit: food.servingSizeUnit ?? null,
    per100g: {
      calories: find("1008"), protein: find("1003"), carbs: find("1005"),
      fat: find("1004"), fiber: find("1079"), sugar: find("2000") ?? find("1063"),
    },
    vitamins,
  };
}

async function searchUSDA(query: string, apiKey: string): Promise<USDAFood[]> {
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("query", query);
  url.searchParams.set("pageSize", "12");
  url.searchParams.set("dataType", "Foundation,SR Legacy,Survey (FNDDS)");
  url.searchParams.set("api_key", apiKey);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(response.status === 429 || response.status === 403
      ? "USDA arama kotası doldu. Bir süre sonra tekrar dene veya USDA_API_KEY tanımla."
      : "USDA besin veritabanı şu anda yanıt vermiyor.");
  }
  const data = await response.json() as { foods?: USDAFood[] };
  return (data.foods ?? []).filter(food => food.fdcId && food.description);
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ error: "En az iki karakter gir." }, { status: 400 });

  const apiKey = process.env.USDA_API_KEY || "DEMO_KEY";
  try {
    const queries = expandFoodQueries(q);
    const results = await Promise.allSettled(queries.slice(0, 3).map(query => searchUSDA(query, apiKey)));
    const failed = results.every(result => result.status === "rejected");
    if (failed) {
      const reason = results[0].status === "rejected" ? results[0].reason : null;
      throw reason instanceof Error ? reason : new Error("USDA araması başarısız.");
    }
    const seen = new Set<number>();
    const foods = results.flatMap(result => result.status === "fulfilled" ? result.value : [])
      .filter(food => !seen.has(food.fdcId) && Boolean(seen.add(food.fdcId)))
      .slice(0, 18)
      .map(food => normalize(food, q));
    return NextResponse.json({ products: foods });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "USDA araması zaman aşımına uğradı. Tekrar dene.",
    }, { status: 502 });
  }
}
