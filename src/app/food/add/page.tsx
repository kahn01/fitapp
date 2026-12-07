"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Moon, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  useEffect(() => {
    const sb = createClient();
    if (!sb) { setError("Veritabanı bağlantısı bulunamadı."); return; }
    sb.auth.getUser().then(({data}) => {
      if (!data.user) { router.replace("/auth"); return; }
      setUserId(data.user.id);
    });
  },[router]);

  async function save(e:React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!userId) { setError("Oturum bulunamadı. Yeniden giriş yap."); return; }
    const values = [amount,calories,protein,carbs,fat];
    if (values.some(v => !Number.isFinite(Number(v)) || Number(v) < 0) || Number(amount) === 0) {
      setError("Miktar ve besin değerleri sıfırdan küçük olamaz; miktar sıfır olamaz.");
      return;
    }
    const sb = createClient();
    if (!sb) return;
    setBusy(true);
    const {error:insertError} = await sb.from("food_logs").insert({
      user_id:userId,logged_at:new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),food_name:name.trim(),meal_type:meal,serving_size:Number(amount),serving_unit:unit,
      calories:Number(calories),protein:Number(protein),carbs:Number(carbs),fat:Number(fat),
      fiber:fiber===""?null:Number(fiber),sugar:sugar===""?null:Number(sugar),source:"custom"
    });
    setBusy(false);
    if (insertError) { setError("Kayıt eklenemedi: "+insertError.message); return; }
    router.push("/");
    router.refresh();
  }

  return <main className="min-h-screen px-4 py-8">
    <div className="mx-auto max-w-2xl">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Dashboard</Link>
      <section className="glass rounded-[28px] p-6 sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div>
          <div><p className="text-xs uppercase tracking-[.2em] text-cyan-200">Besin günlüğü</p><h1 className="mt-1 text-2xl font-semibold">Öğün ekle</h1><p className="mt-1 text-sm text-slate-400">Besin etiketindeki değerleri porsiyon miktarına göre gir.</p></div>
        </div>
        <form onSubmit={save} className="space-y-5">
          <div><label className="mb-2 block text-sm text-slate-300">Besin adı</label><input className="field" required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Örn. Yulaf ezmesi"/></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div><label className="mb-2 block text-sm text-slate-300">Öğün</label><select className="field" value={meal} onChange={e=>setMeal(e.target.value)}><option value="breakfast">Kahvaltı</option><option value="lunch">Öğle</option><option value="dinner">Akşam</option><option value="snack">Atıştırmalık</option></select></div>
            <div><label className="mb-2 block text-sm text-slate-300">Miktar</label><input className="field" type="number" min="0.1" step="0.1" required value={amount} onChange={e=>setAmount(e.target.value)}/></div>
            <div><label className="mb-2 block text-sm text-slate-300">Birim</label><select className="field" value={unit} onChange={e=>setUnit(e.target.value)}><option value="g">Gram</option><option value="ml">Mililitre</option><option value="piece">Adet</option></select></div>
          </div>
          <div><p className="mb-3 text-sm font-medium text-slate-200">Girilen miktarın besin değerleri</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Kalori (kcal)",calories,setCalories],["Protein (g)",protein,setProtein],["Karbonhidrat (g)",carbs,setCarbs],["Yağ (g)",fat,setFat],["Lif (g)",fiber,setFiber],["Şeker (g)",sugar,setSugar]].map(([label,value,setter])=><div key={String(label)}><label className="mb-2 block text-xs text-slate-400">{String(label)}</label><input className="field" type="number" min="0" step="0.1" value={String(value)} onChange={e=>(setter as (v:string)=>void)(e.target.value)}/></div>)}
          </div><p className="mt-2 text-xs text-slate-500">Değerleri ürünün etiketi veya güvenilir besin kaynağından, seçtiğin miktara göre gir.</p></div>
          {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button disabled={busy||!userId} className="primary-btn flex w-full items-center justify-center gap-2 disabled:opacity-50"><Save size={16}/>{busy?"Kaydediliyor…":"Besini kaydet"}</button>
        </form>
      </section>
    </div>
  </main>;
}
