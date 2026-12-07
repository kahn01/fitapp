import { NextRequest, NextResponse } from "next/server";
import { nutrientInfo, nutrientToCanonical, type NutrientKey } from "@/lib/nutrients";

const FIELDS = "code,product_name,brands,image_front_small_url,nutriments,quantity,serving_size";
const SEARCH_FIELDS = FIELDS.split(",");
type OffProduct = Record<string, unknown>;
const nutrientFields: [NutrientKey, string][] = [
  ["vitamin_a","vitamin-a_100g"],["vitamin_c","vitamin-c_100g"],["vitamin_d","vitamin-d_100g"],
  ["vitamin_e","vitamin-e_100g"],["vitamin_b1","vitamin-b1_100g"],["vitamin_b2","vitamin-b2_100g"],
  ["vitamin_b6","vitamin-b6_100g"],["vitamin_b9","vitamin-b9_100g"],["vitamin_b12","vitamin-b12_100g"],
  ["calcium","calcium_100g"],["iron","iron_100g"],["magnesium","magnesium_100g"],
  ["potassium","potassium_100g"],["zinc","zinc_100g"],
];

function normalize(product: OffProduct) {
  const n = typeof product.nutriments === "object" && product.nutriments !== null
    ? product.nutriments as Record<string, unknown> : {};
  const number = (key: string) => {
    const value = Number(n[key]);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };
  const vitamins: Record<string, { value: number; unit: string }> = {};
  for (const [key, field] of nutrientFields) {
    const value = Number(n[field]);
    if (!Number.isFinite(value) || value <= 0) continue;
    const sourceUnit = String(n[field.replace("_100g","_unit")] ?? nutrientInfo[key].unit);
    vitamins[key] = { value: nutrientToCanonical(value,sourceUnit,nutrientInfo[key].unit), unit:nutrientInfo[key].unit };
  }
  return {
    code:String(product.code??""), name:String(product.product_name??"").trim(),
    brand:String(product.brands??"").trim(),
    image:typeof product.image_front_small_url==="string"?product.image_front_small_url:null,
    quantity:String(product.quantity??""), servingSize:String(product.serving_size??""),
    per100g:{
      calories:number("energy-kcal_100g")||number("energy-kcal_value"),
      protein:number("proteins_100g"), carbs:number("carbohydrates_100g"),
      fat:number("fat_100g"), fiber:number("fiber_100g"), sugar:number("sugars_100g"),
    },
    vitamins,
  };
}

function extractHits(payload: Record<string, unknown>): OffProduct[] {
  const hits = payload.hits;
  const list = Array.isArray(hits)
    ? hits
    : typeof hits === "object" && hits !== null && Array.isArray((hits as Record<string, unknown>).hits)
      ? (hits as Record<string, unknown>).hits as unknown[]
      : [];
  return list.map((hit) => {
    if (typeof hit !== "object" || hit === null) return null;
    const item = hit as Record<string, unknown>;
    const source = typeof item._source === "object" && item._source !== null
      ? item._source as Record<string, unknown>
      : typeof item.document === "object" && item.document !== null
        ? item.document as Record<string, unknown>
        : item;
    return source;
  }).filter((item): item is OffProduct => item !== null);
}

async function searchByText(q: string): Promise<OffProduct[]> {
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "FitApp/0.3 (https://fitapp-kahn01s-projects.vercel.app)",
  };

  // Search-a-licious is the current full-text search service.
  try {
    const response = await fetch("https://search.openfoodfacts.org/search", {
      method: "POST",
      headers,
      body: JSON.stringify({
        q,
        page: 1,
        page_size: 12,
        langs: ["tr", "en"],
        fields: SEARCH_FIELDS,
        boost_phrase: true,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const payload: unknown = await response.json();
      if (typeof payload === "object" && payload !== null) {
        const products = extractHits(payload as Record<string, unknown>)
          .filter((item) => Boolean(item.product_name) && Boolean(item.code));
        if (products.length > 0) return products;
        console.warn("[foods/search] Search-a-licious returned zero usable products; trying legacy search");
      } else {
        console.warn("[foods/search] Search-a-licious returned an invalid payload; trying legacy search");
      }
    } else {
      console.error("[foods/search] Search-a-licious HTTP", response.status);
    }
  } catch (error) {
    console.error("[foods/search] Search-a-licious failed", error);
  }

  // Keep the legacy endpoint as a temporary fallback while OFF completes its search migration.
  const legacyUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12&fields=${FIELDS}`;
  const fallback = await fetch(legacyUrl, {
    headers: { "User-Agent": headers["User-Agent"] },
    signal: AbortSignal.timeout(8000),
  });
  if (!fallback.ok) {
    console.error("[foods/search] Legacy Open Food Facts HTTP", fallback.status);
    throw new Error(`Open Food Facts search failed: HTTP ${fallback.status}`);
  }
  const payload: unknown = await fallback.json();
  if (typeof payload !== "object" || payload === null) return [];
  const raw = (payload as Record<string, unknown>).products;
  return Array.isArray(raw)
    ? raw.filter((item): item is OffProduct => typeof item === "object" && item !== null)
      .filter((item) => Boolean(item.product_name) && Boolean(item.code))
    : [];
}

export async function GET(request:NextRequest) {
  const q=(request.nextUrl.searchParams.get("q")??"").trim().slice(0,100);
  const barcode=(request.nextUrl.searchParams.get("barcode")??"").replace(/[^0-9]/g,"").slice(0,14);
  if(!q&&!barcode)return NextResponse.json({error:"Ürün adı veya barkod gir."},{status:400});

  try {
    if (barcode) {
      const url = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${FIELDS}`;
      const response = await fetch(url, {
        headers: { "User-Agent": "FitApp/0.2 (nutrition tracking app)" },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        console.error("[foods/search] Barcode lookup HTTP", response.status);
        return NextResponse.json({error:"Barkod veritabanı şu anda yanıt vermiyor."},{status:502});
      }
      const payload: unknown = await response.json();
      if (typeof payload !== "object" || payload === null) return NextResponse.json({products:[]});
      const data = payload as Record<string, unknown>;
      if (data.status !== 1 || typeof data.product !== "object" || data.product === null) {
        return NextResponse.json({products:[]});
      }
      return NextResponse.json({products:[normalize(data.product as OffProduct)]});
    }

    const raw = await searchByText(q);
    return NextResponse.json({
      products: raw.map(normalize),
      source: "openfoodfacts",
    }, { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    console.error("[foods/search] Request failed", error);
    return NextResponse.json({error:"Besin veritabanına şu anda ulaşılamıyor. Biraz sonra tekrar dene."},{status:502});
  }
}
