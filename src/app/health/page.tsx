"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ChartNoAxesColumn, Download, FileUp, Footprints, ShieldCheck } from "lucide-react";
import { Steps } from "@/components/sports/Shared";
import { useSports, importSports } from "@/lib/sports-client";
import { type Report } from "@/lib/huawei";
import { sports, sessionInfo, sessionDate, hm, duplicate, stepSummary } from "@/lib/sports";
import { toLocalDate, shiftDate } from "@/lib/dates";

export default function Health() {
  const { account, data, busy, save, error, reload } = useSports();
  const [report, setReport] = useState<Report>();
  const [message, setMessage] = useState("");
  const [fail, setFail] = useState("");
  const [processing, processFile] = useState(false);
  const [picked, pick] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(30);
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const today = toLocalDate(new Date());
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  const previous = new Map(data.steps.map((s) => [s.logged_at, s.value]));
  const peak = Math.max(10000, ...days.map((d) => previous.get(d) ?? 0));
  const mean = stepSummary(data.steps, today).mean;
  const replacements = new Set(
    report?.steps.filter((s) => picked.has(s.logged_at) && previous.has(s.logged_at)).map((s) => s.logged_at),
  );
  const locked = busy || processing || account === undefined;
  function parse(file: File) {
    setMessage("");
    setReport(undefined);
    setFail("");
    setLimit(30);
    pick(new Set());
    if (!/\.(csv|json|zip)$/i.test(file.name) || file.size > 32 * 1024 * 1024) {
      setFail("32 MB’a kadar ZIP, JSON veya CSV seç. Büyük arşivleri önce cihazında aç.");
      return;
    }
    processFile(true);
    const reader = new Worker(new URL("../../lib/health.worker.ts", import.meta.url));
    worker.current = reader;
    const stop = () => {
      processFile(false);
      reader.terminate();
    };
    reader.onerror = () => {
      stop();
      setFail("Dosya açılamadı. JSON veya CSV olarak tekrar dene.");
    };
    reader.onmessage = ({ data: result }: { data: { report?: Report; error?: string } }) => {
      stop();
      const found = result.report;
      if (!found) {
        setFail(result.error || "Dosya okunamadı.");
        return;
      }
      const sessions = found.sessions.filter(
        (s, i, arr) =>
          !data.sessions.some((x) => duplicate(s, x)) &&
          !arr.slice(Math.max(0, i - 10), i).some((x) => duplicate(s, x)),
      );
      const steps = found.steps.filter((s) => previous.get(s.logged_at) !== s.value);
      const repeats = found.sessions.length + found.steps.length - sessions.length - steps.length;
      if (!sessions.length && !steps.length) {
        if (repeats) setMessage("Yeni kayıt yok. " + repeats + " kayıt zaten mevcut.");
        else
          setFail("Desteklenen kayıt bulunamadı. Tarihi, spor türünü ve dosya biçimini örnekle karşılaştır.");
        return;
      }
      setReport({ ...found, sessions, steps });
      setMessage(
        [
          repeats ? repeats + " yinelenen kayıt" : "",
          found.skipped ? found.skipped + " geçersiz veya yinelenen satır" : "",
          found.ignoredFiles ? found.ignoredFiles + " okunamayan dosya" : "",
        ]
          .filter(Boolean)
          .join(", ") + (repeats || found.skipped || found.ignoredFiles ? " atlandı." : ""),
      );
      pick(
        new Set([
          ...sessions.map((s) => s.id),
          ...steps.filter((s) => !previous.has(s.logged_at)).map((s) => s.logged_at),
        ]),
      );
    };
    reader.postMessage(file);
  }
  async function submit() {
    if (locked || !report || !picked.size || account === undefined) return;
    if (
      replacements.size &&
      !confirm(replacements.size + " günlük mevcut adım toplamı seçtiğin değerlerle değiştirilsin mi?")
    )
      return;
    processFile(true);
    setFail("");
    try {
      const count = await importSports(
        account,
        report.sessions.filter((s) => picked.has(s.id)),
        report.steps.filter((s) => picked.has(s.logged_at)),
        replacements,
      );
      setMessage(count + " kayıt aktarıldı." + (picked.size > count ? " Mevcut kayıtlar korundu." : ""));
    } catch {
      setMessage("");
      setFail(
        "Aktarım tamamlanamadı. Bazı kayıtlar kaydedilmiş olabilir. Sayfayı yenileyip dosyayı tekrar seç.",
      );
    } finally {
      setReport(undefined);
      processFile(false);
      reload();
    }
  }
  const rows = report
    ? [
        ...report.sessions.map((s) => ({
          key: s.id,
          title: sports[s.activity] + " · " + s.duration_minutes + " dk",
          detail: sessionDate(s) + " · " + hm(new Date(s.started_at)) + " " + sessionInfo(s),
        })),
        ...report.steps.map((s) => ({
          key: s.logged_at,
          title: s.value.toLocaleString("tr-TR") + " adım",
          detail:
            s.logged_at +
            (previous.has(s.logged_at) ? " · Mevcut " + previous.get(s.logged_at) + " adım" : ""),
        })),
      ]
    : [];
  return (
    <main className="sport-page">
      <div className="sport-title">
        <div>
          <h1>Sağlık verileri</h1>
          <p>Günlük adımlar ve antrenmanlar</p>
        </div>
        <Link className="soft" href="/training">
          <ArrowLeft size={15} />
          Antrenman
        </Link>
      </div>
      {error && (
        <p role="alert">
          {error}
          <button onClick={reload}>Yenile</button>
        </p>
      )}
      <div className="sport-grid">
        <div className="side-cards">
          <section className="sport-card">
            <header>
              <h2>
                <Footprints />
                Huawei Health
              </h2>
            </header>
            <button className="upload-zone" disabled={locked} onClick={() => input.current?.click()}>
              <FileUp />
              <b>{processing ? "İşleniyor…" : "Dosya seç"}</b>
              <small>ZIP, JSON veya CSV · En fazla 32 MB</small>
            </button>
            <input
              aria-label="Huawei Health dosyası"
              ref={input}
              type="file"
              hidden
              accept=".json,.zip,.csv"
              disabled={locked}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) parse(f);
                e.target.value = "";
              }}
            />
            <p className="privacy-note">
              <ShieldCheck size={17} />
              Dosyan cihazında okunur. Yalnızca seçtiğin adım toplamları ve antrenman özetleri kaydedilir. GPS
              rotaları alınmaz.
            </p>
            {message && <p role="status">{message}</p>}
            {fail && <p role="alert">{fail}</p>}
            {report && (
              <div className="preview-list">
                <header>
                  <h3>
                    {report.sessions.length} antrenman · {report.steps.length} gün
                  </h3>
                  <button
                    className="text-action"
                    disabled={locked}
                    onClick={() =>
                      pick(
                        picked.size
                          ? new Set()
                          : new Set(rows.filter((r) => !previous.has(r.key)).map((r) => r.key)),
                      )
                    }
                  >
                    {picked.size ? "Seçimi temizle" : "Yenileri seç"}
                  </button>
                </header>
                <p className="muted">
                  Mevcut adımları değiştirecek günler seçili gelmez. Tarihleri cihazının saat diliminde
                  kontrol et.
                </p>
                <div className="preview-scroll">
                  {rows.slice(0, limit).map((r) => (
                    <label key={r.key}>
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={picked.has(r.key)}
                        onChange={() => {
                          const next = new Set(picked);
                          if (next.has(r.key)) next.delete(r.key);
                          else next.add(r.key);
                          pick(next);
                        }}
                      />
                      <span>
                        {r.title}
                        <small>{r.detail}</small>
                      </span>
                    </label>
                  ))}
                  {rows.length > limit && (
                    <button className="text-action" onClick={() => setLimit(limit + 50)}>
                      Daha fazla göster
                    </button>
                  )}
                </div>
                <button className="lime wide" disabled={locked || !picked.size} onClick={submit}>
                  {picked.size} kaydı içe aktar
                </button>
              </div>
            )}
          </section>
          <section className="sport-card instructions">
            <header>
              <h2>
                <Download />
                Dosyayı nasıl alırım?
              </h2>
            </header>
            <ol>
              <li>
                <a href="https://privacy.huawei.com/" target="_blank" rel="noreferrer">
                  Huawei Gizlilik Merkezi
                </a>{" "}
                üzerinden Huawei Kimliğinle oturum aç. Verilerinin bir kopyasını isterken Sağlık veya Huawei
                Health’i seç.
              </li>
              <li>
                Arşiv hazır olunca indir. Şifreliyse telefonunda veya bilgisayarında aç. Sağlık verilerinin
                bulunduğu JSON dosyasını ya da şifresiz ZIP’i seç.
              </li>
              <li>
                Önizlemeyi kontrol et ve seçtiklerini aktar. Bu işlem canlı eşitleme yapmaz. Yeni günler için
                tekrar dosya seçebilirsin.
              </li>
            </ol>
            <p className="muted">
              Huawei biçimleri bölge ve sürüme göre değişir. MotionPath, summaryData, günlük adım ve adım
              örneklerini okuyabilirsin. Tanınmayan veriler için CSV şablonunu kullan.
            </p>
            <a className="text-action" href="/fitapp-ornek.csv" download>
              CSV örneğini indir
            </a>
          </section>
        </div>
        <aside className="side-cards">
          <section className="sport-card">
            <Steps
              date={today}
              rows={data.steps}
              busy={locked}
              save={(value) => save({ type: "steps", steps: [{ value, logged_at: today, note: "Manuel" }] })}
              hideLink
            />
          </section>
          <section className="sport-card">
            <header>
              <h2>
                <ChartNoAxesColumn />
                Son 7 gün
              </h2>
            </header>
            <div className="step-chart">
              {days.map((d) => (
                <div key={d}>
                  <b>{previous.get(d)?.toLocaleString("tr-TR") ?? "–"}</b>
                  <i style={{ height: Math.max(2, ((previous.get(d) ?? 0) / peak) * 110) }} />
                  <small>{new Date(d + "T12:00").toLocaleDateString("tr-TR", { weekday: "short" })}</small>
                </div>
              ))}
            </div>
            <small>
              {mean != null
                ? "Kayıtlı gün ortalaması " + mean.toLocaleString("tr-TR") + " adım"
                : "Henüz adım kaydı yok."}
            </small>
          </section>
        </aside>
      </div>
    </main>
  );
}
