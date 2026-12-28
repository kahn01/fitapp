"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Activity, Droplets, HeartPulse, LoaderCircle, Moon, Scale } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart, ReferenceLine, Line, LineChart } from "recharts";
import { readDemo } from "@/lib/demo";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { calculateNutrientTargets, nutrientInfo, nutrientKeys, nutrientToCanonical, type NutrientKey } from "@/lib/nutrients";

type Day = { hasFood:boolean; date:string; label:string; calories:number; protein:number; water:number };
type WeightPoint={date:string;label:string;weight:number};
type NutrientTotals = Record<NutrientKey,number>;
const emptyNutrients=()=>Object.fromEntries(nutrientKeys.map(key=>[key,0])) as NutrientTotals;
const localDate=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
const shiftDate=(date:string,days:number)=>{const d=new Date(date+"T12:00:00");d.setDate(d.getDate()+days);return localDate(d);};

export default function InsightsPage(){
  const router=useRouter();
  const demo=!isSupabaseConfigured();
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [gender,setGender]=useState<"male"|"female"|null>(null);
  const [age,setAge]=useState(25);
  const [calorieGoal,setCalorieGoal]=useState<number|null>(null);
  const [proteinGoal,setProteinGoal]=useState<number|null>(null);
  const [todayProtein,setTodayProtein]=useState(0);
  const [nutrientsWithData,setNutrientsWithData]=useState<NutrientKey[]>([]);
  const [week,setWeek]=useState<Day[]>([]);
  const [todayNutrients,setTodayNutrients]=useState<NutrientTotals>(emptyNutrients());
  const [todayLabel,setTodayLabel]=useState("");
  const [weightHistory,setWeightHistory]=useState<WeightPoint[]>([]);
  useEffect(()=>{
    let alive=true;
    async function load(){
      const sb=createClient();
      const diary=sb?null:readDemo();
      const userData=sb?(await sb.auth.getUser()).data:null;
      if(sb&&!userData?.user){router.replace("/auth");return;}
      const today=localDate(new Date());
      const start=shiftDate(today,-6);
      setTodayLabel(new Date().toLocaleDateString("tr-TR",{day:"numeric",month:"long"}));
      const [profileRes,foodRes,waterRes,weightRes]=sb && userData?.user ? await Promise.all([
        sb.from("profiles").select("gender,birth_date,calorie_goal,protein_goal_g").eq("id",userData.user.id).maybeSingle(),
        sb.from("food_logs").select("logged_at,calories,protein,vitamins").eq("user_id",userData.user.id).gte("logged_at",start).lte("logged_at",today),
        sb.from("water_logs").select("logged_at,amount_ml").eq("user_id",userData.user.id).gte("logged_at",start).lte("logged_at",today),
        sb.from("weight_logs").select("logged_at,weight_kg").eq("user_id",userData.user.id).gte("logged_at",shiftDate(today,-89)).lte("logged_at",today).order("logged_at",{ascending:true})
      ]) : [
        {data:{...diary?.profile,gender:null,birth_date:null},error:null},
        {data:diary?.foods??[],error:null},
        {data:diary?.water??[],error:null},
        {data:[],error:null}
      ] as const;
      if(!alive)return;
      if(profileRes.error||foodRes.error||waterRes.error||weightRes.error){setError("Analiz verileri yüklenemedi. Sayfayı yenile.");setLoading(false);return;}
      const profile=profileRes.data;
      const sex=profile?.gender==="male"||profile?.gender==="female"?profile.gender:null;
      setGender(sex);setCalorieGoal(profile?.calorie_goal??null);setProteinGoal(profile?.protein_goal_g??null);
      if(profile?.birth_date){
        const birth=new Date(profile.birth_date+"T12:00:00");
        const now=new Date();
        let years=now.getFullYear()-birth.getFullYear();
        if(now.getMonth()<birth.getMonth()||(now.getMonth()===birth.getMonth()&&now.getDate()<birth.getDate()))years--;
        if(Number.isFinite(years))setAge(years);
      }
      const days=Array.from({length:7},(_,i)=>{
        const date=shiftDate(start,i);
        return {date,hasFood:false,label:new Date(date+"T12:00:00").toLocaleDateString("tr-TR",{weekday:"short"}),calories:0,protein:0,water:0};
      });
      const byDate=new Map<string,Day>(days.map(d=>[d.date,d] as [string,Day]));
      let proteinToday=0;
      for(const item of foodRes.data??[]){
        const day=byDate.get(item.logged_at);if(!day)continue;
        day.hasFood=true;day.calories+=Number(item.calories??0);day.protein+=Number(item.protein??0);if(item.logged_at===today)proteinToday+=Number(item.protein??0);
      }
      for(const item of waterRes.data??[]){
        const day=byDate.get(item.logged_at);if(day)day.water+=Number(item.amount_ml??0);
      }
      setWeek(days.map(d=>({...d,calories:Math.round(d.calories),protein:Math.round(d.protein)})));
      setWeightHistory((weightRes.data??[]).map(item=>({date:item.logged_at,label:new Date(item.logged_at+"T12:00:00").toLocaleDateString("tr-TR",{day:"numeric",month:"short"}),weight:Number(item.weight_kg)})));
      const totals=emptyNutrients();
      const observed=new Set<NutrientKey>();
      for(const item of foodRes.data??[]){
        if(item.logged_at!==today||!item.vitamins||typeof item.vitamins!=="object")continue;
        const entries=item.vitamins as Record<string,unknown>;
        for(const key of nutrientKeys){
          const raw=entries[key];
          if(!raw||typeof raw!=="object")continue;
          const entry=raw as {value?:unknown;unit?:unknown};
          const value=Number(entry.value);
          if(Number.isFinite(value)&&value>=0){
            totals[key]+=nutrientToCanonical(value,String(entry.unit??nutrientInfo[key].unit),nutrientInfo[key].unit);
            observed.add(key);
          }
        }
      }
      setTodayNutrients(totals);setTodayProtein(Math.round(proteinToday));setNutrientsWithData(Array.from(observed));setLoading(false);
    }
    load().catch(()=>{if(alive){setError("Analizler yüklenemedi. Sayfayı yenile.");setLoading(false);}});
    return()=>{alive=false;};
  },[router]);
  const targets=useMemo(()=>calculateNutrientTargets(gender,age),[gender,age]);
  const loggedDays=week.filter(day=>day.hasFood).length;
  const averageCalories=loggedDays?Math.round(week.reduce((s,d)=>s+d.calories,0)/loggedDays):0;
  const averageProtein=loggedDays?Math.round(week.reduce((s,d)=>s+d.protein,0)/loggedDays):0;
  const totalWater=week.reduce((s,d)=>s+d.water,0);
  const latestWeight=weightHistory.at(-1)?.weight??null;
  const previousWeight=weightHistory.length>1?weightHistory.at(-2)?.weight??null:null;
  const weightChange=latestWeight!==null&&previousWeight!==null?Math.round((latestWeight-previousWeight)*10)/10:null;
  const month=new Date().getMonth()+1;
  const seasonalFoods=month===12||month<=2?["Mandalina","Portakal","Kivi","Nar","Ispanak","Pırasa","Karnabahar"]:month<=5?["Çilek","Enginar","Bezelye","Kuşkonmaz","Semizotu","Yeşillikler"]:month<=8?["Domates","Biber","Salatalık","Karpuz","Şeftali","Kayısı"]:["Üzüm","İncir","Elma","Armut","Balkabağı","Brokoli"];
  const nutrientFoods:Record<NutrientKey,string>={vitamin_a:"Havuç, ıspanak ve yumurta sarısı",vitamin_c:"Mevsim meyvesi, kırmızı biber ve maydanoz",vitamin_d:"Yağlı balık, yumurta ve D vitaminiyle zenginleştirilmiş süt",vitamin_e:"Badem, ay çekirdeği ve fındık",vitamin_b1:"Yulaf, kuru baklagil ve tam tahıl",vitamin_b2:"Yoğurt, süt ve yumurta",vitamin_b6:"Nohut, patates ve muz",vitamin_b9:"Ispanak, mercimek ve brokoli",vitamin_b12:"Balık, et, yumurta ve süt ürünleri",calcium:"Yoğurt, kefir, süt ve tahin",iron:"Kırmızı et, mercimek ve ıspanak; yanında C vitamini",magnesium:"Kabak çekirdeği, badem ve yulaf",potassium:"Patates, kuru kayısı ve muz",zinc:"Et, yumurta, kabak çekirdeği ve baklagil"};
  const lowNutrients=nutrientKeys.filter(key=>targets&&nutrientsWithData.includes(key)&&todayNutrients[key]<targets[key]*.6);
  const proteinIsLow=proteinGoal!==null&&todayProtein<proteinGoal*.65;

  const weekTitle=week.length?new Date(week[0].date+"T12:00:00").toLocaleDateString("tr-TR",{day:"numeric",month:"short"})+" – "+new Date(week[6].date+"T12:00:00").toLocaleDateString("tr-TR",{day:"numeric",month:"short"}):"Son 7 gün";
  return <main className="min-h-screen px-4 py-7 sm:px-7"><div className="mx-auto max-w-6xl">
    <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400"><ArrowLeft size={16}/> Günlük özet</Link>
    <header className="mb-7 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-2xl border border-cyan-200/20 bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div><div><p className="text-xs uppercase tracking-[.2em] text-cyan-200">FitApp analiz</p><h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Beslenme özeti</h1><p className="mt-1 text-sm text-slate-400">{weekTitle}</p></div></div>{!demo&&<Link href="/reports" className="secondary-btn text-xs">30 günlük rapor</Link>}</header>
    {loading?<div className="glass flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-slate-400"><LoaderCircle className="animate-spin"/> Analizler yükleniyor…</div>:error?<div className="glass rounded-2xl p-5 text-sm text-rose-200">{error}</div>:<>
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="glass rounded-2xl p-5"><p className="text-xs text-slate-500">Günlük ortalama kalori</p><p className="mt-2 text-3xl font-semibold">{averageCalories.toLocaleString("tr-TR")} <span className="text-sm font-normal text-slate-500">kcal</span></p>{calorieGoal&&<p className="mt-1 text-xs text-slate-500">Hedef {calorieGoal.toLocaleString("tr-TR")} kcal</p>}</div>
        <div className="glass rounded-2xl p-5"><p className="text-xs text-slate-500">Günlük ortalama protein</p><p className="mt-2 text-3xl font-semibold">{averageProtein} <span className="text-sm font-normal text-slate-500">g</span></p><p className="mt-1 text-xs text-slate-500">Son 7 gün</p></div>
        <div className="glass rounded-2xl p-5"><p className="text-xs text-slate-500">Toplam su</p><p className="mt-2 text-3xl font-semibold">{(totalWater/1000).toFixed(1)} <span className="text-sm font-normal text-slate-500">L</span></p><p className="mt-1 text-xs text-slate-500">Son 7 gün</p></div>
      </div>
      {!demo&&<section className="glass mb-5 rounded-[24px] p-5 sm:p-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Scale size={18} className="text-emerald-100"/><div><h2 className="font-semibold">Kilo eğilimi</h2><p className="text-xs text-slate-500">Son 90 günde kaydettiğin ölçümler</p></div></div><Link href="/profile" className="secondary-btn text-xs">Kilo kaydet</Link></div>{weightHistory.length>0?<><div className="mb-3 flex items-end gap-3"><p className="text-3xl font-semibold">{latestWeight?.toLocaleString("tr-TR",{minimumFractionDigits:1,maximumFractionDigits:1})} <span className="text-sm font-normal text-slate-500">kg</span></p>{weightChange!==null&&<span className={"mb-1 text-xs "+(weightChange<0?"text-emerald-100":weightChange>0?"text-amber-100":"text-slate-400")}>{weightChange>0?"+":""}{weightChange.toLocaleString("tr-TR")} kg son iki kayıt</span>}</div><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={weightHistory}><CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false}/><XAxis dataKey="label" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis domain={["dataMin - 1","dataMax + 1"]} tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{background:"#1a211f",border:"1px solid #2b3531",borderRadius:12}} formatter={(value:number)=>[value.toLocaleString("tr-TR")+" kg","Kilo"]}/><Line type="monotone" dataKey="weight" name="Kilo" stroke="#b9d7c7" strokeWidth={2.5} dot={{r:3,fill:"#b9d7c7"}} activeDot={{r:5}}/></LineChart></ResponsiveContainer></div></>:<div className="rounded-xl border border-dashed border-white/10 p-5"><p className="text-sm text-slate-300">Henüz kilo ölçümü kaydetmedin.</p><p className="mt-1 text-xs text-slate-500">Profil sayfasından düzenli ölçüm eklediğinde burada eğilimini göreceksin.</p><Link href="/profile" className="mt-3 inline-flex text-sm text-emerald-100">İlk kilonu kaydet →</Link></div>}<p className="mt-3 text-[11px] text-slate-500">Tek ölçüm yerine birkaç haftalık eğilimi değerlendir. Günlük dalgalanmalar normaldir.</p></section>}
      <section className="glass mb-5 rounded-[24px] p-5 sm:p-6"><div className="mb-4 flex items-center gap-2"><HeartPulse size={18} className="text-violet-200"/><div><h2 className="font-semibold">Bugün için küçük öneriler</h2><p className="text-xs text-slate-500">Kayıtlarına göre çalışan, API kullanmayan basit öneri motoru</p></div></div><div className="grid gap-3 md:grid-cols-2">{proteinGoal!==null&&<div className="rounded-xl border border-white/[.07] bg-white/[.03] p-4"><p className="text-xs font-medium text-cyan-100">Protein</p>{proteinIsLow?<><p className="mt-2 text-sm text-slate-200">Bugün {todayProtein} / {proteinGoal} g protein kaydettin. Hedefinin gerisindesin.</p><p className="mt-2 text-xs leading-5 text-slate-400">Pratik eklemeler: yoğurt veya kefir, yumurta, mercimek, ton balığı ya da tavuk.</p></>:<p className="mt-2 text-sm text-slate-300">Protein kaydın hedefinin en az %65&apos;ine ulaştı. Günün kalanında dengeli devam et.</p>}</div>}<div className="rounded-xl border border-white/[.07] bg-white/[.03] p-4"><p className="text-xs font-medium text-emerald-100">Mevsiminde beslen</p><p className="mt-2 text-sm text-slate-200">Bu dönemde öne çıkanlar: {seasonalFoods.slice(0,4).join(", ")}.</p><p className="mt-2 text-xs leading-5 text-slate-400">Mevsim ürünlerini öğünlerine eklemek çeşitliliği artırır.</p></div>{lowNutrients.slice(0,4).map(key=><div key={key} className="rounded-xl border border-amber-200/10 bg-amber-200/[.035] p-4"><p className="text-xs font-medium text-amber-100">{nutrientInfo[key].label} kaydın düşük</p><p className="mt-2 text-sm text-slate-200">Bugünkü kayıtlarda hedefin %{Math.round(todayNutrients[key]/(targets?.[key]||1)*100)} kadarı görünüyor.</p><p className="mt-2 text-xs leading-5 text-slate-400">Besin seçenekleri: {key==="vitamin_c"?seasonalFoods.slice(0,3).join(", "):nutrientFoods[key]}.</p></div>)}</div><p className="mt-4 text-[11px] leading-5 text-slate-500">Bu öneriler yapay zekâ veya tıbbi değerlendirme değildir; kayıtlı besin verilerine dayalı basit kurallardır. Etiket/mikro besin verisi olmayan besinler eksik alım gibi sayılmaz. Özellikle D vitamini ve demir gibi konularda yalnızca uygulama önerisiyle takviye kullanma.</p></section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="glass rounded-[24px] p-5"><div className="mb-4 flex items-center gap-2"><Activity size={18} className="text-cyan-200"/><div><h2 className="font-semibold">Kalori eğilimi</h2><p className="text-xs text-slate-500">Günlük alınan enerji</p></div></div><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={week}><defs><linearGradient id="calorieFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#67e8f9" stopOpacity={0.35}/><stop offset="95%" stopColor="#67e8f9" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false}/><XAxis dataKey="label" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{background:"#111827",border:"1px solid rgba(255,255,255,.12)",borderRadius:12}}/><Area type="monotone" dataKey="calories" name="Kalori" stroke="#67e8f9" fill="url(#calorieFill)" strokeWidth={2.5}/>{calorieGoal&&<ReferenceLine y={calorieGoal} stroke="#a78bfa" strokeDasharray="5 5" label={{value:"Hedef",fill:"#a78bfa",fontSize:10}}/>}</AreaChart></ResponsiveContainer></div></section>
        <section className="glass rounded-[24px] p-5"><div className="mb-4 flex items-center gap-2"><HeartPulse size={18} className="text-violet-200"/><div><h2 className="font-semibold">Protein eğilimi</h2><p className="text-xs text-slate-500">Günlük protein alımı</p></div></div><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={week}><CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false}/><XAxis dataKey="label" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false} width={35}/><Tooltip contentStyle={{background:"#111827",border:"1px solid rgba(255,255,255,.12)",borderRadius:12}}/><Bar dataKey="protein" name="Protein (g)" fill="#a78bfa" radius={[7,7,0,0]}/></BarChart></ResponsiveContainer></div></section>
        <section className="glass rounded-[24px] p-5 lg:col-span-2"><div className="mb-4 flex items-center gap-2"><Droplets size={18} className="text-cyan-200"/><div><h2 className="font-semibold">Su tüketimi</h2><p className="text-xs text-slate-500">Günlük toplam, mililitre</p></div></div><div className="h-56 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={week}><CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false}/><XAxis dataKey="label" tick={{fill:"#94a3b8",fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#64748b",fontSize:10}} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{background:"#111827",border:"1px solid rgba(255,255,255,.12)",borderRadius:12}}/><Bar dataKey="water" name="Su (ml)" fill="#67e8f9" radius={[7,7,0,0]}/></BarChart></ResponsiveContainer></div></section>
      </div>
      <section className="glass mt-5 rounded-[24px] p-5 sm:p-6"><div className="mb-5 flex items-center gap-3"><div className="rounded-xl bg-emerald-300/10 p-2 text-emerald-200"><HeartPulse size={19}/></div><div><h2 className="font-semibold">Vitamin ve mineral takibi</h2><p className="mt-1 text-xs text-slate-500">{todayLabel} · Kaydedilmiş besinlerden hesaplanır</p></div></div>
        {!demo&&!targets&&<p className="mb-4 rounded-xl border border-amber-200/15 bg-amber-200/[.05] p-3 text-xs text-amber-100">Kişisel günlük hedef yüzdelerini görmek için profilinde cinsiyet ve doğum tarihini tamamla. Mikro besin toplamları yine gösterilir.</p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{nutrientKeys.map(key=>{
          if(!nutrientsWithData.includes(key))return <div key={key} className="flex items-center justify-between rounded-xl border border-white/10 p-3 text-sm"><span>{nutrientInfo[key].label}</span><span className="text-xs text-slate-400">Veri yok</span></div>;
          const info=nutrientInfo[key];const value=todayNutrients[key];const target=targets?.[key];const pct=target?Math.min(100,Math.round(value/target*100)):null;
          return <div key={key} className="rounded-xl border border-white/[.07] bg-white/[.025] p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm text-slate-200">{info.label}</span><span className="text-xs tabular-nums text-slate-400">{value.toFixed(value<10?2:1)} {info.unit}{target?" / "+target+" "+info.unit:""}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-300" style={{width:(pct??0)+"%"}}/></div><p className="mt-2 text-[11px] text-slate-500">{pct===null?"Hedef için profil bilgisi gerekli":"Günlük referansın %"+Math.round(value/(target??1)*100)+" kadarı"}</p></div>;
        })}</div>
        <p className="mt-4 text-[11px] leading-5 text-slate-500">Referanslar yaş ve cinsiyete göre değişen genel RDA/AI değerleridir; tıbbi öneri değildir. Yalnızca veri tabanında mikro besin değeri bulunan ürünler toplama katılır. Eksik veri, sıfır alım anlamına gelmez.</p>
      </section>
    </>}
    <footer className="py-8 text-center text-[11px] text-slate-600">FitApp · {demo?"Demo modu":"Veriler yalnızca hesabına aittir"}</footer>
  </div></main>;
}
