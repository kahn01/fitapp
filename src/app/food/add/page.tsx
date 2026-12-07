"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Barcode, Database, LoaderCircle, Moon, Search, Save, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product = {
  code: string; name: string; brand: string; image: string | null; quantity: string; servingSize: string;
  per100g: { calories: number; protein: number; carbs: number; fat: number; fiber: number; sugar: number };
  vitamins: Record<string, { value: number; unit: string }>;
};

export default function AddFoodPage() {
  const router = useRouter();
  const [userId,setUserId] = useState<string|null>(null);
  const [name,setName] = useState("");
  const [meal,setMeal] = useState("breakfast");
  const [amount,setAmount] = useState("100");
  const [unit,setUnit] = useState("g");
  const [calories,setCalories] = useState("0");
  const [protein,setProtein] = useState("0");
  const [carbs,setCarbs] = useState("0");
  const [fat,setFat] = useState("0");
  const [fiber,setFiber] = useState("");
  const [sugar,setSugar] = useState("");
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

  useEffect(() => {
    const sb = createClient();
    if (!sb) { setError("Veritabanı bağlantısı bulunamadı."); return; }
    sb.auth.getUser().then(({data}) => {
      if (!data.user) { router.replace("/auth"); return; }
      setUserId(data.user.id);
    });
  },[router]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setProducts([]);
      setSearchError("");
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const params = new URLSearchParams({ q: term });
        const response = await fetch("/api/foods/search?" + params.toString(), {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Arama başarısız.");
        setProducts(data.products || []);
        setSearchError(data.products?.length ? "" : "Eşleşen ürün bulunamadı. Manuel kayıt yapabilirsin.");
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setProducts([]);
        setSearchError(err instanceof Error ? err.message : "Ürün önerileri alınamadı.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function searchProducts(e:React.FormEvent, byBarcode=false) {
    e.preventDefault();
    const term = byBarcode ? barcode.trim() : query.trim();
    if (!term) return;
    setSearching(true); setSearchError(""); setProducts([]);
    try {
      const params = new URLSearchParams(byBarcode ? {barcode:term} : {q:term});
      const response = await fetch("/api/foods/search?"+params.toString());
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Arama başarısız.");
      setProducts(data.products || []);
      if (!data.products?.length) setSearchError("Eşleşen ürün bulunamadı. Manuel kayıt yapabilirsin.");
    } catch(e) {
      setSearchError(e instanceof Error ? e.message : "Ürün araması başarısız.");
    } finally { setSearching(false); }
  }

  function chooseProduct(product:Product) {
    const nutrients = {
      calories: product.per100g.calories || 0,
      protein: product.per100g.protein || 0,
      carbs: product.per100g.carbs || 0,
      fat: product.per100g.fat || 0,
      fiber: product.per100g.fiber || 0,
      sugar: product.per100g.sugar || 0,
    };
    setSelected(product);
    setName(product.name);
    setUnit("g");
    setAmount("100");
    setBaseAmount(100);
    setBaseNutrients(nutrients);
    setCalories(String(nutrients.calories));
    setProtein(String(nutrients.protein));
    setCarbs(String(nutrients.carbs));
    setFat(String(nutrients.fat));
    setFiber(String(nutrients.fiber));
    setSugar(String(nutrients.sugar));
    setProducts([]);
    setSearchError("");
    setError("");
  }

  function changeAmount(value:string) {
    setAmount(value);
    const nextAmount = Number(value);
    if (!Number.isFinite(nextAmount) || nextAmount <= 0 || baseAmount <= 0) return;
    const factor = nextAmount / baseAmount;
    const scale = (n:number) => String(Math.round(n * factor * 10) / 10);
    setCalories(scale(baseNutrients.calories));
    setProtein(scale(baseNutrients.protein));
    setCarbs(scale(baseNutrients.carbs));
    setFat(scale(baseNutrients.fat));
    setFiber(scale(baseNutrients.fiber));
    setSugar(scale(baseNutrients.sugar));
  }

  function changeNutrient(key:keyof typeof baseNutrients, value:string, setter:(v:string)=>void) {
    setter(value);
    const currentAmount = Number(amount);
    const numeric = Number(value);
    if (!Number.isFinite(currentAmount) || currentAmount <= 0 || !Number.isFinite(numeric)) return;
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
    setUnit(value);
    if (selected) {
      setSelected(null);
      setBaseAmount(Number(amount) || 100);
      setBaseNutrients({
        calories:Number(calories)||0, protein:Number(protein)||0, carbs:Number(carbs)||0,
        fat:Number(fat)||0, fiber:Number(fiber)||0, sugar:Number(sugar)||0
      });
    }
  }

  async function save(e:React.FormEvent) {
    e.preventDefault(); setError("");
    if (!userId) { setError("Oturum bulunamadı. Yeniden giriş yap."); return; }
    const values = [amount,calories,protein,carbs,fat];
    if (values.some(v => !Number.isFinite(Number(v)) || Number(v) < 0) || Number(amount) === 0) {
      setError("Miktar ve besin değerleri sıfırdan küçük olamaz; miktar sıfır olamaz."); return;
    }
    const sb = createClient(); if (!sb) return;
    setBusy(true);
    const localDate = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    const factor = selected ? Math.max(0,Number(amount)||0)/100 : 1;
    const vitamins = selected ? Object.fromEntries(Object.entries(selected.vitamins).map(([key,n])=>[key,{value:Math.round(n.value*factor*1000)/1000,unit:n.unit}])) : {};
    const {error:insertError} = await sb.from("food_logs").insert({
      user_id:userId, logged_at:localDate, food_name:name.trim(), meal_type:meal,
      serving_size:Number(amount), serving_unit:unit,
      calories:Number(calories), protein:Number(protein), carbs:Number(carbs), fat:Number(fat),
      fiber:fiber===""?null:Number(fiber), sugar:sugar===""?null:Number(sugar),
      source:selected?"openfoodfacts":"custom", external_id:selected?.code??null,
      barcode:selected?.code??null, brand:selected?.brand||null, image_url:selected?.image??null,
      vitamins
    });
    setBusy(false);
    if (insertError) { setError("Kayıt eklenemedi: "+insertError.message); return; }
    router.push("/"); router.refresh();
  }

  return <main className="min-h-screen px-4 py-8">
    <div className="mx-auto max-w-2xl">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Dashboard</Link>
      <section className="glass rounded-[28px] p-6 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div>
          <div><p className="text-xs uppercase tracking-[.2em] text-cyan-200">Besin günlüğü</p><h1 className="mt-1 text-2xl font-semibold">Öğün ekle</h1><p className="mt-1 text-sm text-slate-400">Paketli ürünü ara, genel gıdalar için USDA veritabanını kullan veya manuel gir.</p><Link href="/food/usda" className="mt-3 inline-flex items-center gap-2 text-xs text-violet-200">USDA genel besin araması <Database size={14}/></Link></div>
        </div>

        <div className="mb-6 rounded-2xl border border-white/[.08] bg-white/[.025] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium"><Search size={16} className="text-cyan-200"/> Open Food Facts ürün arama</div>
          <form onSubmit={e=>searchProducts(e)} className="flex gap-2">
            <input className="field min-w-0 flex-1" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ürün adı veya marka" autoComplete="off"/>
            <button disabled={searching||!query.trim()} className="secondary-btn px-4 disabled:opacity-50">{searching?<LoaderCircle className="animate-spin" size={17}/>:<Search size={17}/>}</button>
          </form>
          <form onSubmit={e=>searchProducts(e,true)} className="mt-2 flex gap-2">
            <input className="field min-w-0 flex-1" inputMode="numeric" value={barcode} onChange={e=>setBarcode(e.target.value)} placeholder="Barkod numarası"/>
            <button disabled={searching||!barcode.trim()} className="secondary-btn px-4 disabled:opacity-50"><Barcode size={17}/></button>
          </form>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">Ürün verileri topluluk katkılıdır. Etiketle uyuşmayan değerleri kaydetmeden önce kontrol et. En az 2 karakter yazınca öneriler otomatik gelir. Sonuçlar Open Food Facts veritabanından canlı aranır.</p>
          {searchError&&<p className="mt-3 text-xs text-amber-200">{searchError}</p>}
          {products.length>0&&<div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{products.map(p=><button type="button" key={p.code} onClick={()=>chooseProduct(p)} className="flex w-full items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.035] p-3 text-left hover:border-cyan-200/30">
            {p.image?<img src={p.image} alt="" className="h-12 w-12 rounded-lg object-contain bg-white"/>:<div className="grid h-12 w-12 place-items-center rounded-lg bg-white/[.06]"><Moon size={18}/></div>}
            <span className="min-w-0 flex-1"><span className="block truncate text-sm text-slate-100">{p.name}</span><span className="block truncate text-xs text-slate-500">{p.brand||"Marka belirtilmemiş"} · {p.code}</span></span><span className="text-xs text-cyan-200">Seç</span>
          </button>)}</div>}
          {selected&&<div className="mt-3 flex items-center justify-between rounded-xl border border-cyan-200/20 bg-cyan-200/[.05] p-3 text-xs"><span className="text-cyan-100">Seçildi: {selected.name}</span><button type="button" onClick={()=>{setSelected(null);setName("");}} className="text-slate-400"><X size={16}/></button></div>}
        </div>

        <form onSubmit={save} className="space-y-5">
          <div><label className="mb-2 block text-sm text-slate-300">Besin adı</label><input className="field" required maxLength={120} value={name} onChange={e=>{setName(e.target.value);setSelected(null);}} placeholder="Örn. Yulaf ezmesi"/></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="mb-2 block text-sm text-slate-300">Öğün</label><select className="field" value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Kahvaltı</option><option value="lunch">Öğle</option><option value="dinner">Akşam</option><option value="snack">Atıştırmalık</option></select></div>
            <div><label className="mb-2 block text-sm text-slate-300">Miktar</label><input className="field" type="number" min="0.1" step="0.1" required value={amount} onChange={e=>changeAmount(e.target.value)}/></div>
            <div><label className="mb-2 block text-sm text-slate-300">Birim</label><select className="field" value={unit} disabled={!!selected} onChange={e=>changeUnit(e.target.value)}><option value="g">Gram</option><option value="ml">Mililitre</option><option value="piece">Adet</option></select></div>
          </div>
          {unit==="g"&&<div><p className="mb-2 text-xs text-slate-500">Hızlı gramaj seçimi</p><div className="grid grid-cols-4 gap-2">{[50,100,150,200].map(value=><button key={value} type="button" onClick={()=>changeAmount(String(value))} className={"rounded-xl border px-3 py-2 text-xs transition "+(Number(amount)===value?"border-cyan-200/40 bg-cyan-200/10 text-cyan-100":"border-white/10 bg-white/[.03] text-slate-400 hover:border-white/20")}>{value} g</button>)}</div></div>}
          <div><p className="mb-1 text-sm font-medium text-slate-200">Girilen miktarın besin değerleri</p><p className="mb-3 text-xs text-slate-500">Miktarı değiştirdiğinde tüm değerler otomatik yeniden hesaplanır.</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["Kalori (kcal)",calories,setCalories],["Protein (g)",protein,setProtein],["Karbonhidrat (g)",carbs,setCarbs],["Yağ (g)",fat,setFat],["Lif (g)",fiber,setFiber],["Şeker (g)",sugar,setSugar]] as const).map(([label,value,setter])=><div key={label}><label className="mb-2 block text-xs text-slate-400">{label}</label><input className="field" type="number" min="0" step="0.1" value={value} onChange={e=>{setSelected(null);changeNutrient(label.startsWith("Kalori")?"calories":label.startsWith("Protein")?"protein":label.startsWith("Karbonhidrat")?"carbs":label.startsWith("Yağ")?"fat":label.startsWith("Lif")?"fiber":"sugar",e.target.value,setter);}}/></div>)}
          </div><p className="mt-2 text-xs text-slate-500">{selected?"Open Food Facts verileri 100 g baz alınarak seçtiğin gramaja göre hesaplanır.":"Manuel değerler mevcut miktara bağlanır; miktarı artırıp azalttığında besin değerleri aynı oranda değişir."}</p></div>
          {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button disabled={busy||!userId} className="primary-btn flex w-full items-center justify-center gap-2 disabled:opacity-50"><Save size={16}/>{busy?"Kaydediliyor…":"Besini kaydet"}</button>
        </form>
      </section>
    </div>
  </main>;
}
