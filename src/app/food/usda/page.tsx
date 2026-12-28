"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Database, LoaderCircle, Search, Save } from "lucide-react";
import { readMealType } from "@/lib/diary";
import { addFood } from "@/lib/diary-store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { readLogDate, toLocalDate } from "@/lib/dates";

type Food = {
  code:string; name:string; originalName?:string; brand:string; source:"usda"; dataType:string;
  per100g:{calories:number;protein:number;carbs:number;fat:number;fiber:number;sugar:number};
  vitamins:Record<string,{value:number;unit:string}>;
};

export default function USDAFoodPage(){
  const router=useRouter();
  const demo=!isSupabaseConfigured();
  const [date,setDate]=useState("");
  const [userId,setUserId]=useState<string|null>(null);
  const [query,setQuery]=useState("");
  const [foods,setFoods]=useState<Food[]>([]);
  const [selected,setSelected]=useState<Food|null>(null);
  const [amount,setAmount]=useState("100");
  const [meal,setMeal]=useState("breakfast");
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    setMeal(readMealType());setDate(readLogDate());
    const sb=createClient();
    if(!sb)return;
    sb.auth.getUser().then(({data})=>{
      if(!data.user){router.replace("/auth");return;}
      setUserId(data.user.id);
    });
  },[router]);
  async function search(e:FormEvent){
    e.preventDefault();if(query.trim().length<2)return;
    setLoading(true);setError("");setFoods([]);setSelected(null);
    try{
      const res=await fetch("/api/foods/usda?q="+encodeURIComponent(query.trim()));
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"USDA araması başarısız.");
      setFoods(data.products||[]);
      if(!data.products?.length)setError("Eşleşme bulunamadı.");
    }catch(err){setError(err instanceof Error?err.message:"Arama başarısız.");}
    finally{setLoading(false);}
  }
  async function save(){
    if(!selected||saving||(!userId&&!demo))return;
    const qty=Number(amount);
    if(!Number.isFinite(qty)||qty<=0||qty>5000){setError("Miktar 0 ile 5000 gram arasında olmalı.");return;}
    setSaving(true);setError("");
    const factor=qty/100;
    const scaled=(v:number)=>Math.round(v*factor*10)/10;
    const vitamins=Object.fromEntries(Object.entries(selected.vitamins).map(([key,n])=>[
      key,{value:Math.round(n.value*factor*1000)/1000,unit:n.unit}
    ]));
    const localDate=date||readLogDate();
    try { await addFood({
      barcode:null,image_url:null,food_name:selected.name,brand:selected.brand||null,
      meal_type:meal,serving_size:qty,serving_unit:"g",source:"usda",external_id:selected.code,
      calories:scaled(selected.per100g.calories),protein:scaled(selected.per100g.protein),
      carbs:scaled(selected.per100g.carbs),fat:scaled(selected.per100g.fat),
      fiber:scaled(selected.per100g.fiber),sugar:scaled(selected.per100g.sugar),vitamins
    },userId,localDate); } catch {setSaving(false);setError("Kayıt eklenemedi. Tekrar dene.");return;}
    router.push(localDate===toLocalDate(new Date())?"/":"/?date="+localDate);router.refresh();
  }
  const factor=Number(amount)>0?Number(amount)/100:0;
  const fmt=(n:number)=>Math.round(n*factor*10)/10;
  return <main className="min-h-screen px-4 py-8"><div className="mx-auto max-w-2xl">
    <Link href={"/food/add?date="+date+"&meal="+meal} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Öğün ekleme</Link>
    <section className="glass rounded-[28px] p-6 sm:p-9">
      <div className="mb-6 flex items-center gap-3"><div className="rounded-2xl bg-violet-200/10 p-3 text-violet-200"><Database/></div><div><p className="text-xs uppercase tracking-[.2em] text-violet-200">USDA FoodData Central</p><h1 className="mt-1 text-2xl font-semibold">Genel besin ara</h1><p className="mt-1 text-sm text-slate-400">Temel gıdalar ve ayrıntılı besin değerleri.</p></div></div>
      <form onSubmit={search} className="flex gap-2"><input className="field min-w-0 flex-1" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Haşlanmış tavuk, bulgur, mercimek, yulaf..." minLength={2}/><button className="secondary-btn px-4" disabled={loading||query.trim().length<2}>{loading?<LoaderCircle className="animate-spin" size={18}/>:<Search size={18}/>}</button></form>
      <p className="mt-2 text-xs text-slate-500">Türkçe aramalar otomatik olarak besin veri tabanındaki karşılıklarıyla eşleştirilir. Değerler 100 gram üzerinden gösterilir.</p>
      {error&&<p className="mt-4 text-sm text-amber-200">{error}</p>}
      {foods.length>0&&<div className="mt-4 max-h-80 space-y-2 overflow-y-auto">{foods.map(food=><button key={food.code} onClick={()=>setSelected(food)} className={"w-full rounded-xl border p-3 text-left "+(selected?.code===food.code?"border-cyan-200/40 bg-cyan-200/[.06]":"border-white/[.07] bg-white/[.025]")}>
        <span className="block text-sm font-medium">{food.name}</span><span className="mt-1 block text-xs text-slate-500">{food.dataType} · {food.per100g.calories} kcal · P {food.per100g.protein} g · K {food.per100g.carbs} g · Y {food.per100g.fat} g</span>
      </button>)}</div>}
      {selected&&<div className="mt-6 border-t border-white/[.08] pt-5">
        <p className="text-sm font-semibold">{selected.name}</p><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Kalori",fmt(selected.per100g.calories),"kcal"],["Protein",fmt(selected.per100g.protein),"g"],["Karbonhidrat",fmt(selected.per100g.carbs),"g"],["Yağ",fmt(selected.per100g.fat),"g"]].map(([label,value,unit])=><div key={label} className="rounded-xl bg-white/[.04] p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold">{value}<span className="ml-1 text-xs font-normal text-slate-500">{unit}</span></p></div>)}</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2"><div><label className="mb-2 block text-sm text-slate-300">Miktar (gram)</label><input className="field" type="number" min="0.1" max="5000" step="0.1" value={amount} onChange={e=>setAmount(e.target.value)}/></div><div><label className="mb-2 block text-sm text-slate-300">Öğün</label><select className="field" value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Kahvaltı</option><option value="lunch">Öğle</option><option value="dinner">Akşam</option><option value="snack">Atıştırmalık</option></select></div></div>
        {Object.keys(selected.vitamins).length>0&&<p className="mt-3 text-xs text-slate-400">{Object.keys(selected.vitamins).length} mikro besin değeri de kayda eklenecek.</p>}
        <button onClick={save} disabled={saving||(!demo&&!userId)} className="primary-btn mt-5 flex w-full items-center justify-center gap-2 disabled:opacity-50"><Save size={16}/>{saving?"Kaydediliyor…":"Öğüne ekle"}</button>
      </div>}
    </section>
  </div></main>;
}