"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Moon, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AuthPage(){
  const [mode,setMode]=useState<"login"|"signup">("login");
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [name,setName]=useState("");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  const router=useRouter();
  async function submit(e:React.FormEvent){
    e.preventDefault(); setMessage("");
    const supabase=createClient();
    if(!supabase){setMessage("Supabase bağlantısı henüz yapılandırılmamış. Önizleme ortamında hesap açılamaz.");return;}
    setBusy(true);
    const result=mode==="signup"
      ? await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:`${window.location.origin}/auth/callback?next=/profile`}})
      : await supabase.auth.signInWithPassword({email,password});
    setBusy(false);
    if(result.error){setMessage(result.error.message);return;}
    if(mode==="signup"&&!result.data.session){setMessage("Kayıt oluşturuldu. E-posta adresine gelen doğrulama bağlantısını kontrol et.");return;}
    const requestedNext = new URLSearchParams(window.location.search).get("next");
    const nextPath = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/profile";
    router.push(nextPath);
  }
  return <main className="grid min-h-screen place-items-center px-4 py-10"><div className="w-full max-w-md"><Link href="/" className="mb-7 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Ana sayfa</Link><div className="glass rounded-[28px] p-7 sm:p-9"><div className="mb-7 flex items-center gap-3"><div className="rounded-2xl bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div><div><div className="text-xl font-semibold">fit<span className="gradient-text">app</span></div><div className="text-xs text-slate-500">Beslenme yolculuğuna başla</div></div></div><div className="mb-6"><div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[.2em] text-violet-200"><Sparkles size={13}/> Hesabın, ritmin, ilerlemen</div><h1 className="text-2xl font-semibold">{mode==="login"?"Tekrar hoş geldin":"FitApp'e katıl"}</h1><p className="mt-2 text-sm text-slate-400">{mode==="login"?"Hesabına giriş yap ve kaldığın yerden devam et.":"Kişisel hedeflerini oluşturmak için hesabını aç."}</p></div><form onSubmit={submit} className="space-y-4">{mode==="signup"&&<div><label className="mb-2 block text-sm text-slate-300">Adın</label><input className="field" required value={name} onChange={e=>setName(e.target.value)} placeholder="Ad Soyad"/></div>}<div><label className="mb-2 block text-sm text-slate-300">E-posta</label><input className="field" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="ornek@mail.com"/></div><div><label className="mb-2 block text-sm text-slate-300">Şifre</label><input className="field" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="En az 8 karakter"/></div><button disabled={busy} className="primary-btn w-full disabled:opacity-50">{busy?"İşleniyor…":mode==="login"?"Giriş yap":"Hesap oluştur"}</button></form>{message&&<div role="status" className="mt-4 rounded-xl border border-cyan-200/15 bg-cyan-200/[.05] p-3 text-sm text-cyan-100">{message}</div>}<p className="mt-6 text-center text-sm text-slate-400">{mode==="login"?"Hesabın yok mu?":"Zaten hesabın var mı?"} <button className="font-medium text-cyan-200" onClick={()=>{setMode(mode==="login"?"signup":"login");setMessage("");}}>{mode==="login"?"Kayıt ol":"Giriş yap"}</button></p></div><p className="mt-5 text-center text-xs text-slate-600">Soft Lunar Glass · Beslenmenin daha sakin hali</p></div></main>;
}