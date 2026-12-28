import { Flame } from "lucide-react";
import { AnimatedNumber } from "./AnimatedNumber";

export function CalorieRing({ consumed, target }: { consumed: number; target: number }) {
  const filled = target ? Math.min(1, consumed / target) : 0;
  const above = consumed > target;
  return (
    <div
      className={"calorie-ring" + (above ? " above" : "")}
      role="img"
      aria-label={consumed + " / " + target + " kcal"}
    >
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle cx="90" cy="90" r="81" fill="none" stroke="#303337" strokeWidth="13" />
        <circle
          cx="90"
          cy="90"
          r="81"
          fill="none"
          stroke="currentColor"
          strokeWidth="13"
          strokeLinecap="round"
          transform="rotate(-90 90 90)"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 * (1 - filled)}
          opacity={filled ? 1 : 0}
        />
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + i * 6 + " 90 90)"}
            d={i % 5 ? "M90 20v3" : "M90 19v6"}
            stroke={i % 5 ? "#505458" : "#797f84"}
            strokeWidth="1"
          />
        ))}
      </svg>
      <Flame size={23} strokeWidth={2.3} />
      <AnimatedNumber value={Math.abs(target - consumed)} />
      <small>{above ? "kcal fazla" : "kcal kaldı"}</small>
    </div>
  );
}
