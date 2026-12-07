export type NutrientKey =
  | "vitamin_a" | "vitamin_c" | "vitamin_d" | "vitamin_e"
  | "vitamin_b1" | "vitamin_b2" | "vitamin_b6" | "vitamin_b9" | "vitamin_b12"
  | "calcium" | "iron" | "magnesium" | "potassium" | "zinc";

export type NutrientValue = { value: number; unit: string };

export const nutrientInfo: Record<NutrientKey, { label: string; unit: string; male: number; female: number }> = {
  vitamin_a: { label: "A vitamini", unit: "µg", male: 900, female: 700 },
  vitamin_c: { label: "C vitamini", unit: "mg", male: 90, female: 75 },
  vitamin_d: { label: "D vitamini", unit: "µg", male: 15, female: 15 },
  vitamin_e: { label: "E vitamini", unit: "mg", male: 15, female: 15 },
  vitamin_b1: { label: "B1 vitamini", unit: "mg", male: 1.2, female: 1.1 },
  vitamin_b2: { label: "B2 vitamini", unit: "mg", male: 1.3, female: 1.1 },
  vitamin_b6: { label: "B6 vitamini", unit: "mg", male: 1.3, female: 1.3 },
  vitamin_b9: { label: "Folat (B9)", unit: "µg", male: 400, female: 400 },
  vitamin_b12: { label: "B12 vitamini", unit: "µg", male: 2.4, female: 2.4 },
  calcium: { label: "Kalsiyum", unit: "mg", male: 1000, female: 1000 },
  iron: { label: "Demir", unit: "mg", male: 8, female: 18 },
  magnesium: { label: "Magnezyum", unit: "mg", male: 400, female: 310 },
  potassium: { label: "Potasyum", unit: "mg", male: 3400, female: 2600 },
  zinc: { label: "Çinko", unit: "mg", male: 11, female: 8 },
};

export const nutrientKeys = Object.keys(nutrientInfo) as NutrientKey[];

export function nutrientToCanonical(value: number, unit: string, targetUnit: string) {
  const normalized = unit.toLowerCase().replace("μ", "µ").replace("mcg", "µg").trim();
  if (normalized === targetUnit.toLowerCase()) return value;
  if (normalized === "g") return targetUnit === "µg" ? value * 1_000_000 : value * 1000;
  if (normalized === "mg" && targetUnit === "µg") return value * 1000;
  if (normalized === "µg" && targetUnit === "mg") return value / 1000;
  return value;
}

export function calculateNutrientTargets(gender: "male" | "female" | null | undefined, age = 25) {
  if (!gender || age < 14 || age > 100) return null;
  const targets = Object.fromEntries(nutrientKeys.map(key => [key, nutrientInfo[key][gender]])) as Record<NutrientKey, number>;
  if (age < 19) {
    Object.assign(targets, gender === "male"
      ? { vitamin_c: 75, vitamin_b1: 1.2, vitamin_b2: 1.3, vitamin_b6: 1.3, calcium: 1300, iron: 11, magnesium: 410, potassium: 3000, zinc: 11 }
      : { vitamin_c: 65, vitamin_b1: 1, vitamin_b2: 1, vitamin_b6: 1.2, calcium: 1300, iron: 15, magnesium: 360, potassium: 2300, zinc: 9 });
  } else if (age >= 51) {
    Object.assign(targets, gender === "male"
      ? { vitamin_b6: 1.7, magnesium: 420 }
      : { vitamin_b6: 1.5, magnesium: 320, calcium: age >= 51 ? 1200 : 1000, iron: 8 });
  }
  return targets;
}
