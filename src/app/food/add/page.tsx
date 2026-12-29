"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import NextImage from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, Barcode, Database, LoaderCircle, Moon, Search, Save, X, Star, Camera, CameraOff } from "lucide-react";
import { estimateFood, type EstimateMetadata } from "@/lib/estimates";
import { readDemo } from "@/lib/demo";
import { readMealType, scaleVitamins } from "@/lib/diary";
import { addFood } from "@/lib/diary-store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { readLogDate, toLocalDate } from "@/lib/dates";

type Favorite = { estimate_metadata?:EstimateMetadata|null; id:string; food_name:string; serving_size:number; serving_unit:string; calories:number; protein:number; carbs:number; fat:number; fiber:number|null; sugar:number|null; source:string|null; external_id:string|null; brand:string|null; image_url:string|null; vitamins:Record<string,{value:number;unit:string}> };
type RecentFood = { estimate_metadata?:EstimateMetadata|null; id:string; food_name:string; meal_type:string; serving_size:number; serving_unit:string; calories:number; protein:number; carbs:number; fat:number; fiber:number|null; sugar:number|null; vitamins:Record<string,{value:number;unit:string}>; source:string|null; external_id:string|null; brand:string|null; image_url:string|null };
type Product = {
  // Nutrition values from search results are expressed per 100 g.
  code: string; name: string; originalName?:string; nutritionComplete?:boolean; brand: string; image: string | null; quantity: string; servingSize: string; source?: "usda" | "openfoodfacts";
  per100g: { calories: number; protein: number; carbs: number; fat: number; fiber: number; sugar: number };
  vitamins: Record<string, { value: number; unit: string }>;
};

