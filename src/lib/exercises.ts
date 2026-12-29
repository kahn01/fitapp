import { type Exercise } from "./sports";

export const moves = [
  ["Squat", "Bacak", "Ayaklarını omuz genişliğinde aç. Dizlerini ayakların yönünde tutarak kontrollü alçal."],
  ["Leg Press", "Bacak", "Belini destekten ayırma. Dizlerini kilitlemeden it."],
  ["Leg Curl", "Bacak", "Kalçanı sabit tut ve ağırlığı yavaşça indir."],
  ["Leg Extension", "Bacak", "Makinenin dönme noktasını dizinle hizala."],
  [
    "Romanian Deadlift",
    "Bacak",
    "Sırtını nötr tut. Kalçanı geriye gönder ve ağırlığı bacaklarına yakın tut.",
  ],
  ["Lunge", "Bacak", "Öne kontrollü adım at. Ön dizin ayağınla aynı yönde kalsın."],
  ["Hip Thrust", "Kalça", "Ayaklarını yere bastır. Belini aşırı çukurlaştırmadan kalçanı kaldır."],
  ["Kalça köprüsü", "Kalça", "Sırtüstü uzan. Topuklardan kuvvet alıp kalçanı kontrollü kaldır."],
  ["Chest Press Machine", "Göğüs", "Kollar göğüs hizasında başlasın. Kürek kemiklerini destekte tut."],
  ["Bench Press", "Göğüs", "Ayakları yere bas. Barı kontrollü indir. Ağır setlerde gözcü kullan."],
  ["Dumbbell Bench Press", "Göğüs", "Bilekleri düz tutarak dambılları kontrollü it."],
  ["Şınav", "Göğüs", "Gövdeni düz tut. Dirseklerini hafifçe gövdene yaklaştır."],
  ["Lat Pulldown", "Sırt", "Barı göğsünün üstüne doğru çek. Boynunun arkasına indirme."],
  ["Seated Row", "Sırt", "Omuzları aşağıda tut. Gövdeyi sallamadan dirsekleri geriye çek."],
  ["Barfiks", "Sırt", "Salınım yapmadan çek. Gerekiyorsa destek kullan."],
  ["Dumbbell Row", "Sırt", "Sırtı sabit tut. Dirseği kalçana doğru çek."],
  ["Shoulder Press", "Omuz", "Kaburgalarını yukarı kaldırmadan it. Ağrısız aralıkta kal."],
  ["Lateral Raise", "Omuz", "Dirsekleri hafif bük. Dambılları omuz hizasına kadar kaldır."],
  ["Face Pull", "Omuz", "İpi yüzüne doğru çek. Omuzlarını kulaklarından uzak tut."],
  ["Biceps Curl", "Kol", "Dirsekleri gövdeye yakın tut ve ağırlığı sallama."],
  ["Hammer Curl", "Kol", "Avuçlar birbirine baksın. Bileğini sabit tut."],
  ["Cable Triceps Pushdown", "Kol", "Dirsekleri sabit tutarak kolu aşağıya uzat."],
  ["Plank", "Karın", "Baş, kalça ve topukları aynı hizada tut. Nefesini tutma. Süreyi saniye olarak kaydet."],
  ["Dead Bug", "Karın", "Belini sabit tutarak karşı kol ve bacağını sırayla uzat."],
  ["Mountain Climber", "Karın", "Omuzları ellerin üzerinde tut. Dizlerini sırayla göğse yaklaştır."],
] as const;
export const templates: Record<string, number[]> = {
  "Tüm vücut": [0, 8, 12, 16, 22],
  İtiş: [8, 16, 17, 21],
  Çekiş: [12, 13, 19],
  Bacak: [1, 2, 3, 6],
  "Üst vücut": [8, 12, 13, 16, 19, 21],
  Evde: [0, 11, 7, 23],
};
export type DraftSet = { reps: string; weight: string; done: boolean };
export type DraftExercise = { name: string; muscle: string; sets: DraftSet[] };
export function newExercise(name: string, muscle: string, previous?: Exercise): DraftExercise {
  const prior = previous?.sets.filter((row) => row.completed ?? row.done) ?? [];
  const sets = prior.length
    ? prior
        .slice(0, 12)
        .map((row) => ({
          reps: String(row.reps),
          weight: String(row.weight_kg ?? row.weight ?? ""),
          done: false,
        }))
    : [{ reps: name === "Plank" ? "30" : "10", weight: "", done: false }];
  return { name, muscle, sets };
}
export function recordedExercises(rows: DraftExercise[]): Exercise[] {
  return rows.flatMap((row) => {
    const sets = row.sets
      .filter((s) => s.done)
      .map((s) => {
        const reps = Number(s.reps),
          weight = s.weight.trim() ? Number(s.weight.replace(",", ".")) : null;
        if (
          !Number.isInteger(reps) ||
          reps < 1 ||
          reps > 3600 ||
          (weight !== null && (!Number.isFinite(weight) || weight < 0 || weight > 1000))
        )
          throw Error(row.name + " için tekrar veya ağırlık değerini kontrol et.");
        return { reps, weight_kg: weight, completed: true };
      });
    return sets.length ? [{ name: row.name, muscle: row.muscle, sets }] : [];
  });
}
