import { NextRequest, NextResponse } from "next/server";

const FIELDS = "code,product_name,brands,image_front_small_url,nutriments,quantity,serving_size";

function normalize(product: any) {
  const n = product?.nutriments ?? {};
  const number = (key: string) => {
    const value = Number(n[key]);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };
  return {
    code: String(product?.code ?? ""),
    name: String(product?.product_name ?? "").trim(),
    brand: String(product?.brands ?? "").trim(),
    image: typeof product?.image_front_small_url === "string" ? product.image_front_small_url : null,
    quantity: String(product?.quantity ?? ""),
    servingSize: String(product?.serving_size ?? ""),
    per100g: {
      calories: number("energy-kcal_100g") || number("energy-kcal_value"),
      protein: number("proteins_100g"),
      carbs: number("carbohydrates_100g"),
      fat: number("fat_100g"),
      fiber: number("fiber_100g"),
      sugar: number("sugars_100g"),
    },
    vitamins: Object.fromEntries([
      ["vitamin_a", "vitamin-a_100g"], ["vitamin_c", "vitamin-c_100g"],
      ["vitamin_d", "vitamin-d_100g"], ["vitamin_e", "vitamin-e_100g"],
      ["vitamin_b1", "vitamin-b1_100g"], ["vitamin_b2", "vitamin-b2_100g"],
      ["vitamin_b6", "vitamin-b6_100g"], ["vitamin_b9", "vitamin-b9_100g"],
      ["vitamin_b12", "vitamin-b12_100g"], ["calcium", "calcium_100g"],
      ["iron", "iron_100g"], ["magnesium", "magnesium_100g"],
      ["potassium", "potassium_100g"], ["zinc", "zinc_100g"],
    ].flatMap(([name, key]) => {
      const value = Number(n[key]);
      return Number.isFinite(value) && value > 0 ? [[name, { value, unit: String(n[key.replace("_100g", "_unit")] ?? "g") }]] : [];
    })),
  };
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  const barcode = (request.nextUrl.searchParams.get("barcode") ?? "").replace(/\D/g, "").slice(0, 14);
  if (!q && !barcode) return NextResponse.json({ error: "Ürün adı veya barkod gir." }, { status: 400 });

  const base = "https://world.openfoodfacts.org";
  const url = barcode
    ? `${base}/api/v2/product/${barcode}.json?fields=${FIELDS}`
    : `${base}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12&fields=${FIELDS}`;

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "FitApp/0.1 (nutrition tracking app)" },
      next: { revalidate: barcode ? 3600 : 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return NextResponse.json({ error: "Besin veritabanı şu anda yanıt vermiyor." }, { status: 502 });
    const data = await response.json();
    if (barcode) {
      if (data.status !== 1 || !data.product) return NextResponse.json({ products: [] });
      return NextResponse.json({ products: [normalize(data.product)] });
    }
    const products = (Array.isArray(data.products) ? data.products : [])
      .filter((p: any) => p?.product_name && p?.code)
      .map(normalize);
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "Ürün araması zaman aşımına uğradı. Tekrar dene." }, { status: 504 });
  }
}
