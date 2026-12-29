"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  HeartPulse,
  LoaderCircle,
  Moon,
  Plus,
  Ruler,
  Sparkles,
  X,
} from "lucide-react";
import { dailySummary, type MealLog, portion, weekEnding } from "@/lib/diary";
import { loadDiary, updateDiary, type Change } from "@/lib/diary-store";
import { readLogDate, shiftDate, toLocalDate } from "@/lib/dates";
import { Nutrition, Water } from "@/components/dashboard/Summary";
import { MealList, History } from "@/components/dashboard/History";
import { Dialog, GoalEditor, MealEditor } from "@/components/dashboard/Editors";
import {Motion} from "@/components/sports/Motion";
import "./dashboard.css";

const links = [
  ["/training", "Antrenman", Dumbbell],
  ["/insights", "Vitamin ve mineraller", HeartPulse],
  ["/progress", "Vücut ölçüleri", Ruler],
  ["/habits", "Rutin ve uyku", Moon],
  ["/coach", "Dot · Spor koçu", Sparkles],
  ["/reports", "Raporlar", ClipboardList],
] as const;
type Editor =
  { kind: "goals" } | { kind: "meal"; meal: string; item?: MealLog } | { kind: "delete"; item: MealLog };
type Snapshot = NonNullable<Awaited<ReturnType<typeof loadDiary>>>;

function currentMeal() {
  const hour = new Date().getHours();
  return hour < 11 ? "breakfast" : hour < 15 ? "lunch" : hour < 18 ? "snack" : "dinner";
}

