import { NextRequest, NextResponse } from "next/server";
import { nutrientInfo, nutrientToCanonical, type NutrientKey } from "@/lib/nutrients";

const FIELDS = "code,product_name,brands,image_front_small_url,nutriments,quantity,serving_size";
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

export async function GET(request:NextRequest) {
  const q=(request.nextUrl.searchParams.get("q")??"").trim().slice(0,100);
  const barcode=(request.nextUrl.searchParams.get("barcode")??"").replace(/[^0-9]/g,"").slice(0,14);
  if(!q&&!barcode)return NextResponse.json({error:"Ürün adı veya barkod gir."},{status:400});
  const base="https://world.openfoodfacts.org";
  const url=barcode
    ? `${base}/api/v2/product/${barcode}.json?fields=${FIELDS}`
    : `${base}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=12&fields=${FIELDS}`;
  try {
    const response=await fetch(url,{
      headers:{"User-Agent":"FitApp/0.1 (nutrition tracking app)"},
      next:{revalidate:barcode?3600:300},signal:AbortSignal.timeout(8000)
    });
    if(!response.ok)return NextResponse.json({error:"Besin veritabanı şu anda yanıt vermiyor."},{status:502});
    const data:unknown=await response.json();
    if(typeof data!=="object"||data===null)return NextResponse.json({products:[]});
    const payload=data as Record<string,unknown>;
    if(barcode) {
      if(payload.status!==1||typeof payload.product!=="object"||payload.product===null)return NextResponse.json({products:[]});
      return NextResponse.json({products:[normalize(payload.product as OffProduct)]});
    }
    const raw=Array.isArray(payload.products)?payload.products:[];
    const products=raw.filter((item):item is OffProduct=>typeof item==="object"&&item!==null)
      .filter(item=>Boolean(item.product_name)&&Boolean(item.code)).map(normalize);
    return NextResponse.json({products});
  } catch {
    return NextResponse.json({error:"Ürün araması zaman aşımına uğradı. Tekrar dene."},{status:504});
  }
}
