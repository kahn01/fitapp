import { Unzip, UnzipInflate } from "fflate";
import { toLocalDate } from "./dates";
import { foldFoodQuery } from "./food-localization";
import { type Session, type Sport, type Step } from "./sports";

type Row = Record<string, unknown>;
export type Report = { sessions: Session[]; steps: Step[]; skipped: number; ignoredFiles: number };
const codeMap: Record<string, Sport> = {
  2: "walking",
  3: "cycling",
  4: "running",
  5: "walking",
  101: "running",
  102: "swimming",
  103: "cycling",
  104: "swimming",
  111: "elliptical",
  117: "other",
  118: "running",
  145: "fitness",
  262: "swimming",
  282: "walking",
  swim: "swimming",
  swimming: "swimming",
  poolswimming: "swimming",
  yuzme: "swimming",
  kosu: "running",
  run: "running",
  running: "running",
  cycling: "cycling",
  bike: "cycling",
  bisiklet: "cycling",
  fitness: "fitness",
  kuvvet: "fitness",
  strength: "fitness",
  yuruyus: "walking",
  walking: "walking",
  walk: "walking",
  rowing: "rowing",
  kurek: "rowing",
  elliptical: "elliptical",
  other: "other",
  diger: "other",
};
const clean = (s: unknown) => foldFoodQuery(String(s ?? "")).replaceAll(" ", "");
const num = (x: unknown) =>
  typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x.replace(",", ".")) : NaN;
function dateValue(value: unknown) {
  const s = String(value ?? "").trim();
  if (/^\d{10}(\d{3})?$/.test(s)) return new Date(Number(s) * (s.length === 10 ? 1000 : 1));
  const iso = s
    .replace(/^(\d{2})[./](\d{2})[./](\d{4})/, "$3-$2-$1")
    .replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3")
    .replace(" ", "T");
  if (!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[-+]\d\d:?\d\d)?)?$/.test(iso))
    return new Date(NaN);
  const day = iso.slice(0, 10),
    test = new Date(day + "T12:00:00");
  if (!Number.isFinite(+test) || toLocalDate(test) !== day) return new Date(NaN);
  return new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
}
function csvLines(text: string) {
  const header = text.split(/\r?\n/, 1)[0];
  const separator = header.includes(";") ? ";" : header.includes("\t") ? "\t" : ",";
  function split(line: string) {
    const parts: string[] = [];
    let quoted = false,
      value = "";
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (quoted && line[i + 1] === '"') {
          value += c;
          i++;
        } else quoted = !quoted;
      } else if (!quoted && c === separator) {
        parts.push(value.trim());
        value = "";
      } else value += c;
    }
    if (quoted) return [];
    return [...parts, value.trim()];
  }
  const names = split(header).map(clean);
  return text
    .split(/\r?\n/)
    .slice(1)
    .filter((s) => s.trim())
    .map((line) => {
      const cols = split(line);
      if (cols.length !== names.length) return {};
      return Object.fromEntries(names.map((k, i) => [k, cols[i]]));
    });
}
function asObject(x: unknown): Row {
  if (x && typeof x === "object" && !Array.isArray(x)) return x as Row;
  if (typeof x === "string" && x.trim().startsWith("{"))
    try {
      return asObject(JSON.parse(x));
    } catch {}
  return {};
}
function getSteps(r: Row, isSteps: boolean) {
  const value = r.value ?? r.values;
  for (const field of Array.isArray(value) ? value : [value]) {
    const f = asObject(field);
    if (
      ["step", "steps", "stepcount", "adim"].includes(clean(f.fieldName ?? f.name)) ||
      (!f.fieldName && isSteps)
    )
      return num(f.integerValue ?? f.longValue ?? f.intValue ?? f.value ?? f.steps ?? field);
    if (f.steps != null) return num(f.steps);
  }
  return NaN;
}
export function parseHuawei(files: Array<{ name: string; text: string }>, now = Date.now()): Report {
  const sessions: Session[] = [];
  const totals = new Map<string, number>();
  const deltas = new Map<string, number>();
  const seen = new Set<string>();
  let skipped = 0,
    ignoredFiles = 0;
  function read(r: Row, ctx: string) {
    const sport = r.sportType ?? r.sport ?? r.spor ?? r.activity ?? r.aktivite;
    const stamp = r.startTime ?? r.startDate ?? r.starttime ?? r.timestamp ?? r.date ?? r.tarih ?? r.day;
    const date = dateValue(stamp);
    const valid = Number.isFinite(+date) && date.getFullYear() >= 1990 && +date <= now;
    const type = String(r.dataTypeName ?? r.dataType ?? r.type ?? ctx).toLowerCase();
    if (sport != null && sport !== "") {
      const key = clean(sport),
        activity = Object.hasOwn(codeMap, key) ? codeMap[key] : null;
      const rawTime = num(
        r.duration_minutes ??
          r.durationMinutes ??
          r.durationminutes ??
          r.durationmin ??
          r.suredk ??
          r.suredakika,
      );
      const minutes = Math.round(
        Number.isFinite(rawTime)
          ? rawTime
          : r.totalTime != null
            ? num(r.totalTime) / 60000
            : r.durationSeconds != null
              ? num(r.durationSeconds) / 60
              : (+dateValue(r.endTime) - +date) / 60000,
      );
      const km = num(r.distanceKm ?? r.distance_km ?? r.distancekm ?? r.mesafekm);
      const distance = Number.isFinite(km)
        ? km
        : num(r.totalDistance ?? r.distanceMeters ?? r.distancem ?? r.mesafem) / 1000;
      const hr = Math.round(
        num(r.avgHeartRate ?? r.averageHeartRate ?? r.averageheartrate ?? r.avgheartrate ?? r.nabiz),
      );
      const id = activity + ":" + stamp + ":" + minutes;
      if (
        !valid ||
        !activity ||
        !(minutes >= 1 && minutes <= (activity === "fitness" ? 600 : 1440)) ||
        seen.has(id) ||
        distance < 0 ||
        distance > 1000
      ) {
        skipped++;
        return;
      }
      seen.add(id);
      sessions.push({
        id: "import-" + sessions.length,
        activity,
        started_at: date.toISOString(),
        duration_minutes: minutes,
        average_heart_rate: hr >= 30 && hr <= 240 && activity !== "fitness" ? hr : null,
        distance_km: distance >= 0.01 && activity !== "fitness" ? Math.round(distance * 1000) / 1000 : null,
        notes: "Huawei Health",
        ...(activity === "fitness" ? { title: "Fitness · Huawei Health", exercises: [] } : {}),
      });
      return;
    }
    const steps =
      r.steps ??
      r.stepCount ??
      r.stepcount ??
      r.totalSteps ??
      r.dailySteps ??
      r.dailysteps ??
      r.adim ??
      r.adimsayisi;
    const stepType = /steps?|ad[ıi]m/.test(type);
    const n = steps != null && steps !== "" ? num(steps) : getSteps(r, stepType);
    if (Number.isNaN(n) && steps == null) return;
    if (!valid || !Number.isInteger(n) || n < 0 || n > 200000) {
      skipped++;
      return;
    }
    const day = toLocalDate(date);
    const delta =
      /delta/.test(type) ||
      ((r.startTime != null || r.timestamp != null) && steps == null && !/daily|total|aggregate/.test(type));
    if (delta) {
      const key = "d:" + date.toISOString() + ":" + String(r.endTime ?? "");
      if (seen.has(key)) {
        skipped++;
        return;
      }
      seen.add(key);
      deltas.set(day, (deltas.get(day) ?? 0) + n);
    } else {
      if (totals.has(day)) skipped++;
      totals.set(day, Math.max(totals.get(day) ?? 0, n));
    }
  }
  function visit(input: unknown, ctx: string, level = 0) {
    if (level > 10 || !input) return;
    if (Array.isArray(input)) {
      for (const r of input) visit(r, ctx, level + 1);
      return;
    }
    const r = asObject(input);
    const type = String(r.dataTypeName ?? r.dataType ?? r.type ?? ctx);
    if (r.summaryData || r.sportType != null || r.sport || r.activity || r.spor) {
      const embedded =
        typeof r.attribute === "string" ? r.attribute.split("&&HW_EXT_TRACK_SIMPLIFY@is")[1] : undefined;
      read({ ...asObject(embedded), ...asObject(r.summaryData), ...r }, type);
      return;
    }
    const points = r.samplePoints ?? r.samplePoint ?? r.points ?? r.point;
    if (points) {
      visit(points, type, level + 1);
      return;
    }
    if (r.startTime != null || r.date != null || r.day != null || r.timestamp != null || r.startDate != null)
      read(r, type);
    for (const k of [
      "motionPathData",
      "motionPath",
      "fitnessData",
      "sampleSets",
      "sampleSet",
      "data",
      "records",
      "list",
      "healthData",
      "dailySteps",
      "steps",
      "stepData",
      "activities",
      "samples",
    ]) {
      if (r[k] && typeof r[k] === "object")
        visit(r[k], k.toLowerCase().includes("step") ? k : type, level + 1);
    }
  }
  for (const file of files) {
    const text = file.text.trim();
    if (/\.csv$/i.test(file.name)) {
      for (const r of csvLines(text)) {
        if (r.time || r.saat) r.date = (r.date || r.tarih) + "T" + (r.time || r.saat);
        read(r, file.name);
      }
    } else {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        ignoredFiles++;
        continue;
      }
      visit(parsed, file.name);
    }
  }
  for (const [date, count] of deltas)
    if (!totals.has(date)) {
      if (count <= 200000) totals.set(date, count);
      else skipped++;
    }
  const steps = [...totals]
    .map(([logged_at, value]) => ({ logged_at, value, note: "Huawei Health" }))
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at));
  return {
    sessions: sessions.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)),
    steps,
    skipped,
    ignoredFiles,
  };
}

