import { NextRequest, NextResponse } from "next/server";
import { nutrientInfo, nutrientToCanonical, type NutrientKey } from "@/lib/nutrients";
import { getTurkishFoodLabel } from "@/lib/food-localization";

const FIELDS = "code,product_name,brands,image_front_small_url,nutriments,quantity,serving_size";
const SEARCH_FIELDS = FIELDS.split(",");
type OffProduct = Record<string, unknown>;
type USDAFood = {
  fdcId: number;
  description?: string;
  brandOwner?: string;
  dataType?: string;
  foodNutrients?: { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string }[];
};

const nutrientFields: [NutrientKey, string][] = [
  ["vitamin_a","vitamin-a_100g"],["vitamin_c","vitamin-c_100g"],["vitamin_d","vitamin-d_100g"],
  ["vitamin_e","vitamin-e_100g"],["vitamin_b1","vitamin-b1_100g"],["vitamin_b2","vitamin-b2_100g"],
  ["vitamin_b6","vitamin-b6_100g"],["vitamin_b9","vitamin-b9_100g"],["vitamin_b12","vitamin-b12_100g"],
  ["calcium","calcium_100g"],["iron","iron_100g"],["magnesium","magnesium_100g"],
  ["potassium","potassium_100g"],["zinc","zinc_100g"],
];

const USDA_NUTRIENTS: Record<string, string> = {
  calories: "1008", protein: "1003", carbs: "1005", fat: "1004", fiber: "1079", sugar: "2000",
};
const TURKISH_FOOD_ALIASES: Array<{ match: RegExp; queries: string[] }> = [
  { match: /^(haslanmis|haslama) tavuk( gogsu)?$/, queries: ["chicken breast meat cooked stewed", "chicken breast cooked"] },
  { match: /^(haslanmis|haslama) yumurta$/, queries: ["egg whole cooked hard-boiled"] },
  { match: /^(haslanmis|haslama) yumurta beyazi$/, queries: ["egg white cooked"] },
  { match: /^tavuk( gogsu)?$/, queries: ["chicken breast meat cooked"] },
  { match: /^yumurta$/, queries: ["egg whole cooked hard-boiled"] },
  { match: /^(pirinc pilavi|pilav)$/, queries: ["rice white long-grain cooked"] },
  { match: /^yulaf( ezmesi)?$/, queries: ["oats cooked"] },
];

function foldTurkish(value: string) {
  return value.toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/İ/g, "i")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function expandedQueries(q: string) {
  const folded = foldTurkish(q);
  const alias = TURKISH_FOOD_ALIASES.find(item => item.match.test(folded));
  return alias ? alias.queries : [q];
}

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
    brand:String(product.brands??"").trim(), image:typeof product.image_front_small_url==="string"?product.image_front_small_url:null,
    quantity:String(product.quantity??""), servingSize:String(product.serving_size??""), source:"openfoodfacts",
    per100g:{
      calories:number("energy-kcal_100g")||number("energy-kcal_value"), protein:number("proteins_100g"),
      carbs:number("carbohydrates_100g"), fat:number("fat_100g"), fiber:number("fiber_100g"), sugar:number("sugars_100g"),
    },
    vitamins,
  };
}

function normalizeUSDA(food: USDAFood) {
  const nutrients = food.foodNutrients ?? [];
  const find = (id: string) => {
    const item = nutrients.find(n => String(n.nutrientId ?? n.nutrientNumber ?? "") === id);
    const value = Number(item?.value ?? 0);
    return Number.isFinite(value) && value > 0 ? value : 0;
  };
  const vitamins: Record<string, { value: number; unit: string }> = {};
  const map: Record<string, { key: string; unit: string }> = {
    "1106":{key:"vitamin_a",unit:"µg"},"1162":{key:"vitamin_c",unit:"mg"},"1114":{key:"vitamin_d",unit:"µg"},
    "1109":{key:"vitamin_e",unit:"mg"},"1165":{key:"vitamin_b1",unit:"mg"},"1166":{key:"vitamin_b2",unit:"mg"},
    "1175":{key:"vitamin_b6",unit:"mg"},"1177":{key:"vitamin_b9",unit:"µg"},"1178":{key:"vitamin_b12",unit:"µg"},
    "1087":{key:"calcium",unit:"mg"},"1089":{key:"iron",unit:"mg"},"1090":{key:"magnesium",unit:"mg"},
    "1092":{key:"potassium",unit:"mg"},"1095":{key:"zinc",unit:"mg"},
  };
  for (const [id, info] of Object.entries(map)) {
    const value = find(id);
    if (value > 0) vitamins[info.key] = { value, unit: info.unit };
  }
  return {
    code:String(food.fdcId), name:String(food.description??"").trim(), originalName:String(food.description??"").trim(), brand:String(food.brandOwner??"").trim(),
    image:null, quantity:"", servingSize:"", source:"usda",
    per100g:{
      calories:find(USDA_NUTRIENTS.calories), protein:find(USDA_NUTRIENTS.protein), carbs:find(USDA_NUTRIENTS.carbs),
      fat:find(USDA_NUTRIENTS.fat), fiber:find(USDA_NUTRIENTS.fiber), sugar:find(USDA_NUTRIENTS.sugar),
    },
    vitamins,
  };
}

