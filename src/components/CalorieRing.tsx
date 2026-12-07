"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AnimatedNumber } from "./AnimatedNumber";

type Props = { consumed: number; target: number; size?: number };

export function CalorieRing({ consumed, target, size = 176 }: Props) {
  const reduceMotion = useReducedMotion();
  const gradientId = "ring-" + useId().replace(/:/g, "");
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? consumed / target : 0;
  const filled = Math.min(1, Math.max(0, ratio));
  const over = ratio > 1;
  const remaining = Math.max(0, target - consumed);

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(consumed)} / ${Math.round(target)} kcal`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={over ? "#fb7185" : `url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - filled) }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 55, damping: 18 }}
          style={{ filter: "drop-shadow(0 0 8px rgba(103,232,249,.35))" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <AnimatedNumber value={remaining} className="text-4xl font-semibold text-cyan-100" />
        <span className="mt-1 text-xs text-slate-500">kcal kalan</span>
        {over && (
          <span className="mt-1 text-[11px] text-rose-300">
            +<AnimatedNumber value={consumed - target} /> kcal fazla
          </span>
        )}
      </div>
    </div>
  );
}
