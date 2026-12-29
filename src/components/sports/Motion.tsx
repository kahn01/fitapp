"use client";
import Link from "next/link";
import { ChevronRight, Footprints, Sparkles, Dumbbell } from "lucide-react";
import { useEffect, useState } from "react";
import { dailyMotion } from "@/lib/sports-client";

import { names, SportPicker } from "./Shared";

export function Motion({ date, today, user }: { date: string; today: string; user: string | null }) {
  const [state, setState] = useState<Awaited<ReturnType<typeof dailyMotion>>>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    setState(undefined);
    dailyMotion(user, date)
      .then((result) => {
        if (active) setState(result);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [user, date]);
  const { workouts = [], steps, plan } = state ?? {};
  const url = "/training" + (date === today ? "" : "?date=" + date);
  return (
    <section className="daily-motion">
      <div className="activity-strip">
        <Link href={url}>
          <Dumbbell size={17} />
          <b>
            {error
              ? "Antrenman"
              : workouts.length
                ? workouts.length +
                  " antrenman · " +
                  workouts.reduce((n, x) => x.duration_minutes + n, 0) +
                  " dk"
                : "Antrenman ekle"}
          </b>
          <ChevronRight size={14} />
        </Link>
        <Link href={url + "#steps"}>
          <Footprints size={17} />
          {error ? "Adımlar" : steps === undefined ? "Adım gir" : steps.toLocaleString("tr-TR") + " adım"}
        </Link>
        <Link href="/coach">
          <Sparkles size={16} />
          {plan ? names[plan.sport] + (plan.minutes ? " · " + plan.time : "") : "Dot ile planla"}
        </Link>
      </div>
      {date === today && <SportPicker />}
    </section>
  );
}
