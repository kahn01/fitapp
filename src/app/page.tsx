"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, Apple, Flame, GlassWater, HeartPulse, LogOut, Moon, Plus, Settings2, Sparkles, Target, Utensils, Waves, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getGoalDetails, goalLabels, type GoalType } from "@/lib/calculations";
import Link from "next/link";

type Profile = { full_name?: string | null; calorie_goal?: number | null; tdee?: number | null; bmr?: number | null; goal_type?: GoalType | null; weight_kg?: number | null; protein_goal_g?:number|null; carbs_goal_g?:number|null; fat_goal_g?:number|null };
type MealLog = { id:string; food_name:string; meal_type:string; serving_size:number; serving_unit:string; calories:number; protein:number; carbs:number; fat:number; created_at:string };
const demoProfile: Profile = {};

export default function Home() {
  const [profile,setProfile] = useState<Profile>(demoProfile);
  const [configured,setConfigured] = useState(false);
  const [signedIn,setSignedIn] = useState(false);
  const [calories,setCalories] = useState(0);
  const [macros,setMacros] = useState({protein:0,carbs:0,fat:0});
  const [water,setWater] = useState(0);
  const [mealLogs,setMealLogs] = useState<MealLog[]>([]);
  const [deletingMeal,setDeletingMeal] = useState<string|null>(null);
  const [showGoal,setShowGoal] = useState(false);
  const [goal,setGoal] = useState(2000);
  const [goalProtein,setGoalProtein] = useState(120);
  const [goalCarbs,setGoalCarbs] = useState(250);
  const [goalFat,setGoalFat] = useState(65);
  const [macroEdited,setMacroEdited] = useState(false);
  const [todayLabel,setTodayLabel] = useState("");
  const [notice,setNotice] = useState("");
  useEffect(() => {
    setConfigured(isSupabaseConfigured());
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
    setTodayLabel(now.toLocaleDateString("tr-TR",{weekday:"long",day:"numeric",month:"long",year:"numeric"}));
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({data}) => {
      if (!data.user) return;
      setSignedIn(true);
      const [{data: row},{data: logs,error:logsError},{data: waterLogs},{data: meals}] = await Promise.all([
        supabase.from("profiles").select("full_name,calorie_goal,tdee,bmr,goal_type,weight_kg,protein_goal_g,carbs_goal_g,fat_goal_g").eq("id",data.user.id).maybeSingle(),
        supabase.from("food_logs").select("calories,protein,carbs,fat").eq("user_id",data.user.id).eq("logged_at",localDate),
        supabase.from("water_logs").select("amount_ml").eq("user_id",data.user.id).eq("logged_at",localDate),
        supabase.from("food_logs").select("id,food_name,meal_type,serving_size,serving_unit,calories,protein,carbs,fat,created_at").eq("user_id",data.user.id).eq("logged_at",localDate).order("created_at",{ascending:false}).limit(12)
      ]);
      if (meals) setMealLogs(meals as MealLog[]);
      if (row) { setProfile(row); const kcal=row.calorie_goal??2000;const p=row.protein_goal_g??Math.round((row.weight_kg??72)*1.6);const f=row.fat_goal_g??Math.round(kcal*.25/9);const c=row.carbs_goal_g??Math.max(0,Math.round((kcal-p*4-f*9)/4));setGoal(kcal);setGoalProtein(p);setGoalCarbs(c);setGoalFat(f); }
      if (waterLogs) setWater(Math.floor(waterLogs.reduce((sum,item)=>sum+Number(item.amount_ml||0),0)/250));
      if (!logsError && logs) {
        const totals = logs.reduce((sum,item)=>({calories:sum.calories+Number(item.calories||0),protein:sum.protein+Number(item.protein||0),carbs:sum.carbs+Number(item.carbs||0),fat:sum.fat+Number(item.fat||0)}),{calories:0,protein:0,carbs:0,fat:0});
        setCalories(Math.round(totals.calories));
        setMacros({protein:Math.round(totals.protein),carbs:Math.round(totals.carbs),fat:Math.round(totals.fat)});
      }
    });
  },[]);
  const target = profile.calorie_goal ?? goal;
  const remaining = Math.max(0,target-calories);
  const pct = Math.min(100,Math.round(calories/Math.max(1,target)*100));
  const goalInfo = useMemo(()=>getGoalDetails(profile.tdee ?? 2650,target),[profile.tdee,target]);
  const macroKcal=goalProtein*4+goalCarbs*4+goalFat*9;
  async function saveGoal() {
    if([goalProtein,goalCarbs,goalFat].some(v=>!Number.isFinite(v)||v<0||v>1000)||goalProtein===0||goalFat===0){setNotice("Makro hedeflerini kontrol et.");return;}
    if(Math.abs(macroKcal-goal)>Math.max(100,goal*.15)){setNotice("Makroların kalorisi hedefinden çok uzak. Gramları düzenle.");return;}
    const supabase=createClient();
    if (supabase && signedIn) {
      const {data:userData}=await supabase.auth.getUser();
      if(userData.user) {
        const {error}=await supabase.from("profiles").update({calorie_goal:goal,protein_goal_g:goalProtein,carbs_goal_g:goalCarbs,fat_goal_g:goalFat,goal_type:goalInfo.goalType,goal_percentage:goalInfo.percentage,updated_at:new Date().toISOString()}).eq("id",userData.user.id);
        if(error){setNotice("Hedef kaydedilemedi: "+error.message);return;}
      }
    }
    setProfile(p=>({...p,calorie_goal:goal,protein_goal_g:goalProtein,carbs_goal_g:goalCarbs,fat_goal_g:goalFat,goal_type:goalInfo.goalType})); setShowGoal(false); setNotice("Günlük hedef güncellendi.");
  }
  async function deleteMeal(id:string){
    if(!window.confirm("Bu öğün kaydını silmek istediğine emin misin?"))return;
    const supabase=createClient();if(!supabase)return;
    const {data}=await supabase.auth.getUser();if(!data.user)return;
    setDeletingMeal(id);
    const {error}=await supabase.from("food_logs").delete().eq("id",id).eq("user_id",data.user.id);
    if(error){setNotice("Öğün silinemedi: "+error.message);setDeletingMeal(null);return;}
    const removed=mealLogs.find(item=>item.id===id);
    setMealLogs(items=>items.filter(item=>item.id!==id));
    if(removed){setCalories(v=>Math.max(0,Math.round(v-Number(removed.calories||0))));setMacros(v=>({protein:Math.max(0,Math.round(v.protein-Number(removed.protein||0))),carbs:Math.max(0,Math.round(v.carbs-Number(removed.carbs||0))),fat:Math.max(0,Math.round(v.fat-Number(removed.fat||0)))}));}
    setDeletingMeal(null);setNotice("Öğün kaydı silindi.");
  }
  async function addWater(){
    const supabase=createClient();if(!supabase)return;
    const {data}=await supabase.auth.getUser();if(!data.user){setNotice("Su kaydetmek için giriş yap.");return;}
    const localDate=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    const {error}=await supabase.from("water_logs").insert({user_id:data.user.id,logged_at:localDate,amount_ml:250});
    if(error){setNotice("Su kaydedilemedi: "+error.message);return;}
    setWater(v=>v+1);setNotice("250 ml su eklendi.");
  }
  async function removeWater(){
    const supabase=createClient();if(!supabase||water<=0)return;
    const {data}=await supabase.auth.getUser();if(!data.user)return;
    const localDate=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    const {data:latest}=await supabase.from("water_logs").select("id").eq("user_id",data.user.id).eq("logged_at",localDate).order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(!latest)return;
    const {error}=await supabase.from("water_logs").delete().eq("id",latest.id);
    if(error){setNotice("Son su kaydı silinemedi.");return;}
    setWater(v=>Math.max(0,v-1));setNotice("Son 250 ml kaydı geri alındı.");
  }
  async function signOut(){const supabase=createClient();if(supabase)await supabase.auth.signOut();setSignedIn(false);setNotice("Oturum kapatıldı.");}
  const cards=[{label:"Protein",value:String(macros.protein),unit:"g",target:(profile.protein_goal_g??120)+" g hedef",color:"#67e8f9",width:Math.min(100,macros.protein/Math.max(1,profile.protein_goal_g??120)*100)},{label:"Karbonhidrat",value:String(macros.carbs),unit:"g",target:(profile.carbs_goal_g??260)+" g hedef",color:"#a78bfa",width:Math.min(100,macros.carbs/Math.max(1,profile.carbs_goal_g??260)*100)},{label:"Yağ",value:String(macros.fat),unit:"g",target:(profile.fat_goal_g??75)+" g hedef",color:"#fcd34d",width:Math.min(100,macros.fat/Math.max(1,profile.fat_goal_g??75)*100)}];
  return <main className="min-h-screen px-4 py-5 sm:px-7 lg:px-10">
    <div className="mx-auto max-w-7xl">
      <header className="flex items-center justify-between gap-3 py-3">
        <Link href="/" className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl border border-cyan-200/20 bg-cyan-200/10 text-cyan-200"><Moon size={20}/></div><div><div className="text-xl font-semibold tracking-tight">fit<span className="gradient-text">app</span></div><div className="text-[10px] uppercase tracking-[.24em] text-slate-500">Nourish your rhythm</div></div></Link>
        <div className="flex items-center gap-2"><span className="hidden rounded-full border border-white/10 px-3 py-2 text-xs text-slate-400 sm:inline-flex"><span className="mr-2 h-2 w-2 rounded-full bg-emerald-300"/> {configured ? (signedIn?"Hesap bağlı":"Bağlantı hazır"):"Önizleme modu"}</span>{signedIn?<button className="secondary-btn flex items-center gap-2 text-sm" onClick={signOut}><LogOut size={15}/> Çıkış</button>:<Link href="/auth" className="secondary-btn text-sm">Giriş yap</Link>}</div>
      </header>
      {!configured && <div className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.06] px-4 py-3 text-xs leading-5 text-amber-100/80">Önizleme modu: Supabase anahtarları henüz bağlanmadı. Arayüzü deneyebilirsin; hesap ve verilerin kalıcı kaydı için bağlantı yapılandırılmalı.</div>}
      <section className="mb-8 mt-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[.22em] text-cyan-200/70"><Sparkles size={14}/> {todayLabel || "Günlük görünüm"}</div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Merhaba, {profile.full_name?.split(" ")[0] || "bugün"}.</h1><p className="mt-2 text-sm text-slate-400">Küçük seçimler, sürdürülebilir sonuçlar.</p></div>
        <div className="flex flex-wrap gap-2"><Link href="/insights" className="secondary-btn flex items-center gap-2 text-sm"><Activity size={16}/> Haftalık analiz</Link><button onClick={()=>setShowGoal(true)} className="secondary-btn flex w-fit items-center gap-2 text-sm"><Settings2 size={16}/> Kalori hedefini düzenle</button></div>
      </section>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_.85fr]">
        <motion.section initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className="glass glow rounded-[28px] p-5 sm:p-7">
          <div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Bugünkü kalori</p><p className="mt-1 text-3xl font-semibold">{calories.toLocaleString("tr-TR")} <span className="text-sm font-normal text-slate-500">/ {target.toLocaleString("tr-TR")} kcal</span></p></div><div className="rounded-2xl bg-cyan-300/10 p-3 text-cyan-200"><Flame size={22}/></div></div>
          <div className="my-6 h-3 overflow-hidden rounded-full bg-white/[.07]"><motion.div initial={{width:0}} animate={{width:pct+"%"}} transition={{duration:.8,ease:"easeOut"}} className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-violet-400"/></div>
          <div className="flex flex-wrap items-end justify-between gap-4"><div><div className="text-3xl font-semibold text-cyan-100">{remaining.toLocaleString("tr-TR")}</div><div className="mt-1 text-xs text-slate-500">kcal kalan</div></div><div className="text-right"><div className="text-sm font-medium text-slate-200">%{pct}</div><div className="text-xs text-slate-500">hedefin tamamlandı</div></div></div>
          <div className="mt-6 flex flex-wrap items-center gap-2"><Link href="/food/add" className="primary-btn flex items-center gap-2 text-sm"><Plus size={16}/> Öğün ekle</Link></div>
        </motion.section>
        <motion.section initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{delay:.08}} className="glass rounded-[28px] p-5 sm:p-7">
          <div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Günlük hedef türü</p><h2 className="mt-1 text-2xl font-semibold">{goalLabels[profile.goal_type ?? goalInfo.goalType]}</h2></div><Target className="text-violet-200" size={24}/></div>
          <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-2xl border border-white/[.07] bg-white/[.035] p-4"><p className="text-xs text-slate-500">TDEE</p><p className="mt-1 text-xl font-semibold">{(profile.tdee??2650).toLocaleString("tr-TR")}</p><p className="text-[11px] text-slate-500">kcal / gün</p></div><div className="rounded-2xl border border-white/[.07] bg-white/[.035] p-4"><p className="text-xs text-slate-500">BMR</p><p className="mt-1 text-xl font-semibold">{(profile.bmr??1710).toLocaleString("tr-TR")}</p><p className="text-[11px] text-slate-500">kcal / gün</p></div></div>
          <div className="mt-4 flex items-center justify-between text-xs"><span className="text-slate-500">Bakım kalorisine göre</span><span className={goalInfo.percentage<0?"text-rose-300":goalInfo.percentage>0?"text-amber-200":"text-emerald-200"}>{goalInfo.percentage>0?"+":""}{goalInfo.percentage}%</span></div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Hedefler tahmindir; gerçek ihtiyaç zaman içindeki kilo ve performans eğilimine göre ayarlanır.</p>
        </motion.section>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <section className="glass rounded-[24px] p-5 md:col-span-2"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">Makro dengesi</h2><p className="mt-1 text-xs text-slate-500">Günlük protein, karbonhidrat ve yağ</p></div><Activity className="text-violet-200" size={20}/></div><div className="grid gap-5 sm:grid-cols-3">{cards.map(c=><div key={c.label}><div className="flex items-end justify-between"><span className="text-sm text-slate-300">{c.label}</span><span className="text-xs text-slate-500">{c.target}</span></div><div className="my-3 progress-track"><div className="h-full rounded-full" style={{width:c.width+"%",background:c.color}}/></div><p className="text-xl font-semibold">{c.value}<span className="ml-1 text-xs font-normal text-slate-500">{c.unit}</span></p></div>)}</div></section>
        <section className="glass rounded-[24px] p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Su takibi</h2><GlassWater className="text-cyan-200" size={20}/></div><p className="text-3xl font-semibold">{water}<span className="ml-1 text-sm font-normal text-slate-500">/ 8 bardak</span></p><p className="mt-1 text-xs text-slate-500">{(water*250).toLocaleString("tr-TR")} ml · 1 bardak = 250 ml</p><div className="my-4 grid grid-cols-8 gap-1">{Array.from({length:8},(_,i)=><div key={i} className={"h-8 rounded-md "+(i<water?"bg-cyan-300/70":"bg-white/[.07]")}/>)}</div><div className="flex gap-2"><button className="secondary-btn flex-1 text-xs" onClick={removeWater} disabled={!signedIn||water===0}>Geri al</button><button className="primary-btn flex-1 text-xs" onClick={addWater} disabled={!signedIn}>+ 250 ml su</button></div></section>
      </div>
      <section className="glass mt-5 rounded-[24px] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold">Bugünkü öğünlerin</h2><p className="mt-1 text-xs text-slate-500">Son eklenen 12 kayıt · Yanlış girişi buradan silebilirsin</p></div><Link href="/food/add" className="secondary-btn flex items-center gap-2 text-xs"><Plus size={14}/> Ekle</Link></div>
        {!signedIn?<p className="rounded-xl bg-white/[.035] p-4 text-sm text-slate-500">Öğün geçmişini görmek için giriş yap.</p>:mealLogs.length===0?<div className="rounded-xl border border-dashed border-white/10 p-6 text-center"><Utensils className="mx-auto mb-2 text-slate-500" size={22}/><p className="text-sm text-slate-300">Bugün henüz öğün kaydetmedin.</p><p className="mt-1 text-xs text-slate-500">İlk öğününü ekle, günlük özetin otomatik oluşsun.</p><Link href="/food/add" className="primary-btn mt-4 inline-flex items-center gap-2 text-xs"><Plus size={14}/> İlk öğünü ekle</Link></div>:<div className="divide-y divide-white/[.06]">{mealLogs.map(item=><div key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><Utensils size={17}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-100">{item.food_name}</p><p className="mt-1 text-[11px] text-slate-500">{({breakfast:"Kahvaltı",lunch:"Öğle",dinner:"Akşam",snack:"Atıştırmalık"} as Record<string,string>)[item.meal_type]||"Öğün"} · {item.serving_size} {item.serving_unit} · {new Date(item.created_at).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{Math.round(Number(item.calories)||0)} <span className="text-[10px] font-normal text-slate-500">kcal</span></p><p className="text-[10px] text-slate-500">P {Math.round(Number(item.protein)||0)}g</p></div><button type="button" aria-label={item.food_name+" kaydını sil"} disabled={deletingMeal===item.id} onClick={()=>deleteMeal(item.id)} className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-40"><Trash2 size={15}/></button></div>)}</div>}
      </section>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <section className="glass rounded-[24px] p-5"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-300/10 p-2 text-emerald-200"><HeartPulse size={18}/></div><div><h2 className="font-semibold">Vitamin & mineral takibi</h2><p className="text-xs text-slate-500">14 vitamin ve mineral için günlük alım yüzdeleri.</p></div></div><Link href="/insights" className="secondary-btn mt-4 flex w-full items-center justify-between text-sm">Mikro besinleri ve haftalık grafikleri aç <ArrowRight size={16}/></Link></section>
        <section className="glass rounded-[24px] p-5"><div className="flex items-center gap-3"><div className="rounded-xl bg-violet-300/10 p-2 text-violet-200"><Utensils size={18}/></div><div><h2 className="font-semibold">Öğün günlüğü</h2><p className="text-xs text-slate-500">Besin kayıtları günlük kalori ve makro toplamlarına yansır.</p></div></div><Link href="/food/add" className="secondary-btn mt-4 flex w-full items-center justify-between text-sm">Öğün ekle <ArrowRight size={16}/></Link></section>
      </div>
      <footer className="flex flex-col items-center justify-between gap-2 py-9 text-[11px] text-slate-600 sm:flex-row"><span>FitApp · Soft Lunar Glass</span><span>Verilerin kontrolü sende. İlerlemen sana ait.</span></footer>
    </div>
    <AnimatePresence>{showGoal&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4" onClick={()=>setShowGoal(false)}><motion.div initial={{y:18,scale:.97}} animate={{y:0,scale:1}} exit={{y:12,scale:.98}} onClick={e=>e.stopPropagation()} className="glass w-full max-w-md rounded-[26px] p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-semibold">Kalori hedefi</h2><p className="mt-1 text-xs text-slate-500">Bakım kalorisi: {profile.tdee??2650} kcal</p></div><button onClick={()=>setShowGoal(false)} className="text-slate-400">✕</button></div><label className="mb-2 block text-sm text-slate-300">Günlük hedef (kcal)</label><input className="field" type="number" min="1000" max="6000" value={goal} onChange={e=>{const next=Number(e.target.value);setGoal(next);if(!macroEdited&&next>0){const p=Math.round((profile.weight_kg??72)*1.6);const f=Math.round(next*.25/9);setGoalProtein(p);setGoalFat(f);setGoalCarbs(Math.max(0,Math.round((next-p*4-f*9)/4)));}}}/><div className="mt-4"><p className="mb-2 text-xs text-slate-400">Makro hedefleri (gram / gün)</p><div className="grid grid-cols-3 gap-2"><label className="text-xs text-slate-500">Protein<input className="field mt-1" type="number" min="1" value={goalProtein} onChange={e=>{setMacroEdited(true);setGoalProtein(Number(e.target.value));}}/></label><label className="text-xs text-slate-500">Karbonhidrat<input className="field mt-1" type="number" min="0" value={goalCarbs} onChange={e=>{setMacroEdited(true);setGoalCarbs(Number(e.target.value));}}/></label><label className="text-xs text-slate-500">Yağ<input className="field mt-1" type="number" min="1" value={goalFat} onChange={e=>{setMacroEdited(true);setGoalFat(Number(e.target.value));}}/></label></div><p className="mt-2 text-[11px] text-slate-500">Makrolardan hesaplanan enerji: {macroKcal.toLocaleString("tr-TR")} kcal</p></div><div className="mt-4 rounded-xl bg-white/[.04] p-3 text-sm"><span className="text-slate-400">Hedef türü: </span><span className="text-cyan-200">{goalLabels[goalInfo.goalType]}</span><span className="float-right text-slate-400">{goalInfo.percentage>0?"+":""}{goalInfo.percentage}%</span></div><button onClick={saveGoal} className="primary-btn mt-5 w-full">Hedefi kaydet</button></motion.div></motion.div>}</AnimatePresence>
    <AnimatePresence>{notice&&<motion.div initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl border border-cyan-200/20 bg-slate-900 px-4 py-3 text-sm shadow-xl">{notice}<button className="ml-4 text-slate-400" onClick={()=>setNotice("")}>✕</button></motion.div>}</AnimatePresence>
  </main>;
}