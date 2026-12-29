"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import NextImage from "next/image";
import {
  ArrowUp,
  CalendarCheck,
  Camera,
  ChevronDown,
  ExternalLink,
  HeartPulse,
  Link2,
  Mic,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useSports } from "@/lib/sports-client";
import { type Checkin, type Plan, hm, stepSummary, conflicts, validPlan } from "@/lib/sports";
import { accessFields, noAccess, localAdvice, type Chat, type Access } from "@/lib/dot";
import { bridge, type Connection } from "@/lib/dot-client";
import { toLocalDate, shiftDate } from "@/lib/dates";
import { PlanLine } from "@/components/sports/Shared";

const feelings = { energy: "Enerji", mood: "Ruh hâli", soreness: "Kas ağrısı", stress: "Stres" };
const topics = [
  "Bugün yorgunum",
  "20 dk koşu planla",
  "Havuzda ne yapayım?",
  "Fitness programı",
  "Bisiklet sürmek istiyorum",
];
const ellemUrl = "https://ellem-yks.vercel.app/fitapp";
type RecognitionResult = { results?: ArrayLike<{ 0?: { transcript?: string } }> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: RecognitionResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
function CheckCard({
  current,
  date,
  save,
  busy,
}: {
  current?: Checkin;
  date: string;
  save: (c: Checkin) => Promise<boolean>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState({
    logged_at: date,
    energy: current?.energy ?? 3,
    mood: current?.mood ?? 3,
    soreness: current?.soreness ?? 2,
    stress: current?.stress ?? 2,
  });
  const [ok, setOk] = useState(false);
  return (
    <section className="sport-card">
      <header>
        <h2>
          <HeartPulse />
          Bugün nasılsın?
        </h2>
      </header>
      <p className="muted">1 çok düşük, 5 çok yüksek</p>
      {(Object.keys(feelings) as Array<keyof typeof feelings>).map((k) => (
        <div className="feeling" key={k}>
          <b>{feelings[k]}</b>
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              className={k === "soreness" || k === "stress" ? "negative" : ""}
              key={v}
              aria-pressed={draft[k] === v}
              aria-label={feelings[k] + " " + v}
              onClick={() => {
                setDraft({ ...draft, [k]: v });
                setOk(false);
              }}
            >
              {v}
            </button>
          ))}
        </div>
      ))}
      <button className="soft wide" disabled={busy} onClick={async () => setOk(await save(draft))}>
        {ok ? "Kaydedildi" : current ? "Durumu güncelle" : "Durumumu kaydet"}
      </button>
    </section>
  );
}
function CoreConnection({account}:{account:string|null|undefined}) {
  const [state,setState]=useState<{linked:boolean;activeConnections:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [problem,setProblem]=useState("");
  async function refresh(revoke=false){
    setBusy(true);setProblem("");
    try{
      const r=await fetch("/api/core-link",{method:revoke?"POST":"GET",cache:"no-store"});
      if(!r.ok)throw Error("Bağlantı durumu alınamadı.");
      setState(await r.json());
    }catch(e){setProblem(e instanceof Error?e.message:"Bağlantı durumu alınamadı.");}finally{setBusy(false);}
  }
  useEffect(()=>{if(account)void refresh();},[account]);
  if(!account)return null;
  return <section className="sport-card"><header><h2><Link2 size={17}/> ELLEM Core</h2></header>
    <p className="muted">Bağımsız kişisel asistan için beslenme ve antrenman okuma/yazma izni. Eski YKS bağlantısından ayrıdır.</p>
    <p>{busy?"Kontrol ediliyor…":state?.linked?"Bağlı · "+state.activeConnections+" etkin bağlantı":state?"Bağlı değil":"Durum bilinmiyor"}</p>
    {problem&&<p role="alert">{problem}</p>}
    <div className="duo"><button className="soft" disabled={busy} onClick={()=>void refresh()}>Kontrol et</button>
    {state?.linked&&<button className="soft" disabled={busy} onClick={()=>{if(confirm("ELLEM Core'un FitApp erişimini iptal edilsin mi? Mevcut kayıtlar korunur."))void refresh(true);}}>Erişimi iptal et</button>}</div>
    <a className="soft" href="https://ellem-core.a-kaanoner1.workers.dev/" target="_blank" rel="noreferrer">ELLEM Core’u aç <ExternalLink size={14}/></a>
  </section>;
}
export default function Coach() {
  const { data, account, save, busy, error: loadError, reload } = useSports();
  const [info, setInfo] = useState<Connection>();
  const [connecting, setConnecting] = useState(false);
  const [problem, setProblem] = useState("");
  const [code, setCode] = useState("");
  const [access, setAccess] = useState<Access>(noAccess);
  const [messages, setMessages] = useState<Chat[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const thread = useRef<HTMLDivElement>(null);
  const linkBox = useRef<HTMLDetailsElement>(null);
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  useEffect(() => {
    const timer = setInterval(() => {
      const date = toLocalDate(new Date());
      if (today !== date) {
        setToday(date);
        reload();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [today, reload]);
  const check = data.checkins.find((c) => c.logged_at === today);
  const ready = Boolean(info?.direct || (info?.linked && info.configured));
  const disabled = busy || pending || connecting || account === undefined;
  function reset() {
    setMessages([]);
    setPlans([]);
    setNotice("");
    setError("");
    setImage(null);
  }
  useEffect(() => {
    if (account === undefined) return;
    let alive = true;
    if (!account) {
      setInfo({ linked: false });
      return;
    }
    setConnecting(true);
    bridge("status")
      .then((r) => {
        if (alive) {
          setInfo(r);
          if (!r.linked && !r.direct && linkBox.current) linkBox.current.open = true;
        }
      })
      .catch(() => {
        if (alive) setProblem("ELLEM durumu alınamadı. Yeniden dene.");
      })
      .finally(() => {
        if (alive) setConnecting(false);
      });
    return () => {
      alive = false;
    };
  }, [account]);
  useEffect(
    () => () => {
      recognitionRef.current?.stop();
    },
    [],
  );
  useEffect(() => {
    const box = thread.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages, pending]);
  async function connect(action: "pair" | "sync" | "unlink" | "status") {
    if (action === "unlink" && !confirm("ELLEM bağlantısını ve paylaşılan saatleri kaldırmak istiyor musun?"))
      return;
    setConnecting(true);
    setProblem("");
    setNotice("");
    try {
      const r = await bridge(action, code);
      setInfo(r);
      setCode("");
      if (action === "unlink") setAccess(noAccess);
      if (action === "unlink" || action === "pair") reset();
      if (action === "pair" && r.sharing) setInfo(await bridge("sync"));
      if (action === "pair" && r.linked) setNotice("ELLEM bağlandı.");
      if (action === "sync" && r.linked)
        setNotice(r.sharing ? "Ders ve spor saatleri eşitlendi." : "ELLEM’de saat paylaşımı kapalı.");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Bağlantı kurulamadı.");
    } finally {
      setConnecting(false);
    }
  }
  async function pickImage(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (!["image/jpeg", "image/webp", "image/png"].includes(file.type) || file.size > 12582912)
        throw Error();
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const src = canvas.toDataURL("image/jpeg", 0.82);
      if (src.length > 2900000) throw Error();
      setImage(src);
    } catch {
      setError("En fazla 12 MB olan bir JPEG, WebP veya PNG dosyası seç.");
    }
  }
  function toggleVoice() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) {
      setError("Bu tarayıcıda sesle yazma desteklenmiyor.");
      return;
    }
    const rec = new C();
    rec.lang = "tr-TR";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const result = event.results?.[0]?.[0]?.transcript;
      if (result) setText((current) => (current ? current + " " + result : result));
    };
    rec.onerror = () => {
      setError("Ses tanıma başarısız oldu. Mikrofon iznini kontrol et.");
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }
  async function send(question = text) {
    if (disabled) return;
    const prompt = question.trim() || (image ? "Bu öğünü ve yaklaşık porsiyonları değerlendir." : "");
    if (!prompt) return;
    const next = [...messages, { role: "user" as const, content: prompt }].slice(-10);
    setPending(true);
    setError("");
    setNotice("");
    setPlans([]);
    setMessages(next);
    setText("");
    try {
      let result: { answer: string; plans: Plan[]; warning?: string };
      if (ready) {
        const response = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(58000),
          body: JSON.stringify({
            messages: next,
            access,
            today,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            image: image ?? undefined,
          }),
        });
        const body = await response.json();
        if (!response.ok) throw Error(body.error || "Dot’a ulaşılamadı.");
        result = body;
      } else {
        result = localAdvice(
          prompt,
          today,
          access.recovery ? check : undefined,
          access.steps ? stepSummary(data.steps, today).value : undefined,
          hm(new Date(Date.now() + 600000)),
        );
        if (result.plans[0] && result.plans[0].time < hm(new Date()))
          result.plans[0].date = shiftDate(today, 1);
      }
      setMessages([...next, { role: "assistant", content: result.answer }]);
      setImage(null);
      setPlans(result.plans);
      setNotice(result.warning ?? "");
    } catch (e) {
      setMessages(messages);
      setText(prompt);
      setError(e instanceof Error ? e.message : "Tekrar dene.");
    } finally {
      setPending(false);
    }
  }
  const overlap = plans.some((p) => conflicts(p, info?.times ?? []));
  const replaces = plans.some((p) => data.plans.some((x) => x.date === p.date));
  const valid =
    plans.every(
      (p) => p.time && p.date && (p.sport === "rest" || p.date !== today || p.time >= hm(new Date())),
    ) && validPlan(plans, today);
  async function approve() {
    if (!valid || !plans.length || disabled || overlap) return;
    if (replaces && !confirm("Aynı tarihlerdeki mevcut planların yerine bu öneriler kaydedilsin mi?")) return;
    if (info?.sharing) {
      try {
        setConnecting(true);
        const latest = await bridge("status");
        setInfo(latest);
        if (plans.some((p) => conflicts(p, latest.times ?? []))) return;
      } catch {
        setError("ELLEM saatlerini doğrulayamadım. Tekrar dene.");
        return;
      } finally {
        setConnecting(false);
      }
    }
    if (await save({ type: "plans", plans })) {
      setPlans([]);
      setError("");
      setNotice("Programına eklendi.");
      if (account && info?.sharing) {
        try {
          setInfo(await bridge("sync"));
        } catch {
          setProblem("Plan kaydedildi. ELLEM saatlerini yeniden eşitle.");
        }
      }
    }
  }
  const enabled = Object.values(access).filter(Boolean).length;
  return (
    <main className="sport-page dot-page">
      <div className="sport-title">
        <div>
          <h1>Dot</h1>
          <p>
            {connecting
              ? "Bağlantı kontrol ediliyor…"
              : ready
                ? "Kişisel spor koçun · DeepSeek"
                : "Cihazda öneri · DeepSeek bağlı değil"}
          </p>
        </div>
        <Link href="/training#agenda" className="soft">
          <CalendarCheck size={17} />
          Programım
        </Link>
      </div>
      {loadError && (
        <p role="alert">
          {loadError} <button onClick={reload}>Yenile</button>
        </p>
      )}
      {account && !ready && !connecting && (
        <a
          className="connect-banner"
          href="#pair"
          onClick={() => {
            if (linkBox.current) linkBox.current.open = true;
          }}
        >
          <Link2 size={17} />
          DeepSeek için ELLEM’i bağla <ChevronDown size={16} />
        </a>
      )}
      <div className="sport-grid">
        <div className="side-cards">
          <CoreConnection account={account}/>
          <section className="sport-card conversation">
            <header>
              <h2>
                <Sparkles />
                {ready ? "Dot ile konuş" : "Hızlı öneri"}
              </h2>
              <button className="text-action" disabled={disabled} onClick={reset}>
                <RotateCcw size={14} />
                Temizle
              </button>
            </header>
            <div className="thread" ref={thread} aria-live="polite">
              {!messages.length && (
                <div className="dot-intro">
                  <div className="dot-orb" aria-hidden="true">
                    <i />
                    <i />
                  </div>
                  <h2>Bugün nasıl hissediyorsun?</h2>
                  <p>
                    {ready
                      ? "Enerjinden, son antrenmanından veya bugünkü hedefinden bahset. Birlikte planlayalım."
                      : "Bu modda spor türüne ve yorgunluğa göre hazır öneriler alırsın. Serbest sohbet için ELLEM’i bağla."}
                  </p>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={"bubble " + m.role}>
                  {m.content}
                </div>
              ))}
              {pending && <p>Dot düşünüyor…</p>}
            </div>
            {!messages.length && (
              <div className="pills">
                {topics.map((t) => (
                  <button key={t} onClick={() => send(t)} disabled={disabled}>
                    {t}
                  </button>
                ))}
              </div>
            )}
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              {image && (
                <div className="line-actions">
                  <NextImage unoptimized src={image} alt="Öğün önizlemesi" width={72} height={72} />
                  <button type="button" onClick={() => setImage(null)} aria-label="Fotoğrafı kaldır">
                    <X size={16} />
                  </button>
                </div>
              )}
              <textarea
                rows={2}
                disabled={disabled}
                aria-label="Mesaj"
                value={text}
                maxLength={4000}
                placeholder={ready ? "Dot’a yaz…" : "Örn. Yorgunum, koşsam mı?"}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="compose-tools">
                {ready && (
                  <>
                    <input
                      ref={fileRef}
                      type="file"
                      hidden
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        pickImage(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      className="icon-action"
                      disabled={disabled}
                      type="button"
                      aria-label="Öğün fotoğrafı"
                      onClick={() => fileRef.current?.click()}
                    >
                      <Camera size={19} />
                    </button>
                  </>
                )}
                <button
                  className="icon-action"
                  type="button"
                  disabled={disabled}
                  aria-label="Sesle yaz"
                  aria-pressed={listening}
                  onClick={toggleVoice}
                >
                  <Mic size={19} />
                </button>
                <a href="#permissions" className="text-action">
                  <ShieldCheck size={15} />
                  {listening ? "Dinliyor…" : enabled + " izin"}
                </a>
                <button className="lime" disabled={disabled || (!text.trim() && !image)} aria-label="Gönder">
                  <ArrowUp size={20} />
                </button>
              </div>
            </form>
            {error && <p role="alert">{error}</p>}
            {notice && (
              <p role="status">
                {notice} {notice.includes("eklendi") && <Link href="/training#agenda">Programı aç</Link>}
              </p>
            )}
            <small>
              {ready
                ? "Son 10 mesaj ve eklediğin fotoğraf DeepSeek’e gönderilir. Sohbet sayfadan çıkınca temizlenir."
                : "Hazır öneriler cihazında oluşturulur. Sesle yazarsan tarayıcının ses tanıma hizmeti kullanılır."}{" "}
              Tıbbi tavsiye değildir.
            </small>
          </section>
          {!!plans.length && (
            <section className="sport-card">
              <header>
                <h2>
                  <CalendarCheck />
                  Plan önerisi
                </h2>
              </header>
              {plans.map((p, i) => {
                function edit(change: Partial<Plan>) {
                  setPlans(plans.map((r, j) => (i === j ? { ...r, ...change } : r)));
                }
                return (
                  <div key={i}>
                    <PlanLine plan={p} onRemove={() => setPlans(plans.filter((_, j) => i !== j))} />
                    <div className="duo">
                      <input
                        type="date"
                        aria-label="Plan tarihi"
                        value={p.date}
                        min={today}
                        max={shiftDate(today, 6)}
                        onChange={(e) => edit({ date: e.target.value })}
                      />
                      {p.sport !== "rest" && (
                        <input
                          type="time"
                          aria-label="Plan saati"
                          value={p.time}
                          onChange={(e) => edit({ time: e.target.value })}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
              {replaces && <p>Seçilen günde planın var. Onaylarsan mevcut plan değişir.</p>}
              {!valid && (
                <p role="alert">
                  Her tarih için gelecek 7 gün içinde bir öneri seç. Geçmemiş bir saat gir ve antrenmanı aynı
                  gün bitir.
                </p>
              )}
              {overlap && <p role="alert">Dersinle çakışıyor. Başka bir saat seç.</p>}
              <button className="lime wide" disabled={disabled || !valid || overlap} onClick={approve}>
                Programıma ekle
              </button>
            </section>
          )}
        </div>
        <aside className="side-cards">
          <details id="pair" className="sport-card pairing" ref={linkBox} open={!!problem || undefined}>
            <summary>
              <Link2 size={19} />
              ELLEM <small>{info?.linked ? "Bağlı" : "Hesabı bağla"}</small>
              <ChevronDown size={16} />
            </summary>
            <p>
              Dot, ELLEM üzerinden DeepSeek’e bağlanır. Takvim izni açıksa iki koç Türkiye saatine göre
              yalnızca dolu saatlerini paylaşır.
            </p>
            <a className="text-action" href={ellemUrl} target="_blank" rel="noreferrer">
              {info?.linked ? "İzinleri yönet" : "ELLEM’den kod al"}
              <ExternalLink size={14} />
            </a>
            {account === null ? (
              <p>Demo eşleştirilemez. Canlı FitApp’te giriş yap.</p>
            ) : info?.linked ? (
              <>
                <p>
                  {info.sharing
                    ? (info.times?.length || 0) + " ders saati aralığı paylaşıldı."
                    : "Saat paylaşımı kapalı."}
                </p>
                {info.times?.slice(0, 7).map((slot, i) => (
                  <small key={i}>
                    {slot.date} · {slot.time} · {slot.minutes} dk
                  </small>
                ))}
                <div className="line-actions">
                  <button className="text-action" disabled={disabled} onClick={() => connect("sync")}>
                    Eşitle
                  </button>
                  <button className="text-action" disabled={disabled} onClick={() => connect("unlink")}>
                    Bağlantıyı kes
                  </button>
                </div>
              </>
            ) : (
              <form
                className="custom-move"
                onSubmit={(e) => {
                  e.preventDefault();
                  connect("pair");
                }}
              >
                <input
                  placeholder="16 haneli kod"
                  aria-label="ELLEM kodu"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-F0-9]/g, "")
                        .slice(0, 16),
                    )
                  }
                />
                <button className="soft" disabled={code.length !== 16 || disabled}>
                  Bağla
                </button>
              </form>
            )}
            {problem && (
              <p role="alert">
                {problem}{" "}
                <button disabled={disabled} onClick={() => connect("status")}>
                  Yenile
                </button>
              </p>
            )}
          </details>
          <section className="sport-card" id="permissions">
            <header>
              <h2>
                <ShieldCheck />
                Veri izinleri
              </h2>
              <small>{enabled} / 4</small>
            </header>
            <p className="muted">
              {ready
                ? "Seçtiğin son 7 günlük özetleri ve antrenman izniyle gelecek planlarını her mesajına eklerim."
                : "Yerel öneriler yalnızca bugünkü durum ve adım izinlerini kullanabilir."}
            </p>
            {(Object.keys(accessFields) as (keyof Access)[]).map((k) => (
              <label key={k} className="permission">
                {accessFields[k]}
                <input
                  type="checkbox"
                  role="switch"
                  disabled={disabled || (!ready && k !== "steps" && k !== "recovery")}
                  checked={access[k]}
                  onChange={(e) => {
                    setAccess({ ...access, [k]: e.target.checked });
                    reset();
                  }}
                />
              </label>
            ))}
            <small>
              İzin değişince sohbet sıfırlanır. Sayfadan ayrılınca izinler kapanır. Kayıt notların eklenmez.
            </small>
          </section>
          {account !== undefined && (
            <CheckCard
              key={today + JSON.stringify(check)}
              date={today}
              current={check}
              save={(c) => save({ type: "check", check: c })}
              busy={disabled}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