// Inflate incrementally. Do not trust an archive's declared uncompressed sizes.
export function readArchive(input: Uint8Array, name: string) {
  const files: Array<{ name: string; text: string }> = [];
  let bytes = 0,
    entries = 0;
  function extract(data: Uint8Array, file: string, level: number) {
    if (!/\.zip$/i.test(file)) {
      files.push({ name: file, text: new TextDecoder().decode(data) });
      return;
    }
    const stream = new Unzip((entry) => {
      if (++entries > 3000) throw Error("Arşiv çok fazla dosya içeriyor.");
      if (!/\.(json|csv|zip)$/i.test(entry.name) || level >= 2) return;
      const parts: Uint8Array[] = [];
      let size = 0;
      entry.ondata = (err, chunk, last) => {
        if (err) throw err;
        size += chunk.length;
        bytes += chunk.length;
        if (bytes > 64 * 1024 * 1024)
          throw Error("Açılmış arşiv 64 MB sınırını aşıyor. JSON veya CSV dosyasını ayrı seç.");
        parts.push(chunk);
        if (last) {
          const contents = new Uint8Array(size);
          let offset = 0;
          for (const part of parts) {
            contents.set(part, offset);
            offset += part.length;
          }
          extract(contents, entry.name, level + 1);
        }
      };
      entry.start();
    });
    stream.register(UnzipInflate);
    for (let i = 0; i < data.length; i += 8192)
      stream.push(data.subarray(i, i + 8192), i + 8192 >= data.length);
  }
  extract(input, name, 0);
  return parseHuawei(files);
}
