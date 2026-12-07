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
    setSelected(product); setName(product.name); setUnit("g"); setAmount("100");
    setCalories(String(product.per100g.calories)); setProtein(String(product.per100g.protein));
    setCarbs(String(product.per100g.carbs)); setFat(String(product.per100g.fat));
    setFiber(String(product.per100g.fiber)); setSugar(String(product.per100g.sugar));
    setProducts([]); setSearchError(""); setError("");
  }

  function changeAmount(value:string) {
    setAmount(value);
    if (!selected) return;
    const factor = Math.max(0,Number(value)||0)/100;
    setCalories(String(Math.round(selected.per100g.calories*factor*10)/10));
    setProtein(String(Math.round(selected.per100g.protein*factor*10)/10));
    setCarbs(String(Math.round(selected.per100g.carbs*factor*10)/10));
    setFat(String(Math.round(selected.per100g.fat*factor*10)/10));
    setFiber(String(Math.round(selected.per100g.fiber*factor*10)/10));
    setSugar(String(Math.round(selected.per100g.sugar*factor*10)/10));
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
            <div><label className="mb-2 block text-sm text-slate-300">Birim</label><select className="field" value={unit} onChange={e=>setUnit(e.target.value)}><option value="g">Gram</option><option value="ml">Mililitre</option><option value="piece">Adet</option></select></div>
          </div>
          <div><p className="mb-3 text-sm font-medium text-slate-200">Girilen miktarın besin değerleri</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["Kalori (kcal)",calories,setCalories],["Protein (g)",protein,setProtein],["Karbonhidrat (g)",carbs,setCarbs],["Yağ (g)",fat,setFat],["Lif (g)",fiber,setFiber],["Şeker (g)",sugar,setSugar]] as const).map(([label,value,setter])=><div key={label}><label className="mb-2 block text-xs text-slate-400">{label}</label><input className="field" type="number" min="0" step="0.1" value={value} onChange={e=>{setter(e.target.value);setSelected(null);}}/></div>)}
          </div><p className="mt-2 text-xs text-slate-500">{selected?"Değerler Open Food Facts verisinden, seçtiğin miktara göre ölçeklendi.":"Değerleri ürün etiketi veya güvenilir besin kaynağından seçtiğin miktara göre gir."}</p></div>
          {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button disabled={busy||!userId} className="primary-btn flex w-full items-center justify-center gap-2 disabled:opacity-50"><Save size={16}/>{busy?"Kaydediliyor…":"Besini kaydet"}</button>
        </form>
      </section>
    </div>
  </main>;
}
