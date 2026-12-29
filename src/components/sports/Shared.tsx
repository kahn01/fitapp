"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bike,
  ChevronRight,
  Dumbbell,
  Footprints,
  HeartPulse,
  PersonStanding,
  Plus,
  SwatchBook,
  Timer,
  Waves,
} from "lucide-react";
import { type Sport, stepSummary, type Step, type Plan, sports, primarySports } from "@/lib/sports";

export const icons = {
  swimming: Waves,
  running: PersonStanding,
  cycling: Bike,
  fitness: Dumbbell,
  walking: Footprints,
  rowing: SwatchBook,
  elliptical: Activity,
  other: Timer,
  rest: HeartPulse,
};
export const names = { ...sports, rest: "Dinlenme" };
export function SportPicker({ choose }: { choose?: (sport: Sport) => void }) {
  return (
    <div className="sport-picks">
      {primarySports.map((s) => {
        const Icon = icons[s];
        const inside = (
          <>
            <span>
              <Icon size={22} />
            </span>
            <strong>
              {sports[s]}
              <Plus size={21} />
            </strong>
          </>
        );
        const style = {
          backgroundImage:
            "linear-gradient(180deg,#080c1450,#05090d05 30%,#05090df0),url(/sports/" + s + ".webp)",
        };
        return choose ? (
          <button key={s} style={style} onClick={() => choose(s)}>
            {inside}
          </button>
        ) : (
          <Link href={"/training?sport=" + s} key={s} style={style}>
            {inside}
          </Link>
        );
      })}
    </div>
  );
}

export function Steps({
  rows,
  date,
  save,
  busy,
  hideLink,
}: {
  hideLink?: boolean;
  rows: Step[];
  date: string;
  save: (value: number) => Promise<boolean>;
  busy: boolean;
}) {
  const { value, days, mean } = stepSummary(rows, date);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  return (
    <div className="step-block">
      <header>
        <h3>
          <Footprints size={18} /> Günlük adım
        </h3>
        <button
          className="text-action"
          disabled={busy}
          onClick={() => {
            setDraft(String(value ?? ""));
            setEditing(!editing);
          }}
        >
          {editing ? "Vazgeç" : value != null ? "Düzenle" : "Adım gir"}
        </button>
      </header>
      {editing ? (
        <form
          className="custom-move"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save(Number(draft))) setEditing(false);
          }}
        >
          <input
            type="number"
            min={0}
            max={200000}
            required
            placeholder="Adım sayısı"
            aria-label="Adım sayısı"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button className="soft" disabled={busy}>
            Kaydet
          </button>
        </form>
      ) : (
        <>
          <div className="step-number">
            {value == null ? "—" : value.toLocaleString("tr-TR")} <small>/ 10.000 adım</small>
          </div>
          <div className="motion-track">
            <div style={{ width: Math.min(100, (value ?? 0) / 100) + "%" }} />
          </div>
        </>
      )}
      <small>
        {mean != null
          ? days + " kayıtlı gün · Ort. " + mean.toLocaleString("tr-TR") + " adım"
          : "Son 7 gün için adım kaydı yok."}
      </small>
      {!hideLink && (
        <Link className="health-link" href="/health">
          Huawei Health’ten aktar <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function PlanLine({
  plan,
  onStart,
  onRemove,
}: {
  plan: Plan;
  onStart?: () => void;
  onRemove?: () => void;
}) {
  const Icon = icons[plan.sport];
  return (
    <article className="plan-line">
      <span className="sport-symbol">
        <Icon size={18} />
      </span>
      <div>
        <b>
          {names[plan.sport]} {plan.minutes > 0 ? "· " + plan.minutes + " dk" : ""}
        </b>
        <small>
          {new Date(plan.date + "T12:00:00").toLocaleDateString("tr-TR", {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
          {plan.minutes ? " · " + plan.time : ""}
        </small>
        <p>{plan.detail}</p>
        {(onStart || onRemove) && (
          <div className="line-actions">
            {onStart && plan.minutes > 0 && (
              <button className="text-action" onClick={onStart}>
                Kayda başla
              </button>
            )}
            {onRemove && (
              <button className="text-action" onClick={onRemove}>
                Kaldır
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