export default function Home() {
  const [date, setDate] = useState("");
  const [today, setToday] = useState("");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let now = toLocalDate(new Date());
    setToday(now);
    setDate(readLogDate());
    if (new URLSearchParams(window.location.search).get("goals") === "1") {
      setEditor({ kind: "goals" });
      window.history.replaceState(null, "", "/");
    }
    const timer = setInterval(() => {
      const next = toLocalDate(new Date());
      if (next !== now && !saving.current && !document.querySelector("dialog[open]")) {
        now = next;
        setToday(next);
        setDate(readLogDate());
      }
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  const end = date && date < shiftDate(today, -6) ? date : today;
  useEffect(() => {
    if (!end) return;
    let active = true;
    setFailed(false);
    setSnapshot(null);
    loadDiary(shiftDate(end, -6), end)
      .then((result) => {
        if (!active) return;
        if (!result)
          window.location.replace("/auth?next=" + encodeURIComponent("/" + window.location.search));
        else setSnapshot(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [end, retry]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3400);
    return () => clearTimeout(timer);
  }, [notice]);

  function select(value: string) {
    if (!value || value > today || saving.current || value < "1900-01-01") return;
    setDate(value);
    setNotice("");
    window.history.replaceState(null, "", value === today ? "/" : "/?date=" + value);
  }

  function open(next: Editor | null) {
    if (next && saving.current) return;
    setError("");
    setEditor(next);
  }

  async function save(change: Change, message: string) {
    if (!snapshot || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const diary = await updateDiary(snapshot.diary, snapshot.userId, date, change);
      setSnapshot({ ...snapshot, diary });
      open(null);
      setNotice(message);
    } catch {
      const text = "Kaydedilemedi. Bağlantını kontrol edip sayfayı yenile.";
      if (editor) setError(text);
      else setNotice(text);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  if (!snapshot || !date)
    return (
      <main className="dashboard status">
        {failed ? (
          <>
            <p role="alert">Günlük yüklenemedi.</p>
            <button className="secondary-btn" onClick={() => setRetry((r) => r + 1)}>
              Tekrar dene
            </button>
          </>
        ) : (
          <LoaderCircle className="animate-spin" aria-label="Yükleniyor" />
        )}
      </main>
    );

  const { diary, userId } = snapshot;
  const { profile } = diary;
  const days = weekEnding(end).map((value) => dailySummary(diary, value));
  const day = days.find((d) => d.date === date)!;
  const dateLabel = new Date(date + "T12:00:00").toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const add = (meal: string) => open({ kind: "meal", meal });
  return (
    <main className="dashboard">
      <div className="daily-title">
        <h1>Günlük özet</h1>
        <div className="date-bar">
          <button
            aria-label="Önceki gün"
            disabled={busy || date === "1900-01-01"}
            onClick={() => select(shiftDate(date, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="calendar"
            onClick={() => {
              const input = picker.current;
              if (!input) return;
              try {
                if (input.showPicker) input.showPicker();
                else input.click();
              } catch {
                input.focus();
                input.click();
              }
            }}
            disabled={busy}
          >
            <CalendarDays size={16} />
            {date === today ? "Bugün, " : ""}
            {dateLabel}
          </button>
          <input
            aria-label="Tarih seç"
            type="date"
            value={date}
            ref={picker}
            disabled={busy}
            min="1900-01-01"
            max={today}
            onChange={(e) => select(e.target.value)}
          />
          <button
            aria-label="Sonraki gün"
            disabled={date === today || busy}
            onClick={() => select(shiftDate(date, 1))}
          >
            <ChevronRight size={18} />
          </button>
          {date !== today && (
            <button className="today" onClick={() => select(today)}>
              Bugün
            </button>
          )}
        </div>
        <button className="primary-btn add-main" disabled={busy} onClick={() => add(currentMeal())}>
          <Plus size={19} /> Öğün ekle
        </button>
      </div>
      <Motion date={date} today={today} user={userId}/>
      <div className="summary-grid">
        <Nutrition day={day} profile={profile} edit={() => open({ kind: "goals" })} />
        <Water
          day={day}
          busy={busy}
          add={(ml) => save({ type: "drink", ml }, ml + " ml su eklendi.")}
          undo={() =>
            save({ type: "undo", id: day.lastDrink.id }, day.lastDrink.amount_ml + " ml geri alındı.")
          }
        />
      </div>
      <div className="history-grid">
        <MealList
          key={date}
          day={day}
          busy={busy}
          add={add}
          repeat={(item) => {
            if (!(item.serving_size > 0) || item.serving_size > 5000) {
              setNotice("Bu kaydın porsiyonu geçersiz. Besini yeniden ekle.");
              return;
            }
            save(
              { type: "add", food: portion(item, item.serving_size, item.meal_type) },
              item.food_name + " tekrar eklendi.",
            );
          }}
          edit={(item) => open({ kind: "meal", meal: item.meal_type, item })}
          remove={(item) => open({ kind: "delete", item })}
        />
        <History
          days={days}
          selected={date}
          select={select}
          goals={{
            calories: profile.calorie_goal ?? 0,
            protein: profile.protein_goal_g ?? 0,
            water: 2000,
          }}
        />
      </div>
      {userId && (
        <div className="shortcuts">
          {links.map(([href, name, Icon]) => (
            <Link href={href} key={href}>
              <Icon size={19} />
              {name}
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      )}
      {editor && (
        <Dialog
          title={
            editor.kind === "goals"
              ? "Günlük hedefler"
              : editor.kind === "delete"
                ? "Besin silinsin mi?"
                : editor.item
                  ? "Öğünü düzenle"
                  : "Öğün ekle"
          }
          error={error}
          busy={busy}
          close={() => open(null)}
        >
          {editor.kind === "goals" ? (
            <GoalEditor profile={profile} save={save} />
          ) : editor.kind === "delete" ? (
            <>
              <p>{editor.item.food_name} öğün listesinden silinecek.</p>
              <button
                className="primary-btn remove"
                onClick={() => save({ type: "delete", id: editor.item.id }, "Besin silindi.")}
              >
                Kaydı sil
              </button>
            </>
          ) : (
            <MealEditor
              meal={editor.meal}
              edit={editor.item}
              foods={days
                .slice()
                .reverse()
                .flatMap((d) => d.foods)}
              date={date}
              save={save}
            />
          )}
        </Dialog>
      )}
      {notice && (
        <aside role="status" className="feedback">
          {notice}
          <button aria-label="Bildirimi kapat" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </aside>
      )}
    </main>
  );
}
