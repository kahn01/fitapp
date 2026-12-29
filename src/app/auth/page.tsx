"use client";

import { useState } from "react";
import Link from "next/link";
import { Smartphone, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Feedback = { type: "success" | "error" | "info"; text: string };

function friendlyAuthError(message: string) {
  const value = message.toLowerCase();
  if (value.includes("invalid login credentials") || value.includes("invalid_credentials"))
    return "E-posta veya şifre hatalı. Bilgilerini kontrol edip tekrar dene.";
  if (value.includes("email not confirmed"))
    return "E-posta adresin henüz doğrulanmamış. Gelen kutunu ve spam klasörünü kontrol et.";
  if (value.includes("user already registered"))
    return "Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı dene.";
  if (value.includes("password should be at least")) return "Şifren en az 8 karakter olmalı.";
  if (value.includes("too many requests") || value.includes("rate limit"))
    return "Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar dene.";
  if (value.includes("network") || value.includes("fetch failed") || value.includes("failed to fetch"))
    return "Sunucuya bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.";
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
      setFeedback({
        type: "error",
        text: "Supabase bağlantısı yapılandırılmamış. Giriş şu anda kullanılamıyor.",
      });
      return;
    }

    setBusy(true);
    try {
      const result =
        mode === "signup"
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
        setFeedback({
          type: "info",
          text: "Hesabın oluşturuldu. Giriş yapabilmek için e-posta adresine gönderdiğimiz doğrulama bağlantısına tıkla. Spam klasörünü de kontrol et.",
        });
        return;
      }

      if (!result.data.session) {
        setFeedback({
          type: "error",
          text: "Kimlik doğrulama tamamlandı ancak oturum oluşturulamadı. Biraz sonra tekrar dene.",
        });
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

      setFeedback({
        type: "success",
        text:
          mode === "login"
            ? "Giriş başarılı. Hesabın açılıyor…"
            : "Hesabın oluşturuldu ve giriş yapıldı. Yönlendiriliyorsun…",
      });
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const nextPath =
        requestedNext?.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
          ? requestedNext
          : "/";
      window.location.replace(nextPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Bilinmeyen bağlantı hatası";
      setFeedback({ type: "error", text: friendlyAuthError(message) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sport-page auth-screen">
      <div className="auth-cover">
        <Link href="/" className="brand">
          <svg width="34" height="34" viewBox="0 0 36 34" fill="currentColor" aria-hidden="true">
            <path d="M10 2H36L31 10H5ZM4 14H28L23 22H14L8 32H0L9 17H2Z" />
          </svg>
          <strong>
            Fit<span>App</span>
          </strong>
        </Link>
        <div>
          <p>Yüzme · Koşu · Bisiklet · Fitness</p>
          <h2>Bugün ne yapalım?</h2>
          <p>Antrenmanlarını kaydet, ilerlemeni gör ve Dot ile gününü planla.</p>
        </div>
      </div>
      <div className="auth-fields">
        <h1>{mode === "login" ? "Giriş yap" : "Hesap oluştur"}</h1>
        <form onSubmit={submit}>
          {mode === "signup" && (
            <label>
              Adın
              <input
                autoComplete="name"
                maxLength={90}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label>
            E-posta
            <input
              type="email"
              required
              placeholder="ornek@posta.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Şifre
            <input
              type="password"
              required
              minLength={mode === "login" ? 1 : 8}
              placeholder={mode === "login" ? "Şifren" : "En az 8 karakter"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="lime" disabled={busy}>
            {busy ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Kontrol ediliyor…
              </>
            ) : mode === "login" ? (
              "Giriş yap"
            ) : (
              "Hesap oluştur"
            )}
          </button>
        </form>
        {feedback && <p role={feedback.type === "error" ? "alert" : "status"}>{feedback.text}</p>}
        <div className="line-actions">
          {mode === "login" ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}
          <button
            className="text-action"
            disabled={busy}
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setFeedback(null);
            }}
          >
            {mode === "login" ? "Kayıt ol" : "Giriş yap"}
          </button>
        </div>
        <Link href="/install" className="soft wide">
          <Smartphone size={16} />
          Ana ekrana ekle
        </Link>
      </div>
    </main>
  );
}
