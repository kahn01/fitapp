"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Smartphone,
  Footprints,
  ChartNoAxesCombined,
  ChevronDown,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Settings2,
  UserRound,
  Utensils,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { resetDemo } from "@/lib/demo";

const items = [
  { href: "/", label: "Genel bakış", icon: LayoutDashboard },
  { href: "/food/add", label: "Beslenme", icon: Utensils },
  { href: "/training", label: "Antrenman", icon: Dumbbell },
  { href: "/coach", label: "Dot", icon: Sparkles },
  { href: "/insights", label: "Gelişim", icon: ChartNoAxesCombined },
];

export function BottomNav() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const [error, setError] = useState(false);
  const demo = !isSupabaseConfigured();
  useEffect(() => {
    function close() {
      if (menu.current) menu.current.open = false;
    }
    function outside(e: MouseEvent) {
      if (!menu.current?.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    close();
    document.addEventListener("click", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [pathname]);

  if (pathname.startsWith("/auth")) return null;
  async function signOut() {
    const sb = createClient();
    if (!sb) return;
    const result = await sb.auth.signOut();
    if (result.error) {
      setError(true);
      return;
    }
    window.location.replace("/auth");
  }

  return (
    <header className="app-header">
      <div className="app-bar">
        <Link href="/" className="brand" aria-label="FitApp ana sayfa">
          <svg width="34" height="34" viewBox="0 0 36 34" fill="currentColor" aria-hidden="true">
            <path d="M10 2H36L31 10H5ZM4 14H28L23 22H14L8 32H0L9 17H2Z" />
          </svg>
          <strong>
            Fit<span>App</span>
          </strong>
        </Link>
        <nav aria-label="Ana gezinme">
          {items.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/food/add"
                ? pathname.startsWith("/food")
                : href === "/insights"
                  ? ["/insights", "/progress", "/habits", "/reports"].includes(pathname)
                  : href === pathname || (href === "/training" && pathname === "/health");
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}>
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>
        <details ref={menu} className="account-menu">
          <summary aria-label="Hesap menüsü">
            {demo && <span className="demo-label">Demo modu</span>}
            <span className="account-icon">{demo ? "DK" : <UserRound size={19} />}</span>
            <ChevronDown size={16} />
          </summary>
          <div>
            <Link href="/install">
              <Smartphone size={16} />
              Ana ekrana ekle
            </Link>
            <Link href="/health">
              <Footprints size={16} />
              Huawei Health
            </Link>
            {demo ? (
              <>
                <p>Örnek veriler bu sekmede saklanır. Sekmeyi kapattığında değişiklikler silinir.</p>
                <button onClick={() => window.location.assign("/?goals=1")}>
                  <Settings2 size={16} />
                  Hedefleri düzenle
                </button>
                <button
                  onClick={() => {
                    if (window.confirm("Demo kayıtları başlangıç durumuna dönsün mü?")) {
                      resetDemo();
                      window.location.assign("/");
                    }
                  }}
                >
                  <RotateCcw size={16} />
                  Demoyu sıfırla
                </button>
              </>
            ) : (
              <>
                <Link href="/profile">
                  <UserRound size={16} />
                  Profilim
                </Link>
                <button onClick={signOut}>
                  <LogOut size={16} />
                  Çıkış yap
                </button>
                {error && <p role="alert">Çıkış yapılamadı. Tekrar dene.</p>}
              </>
            )}
          </div>
        </details>
      </div>
    </header>
  );
}
