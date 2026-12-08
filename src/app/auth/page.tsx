"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Moon, Sparkles, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Feedback = { type: "success" | "error" | "info"; text: string };

function friendlyAuthError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login credentials") || value.includes("invalid_credentials")) return "E-posta veya şifre hatalı. Bilgilerini kontrol edip tekrar dene.";
  if (value.includes("email not confirmed")) return "E-posta adresin henüz doğrulanmamış. Gelen kutunu ve spam klasörünü kontrol et.";
  if (value.includes("user already registered")) return "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.";
  if (value.includes("password should be at least")) return "Şifren en az 8 karakter olmalı.";
  if (value.includes("too many requests") || value.includes("rate limit")) return "Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar dene.";
  if (value.includes("network") || value.includes("fetch failed") || value.includes("failed to fetch")) return "Sunucuya bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.";
  if (value.includes("signup is disabled")) return "Yeni hesap oluşturma şu anda kapalı.";
  return "İşlem tamamlanamadı. Bilgilerini kontrol edip tekrar dene. (" + message + ")";
}

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFeedback(null);

    const supabase = createClient();
    if (!supabase) {
      setFeedback({ type: "error", text: "Supabase bağlantısı yapılandırılmamış. Giriş şu anda kullanılamıyor." });
      return;
    }

    setBusy(true);
    try {
      const result = mode === "signup"
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: { full_name: name.trim() },
              emailRedirectTo: `${window.location.origin}/auth/callback?next=/`,
            },
          })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (result.error) {
        setFeedback({ type: "error", text: friendlyAuthError(result.error.message) });
        return;
      }

      if (mode === "signup" && !result.data.session) {
        setFeedback({ type: "info", text: "Hesabın oluşturuldu. Giriş yapabilmek için e-posta adresine gönderdiğimiz doğrulama bağlantısına tıkla. Spam klasörünü de kontrol et." });
        return;
      }

      if (!result.data.session) {
        setFeedback({ type: "error", text: "Kimlik doğrulama tamamlandı ancak oturum oluşturulamadı. Biraz sonra tekrar dene." });
        return;
      }

      // Confirm that the browser can read the newly-created session before navigating.
      // A full document navigation avoids stale App Router state on mobile browsers.
      const { data: verifiedUser, error: verificationError } = await supabase.auth.getUser();
      if (verificationError || !verifiedUser.user) {
        setFeedback({
          type: "error",
          text: "Giriş yanıtı alındı ancak oturum doğrulanamadı. Sayfayı yenileyip tekrar dene.",
        });
        return;
      }

      setFeedback({ type: "success", text: mode === "login" ? "Giriş başarılı. Hesabın açılıyor…" : "Hesabın oluşturuldu ve giriş yapıldı. Yönlendiriliyorsun…" });
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const nextPath = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";
      window.location.replace(nextPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      setFeedback({ type: "error", text: friendlyAuthError(message) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-7 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16}/> Ana sayfa</Link>
        <div className="glass rounded-[28px] p-7 sm:p-9">
          <div className="mb-7 flex items-center gap-3">
            <div className="rounded-2xl bg-cyan-200/10 p-3 text-cyan-200"><Moon/></div>
            <div><div className="text-xl font-semibold">fit<span className="gradient-text">app</span></div><div className="text-xs text-slate-500">Beslenme yolculuğuna başla</div></div>
          </div>
          <div className="mb-6">
            <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[.2em] text-violet-200"><Sparkles size={13}/> Hesabın, ritmin, ilerlemen</div>
            <h1 className="text-2xl font-semibold">{mode === "login" ? "Tekrar hoş geldin" : "FitApp'e katıl"}</h1>
            <p className="mt-2 text-sm text-slate-400">{mode === "login" ? "Hesabına giriş yap ve kaldığın yerden devam et." : "Kişisel hedeflerini oluşturmak için hesabını aç."}</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && <div><label className="mb-2 block text-sm text-slate-300">Adın</label><input className="field" required value={name} onChange={e => setName(e.target.value)} placeholder="Ad Soyad" autoComplete="name"/></div>}
            <div><label className="mb-2 block text-sm text-slate-300">E-posta</label><input className="field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="ornek@mail.com"/></div>
            <div><label className="mb-2 block text-sm text-slate-300">Şifre</label><input className="field" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} placeholder="En az 8 karakter"/></div>
            <button type="submit" disabled={busy} className="primary-btn flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <><Loader2 size={16} className="animate-spin"/> Kontrol ediliyor…</> : mode === "login" ? "Giriş yap" : "Hesap oluştur"}
            </button>
          </form>
          {feedback && <div role="status" aria-live="polite" className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${
            feedback.type === "success" ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-100" :
            feedback.type === "error" ? "border-rose-300/25 bg-rose-300/10 text-rose-100" :
            "border-cyan-200/20 bg-cyan-200/[.06] text-cyan-100"
          }`}>
            {feedback.type === "success" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0"/> : <AlertCircle size={18} className="mt-0.5 shrink-0"/>}
            <span>{feedback.text}</span>
          </div>}
          <p className="mt-6 text-center text-sm text-slate-400">
            {mode === "login" ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}{" "}
            <button type="button" disabled={busy} className="font-medium text-cyan-200 disabled:opacity-50" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setFeedback(null); }}>
              {mode === "login" ? "Kayıt ol" : "Giriş yap"}
            </button>
          </p>
        </div>
        <p className="mt-5 text-center text-xs text-slate-600">Soft Lunar Glass · Beslenmenin daha sakin hali</p>
      </div>
    </main>
  );
}
