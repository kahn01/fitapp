"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Activity, Flame, Plus, User } from "lucide-react";

const items = [
  { href: "/", label: "Bugün", icon: Flame, match: (p: string) => p === "/" },
  { href: "/food/add", label: "Ekle", icon: Plus, match: (p: string) => p.startsWith("/food") },
  { href: "/insights", label: "Analiz", icon: Activity, match: (p: string) => p.startsWith("/insights") },
  { href: "/profile", label: "Profil", icon: User, match: (p: string) => p.startsWith("/profile") },
];

// Thumb-reach navigation for phones. Desktop keeps the regular header links.
export function BottomNav() {
  const pathname = usePathname() ?? "/";
  if (pathname.startsWith("/auth")) return null;

  return (
    <>
      <div aria-hidden className="h-24 sm:hidden" />
      <nav aria-label="Ana gezinme" className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:hidden">
        <div className="glass mx-auto flex max-w-sm items-center justify-between rounded-[22px] p-1.5">
          {items.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={"relative flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] transition-colors duration-200 " + (active ? "text-cyan-100" : "text-slate-500")}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    className="absolute inset-0 rounded-2xl border border-cyan-200/15 bg-cyan-300/10"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon size={19} className="relative" />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