export default function AddFoodPage() {
  const router = useRouter();
  const [logDate,setLogDate] = useState("");
  const demo = !isSupabaseConfigured();
  useEffect(() => {
    setLogDate(readLogDate());
    setMeal(readMealType());
    setQuery(new URLSearchParams(window.location.search).get("q")?.slice(0,100)??"");
  }, []);
  const [userId,setUserId] = useState<string|null>(null);
  const [name,setName] = useState("");
  const [meal,setMeal] = useState("breakfast");
  const [amount,setAmount] = useState("100");
  const [unit,setUnit] = useState("g");
  const [pieceWeight,setPieceWeight] = useState(50);
  const [calories,setCalories] = useState("");
  const [protein,setProtein] = useState("");
  const [carbs,setCarbs] = useState("");
  const [fat,setFat] = useState("");
  const [fiber,setFiber] = useState("");
  const [sugar,setSugar] = useState("");
  const [priorEstimate,setPriorEstimate] = useState<EstimateMetadata|null>(null);
  const [baseAmount,setBaseAmount] = useState(100);
  const [baseNutrients,setBaseNutrients] = useState({ calories:0, protein:0, carbs:0, fat:0, fiber:0, sugar:0 });
  const [query,setQuery] = useState("");
  const [barcode,setBarcode] = useState("");
  const [products,setProducts] = useState<Product[]>([]);
  const [selected,setSelected] = useState<Product|null>(null);
  const [searching,setSearching] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [searchError,setSearchError] = useState("");
  const [favorites,setFavorites] = useState<Favorite[]>([]);
  const [recentFoods,setRecentFoods] = useState<RecentFood[]>([]);
  const [manualVitamins,setManualVitamins] = useState<Record<string,{value:number;unit:string}>>({});
  const [favoriteBusy,setFavoriteBusy] = useState(false);
  const [scanning,setScanning] = useState(false);
  const [scanError,setScanError] = useState("");
  const videoRef = useRef<HTMLVideoElement|null>(null);
  const searchCache = useRef(new Map<string, Product[]>());

  function inferPieceWeight(foodName:string):number|null {
    const value=foodName.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    if(/yumurta|egg/.test(value))return 50;
    if(/muz|banana/.test(value))return 118;
    if(/elma|apple/.test(value))return 182;
    if(/portakal|orange/.test(value))return 130;
    return null;
  }

  function applySelectedAmount(nextAmount:string,nextUnit:string,weight=pieceWeight) {
    if(!selected)return;
    const quantity=Number(nextAmount);
    if(!Number.isFinite(quantity)||quantity<=0)return;
    const grams=nextUnit==="piece"?quantity*weight:quantity;
    const factor=grams/100;
    const scale=(n:number)=>String(Math.round(n*factor*10)/10);
    setCalories(scale(baseNutrients.calories));
    setProtein(scale(baseNutrients.protein));
    setCarbs(scale(baseNutrients.carbs));
    setFat(scale(baseNutrients.fat));
    setFiber(selected.per100g.fiber==null?"":scale(baseNutrients.fiber));
    setSugar(selected.per100g.sugar==null?"":scale(baseNutrients.sugar));
  }


  useEffect(() => {
    const sb = createClient();
    if (!sb) {
      setRecentFoods(readDemo().foods.slice(0,12));
      return;
    }
    sb.auth.getUser().then(async ({data}) => {
      if (!data.user) { router.replace("/auth"); return; }
      setUserId(data.user.id);
      const {data:favs}=await sb.from("favorite_foods").select("id,food_name,serving_size,serving_unit,calories,protein,carbs,fat,fiber,sugar,source,external_id,brand,image_url,vitamins,estimate_metadata").eq("user_id",data.user.id).order("created_at",{ascending:false}).limit(30);
      if(favs)setFavorites(favs as Favorite[]);
      const {data:recent}=await sb.from("food_logs").select("id,food_name,meal_type,serving_size,serving_unit,calories,protein,carbs,fat,fiber,sugar,vitamins,source,external_id,brand,image_url,estimate_metadata").eq("user_id",data.user.id).order("created_at",{ascending:false}).limit(12);
      if(recent)setRecentFoods(recent as RecentFood[]);
    });
  },[router]);


  const chooseProduct = useCallback((product:Product) => {
    if (!estimateFood(product,100,"breakfast")) { setSearchError("Bu adayın kalori veya makro verileri eksik. Başka aday seç ya da değerleri elle gir."); return; }
    setPriorEstimate(null);
    const nutrients = {
      calories: product.per100g.calories || 0,
      protein: product.per100g.protein || 0,
      carbs: product.per100g.carbs || 0,
      fat: product.per100g.fat || 0,
      fiber: product.per100g.fiber ?? 0,
      sugar: product.per100g.sugar ?? 0,
    };
    setManualVitamins({});
    setSelected(product);
    setName(product.name);
    const estimatedPieceWeight=inferPieceWeight(product.name);
    const initialUnit=estimatedPieceWeight?"piece":"g";
    const initialAmount=estimatedPieceWeight?"1":"100";
    if(estimatedPieceWeight)setPieceWeight(estimatedPieceWeight);
    setUnit(initialUnit);
    setAmount(initialAmount);
    setBaseAmount(100);
    setBaseNutrients(nutrients);
    const initialFactor=estimatedPieceWeight?estimatedPieceWeight/100:1;
    setCalories(String(Math.round(nutrients.calories*initialFactor*10)/10));
    setProtein(String(Math.round(nutrients.protein*initialFactor*10)/10));
    setCarbs(String(Math.round(nutrients.carbs*initialFactor*10)/10));
    setFat(String(Math.round(nutrients.fat*initialFactor*10)/10));
    setFiber(product.per100g.fiber==null?"":String(Math.round(nutrients.fiber*initialFactor*10)/10));
    setSugar(product.per100g.sugar==null?"":String(Math.round(nutrients.sugar*initialFactor*10)/10));
    setQuery("");
    setProducts([]);
    setSearchError("");
    setError("");
  },[]);

  useEffect(()=>{
    if(!scanning)return;
    let active=true;
    let controls:{stop:()=>void}|undefined;
    let reader: import("@zxing/browser").BrowserMultiFormatReader | undefined;
    async function start(){
      try{
        const video=videoRef.current;if(!video)return;
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (!active) return;
        reader = new BrowserMultiFormatReader();
        controls=await reader.decodeFromVideoDevice(undefined,video,async(result)=>{
          if(!result||!active)return;
          const value=result.getText();
          active=false;controls?.stop();setBarcode(value);setScanning(false);setScanError("");
          try{
            const response=await fetch("/api/foods/search?"+new URLSearchParams({barcode:value}));
            const data=await response.json();
            if(response.ok&&data.products?.length)chooseProduct(data.products[0]);
            else setSearchError("Barkod okundu ancak ürün veritabanında eşleşme yok. Ürün adını arat veya manuel ekle.");
          }catch{setSearchError("Barkod okundu ancak ürün sorgulanamadı. Numarayı kullanarak tekrar dene.");}
        });
        if (!active) controls.stop();
      }catch(e){setScanError(e instanceof Error?e.message:"Kamera açılamadı. Kamera iznini kontrol et.");setScanning(false);}
    }
    start();
    return()=>{active=false;controls?.stop();};
  },[scanning,chooseProduct]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setProducts([]);
      setSearchError("");
      setSearching(false);
      return;
    }

    const cacheKey = term.toLocaleLowerCase("tr-TR");
    const cached = searchCache.current.get(cacheKey);
    if (cached) {
      setProducts(cached);
      setSearchError(cached.length ? "" : "Eşleşen besin bulunamadı. Farklı yazımla ara veya manuel kayıt yap.");
      setSearching(false);
      return;
    }

    setProducts([]);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const params = new URLSearchParams({ q: term });
        const response = await fetch("/api/foods/search?" + params.toString(), {
          signal: controller.signal,
          cache: "force-cache",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Arama başarısız.");
        if(controller.signal.aborted)return;
        const found = (data.products || []) as Product[];
        searchCache.current.set(cacheKey, found);
        setProducts(found);
        setSearchError(found.length ? "" : "Eşleşen besin bulunamadı. Farklı yazımla ara veya manuel kayıt yap.");
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setProducts([]);
        setSearchError(err instanceof Error ? err.message : "Ürün önerileri alınamadı.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function searchProducts(e:React.FormEvent, byBarcode=false) {
    e.preventDefault();
    const term = byBarcode ? barcode.trim() : query.trim();
    if (!term) return;
    if (!byBarcode) return; // Text search is debounced and cached by the query effect.
    setQuery("");setSearching(true); setSearchError(""); setProducts([]);
    try {
      const params = new URLSearchParams(byBarcode ? {barcode:term} : {q:term});
      const response = await fetch("/api/foods/search?"+params.toString());
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Arama başarısız.");
      setProducts(data.products || []);
      if (!data.products?.length) setSearchError("Eşleşen besin bulunamadı. Farklı yazımla ara veya manuel kayıt yap.");
    } catch(e) {
      setSearchError(e instanceof Error ? e.message : "Ürün araması başarısız.");
    } finally { setSearching(false); }
  }

  function changeAmount(value:string) {
    setAmount(value);
    const nextAmount = Number(value);
    if (!Number.isFinite(nextAmount) || nextAmount <= 0 || baseAmount <= 0) return;
    const factor = selected
      ? (unit==="piece"?nextAmount*pieceWeight:nextAmount)/100
      : nextAmount / baseAmount;
    const scale = (n:number) => String(Math.round(n * factor * 10) / 10);
    setCalories(calories===""&&!selected?"":scale(baseNutrients.calories));
    setProtein(protein===""&&!selected?"":scale(baseNutrients.protein));
    setCarbs(carbs===""&&!selected?"":scale(baseNutrients.carbs));
    setFat(fat===""&&!selected?"":scale(baseNutrients.fat));
    if(fiber!=="")setFiber(scale(baseNutrients.fiber));
    if(sugar!=="")setSugar(scale(baseNutrients.sugar));
  }

  function changeNutrient(key:keyof typeof baseNutrients, value:string, setter:(v:string)=>void) {
    setter(value);
    const currentAmount = Number(amount);
    const numeric = Number(value);
    if (!Number.isFinite(currentAmount) || currentAmount <= 0 || !Number.isFinite(numeric)) return;
    setManualVitamins(currentVitamins());
    setSelected(null); setPriorEstimate(null);
    setBaseAmount(currentAmount);
    setBaseNutrients({
      calories:key==="calories"?numeric:Number(calories)||0,
      protein:key==="protein"?numeric:Number(protein)||0,
      carbs:key==="carbs"?numeric:Number(carbs)||0,
      fat:key==="fat"?numeric:Number(fat)||0,
      fiber:key==="fiber"?numeric:Number(fiber)||0,
      sugar:key==="sugar"?numeric:Number(sugar)||0,
    });
  }

  function changeUnit(value:string) {
    if(selected) {
      if(value==="ml")return;
      if(value==="piece") {
        const weight=inferPieceWeight(selected.name)??pieceWeight;
        setPieceWeight(weight);setUnit("piece");setAmount("1");applySelectedAmount("1","piece",weight);
      } else {
        setUnit("g");setAmount("100");applySelectedAmount("100","g");
      }
      return;
    }
    setManualVitamins(currentVitamins());
    setPriorEstimate(null);
    const current={calories:Number(calories)||0,protein:Number(protein)||0,carbs:Number(carbs)||0,fat:Number(fat)||0,fiber:Number(fiber)||0,sugar:Number(sugar)||0};
    setUnit(value);
    if(value==="piece") {
      const weight=inferPieceWeight(name)??pieceWeight;
      setPieceWeight(weight);setAmount("1");setBaseAmount(1);setBaseNutrients(current);
    } else {
      setBaseAmount(Number(amount)||1);setBaseNutrients(current);
    }
  }


  function chooseFavorite(item:Favorite){
    setSelected(null);setPriorEstimate(item.estimate_metadata??null);setManualVitamins(item.vitamins??{});setName(item.food_name);setAmount(String(item.serving_size));setUnit(item.serving_unit);setBaseAmount(Number(item.serving_size)||100);
    const nutrients={calories:Number(item.calories)||0,protein:Number(item.protein)||0,carbs:Number(item.carbs)||0,fat:Number(item.fat)||0,fiber:Number(item.fiber)||0,sugar:Number(item.sugar)||0};
    setBaseNutrients(nutrients);setCalories(String(nutrients.calories));setProtein(String(nutrients.protein));setCarbs(String(nutrients.carbs));setFat(String(nutrients.fat));setFiber(item.fiber==null?"":String(nutrients.fiber));setSugar(item.sugar==null?"":String(nutrients.sugar));
  }
  function chooseRecent(item:RecentFood){setSelected(null);setPriorEstimate(item.estimate_metadata??null);setName(item.food_name);setAmount(String(item.serving_size));setUnit(item.serving_unit||"g");setBaseAmount(Number(item.serving_size)||100);const n={calories:Number(item.calories)||0,protein:Number(item.protein)||0,carbs:Number(item.carbs)||0,fat:Number(item.fat)||0,fiber:Number(item.fiber)||0,sugar:Number(item.sugar)||0};setBaseNutrients(n);setCalories(String(n.calories));setProtein(String(n.protein));setCarbs(String(n.carbs));setFat(String(n.fat));setFiber(item.fiber==null?"":String(item.fiber));setSugar(item.sugar==null?"":String(item.sugar));setManualVitamins(item.vitamins??{});setQuery("");setProducts([]);setSearchError("");setError("");}
  function currentVitamins(){
    if(selected) return scaleVitamins(selected.vitamins,(unit==="piece"?Number(amount)*pieceWeight:Number(amount))/100);
    return scaleVitamins(manualVitamins,Number(amount)/baseAmount);
  }

  function estimateMetadata(){
    if(selected) return estimateFood(selected,unit==="piece"?Number(amount)*pieceWeight:Number(amount),meal)?.estimate_metadata??null;
    return priorEstimate?{...priorEstimate,grams:priorEstimate.grams*Number(amount)/baseAmount}:null;
  }
  async function addFavorite(){
    if(!userId||!name.trim()||[calories,protein,carbs,fat].some(v=>!v.trim())||!Number.isFinite(Number(amount))||Number(amount)<=0||Number(amount)>5000){setError("Önce favoriye eklemek için bir besin seç veya adını yaz.");return;}
    const sb=createClient();if(!sb)return;setFavoriteBusy(true);setError("");
    const payload={user_id:userId,food_name:name.trim(),serving_size:Number(amount),serving_unit:unit,calories:Number(calories)||0,protein:Number(protein)||0,carbs:Number(carbs)||0,fat:Number(fat)||0,fiber:fiber===""?null:Number(fiber),sugar:sugar===""?null:Number(sugar),source:selected?(selected.source??"openfoodfacts"):(priorEstimate?.source??"custom"),external_id:selected?.code??priorEstimate?.code??null,brand:selected?.brand||null,image_url:selected?.image??null,vitamins:currentVitamins(),estimate_metadata:estimateMetadata()};
    const {data,error}=await sb.from("favorite_foods").upsert(payload,{onConflict:"user_id,food_name,serving_size,serving_unit"}).select("id,food_name,serving_size,serving_unit,calories,protein,carbs,fat,fiber,sugar,source,external_id,brand,image_url,vitamins,estimate_metadata").single();
    setFavoriteBusy(false);if(error){setError("Favori kaydedilemedi: "+error.message);return;}
    setFavorites(items=>[data as Favorite,...items.filter(item=>item.id!==data.id)]);setError("Favorilere eklendi.");
  }
  async function removeFavorite(id:string){
    const sb=createClient();if(!sb||!userId)return;const {error}=await sb.from("favorite_foods").delete().eq("id",id).eq("user_id",userId);if(error){setError("Favori silinemedi: "+error.message);return;}setFavorites(items=>items.filter(item=>item.id!==id));
  }

  async function save(e:React.FormEvent) {
    e.preventDefault(); setError("");
    if (busy || (!userId && !demo)) return;
    const values = [amount,calories,protein,carbs,fat,fiber,sugar];
    if (!name.trim() || [calories,protein,carbs,fat].some(v=>!v.trim()) || values.some(v=>!Number.isFinite(Number(v)) || Number(v)<0) ||
      Number(amount)<=0 || Number(amount)>5000) {
      setError("Besin adını, miktarı ve besin değerlerini kontrol et."); return;
    }
    setBusy(true);
    const localDate=logDate || readLogDate();
    try {
      await addFood({
        food_name:name.trim(),meal_type:meal,serving_size:Number(amount),serving_unit:unit,
        calories:Number(calories),protein:Number(protein),carbs:Number(carbs),fat:Number(fat),
        fiber:fiber===""?null:Number(fiber),sugar:sugar===""?null:Number(sugar),
        source:selected?(selected.source??"openfoodfacts"):(priorEstimate?.source??"custom"),external_id:selected?.code??priorEstimate?.code??null,
        barcode:selected?.source==="openfoodfacts"?selected.code:null,brand:selected?.brand||null,
        image_url:selected?.image??null,vitamins:currentVitamins(),estimate_metadata:estimateMetadata()
      },userId,localDate);
    } catch {
      setBusy(false);
      setError("Öğün kaydedilemedi. Bilgileri kontrol edip yeniden dene.");
      return;
    }
    router.push(localDate===toLocalDate(new Date())?"/":"/?date="+localDate); router.refresh();
  }

  return <main className="min-h-screen px-4 py-8">
    <div className="mx-auto max-w-2xl">
      <Link href={logDate?"/?date="+logDate:"/"} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Günlük özet</Link>
      <section className="glass rounded-[28px] p-6 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div>
          <div><p className="text-xs uppercase tracking-[.2em] text-cyan-200">Besin günlüğü</p><h1 className="mt-1 text-2xl font-semibold">Öğün ekle</h1><p className="mt-1 text-sm text-slate-400">{logDate&&new Date(logDate+"T12:00:00").toLocaleDateString("tr-TR",{day:"numeric",month:"long",year:"numeric"})} · Besini seç veya değerlerini elle gir.</p><Link href={"/food/usda?date="+logDate+"&meal="+meal} className="mt-3 inline-flex items-center gap-2 text-xs text-violet-200">Ayrıntılı USDA araması <Database size={14}/></Link></div>
        </div>

        {recentFoods.length>0&&<div className="mb-5 rounded-2xl border border-white/[.08] bg-white/[.025] p-4"><div className="mb-3"><h2 className="text-sm font-medium">Son eklenenler</h2><p className="mt-1 text-[11px] text-slate-500">Aynı porsiyonu tek dokunuşla tekrar kullan.</p></div><div className="flex gap-2 overflow-x-auto pb-1">{recentFoods.map(item=><button key={item.id} type="button" onClick={()=>chooseRecent(item)} className="min-w-[150px] rounded-xl border border-white/[.08] bg-[#151d19] p-3 text-left transition hover:border-[#a9cbb7]/40"><span className="block max-w-[170px] truncate text-xs font-medium text-slate-100">{item.food_name}</span><span className="mt-1 block text-[10px] text-slate-500">{item.serving_size} {item.serving_unit} · {Math.round(item.calories)} kcal</span></button>)}</div></div>}
        {favorites.length>0&&<div className="mb-5 rounded-2xl border border-amber-200/10 bg-amber-200/[.035] p-4"><div className="mb-3 flex items-center gap-2 text-sm font-medium"><Star size={15} className="text-amber-200"/> Favori besinler</div><div className="flex flex-wrap gap-2">{favorites.map(item=><div key={item.id} className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-white/[.04]"><button type="button" onClick={()=>chooseFavorite(item)} className="px-3 py-2 text-left"><span className="block max-w-[170px] truncate text-xs text-slate-100">{item.food_name}</span><span className="text-[10px] text-slate-500">{item.serving_size} {item.serving_unit} · {Math.round(item.calories)} kcal</span></button><button type="button" aria-label="Favoriyi sil" onClick={()=>removeFavorite(item.id)} className="border-l border-white/10 px-2 py-3 text-slate-500 hover:text-rose-300"><X size={13}/></button></div>)}</div></div>}
        <div className="mb-6 rounded-2xl border border-white/[.08] bg-white/[.025] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium"><Search size={16} className="text-cyan-200"/> Besin veritabanı araması</div>
          <form onSubmit={e=>searchProducts(e)} className="flex gap-2">
            <input className="field min-w-0 flex-1" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Örn. haşlanmış tavuk, yumurta, yulaf..." autoComplete="off"/>
            <button disabled={searching||!query.trim()} className="secondary-btn px-4 disabled:opacity-50">{searching?<LoaderCircle className="animate-spin" size={17}/>:<Search size={17}/>}</button>
          </form>
          <div className="mt-3 flex gap-2"><button type="button" onClick={()=>{setQuery("");setScanError("");setScanning(v=>!v);}} className="secondary-btn flex flex-1 items-center justify-center gap-2 text-xs">{scanning?<CameraOff size={15}/>:<Camera size={15}/>} {scanning?"Kamerayı kapat":"Kamerayla barkod okut"}</button></div>
          {scanning&&<div className="mt-3 overflow-hidden rounded-xl border border-cyan-200/20 bg-black"><video ref={videoRef} muted playsInline className="max-h-64 w-full object-cover"/><p className="p-2 text-center text-xs text-cyan-100">Barkodu kameranın önüne yerleştir.</p></div>}
          {scanError&&<p className="mt-2 text-xs text-amber-200">{scanError}</p>}
          <form onSubmit={e=>searchProducts(e,true)} className="mt-2 flex gap-2">
            <input className="field min-w-0 flex-1" inputMode="numeric" value={barcode} onChange={e=>setBarcode(e.target.value)} placeholder="Barkod numarası"/>
            <button disabled={searching||!barcode.trim()} className="secondary-btn px-4 disabled:opacity-50"><Barcode size={17}/></button>
          </form>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">En az 2 karakter yazınca öneriler otomatik gelir. Genel besinler USDA, paketli ürünler Open Food Facts üzerinden aranır. Paketli ürün etiketlerini kaydetmeden önce kontrol et.</p>
          {searchError&&<p className="mt-3 text-xs text-amber-200">{searchError}</p>}
          {products.length>0&&<div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{products.map(p=><button type="button" key={p.source+":"+p.code} onClick={()=>chooseProduct(p)} className="food-result flex w-full items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.035] p-3 text-left hover:border-cyan-200/30">
            {p.image?<NextImage unoptimized width={48} height={48} src={p.image} alt="" className="h-12 w-12 rounded-lg object-contain bg-white"/>:<div className="grid h-12 w-12 place-items-center rounded-lg bg-white/[.06]"><Moon size={18}/></div>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm text-slate-100">{p.name}</span><span className="block truncate text-xs text-slate-500">{p.source==="usda"?"USDA · "+(p.originalName||p.name):(p.brand||"Marka belirtilmemiş")+" · Open Food Facts"}</span></span><span className="rounded-full border border-cyan-200/15 bg-cyan-200/[.07] px-2.5 py-1 text-[10px] font-medium tracking-wide text-cyan-100">{p.source==="usda"?"USDA":"OFF"}</span>
          </button>)}</div>}
          {selected&&<div className="mt-3 flex items-center justify-between rounded-xl border border-cyan-200/20 bg-cyan-200/[.05] p-3 text-xs"><span className="text-cyan-100">Seçildi: {selected.name} · {selected.originalName||selected.name} · porsiyon tahmini</span><button type="button" onClick={()=>{setSelected(null);setPriorEstimate(null);setName("");setBaseNutrients({calories:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0});setCalories("");setProtein("");setCarbs("");setFat("");setFiber("");setSugar("");setAmount("100");setUnit("g");setBaseAmount(100);}} className="text-slate-400"><X size={16}/></button></div>}
        </div>

        <form onSubmit={save} className="space-y-5">
          <div><label className="mb-2 block text-sm text-slate-300">Besin adı</label><input className="field" aria-label="Besin adı" required maxLength={120} value={name} onChange={e=>{setName(e.target.value);if(selected||priorEstimate){setCalories("");setProtein("");setCarbs("");setFat("");setFiber("");setSugar("");setBaseNutrients({calories:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0});}setSelected(null);setPriorEstimate(null);setManualVitamins({});}} placeholder="Örn. Yulaf ezmesi"/><button type="button" disabled={!name.trim()} className="secondary-btn mt-2" onClick={()=>{setQuery(name.trim());window.scrollTo({top:0,behavior:"smooth"});}}>Veritabanından kalori ve makro tahmini ara</button></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="mb-2 block text-sm text-slate-300">Öğün</label><select className="field" value={meal} aria-label="Öğün" onChange={e=>setMeal(e.target.value)}><option value="breakfast">Kahvaltı</option><option value="lunch">Öğle</option><option value="dinner">Akşam</option><option value="snack">Atıştırmalık</option></select></div>
            <div><label className="mb-2 block text-sm text-slate-300">Miktar</label><input className="field" type="number" min="0.1" max="5000" step="0.1" required value={amount} onChange={e=>changeAmount(e.target.value)}/></div>
            <div><label className="mb-2 block text-sm text-slate-300">Birim</label><select className="field" value={unit} onChange={e=>changeUnit(e.target.value)}><option value="g">Gram</option><option value="ml" disabled={!!selected}>Mililitre</option><option value="piece">Adet</option></select></div>
          </div>
          {unit==="g"&&<div><p className="mb-2 text-xs text-slate-500">Hızlı gramaj seçimi</p><div className="grid grid-cols-4 gap-2">{[50,100,150,200].map(value=><button key={value} type="button" onClick={()=>changeAmount(String(value))} className={"rounded-xl border px-3 py-2 text-xs transition "+(Number(amount)===value?"border-cyan-200/40 bg-cyan-200/10 text-cyan-100":"border-white/10 bg-white/[.03] text-slate-400 hover:border-white/20")}>{value} g</button>)}</div></div>}
          {unit==="piece"&&<div><p className="mb-2 text-xs text-slate-500">Hızlı adet seçimi · 1 adet yaklaşık {pieceWeight} g</p><div className="grid grid-cols-4 gap-2">{[1,2,3,4].map(value=><button key={value} type="button" onClick={()=>changeAmount(String(value))} className={"rounded-xl border px-3 py-2 text-xs transition "+(Number(amount)===value?"border-cyan-200/40 bg-cyan-200/10 text-cyan-100":"border-white/10 bg-white/[.03] text-slate-400 hover:border-white/20")}>{value} adet</button>)}</div>{!selected&&<label className="mt-3 block text-xs text-slate-500">Bir adetin yaklaşık ağırlığı (g)<input className="field mt-2" type="number" min="1" max="2000" value={pieceWeight} onChange={e=>setPieceWeight(Math.max(1,Number(e.target.value)||1))}/></label>}</div>}
          <div><p className="mb-1 text-sm font-medium text-slate-200">Girilen miktarın besin değerleri</p><p className="mb-3 text-xs text-slate-500">Miktarı değiştirdiğinde tüm değerler otomatik yeniden hesaplanır.</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["Kalori (kcal)",calories,setCalories],["Protein (g)",protein,setProtein],["Karbonhidrat (g)",carbs,setCarbs],["Yağ (g)",fat,setFat],["Lif (g)",fiber,setFiber],["Şeker (g)",sugar,setSugar]] as const).map(([label,value,setter])=><div key={label}><label className="mb-2 block text-xs text-slate-400">{label}</label><input className="field" type="number" aria-label={label} min="0" step="0.1" value={value} onChange={e=>{setSelected(null);changeNutrient(label.startsWith("Kalori")?"calories":label.startsWith("Protein")?"protein":label.startsWith("Karbonhidrat")?"carbs":label.startsWith("Yağ")?"fat":label.startsWith("Lif")?"fiber":"sugar",e.target.value,setter);}}/></div>)}
          </div><p className="mt-2 text-xs text-slate-500">{selected?(unit==="piece"?"USDA / Open Food Facts değerleri adet başına yaklaşık gram karşılığıyla hesaplanır.":"USDA / Open Food Facts değerleri 100 g baz alınarak hesaplanır."):"Manuel değerler seçtiğin porsiyona bağlanır; miktarı değiştirdiğinde aynı oranda güncellenir."}</p></div>
        {!demo&&<div className="mb-4"><button type="button" disabled={!name.trim()||favoriteBusy} onClick={addFavorite} className="secondary-btn flex w-full items-center justify-center gap-2 text-xs disabled:opacity-40"><Star size={15}/> {favoriteBusy?"Kaydediliyor…":"Bu besini favorilere ekle"}</button></div>}
          {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button disabled={busy||(!demo&&!userId)} className="primary-btn flex w-full items-center justify-center gap-2 disabled:opacity-50"><Save size={16}/>{busy?"Kaydediliyor…":"Besini kaydet"}</button>
        </form>
      </section>
    </div>
  </main>;
}
