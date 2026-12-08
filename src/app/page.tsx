"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, ChevronLeft, ChevronRight, Pencil, Flame, GlassWater, HeartPulse, LogOut, Moon, Plus, Settings2, Target, Utensils, Trash2, Copy } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getGoalDetails, goalLabels, type GoalType } from "@/lib/calculations";
import Link from "next/link";
import { readLogDate, shiftDate, toLocalDate } from "@/lib/dates";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { CalorieRing } from "@/components/CalorieRing";

type Profile = { full_name?: string | null; calorie_goal?: number | null; tdee?: number | null; bmr?: number | null; goal_type?: GoalType | null; weight_kg?: number | null; protein_goal_g?:number|null; carbs_goal_g?:number|null; fat_goal_g?:number|null };
type MealLog = { id:string; food_name:string; meal_type:string; serving_size:number; serving_unit:string; calories:number; protein:number; carbs:number; fat:number; fiber:number|null; sugar:number|null; vitamins:Record<string,{value:number;unit:string}>; source:string|null; external_id:string|null; brand:string|null; image_url:string|null; created_at:string };
const demoProfile: Profile = {};
const rise = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, ease: "easeOut" as const, delay: 0.05 * i } });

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
  const [selectedDate,setSelectedDate] = useState("");
  const [reloadKey,setReloadKey] = useState(0);
  const [editingMeal,setEditingMeal] = useState<MealLog|null>(null);
  const [editAmount,setEditAmount] = useState("");
  const [editMealType,setEditMealType] = useState("breakfast");
  const [savingEdit,setSavingEdit] = useState(false);
  const [loading,setLoading] = useState(false);
  useEffect(() => {
    setConfigured(isSupabaseConfigured());
    setSelectedDate(readLogDate());
  },[]);
  useEffect(() => {
    if (!selectedDate) return;
    let alive = true;
    setTodayLabel(new Date(selectedDate+"T12:00:00").toLocaleDateString("tr-TR",{weekday:"long",day:"numeric",month:"long",year:"numeric"}));
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    supabase.auth.getUser().then(async ({data}) => {
      if (!data.user || !alive) return;
      setSignedIn(true);
      const [{data: row},{data: logs,error:logsError},{data: waterLogs},{data: meals}] = await Promise.all([
        supabase.from("profiles").select("full_name,calorie_goal,tdee,bmr,goal_type,weight_kg,protein_goal_g,carbs_goal_g,fat_goal_g").eq("id",data.user.id).maybeSingle(),
        supabase.from("food_logs").select("calories,protein,carbs,fat").eq("user_id",data.user.id).eq("logged_at",selectedDate),
        supabase.from("water_logs").select("amount_ml").eq("user_id",data.user.id).eq("logged_at",selectedDate),
        supabase.from("food_logs").select("id,food_name,meal_type,serving_size,serving_unit,calories,protein,carbs,fat,fiber,sugar,vitamins,source,external_id,brand,image_url,created_at").eq("user_id",data.user.id).eq("logged_at",selectedDate).order("created_at",{ascending:false}).limit(30)
      ]);
      if (!alive) return;
      setMealLogs((meals ?? []) as MealLog[]);
      if (row) { setProfile(row); const kcal=row.calorie_goal??2000;const p=row.protein_goal_g??Math.round((row.weight_kg??72)*1.6);const f=row.fat_goal_g??Math.round(kcal*.25/9);const c=row.carbs_goal_g??Math.max(0,Math.round((kcal-p*4-f*9)/4));setGoal(kcal);setGoalProtein(p);setGoalCarbs(c);setGoalFat(f); }
      setWater(Math.floor((waterLogs ?? []).reduce((sum,item)=>sum+Number(item.amount_ml||0),0)/250));
      if (!logsError) {
        const totals = (logs ?? []).reduce((sum,item)=>({calories:sum.calories+Number(item.calories||0),protein:sum.protein+Number(item.protein||0),carbs:sum.carbs+Number(item.carbs||0),fat:sum.fat+Number(item.fat||0)}),{calories:0,protein:0,carbs:0,fat:0});
        setCalories(Math.round(totals.calories));
        setMacros({protein:Math.round(totals.protein),carbs:Math.round(totals.carbs),fat:Math.round(totals.fat)});
      }
    }).catch(() => { if (alive) setNotice("Günlük veriler yüklenemedi. Bağlantını kontrol et."); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  },[selectedDate,reloadKey]);
  const isToday = !selectedDate || selectedDate === toLocalDate(new Date());
  const addLink = isToday ? "/food/add" : "/food/add?date="+selectedDate;
  const hasProfile = Boolean(profile.calorie_goal && profile.tdee && profile.bmr);
  const target = profile.calorie_goal ?? goal;
  const pct = hasProfile ? Math.min(100,Math.round(calories/Math.max(1,target)*100)) : 0;
  const goalInfo = useMemo(()=>getGoalDetails(profile.tdee ?? target,target),[profile.tdee,target]);
  const remainingCalories = Math.max(0,target-calories);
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
  async function repeatMeal(item:MealLog){const supabase=createClient();if(!supabase)return;const {data}=await supabase.auth.getUser();if(!data.user)return;const {error}=await supabase.from("food_logs").insert({user_id:data.user.id,logged_at:selectedDate,meal_type:item.meal_type,food_name:item.food_name,serving_size:item.serving_size,serving_unit:item.serving_unit,calories:item.calories,protein:item.protein,carbs:item.carbs,fat:item.fat,fiber:item.fiber,sugar:item.sugar,vitamins:item.vitamins??{},source:item.source??"custom",external_id:item.external_id,brand:item.brand,image_url:item.image_url});if(error){setNotice("Öğün tekrarlanamadı: "+error.message);return;}setNotice(item.food_name+" yeniden eklendi.");setReloadKey(v=>v+1);}
  const mealGroups=[{key:"breakfast",label:"Kahvaltı"},{key:"lunch",label:"Öğle"},{key:"dinner",label:"Akşam"},{key:"snack",label:"Atıştırmalık"}].map(group=>({...group,items:mealLogs.filter(item=>item.meal_type===group.key)})).filter(group=>group.items.length>0);
  function openEdit(item:MealLog){setEditingMeal(item);setEditAmount(String(item.serving_size));setEditMealType(item.meal_type);}
  async function saveEdit(){
    if(!editingMeal||savingEdit)return;
    const qty=Number(editAmount);
    if(!Number.isFinite(qty)||qty<=0||qty>5000){setNotice("Miktar 0 ile 5000 arasında olmalı.");return;}
    const supabase=createClient();if(!supabase)return;
    setSavingEdit(true);
    try {
      const {data:userData,error:userError}=await supabase.auth.getUser();
      if(userError||!userData.user){setNotice("Düzenlemek için giriş yap.");return;}
      const {data:row,error:readError}=await supabase.from("food_logs").select("serving_size,calories,protein,carbs,fat,fiber,sugar,vitamins").eq("id",editingMeal.id).eq("user_id",userData.user.id).maybeSingle();
      if(readError||!row){setNotice("Kayıt okunamadı.");return;}
      const oldSize=Number(row.serving_size);
      if(!Number.isFinite(oldSize)||oldSize<=0){setNotice("Bu kaydın porsiyonu hesaplanamadı. Silip yeniden ekle.");return;}
      const factor=qty/oldSize;
      const scale=(v:unknown)=>Math.round(Number(v??0)*factor*10)/10;
      const scaleOptional=(v:unknown)=>v===null||v===undefined?null:scale(v);
      const vitamins=row.vitamins&&typeof row.vitamins==="object"&&!Array.isArray(row.vitamins)?Object.fromEntries(Object.entries(row.vitamins as Record<string,{value?:unknown;unit?:unknown}>).map(([key,n])=>[key,{...n,value:Math.round(Number(n?.value??0)*factor*1000)/1000}])):row.vitamins??{};
      const {data:updated,error}=await supabase.from("food_logs").update({
        meal_type:editMealType,serving_size:qty,calories:scale(row.calories),protein:scale(row.protein),carbs:scale(row.carbs),fat:scale(row.fat),fiber:scaleOptional(row.fiber),sugar:scaleOptional(row.sugar),vitamins
      }).eq("id",editingMeal.id).eq("user_id",userData.user.id).select("id");
      if(error){setNotice("Öğün güncellenemedi: "+error.message);return;}
      if(!updated||updated.length===0){setNotice("Güncelleme izni yok. food_logs UPDATE RLS politikasını kontrol et.");return;}
      setEditingMeal(null);setReloadKey(k=>k+1);setNotice("Öğün güncellendi.");
    } catch {
      setNotice("Öğün güncellenirken beklenmeyen bir hata oluştu.");
    } finally {
      setSavingEdit(false);
    }
  }
  async function addWater(){
    const supabase=createClient();if(!supabase)return;
    const {data}=await supabase.auth.getUser();if(!data.user){setNotice("Su kaydetmek için giriş yap.");return;}
    const localDate=selectedDate||toLocalDate(new Date());
    const {error}=await supabase.from("water_logs").insert({user_id:data.user.id,logged_at:localDate,amount_ml:250});
    if(error){setNotice("Su kaydedilemedi: "+error.message);return;}
    setWater(v=>v+1);setNotice("250 ml su eklendi.");
  }
  async function removeWater(){
    const supabase=createClient();if(!supabase||water<=0)return;
    const {data}=await supabase.auth.getUser();if(!data.user)return;
    const localDate=selectedDate||toLocalDate(new Date());
    const {data:latest}=await supabase.from("water_logs").select("id").eq("user_id",data.user.id).eq("logged_at",localDate).order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(!latest)return;
    const {error}=await supabase.from("water_logs").delete().eq("id",latest.id);
    if(error){setNotice("Son su kaydı silinemedi.");return;}
    setWater(v=>Math.max(0,v-1));setNotice("Son 250 ml kaydı geri alındı.");
  }
  async function signOut(){const supabase=createClient();if(supabase)await supabase.auth.signOut();setSignedIn(false);setNotice("Oturum kapatıldı.");}
  const cards=[{label:"Protein",value:String(macros.protein),unit:"g",target:profile.protein_goal_g?profile.protein_goal_g+" g hedef":"Hedef belirlenmedi",color:"#b8d8c8",width:profile.protein_goal_g?Math.min(100,macros.protein/profile.protein_goal_g*100):0},{label:"Karbonhidrat",value:String(macros.carbs),unit:"g",target:profile.carbs_goal_g?profile.carbs_goal_g+" g hedef":"Hedef belirlenmedi",color:"#b8c9d8",width:profile.carbs_goal_g?Math.min(100,macros.carbs/profile.carbs_goal_g*100):0},{label:"Yağ",value:String(macros.fat),unit:"g",target:profile.fat_goal_g?profile.fat_goal_g+" g hedef":"Hedef belirlenmedi",color:"#d8c9b8",width:profile.fat_goal_g?Math.min(100,macros.fat/profile.fat_goal_g*100):0}];
  return <main className="min-h-screen px-4 py-5 sm:px-7 lg:px-10">
    <div className="mx-auto max-w-7xl">
      <header className="flex items-center justify-between gap-3 py-3">
        <Link href="/" className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-2xl border border-cyan-200/20 bg-cyan-200/10 text-cyan-200"><Moon size={20}/></div><div><div className="text-xl font-semibold tracking-tight">fit<span className="gradient-text">app</span></div><div className="text-[10px] tracking-wide text-slate-500">Günlük beslenme takibin</div></div></Link>
        <div className="flex items-center gap-2"><span className="hidden rounded-full border border-white/10 px-3 py-2 text-xs text-slate-400 sm:inline-flex"><span className="mr-2 h-2 w-2 rounded-full bg-emerald-300"/> {configured ? (signedIn?"Hesap bağlı":"Bağlantı hazır"):"Önizleme modu"}</span>{signedIn?<button className="secondary-btn flex items-center gap-2 text-sm" onClick={signOut}><LogOut size={15}/> Çıkış</button>:<Link href="/auth" className="secondary-btn text-sm">Giriş yap</Link>}</div>
      </header>
      {!configured && <div className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.06] px-4 py-3 text-xs leading-5 text-amber-100/80">Önizleme modu: Supabase anahtarları henüz bağlanmadı. Arayüzü deneyebilirsin; hesap ve verilerin kalıcı kaydı için bağlantı yapılandırılmalı.</div>}
      <section className="mb-8 mt-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><div className="mb-3 flex flex-wrap items-center gap-2"><button type="button" aria-label="Önceki gün" onClick={()=>setSelectedDate(d=>shiftDate(d||toLocalDate(new Date()),-1))} className="secondary-btn p-2"><ChevronLeft size={16}/></button><div className="flex items-center gap-2 text-xs font-medium tracking-wide text-emerald-200/80"><AnimatePresence mode="wait" initial={false}><motion.span key={todayLabel} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:.18}}>{todayLabel || "Günlük görünüm"}</motion.span></AnimatePresence></div><button type="button" aria-label="Sonraki gün" disabled={isToday} onClick={()=>setSelectedDate(d=>shiftDate(d,1))} className="secondary-btn p-2 disabled:opacity-30"><ChevronRight size={16}/></button>{!isToday&&<button type="button" onClick={()=>setSelectedDate(toLocalDate(new Date()))} className="secondary-btn px-3 py-1.5 text-xs">Bugüne dön</button>}</div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{profile.full_name?.split(" ")[0] ? "Merhaba, "+profile.full_name.split(" ")[0] : "Bugün nasıl gidiyor?"}</h1><p className="mt-2 text-sm text-slate-400">{isToday ? "Günlük kayıtlarını tek yerden yönet." : "Geçmiş gün kayıtlarını görüntülüyorsun."}</p></div>
        <div className="flex flex-wrap gap-2"><Link href="/insights" className="secondary-btn flex items-center gap-2 text-sm"><Activity size={16}/> Analizler</Link>{hasProfile ? <button onClick={()=>setShowGoal(true)} className="secondary-btn flex w-fit items-center gap-2 text-sm"><Settings2 size={16}/> Hedefi düzenle</button> : <Link href="/profile" className="primary-btn flex w-fit items-center gap-2 text-sm"><Target size={16}/> Profilini tamamla</Link>}</div>
      </section>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_.85fr]">
        <motion.section initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} className="glass rounded-[24px] p-5 sm:p-7">
          <div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">{isToday?"Bugünün özeti":"Gün özeti"}</p><h2 className="mt-1 text-xl font-semibold">Kalori takibi</h2></div><div className="rounded-xl bg-emerald-200/10 p-3 text-emerald-100"><Flame size={21}/></div></div>
          {hasProfile ? <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:justify-between"><div className={loading?"opacity-50":"opacity-100"}><CalorieRing consumed={calories} target={target}/></div><div className="grid w-full grid-cols-3 gap-3 sm:w-auto sm:min-w-[250px] sm:grid-cols-1 sm:text-right"><div><p className="text-xs text-slate-500">Alınan</p><p className="mt-1 text-2xl font-semibold"><AnimatedNumber value={calories}/> <span className="text-xs font-normal text-slate-500">kcal</span></p></div><div><p className="text-xs text-slate-500">Günlük hedef</p><p className="mt-1 text-2xl font-semibold">{target.toLocaleString("tr-TR")} <span className="text-xs font-normal text-slate-500">kcal</span></p></div><div><p className="text-xs text-slate-500">Kalan</p><p className="mt-1 text-2xl font-semibold text-emerald-100"><AnimatedNumber value={remainingCalories}/> <span className="text-xs font-normal text-slate-500">kcal</span></p></div></div></div> : <div className="mt-5 rounded-xl border border-dashed border-white/10 p-5"><p className="font-medium">Kişisel hedefin henüz oluşturulmadı.</p><p className="mt-1 text-sm text-slate-400">Boy, kilo ve aktivite bilgilerini girerek sana uygun başlangıç hedefini belirle.</p><Link href="/profile" className="primary-btn mt-4 inline-flex items-center gap-2 text-sm"><Target size={16}/> Profili tamamla</Link></div>}
          <div className="mt-6 flex flex-wrap items-center gap-2"><Link href={addLink} className="primary-btn flex items-center gap-2 text-sm"><Plus size={16}/> Öğün ekle</Link><Link href={addLink} className="secondary-btn flex items-center gap-2 text-sm"><Utensils size={15}/> Besin ara</Link></div>
        </motion.section>
        <motion.section initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{delay:.05}} className="glass rounded-[24px] p-5 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-400">Beslenme hedefin</p><h2 className="mt-1 text-xl font-semibold">{hasProfile ? goalLabels[profile.goal_type ?? goalInfo.goalType] : "Hedef ayarı"}</h2></div><Target className="text-emerald-100" size={22}/></div>{hasProfile ? <><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><p className="text-xs text-slate-500">Günlük enerji ihtiyacı</p><p className="mt-1 text-xl font-semibold">{profile.tdee?.toLocaleString("tr-TR")}</p><p className="text-[11px] text-slate-500">kcal / gün</p></div><div className="rounded-xl border border-white/[.07] bg-white/[.025] p-4"><p className="text-xs text-slate-500">Bazal metabolizma</p><p className="mt-1 text-xl font-semibold">{profile.bmr?.toLocaleString("tr-TR")}</p><p className="text-[11px] text-slate-500">kcal / gün</p></div></div><div className="mt-4 flex items-center justify-between text-xs"><span className="text-slate-500">Bakım kalorisine göre hedef</span><span className="text-emerald-100">{goalInfo.percentage>0?"+":""}{goalInfo.percentage}%</span></div><p className="mt-3 text-xs leading-5 text-slate-500">Hesaplanan değerler tahmindir; zaman içindeki kilo ve performans eğilimiyle değerlendirilmelidir.</p></> : <div className="mt-4 rounded-xl bg-white/[.025] p-4"><p className="text-sm text-slate-300">Henüz profil bilgisi yok.</p><p className="mt-1 text-xs text-slate-500">Gerçek hedeflerini görmek için profilini tamamla.</p><Link href="/profile" className="mt-3 inline-flex items-center gap-2 text-sm text-emerald-100">Profil ayarlarına git <ArrowRight size={15}/></Link></div>}</motion.section>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-[1.35fr_.85fr]">
        <motion.section {...rise(2)} className="glass rounded-[24px] p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">Makro dengesi</h2><p className="mt-1 text-xs text-slate-500">Günlük protein, karbonhidrat ve yağ</p></div><Activity className="text-violet-200" size={20}/></div><div className={"grid gap-5 transition-opacity duration-300 sm:grid-cols-3 "+(loading?"opacity-60":"opacity-100")}>{cards.map(c=><div key={c.label}><div className="flex items-end justify-between"><span className="text-sm text-slate-300">{c.label}</span><span className="text-xs text-slate-500">{c.target}</span></div><div className="my-3 progress-track"><motion.div className="h-full rounded-full" style={{background:c.color}} initial={false} animate={{width:c.width+"%"}} transition={{type:"spring",stiffness:90,damping:20}}/></div><p className="text-xl font-semibold"><AnimatedNumber value={Number(c.value)}/><span className="ml-1 text-xs font-normal text-slate-500">{c.unit}</span></p></div>)}</div></motion.section>
        <motion.section {...rise(3)} className="glass rounded-[24px] p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Su takibi</h2><GlassWater className="text-cyan-200" size={20}/></div><p className="text-3xl font-semibold"><AnimatedNumber value={water}/><span className="ml-1 text-sm font-normal text-slate-500">/ 8 bardak</span></p><p className="mt-1 text-xs text-slate-500">{(water*250).toLocaleString("tr-TR")} ml · 1 bardak = 250 ml</p><div className="my-4 grid grid-cols-8 gap-1">{Array.from({length:8},(_,i)=><motion.div key={i} initial={false} animate={{backgroundColor:i<water?"rgba(103,232,249,.7)":"rgba(255,255,255,.07)",scale:i<water?1:.94}} transition={{type:"spring",stiffness:300,damping:20}} className="h-8 rounded-md"/>)}</div><div className="flex gap-2"><button className="secondary-btn flex-1 text-xs" onClick={removeWater} disabled={!signedIn||water===0}>Geri al</button><button className="primary-btn flex-1 text-xs" onClick={addWater} disabled={!signedIn}>+ 250 ml su</button></div></motion.section>
      </div>
      <motion.section {...rise(4)} className="glass mt-5 rounded-[24px] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold">{isToday?"Bugünkü öğünlerin":"Bu günün öğünleri"}</h2><p className="mt-1 text-xs text-slate-500">Öğünlerini buradan düzenleyebilir veya silebilirsin</p></div><Link href={addLink} className="secondary-btn flex items-center gap-2 text-xs"><Plus size={14}/> Ekle</Link></div>
        {!signedIn?<p className="rounded-xl bg-white/[.035] p-4 text-sm text-slate-500">Öğün geçmişini görmek için giriş yap.</p>:mealLogs.length===0?<div className="rounded-xl border border-dashed border-white/10 p-6 text-center"><Utensils className="mx-auto mb-2 text-slate-500" size={22}/><p className="text-sm text-slate-300">{isToday?"Bugün henüz öğün kaydetmedin.":"Bu gün için öğün kaydı yok."}</p><p className="mt-1 text-xs text-slate-500">İlk öğününü ekle, günlük özetin otomatik oluşsun.</p><Link href={addLink} className="primary-btn mt-4 inline-flex items-center gap-2 text-xs"><Plus size={14}/> İlk öğünü ekle</Link></div>:<div className="space-y-4">{mealGroups.map(group=><section key={group.key} className="overflow-hidden rounded-xl border border-white/[.07] bg-white/[.015]"><div className="flex items-center justify-between border-b border-white/[.06] px-3 py-2.5"><h3 className="text-sm font-medium text-slate-200">{group.label}</h3><span className="text-[11px] text-slate-500">{group.items.length} kayıt · {Math.round(group.items.reduce((sum,item)=>sum+Number(item.calories||0),0))} kcal</span></div><div className="divide-y divide-white/[.05] px-3">{group.items.map(item=><motion.div layout key={item.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,x:-28}} transition={{duration:.2,ease:"easeOut"}} className="flex items-center gap-1.5 py-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#202925] text-emerald-100"><Utensils size={16}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-100">{item.food_name}</p><p className="mt-1 text-[11px] text-slate-500">{item.serving_size} {item.serving_unit} · {new Date(item.created_at).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{Math.round(Number(item.calories)||0)} <span className="text-[10px] font-normal text-slate-500">kcal</span></p><p className="text-[10px] text-slate-500">P {Math.round(Number(item.protein)||0)}g</p></div><button type="button" aria-label={item.food_name+" tekrar ekle"} title="Aynı porsiyonu tekrar ekle" onClick={()=>repeatMeal(item)} className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-200/10 hover:text-emerald-100"><Copy size={14}/></button><button type="button" aria-label={item.food_name+" kaydını düzenle"} onClick={()=>openEdit(item)} className="rounded-lg p-2 text-slate-500 transition hover:bg-white/[.06] hover:text-slate-200"><Pencil size={14}/></button><button type="button" aria-label={item.food_name+" kaydını sil"} disabled={deletingMeal===item.id} onClick={()=>deleteMeal(item.id)} className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-40"><Trash2 size={14}/></button></motion.div>)}</div></section>)}</div>}
      </motion.section>
      <motion.section {...rise(5)} className="glass mt-5 rounded-[24px] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-200/10 p-2 text-emerald-100"><HeartPulse size={18}/></div><div><h2 className="font-semibold">Vitamin ve mineral detayları</h2><p className="text-xs text-slate-500">14 mikro besin ve haftalık eğilimler.</p></div></div><Link href="/insights" className="secondary-btn inline-flex items-center gap-2 text-sm">Analizleri aç <ArrowRight size={15}/></Link></div></motion.section>
      <section className="glass mt-5 rounded-[24px] p-5 sm:p-6"><div className="mb-4"><h2 className="font-semibold">Fitness merkezi</h2><p className="mt-1 text-xs text-slate-500">Beslenmenin dışındaki ilerlemeni de tek yerden yönet.</p></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Link href="/training" className="rounded-xl border border-white/10 bg-white/[.025] p-3 transition hover:border-emerald-100/30"><span className="block text-sm font-medium">Antrenman</span><span className="mt-1 block text-xs text-slate-500">Set, tekrar, kardiyo</span></Link><Link href="/progress" className="rounded-xl border border-white/10 bg-white/[.025] p-3 transition hover:border-emerald-100/30"><span className="block text-sm font-medium">Vücut ölçüleri</span><span className="mt-1 block text-xs text-slate-500">Bel, kol, göğüs</span></Link><Link href="/habits" className="rounded-xl border border-white/10 bg-white/[.025] p-3 transition hover:border-emerald-100/30"><span className="block text-sm font-medium">Rutin ve uyku</span><span className="mt-1 block text-xs text-slate-500">Alışkanlık, toparlanma</span></Link><Link href="/coach" className="rounded-xl border border-white/10 bg-white/[.025] p-3 transition hover:border-emerald-100/30"><span className="block text-sm font-medium">AI koç</span><span className="mt-1 block text-xs text-slate-500">Beslenme ve egzersiz</span></Link><Link href="/reports" className="rounded-xl border border-white/10 bg-white/[.025] p-3 transition hover:border-emerald-100/30"><span className="block text-sm font-medium">Raporlar</span><span className="mt-1 block text-xs text-slate-500">30 günlük özet ve dışa aktarım</span></Link></div></section>
      <footer className="flex flex-col items-center justify-between gap-2 py-9 text-[11px] text-slate-600 sm:flex-row"><span>FitApp · Soft Lunar Glass</span><span>Verilerin kontrolü sende. İlerlemen sana ait.</span></footer>
    </div>
    <AnimatePresence>{showGoal&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4" onClick={()=>setShowGoal(false)}><motion.div initial={{y:18,scale:.97}} animate={{y:0,scale:1}} exit={{y:12,scale:.98}} onClick={e=>e.stopPropagation()} className="glass w-full max-w-md rounded-[26px] p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-semibold">Kalori hedefi</h2><p className="mt-1 text-xs text-slate-500">{profile.tdee ? "Bakım kalorisi: "+profile.tdee+" kcal" : "Profil hedefleri"}</p></div><button onClick={()=>setShowGoal(false)} className="text-slate-400">✕</button></div><label className="mb-2 block text-sm text-slate-300">Günlük hedef (kcal)</label><input className="field" type="number" min="1000" max="6000" value={goal} onChange={e=>{const next=Number(e.target.value);setGoal(next);if(!macroEdited&&next>0){const p=Math.round((profile.weight_kg??72)*1.6);const f=Math.round(next*.25/9);setGoalProtein(p);setGoalFat(f);setGoalCarbs(Math.max(0,Math.round((next-p*4-f*9)/4)));}}}/><div className="mt-4"><p className="mb-2 text-xs text-slate-400">Makro hedefleri (gram / gün)</p><div className="grid grid-cols-3 gap-2"><label className="text-xs text-slate-500">Protein<input className="field mt-1" type="number" min="1" value={goalProtein} onChange={e=>{setMacroEdited(true);setGoalProtein(Number(e.target.value));}}/></label><label className="text-xs text-slate-500">Karbonhidrat<input className="field mt-1" type="number" min="0" value={goalCarbs} onChange={e=>{setMacroEdited(true);setGoalCarbs(Number(e.target.value));}}/></label><label className="text-xs text-slate-500">Yağ<input className="field mt-1" type="number" min="1" value={goalFat} onChange={e=>{setMacroEdited(true);setGoalFat(Number(e.target.value));}}/></label></div><p className="mt-2 text-[11px] text-slate-500">Makrolardan hesaplanan enerji: {macroKcal.toLocaleString("tr-TR")} kcal</p></div><div className="mt-4 rounded-xl bg-white/[.04] p-3 text-sm"><span className="text-slate-400">Hedef türü: </span><span className="text-cyan-200">{goalLabels[goalInfo.goalType]}</span><span className="float-right text-slate-400">{goalInfo.percentage>0?"+":""}{goalInfo.percentage}%</span></div><button onClick={saveGoal} className="primary-btn mt-5 w-full">Hedefi kaydet</button></motion.div></motion.div>}</AnimatePresence>
    <AnimatePresence>{editingMeal&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4" onClick={()=>setEditingMeal(null)}><motion.div initial={{y:18,scale:.97}} animate={{y:0,scale:1}} exit={{y:12,scale:.98}} onClick={e=>e.stopPropagation()} className="glass w-full max-w-md rounded-[26px] p-6"><div className="mb-5 flex items-center justify-between"><div className="min-w-0"><h2 className="text-xl font-semibold">Öğünü düzenle</h2><p className="mt-1 truncate text-xs text-slate-500">{editingMeal.food_name}</p></div><button type="button" aria-label="Kapat" onClick={()=>setEditingMeal(null)} className="text-slate-400">✕</button></div><label className="mb-2 block text-sm text-slate-300">Miktar ({editingMeal.serving_unit})</label><input className="field" type="number" min="0.1" max="5000" step="0.1" value={editAmount} onChange={e=>setEditAmount(e.target.value)}/><label className="mb-2 mt-4 block text-sm text-slate-300">Öğün</label><select className="field" value={editMealType} onChange={e=>setEditMealType(e.target.value)}><option value="breakfast">Kahvaltı</option><option value="lunch">Öğle</option><option value="dinner">Akşam</option><option value="snack">Atıştırmalık</option></select><p className="mt-3 text-[11px] leading-5 text-slate-500">Kalori, makro ve mikro besinler yeni miktara göre orantılı güncellenir.</p><button type="button" onClick={saveEdit} disabled={savingEdit} className="primary-btn mt-5 w-full disabled:opacity-50">{savingEdit?"Kaydediliyor…":"Değişikliği kaydet"}</button></motion.div></motion.div>}</AnimatePresence><AnimatePresence>{notice&&<motion.div initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} exit={{opacity:0}} className="fixed bottom-24 left-1/2 sm:bottom-5 z-[60] -translate-x-1/2 rounded-xl border border-cyan-200/20 bg-slate-900 px-4 py-3 text-sm shadow-xl">{notice}<button className="ml-4 text-slate-400" onClick={()=>setNotice("")}>✕</button></motion.div>}</AnimatePresence>
  </main>;
}