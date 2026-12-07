export type Gender = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type GoalType = "cut" | "maintain" | "bulk";

export const activityMultipliers: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9
};

export function calculateEnergy(input: {
  gender: Gender; birthDate: string; heightCm: number; weightKg: number; activity: ActivityLevel;
}) {
  const age = Math.floor((Date.now() - new Date(input.birthDate).getTime()) / 31_557_600_000);
  if (!Number.isFinite(age) || age < 13 || age > 100) throw new Error("Yaş 13-100 arasında olmalı.");
  if (input.heightCm < 100 || input.heightCm > 250) throw new Error("Boy 100-250 cm arasında olmalı.");
  if (input.weightKg < 25 || input.weightKg > 350) throw new Error("Kilo 25-350 kg arasında olmalı.");
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * age;
  const bmr = Math.round(base + (input.gender === "male" ? 5 : -161));
  const tdee = Math.round(bmr * activityMultipliers[input.activity]);
  return { age, bmr, tdee };
}

export function getGoalDetails(tdee: number, calorieGoal: number) {
  const difference = calorieGoal - tdee;
  const percentage = tdee > 0 ? Math.round((difference / tdee) * 100) : 0;
  const goalType: GoalType = percentage <= -5 ? "cut" : percentage >= 5 ? "bulk" : "maintain";
  return { goalType, percentage, difference };
}

export const goalLabels: Record<GoalType, string> = {
  cut: "Yağ kaybı", maintain: "Kilo koruma", bulk: "Kas kazanımı"
};