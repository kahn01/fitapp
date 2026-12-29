"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Copy,
  Dumbbell,
  HeartPulse,
  History,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSports } from "@/lib/sports-client";
import { type Session, type Sport, sessionDate, sessionInfo, sports, hm } from "@/lib/sports";
import { readLogDate, toLocalDate, shiftDate } from "@/lib/dates";
import { Activity, draftFor, type Draft } from "@/components/sports/Activity";
import { icons, PlanLine, SportPicker, Steps } from "@/components/sports/Shared";
import { ProgressPanel } from "@/components/sports/ProgressPanel";
import { syncAgenda } from "@/lib/dot-client";

export default function Training() {
  const { account, data, busy, error, reload, save } = useSports();
  const [weight,setWeight]=useState<number|null>(null);
  useEffect(()=>{const sb=createClient();if(!sb||!account)return;let live=true;sb.from("profiles").select("weight_kg").eq("id",account).maybeSingle().then(({data})=>{if(live)setWeight(typeof data?.weight_kg==="number"?data.weight_kg:null)});return()=>{live=false}},[account]);
  const [active, setActive] = useState<Draft | null>(null);
  const [filter, setFilter] = useState("all");
  const [date, setDate] = useState("");
  const [show, setShow] = useState(8);
  const [notice, setNotice] = useState("");
  const [resume, setResume] = useState<Draft | null>(null);
  const [more, setMore] = useState(false);
  const storeKey = "fitapp:workout:" + (account ?? "demo");
  const started = useRef(false);
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  useEffect(() => {
    const timer = setInterval(() => {
      const day = toLocalDate(new Date());
      if (day !== today) {
        setToday(day);
        reload();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [today, reload]);
  const selected = date || today;
  const week = data.sessions.filter((s) => sessionDate(s) >= shiftDate(today, -6) && sessionDate(s) <= today);
  const visible = data.sessions.filter(
    (s) => (filter === "all" || s.activity === filter) && (!date || sessionDate(s) === date),
  );
  const plans = data.plans.filter((p) => p.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  useEffect(() => {
    if (account === undefined || started.current) return;
    started.current = true;
    const params = new URLSearchParams(location.search);
    if (["#steps", "#agenda"].includes(location.hash))
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" }),
      );
    const sport = params.get("sport");
    if (params.get("date")) setDate(readLogDate());
    const draft = (account ? localStorage : sessionStorage).getItem(storeKey);
    if (draft)
      try {
        const old = JSON.parse(draft) as Draft;
        if (Object.hasOwn(sports, old.activity) && Array.isArray(old.rows)) {
          setResume(old);
          if (old.activity === sport) setActive(old);
          return;
        }
      } catch {}
    if (sport && Object.hasOwn(sports, sport)) setActive(draftFor(sport as Sport, readLogDate()));
  }, [account, storeKey, today]);
  function open(activity: Sport, repeat?: Session, edit = false) {
    if (resume && !edit && !confirm("Yeni antrenman mevcut taslağın yerini alacak. Devam edilsin mi?"))
      return;
    if (!edit) setResume(null);
    setNotice("");
    setActive(draftFor(activity, selected, repeat, edit));
    window.scrollTo(0, 0);
  }
  function close(keep: boolean) {
    if (!active?.id) {
      if (keep) {
        const stored = (account ? localStorage : sessionStorage).getItem(storeKey);
        if (stored) setResume(JSON.parse(stored));
      } else {
        (account ? localStorage : sessionStorage).removeItem(storeKey);
        setResume(null);
      }
    }
    setActive(null);
    window.history.replaceState(null, "", "/training");
    window.scrollTo(0, 0);
  }
  async function record(session: Session) {
    const ok = await save({ type: "session", session });
    if (ok) {
      setFilter("all");
      setDate("");
      setNotice(
        (session.title && session.activity === "fitness" ? session.title : sports[session.activity]) +
          " · " +
          session.duration_minutes +
          " dk kaydedildi.",
      );
    }
    return ok;
  }
  async function removePlan(value: string) {
    if (!confirm("Sadece bu plan önerisi kaldırılsın mı?")) return;
    if (await save({ type: "remove-plan", date: value })) {
      const shared = account ? await syncAgenda() : true;
      setNotice(
        shared
          ? "Plan kaldırıldı."
          : "Plan kaldırıldı. ELLEM saatleri güncellenemedi, Dot’tan yeniden eşitle.",
      );
    }
  }
  if (active)
    return (
      <main className="sport-page small-page">
        <Activity
          key={active.id ?? active.activity}
          initial={active}
          history={data.sessions}
          profileWeight={weight}
          close={close}
          busy={busy}
          storeKey={storeKey}
          save={record}
        />
      </main>
    );
  return (
    <main className="sport-page">
      <div className="sport-title">
        <div>
          <h1>Antrenman</h1>
          <p>
            Son 7 günde {week.length} antrenman · {week.reduce((n, s) => n + s.duration_minutes, 0)} dakika
          </p>
        </div>
        <Link className="soft" href="/coach">
          <Sparkles size={17} /> Dot’a sor
        </Link>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={reload}>Yenile</button>
        </p>
      )}
      {account === undefined ? (
        !error && <p>Yükleniyor…</p>
      ) : (
        <>
          {notice && <p role="status">{notice}</p>}
          {resume && (
            <div className="resume">
              <b>{sports[resume.activity]} · Yarım kalan antrenman</b>
              <button className="lime" onClick={() => setActive(resume)}>
                Devam et <ArrowRight size={15} />
              </button>
            </div>
          )}
          <SportPicker choose={open} />
          <button className="more-sports" onClick={() => setMore(!more)}>
            <Plus size={15} /> Diğer sporlar
          </button>
          {more && (
            <div className="pills extra">
              {(["walking", "rowing", "elliptical", "other"] as const).map((s) => (
                <button key={s} onClick={() => open(s)}>
                  {sports[s]}
                </button>
              ))}
            </div>
          )}
          <div className="sport-grid">
            <section className="sport-card log-list">
              <header>
                <h2>
                  <History />
                  Antrenman geçmişi
                </h2>
                <span>{visible.length} kayıt</span>
              </header>
              <div className="duo">
                <select
                  aria-label="Spor filtresi"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setShow(8);
                  }}
                >
                  <option value="all">Tüm sporlar</option>
                  {Object.entries(sports).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="Gün filtresi"
                  max={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              {date && (
                <button className="text-action" onClick={() => setDate("")}>
                  Tarih filtresini kaldır
                </button>
              )}
              {!visible.length && (
                <p className="empty-state">
                  Bu seçimde antrenman yok. Yukarıdan bir spor seçerek ilk kaydını oluştur.
                </p>
              )}
              {visible.slice(0, show).map((s) => {
                const Icon = icons[s.activity] ?? Dumbbell;
                const at = new Date(s.started_at);
                return (
                  <details key={s.id} className="log-entry">
                    <summary>
                      <span className="sport-symbol">
                        <Icon size={21} />
                      </span>
                      <div>
                        <b>{s.title || sports[s.activity]}</b>
                        <small>
                          {at.toLocaleDateString("tr-TR", {
                            day: "numeric",
                            month: "short",
                            year: at.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
                          })}{" "}
                          · {hm(at)} {sessionInfo(s) ? " · " + sessionInfo(s) : ""}
                        </small>
                      </div>
                      <strong>{s.duration_minutes} dk{s.estimated_kcal!=null&&<small> · ~{s.estimated_kcal} aktif kcal</small>}</strong>
                      <ChevronDown size={16} />
                    </summary>
                    {s.estimated_kcal!=null&&<p className="hint">Tahmini aktif enerji: {s.estimated_kcal} kcal · toplam {s.estimated_gross_kcal} kcal · {s.estimate_met} MET · {s.estimate_weight_kg} kg. TDEE hedefi ayrıca artırılmaz.</p>}
                    {s.exercises?.map((ex, i) => (
                      <div className="ex-history" key={i}>
                        <b>{ex.name}</b>
                        <span>
                          {ex.sets
                            .filter((set) => set.completed ?? set.done)
                            .map(
                              (set) =>
                                set.reps +
                                (ex.name === "Plank"
                                  ? " sn"
                                  : " × " + (set.weight_kg ?? set.weight ?? 0) + " kg"),
                            )
                            .join(" · ") || "Set yok"}
                        </span>
                      </div>
                    ))}
                    {s.notes && <p>{s.notes}</p>}
                    <div className="line-actions">
                      {(s.activity !== "fitness" || !!s.exercises?.length) && (
                        <>
                          <button className="text-action" onClick={() => open(s.activity, s)}>
                            <Copy size={14} />
                            Tekrarla
                          </button>
                          <button className="text-action" onClick={() => open(s.activity, s, true)}>
                            <Pencil size={14} />
                            Düzenle
                          </button>
                        </>
                      )}
                      <button
                        className="text-action"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            confirm("Antrenman kalıcı olarak silinsin mi?") &&
                            (await save({ type: "delete", session: s }))
                          )
                            setNotice("Antrenman silindi.");
                        }}
                      >
                        <Trash2 size={14} />
                        Sil
                      </button>
                    </div>
                  </details>
                );
              })}
              {visible.length > show && (
                <button className="text-action" onClick={() => setShow(show + 10)}>
                  Daha fazla göster
                </button>
              )}
            </section>
            <aside className="side-cards">
              <section className="sport-card" id="steps">
                <Steps
                  key={selected}
                  date={selected}
                  rows={data.steps}
                  busy={busy}
                  save={(value) =>
                    save({ type: "steps", steps: [{ value, logged_at: selected, note: "Manuel" }] })
                  }
                />
                {date && <small>{date} tarihine kaydedilir.</small>}
              </section>
              <section className="sport-card" id="agenda">
                <header>
                  <h2>
                    <CalendarDays />
                    Programım
                  </h2>
                </header>
                {plans.length ? (
                  plans.map((p) => (
                    <PlanLine
                      key={p.date}
                      plan={p}
                      onStart={
                        p.date === today && p.sport !== "rest"
                          ? () => {
                              if (
                                resume &&
                                !confirm("Mevcut antrenman taslağın değişecek. Devam edilsin mi?")
                              )
                                return;
                              setResume(null);
                              setActive({
                                ...draftFor(p.sport as Sport, today),
                                duration: String(p.minutes),
                              });
                              window.scrollTo(0, 0);
                            }
                          : undefined
                      }
                      onRemove={() => removePlan(p.date)}
                    />
                  ))
                ) : (
                  <p className="empty-state">
                    Dot’a nasıl hissettiğini anlat. Onayladığın antrenmanlar burada görünecek.
                  </p>
                )}
                <Link className="text-action" href="/coach">
                  <HeartPulse size={16} />
                  Dot ile planla <ArrowRight size={15} />
                </Link>
              </section>
              <ProgressPanel sessions={data.sessions} />
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