function extractHits(payload: Record<string, unknown>): OffProduct[] {
  const hits = payload.hits;
  const list = Array.isArray(hits) ? hits
    : typeof hits === "object" && hits !== null && Array.isArray((hits as Record<string, unknown>).hits)
      ? (hits as Record<string, unknown>).hits as unknown[] : [];
  return list.map(hit => {
    if (typeof hit !== "object" || hit === null) return null;
    const item = hit as Record<string, unknown>;
    return (typeof item._source === "object" && item._source !== null ? item._source
      : typeof item.document === "object" && item.document !== null ? item.document : item) as OffProduct;
  }).filter((item): item is OffProduct => item !== null);
}

async function searchOpenFoodFacts(q: string): Promise<OffProduct[]> {
  const headers = { "Content-Type":"application/json", "User-Agent":"FitApp/0.4 (https://fitapp-kahn01s-projects.vercel.app)" };
  try {
    const response = await fetch("https://search.openfoodfacts.org/search", {
      method:"POST", headers,
      body:JSON.stringify({q,page:1,page_size:10,langs:["tr","en"],fields:SEARCH_FIELDS,boost_phrase:true}),
      cache:"no-store", signal:AbortSignal.timeout(8000),
    });
    if (response.ok) {
      const payload: unknown = await response.json();
      if (typeof payload === "object" && payload !== null) {
        const hits=extractHits(payload as Record<string,unknown>).filter(item=>Boolean(item.product_name)&&Boolean(item.code));
        if(hits.length)return hits;
      }
    } else console.warn("[foods/search] Open Food Facts HTTP",response.status);
  } catch(error) { console.warn("[foods/search] Open Food Facts unavailable",error); }

  try {
    const url=`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=10&fields=${FIELDS}`;
    const response=await fetch(url,{headers:{"User-Agent":headers["User-Agent"]},signal:AbortSignal.timeout(7000)});
    if(!response.ok)return [];
    const payload:unknown=await response.json();
    const raw=typeof payload==="object"&&payload!==null?(payload as Record<string,unknown>).products:null;
    return Array.isArray(raw)?raw.filter((item):item is OffProduct=>typeof item==="object"&&item!==null&&Boolean((item as OffProduct).product_name)&&Boolean((item as OffProduct).code)):[];
  } catch(error) { console.warn("[foods/search] Legacy Open Food Facts unavailable",error); return []; }
}

async function searchUSDA(queries: string[]) {
  const apiKey=process.env.USDA_API_KEY||"DEMO_KEY";
  const results=await Promise.all(queries.slice(0,2).map(async query=>{
    try {
      const url=new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
      url.searchParams.set("query",query);url.searchParams.set("pageSize","10");
      url.searchParams.set("dataType","Foundation,SR Legacy,Survey (FNDDS)");url.searchParams.set("api_key",apiKey);
      const response=await fetch(url,{headers:{Accept:"application/json"},next:{revalidate:300},signal:AbortSignal.timeout(9000)});
      if(!response.ok){console.warn("[foods/search] USDA HTTP",response.status);return [] as USDAFood[];}
      const data=await response.json() as {foods?:USDAFood[]};
      return (data.foods??[]).filter(food=>food.fdcId&&food.description);
    } catch(error) { console.warn("[foods/search] USDA unavailable",error); return []; }
  }));
  const seen=new Set<number>();
  return results.flat().filter(food=>{if(seen.has(food.fdcId))return false;seen.add(food.fdcId);return true;});
}

export async function GET(request:NextRequest) {
  const q=(request.nextUrl.searchParams.get("q")??"").trim().slice(0,100);
  const barcode=(request.nextUrl.searchParams.get("barcode")??"").replace(/[^0-9]/g,"").slice(0,14);
  if(!q&&!barcode)return NextResponse.json({error:"Ürün adı veya barkod gir."},{status:400});

  try {
    if(barcode){
      const url=`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${FIELDS}`;
      const response=await fetch(url,{headers:{"User-Agent":"FitApp/0.4 (nutrition tracking app)"},next:{revalidate:3600},signal:AbortSignal.timeout(8000)});
      if(!response.ok)return NextResponse.json({error:"Barkod veritabanı şu anda yanıt vermiyor."},{status:502});
      const payload:unknown=await response.json();
      if(typeof payload!=="object"||payload===null)return NextResponse.json({products:[]});
      const data=payload as Record<string,unknown>;
      if(data.status!==1||typeof data.product!=="object"||data.product===null)return NextResponse.json({products:[]});
      return NextResponse.json({products:[normalize(data.product as OffProduct)]});
    }

    const queries=expandedQueries(q);
    const [offProducts,usdaFoods]=await Promise.all([searchOpenFoodFacts(q),searchUSDA(queries)]);
    const usda=usdaFoods.map(normalizeUSDA);
    const off=offProducts.map(normalize);
    const combined=[...usda,...off].map(item => item.source === "usda"
      ? { ...item, name: getTurkishFoodLabel(q, item.name), originalName: item.name }
      : item);
    const unique=new Map<string,typeof combined[number]>();
    for(const item of combined){
      const key=(item.source==="usda"?"usda:":"off:")+item.code;
      if(!unique.has(key))unique.set(key,item);
    }
    return NextResponse.json({products:Array.from(unique.values()).slice(0,18),source:"openfoodfacts+usda"},{
      headers:{"Cache-Control":"s-maxage=60, stale-while-revalidate=300"},
    });
  } catch(error) {
    console.error("[foods/search] Request failed",error);
    return NextResponse.json({error:"Besin veritabanlarına şu anda ulaşılamıyor. Biraz sonra tekrar dene."},{status:502});
  }
}
