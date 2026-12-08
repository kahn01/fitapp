"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Activity, Dumbbell, Flame, Plus, User } from "lucide-react";

const items = [
  { href: "/", label: "Bugün", icon: Flame, match: (p: string) => p === "/" },
  { href: "/food/add", label: "Beslenme", icon: Plus, match: (p: string) => p.startsWith("/food") },
  { href: "/training", label: "Antrenman", icon: Dumbbell, match: (p: string) => p.startsWith("/training") },
  { href: "/insights", label: "Gelişim", icon: Activity, match: (p: string) => p.startsWith("/insights") || p.startsWith("/progress") || p.startsWith("/habits") || p.startsWith("/coach") || p.startsWith("/reports") },
  { href: "/profile", label: "Profil", icon: User, match: (p: string) => p.startsWith("/profile") },
];

export function BottomNav() {
  const pathname = usePathname() ?? "/";
  if (pathname.startsWith("/auth")) return null;
  return (
    <>
      <div aria-hidden className="h-24 sm:hidden" />
      <nav aria-label="Ana gezinme" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:sticky sm:top-0 sm:bottom-auto sm:px-6 sm:pb-0 sm:pt-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between rounded-[19px] border border-[#29382d] bg-[#111912]/95 p-1.5 shadow-[0_12px_38px_rgba(0,0,0,.38)] backdrop-blur-xl sm:rounded-2xl sm:border-[#26352b] sm:bg-[#0d130f]/90 sm:px-3 sm:py-2">
          <Link href="/" className="hidden items-center gap-2.5 px-3 sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#c5ff3d] text-[#101609]"><Flame size={17} strokeWidth={2.6}/></span>
            <span className="text-sm font-black tracking-[-.06em] text-white">FIT<span className="text-[#c5ff3d]">APP</span><span className="ml-2 align-middle text-[9px] font-semibold tracking-[.18em] text-[#718075]">MOVE WITH INTENT</span></span>
          </Link>
          <div className="flex flex-1 items-center justify-between gap-1 sm:flex-initial sm:gap-1">
            {items.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={"relative flex flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-medium transition-colors duration-200 sm:flex-row sm:flex-initial sm:gap-2 sm:px-3 sm:py-2.5 sm:text-xs " + (active ? "text-[#c5ff3d]" : "text-slate-500 hover:text-slate-200")}>
                {active && <motion.span layoutId="bottom-nav-pill" className="absolute inset-0 rounded-2xl border border-[#c5ff3d]/20 bg-[#c5ff3d]/[.09]" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                <Icon size={18} className="relative" strokeWidth={active ? 2.5 : 1.9}/><span className="relative">{label}</span>
              </Link>;
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
