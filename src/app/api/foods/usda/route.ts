import { NextRequest, NextResponse } from "next/server";

const nutrientMap: Record<string, { key: string; unit: string }> = {
  "1106": { key: "vitamin_a", unit: "µg" },
  "1162": { key: "vitamin_c", unit: "mg" },
  "1114": { key: "vitamin_d", unit: "µg" },
  "1109": { key: "vitamin_e", unit: "mg" },
  "1165": { key: "vitamin_b1", unit: "mg" },
  "1166": { key: "vitamin_b2", unit: "mg" },
  "1175": { key: "vitamin_b6", unit: "mg" },
  "1177": { key: "vitamin_b9", unit: "µg" },
  "1178": { key: "vitamin_b12", unit: "µg" },
  "1087": { key: "calcium", unit: "mg" },
  "1089": { key: "iron", unit: "mg" },
  "1090": { key: "magnesium", unit: "mg" },
  "1092": { key: "potassium", unit: "mg" },
  "1095": { key: "zinc", unit: "mg" },
};

type FoodNutrient = { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string };
type USDAFood = {
  fdcId: number; description?: string; brandOwner?: string; dataType?: string;
  foodNutrients?: FoodNutrient[]; servingSize?: number; servingSizeUnit?: string;
};

function normalize(food: USDAFood) {
  const nutrients = food.foodNutrients ?? [];
  const find = (id: string) => {
    const n = nutrients.find(item => String(item.nutrientId ?? item.nutrientNumber ?? "") === id);
    const value = Number(n?.value ?? 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  };
  const vitamins: Record<string, { value: number; unit: string }> = {};
  for (const [id, info] of Object.entries(nutrientMap)) {
    const value = find(id);
    if (value > 0) vitamins[info.key] = { value, unit: info.unit };
  }
  return {
    code: String(food.fdcId),
    name: String(food.description ?? "").trim(),
    brand: String(food.brandOwner ?? "").trim(),
    source: "usda",
    dataType: String(food.dataType ?? ""),
    servingSize: food.servingSize ?? null,
    servingUnit: food.servingSizeUnit ?? null,
    per100g: {
      calories: find("1008"),
      protein: find("1003"),
      carbs: find("1005"),
      fat: find("1004"),
      fiber: find("1079"),
      sugar: find("2000") || find("1063"),
    },
    vitamins,
  };
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ error: "En az iki karakter gir." }, { status: 400 });
  const apiKey = process.env.USDA_API_KEY || "DEMO_KEY";
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("query", q);
  url.searchParams.set("pageSize", "12");
  url.searchParams.set("dataType", "Foundation,SR Legacy,Survey (FNDDS)");
  url.searchParams.set("api_key", apiKey);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return NextResponse.json({
        error: response.status === 429 || response.status === 403
          ? "USDA arama kotası doldu. Bir süre sonra tekrar dene veya USDA_API_KEY tanımla."
          : "USDA besin veritabanı şu anda yanıt vermiyor."
      }, { status: response.status === 429 ? 429 : 502 });
    }
    const data = await response.json() as { foods?: USDAFood[] };
    const products = (data.foods ?? []).filter(food => food.fdcId && food.description).map(normalize);
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "USDA araması zaman aşımına uğradı. Tekrar dene." }, { status: 504 });
  }
}
