import { z } from "zod";
import { type Checkin, type Plan, type Slot, planSchema, validPlan, conflicts } from "./sports";
import { foldFoodQuery } from "./food-localization";
import { shiftDate } from "./dates";
export const accessFields = {
  training: "Antrenman ve hareketler",
  steps: "Günlük adım",
  recovery: "Ruh hâli, enerji ve uyku",
  nutrition: "Kalori, makrolar ve su",
};
export const permissions = z.object({
  training: z.boolean(),
  steps: z.boolean(),
  recovery: z.boolean(),
  nutrition: z.boolean(),
});
export const noAccess = { training: false, steps: false, recovery: false, nutrition: false };
export type Access = z.infer<typeof permissions>;
export type Chat = { role: "user" | "assistant"; content: string };
export const dotRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(10),
  image: z
    .string()
    .max(2900000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/)
    .optional(),
  access: permissions.default(noAccess),
  today: z.string().date(),
  timeZone: z.string().max(60).default("Europe/Istanbul"),
});
export function readAnswer(raw: string, today: string, study: Slot[]) {
  const value = raw
    .trim()
    .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
    .replace(/\s*\x60\x60\x60$/, "");
  let result;
  try {
    result = JSON.parse(value);
  } catch {
    throw Error("Yanıt biçimi geçersiz.");
  }
  const answer = z.string().trim().min(1).max(4000).parse(result?.answer);
  const plans = z.array(planSchema).max(7).safeParse(result?.plans);
  const safe = plans.success && validPlan(plans.data, today) && !plans.data.some((p) => conflicts(p, study));
  return {
    answer,
    plans: safe ? plans.data : [],
    warning:
      !safe && result?.plans?.length
        ? "Öneri takvim veya süre kontrolünden geçmedi. Dot’tan yeni bir plan iste."
        : undefined,
  };
}

export function urgentSymptoms(question: string) {
  const text = foldFoodQuery(question);
  if (
    /gog(us|s)(um|umde|unde|u)? (agr|sikis|baski|yan)|bayildim|bayilacak|nefes alam|nefes darlig/.test(text)
  )
    return "Egzersizi durdur. Bu belirtiler acil olabilir. Şu anda devam ediyorsa 112’yi ara ve yardım iste.";
}
export function localAdvice(
  question: string,
  today: string,
  check?: Checkin,
  steps?: number,
  time = "18:00",
) {
  const text = foldFoodQuery(question);
  const alert = urgentSymptoms(question);
  if (alert) return { answer: alert, plans: [] };
  if (/agr|sakat|basim don|hasta/.test(text))
    return {
      answer:
        "Bugün antrenmana ara ver. Ağrının üzerine gitme. Tekrarlarsa veya devam ederse bir sağlık uzmanına danış.",
      plans: [],
    };
  const rest =
    /yorgun|uykusuz|bitkin|halsiz|enerjim yok|dinlen/.test(text) ||
    (check?.energy ?? 4) <= 2 ||
    (check?.soreness ?? 0) >= 4;
  const sport: Plan["sport"] = rest
    ? "rest"
    : /yuz|havuz/.test(text)
      ? "swimming"
      : /bisiklet/.test(text)
        ? "cycling"
        : /kos/.test(text)
          ? "running"
          : /fitness|agirlik|kuvvet/.test(text)
            ? "fitness"
            : "walking";
  const details = {
    rest: "Antrenmana ara ver. Kendini iyi hissedersen kısa, rahat bir yürüyüş yap. Yarın enerjini yeniden değerlendir.",
    swimming:
      "5 dk ısın. Gözetimli havuzda 10 dk rahat tempoda, ihtiyaç duydukça dinlenerek yüz. 5 dk yavaşla.",
    cycling: "5 dk hafif çevir. Düz bir rotada 15 dk rahat tempoda sür. 5 dk yavaşla. Kaskını tak.",
    running: "5 dk yürü. Beş kez 1 dk hafif koşu ve 1 dk yürüyüş yap. 5 dk yürüyerek bitir.",
    fitness:
      "5 dk ısın. Sandalyeye squat, duvar şınavı ve kalça köprüsünü iki tur 8 tekrar yap. Setler arasında dinlen. Ağrı olursa dur.",
    walking: "Konuşabileceğin rahat bir hızla 20 dakika yürü. İlk ve son 5 dakikayı yavaş tut.",
  };
  const tomorrow = time >= "23:30";
  const minutes = rest ? 0 : sport === "cycling" ? 25 : 20;
  return {
    answer:
      (steps != null ? "Bugün " + steps.toLocaleString("tr-TR") + " adım kaydettin. " : "") + details[sport],
    plans: [
      {
        sport,
        minutes,
        date: tomorrow ? shiftDate(today, 1) : today,
        time: tomorrow ? "10:00" : time,
        detail: details[sport],
      },
    ],
  };
}
