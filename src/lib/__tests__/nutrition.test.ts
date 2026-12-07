import { describe, expect, it, vi } from "vitest";
import { calculateEnergy, getGoalDetails } from "../calculations";
import { calculateNutrientTargets, nutrientToCanonical } from "../nutrients";

describe("calculateEnergy", () => {
  it("calculates Mifflin-St Jeor energy estimates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
    const result = calculateEnergy({
      gender: "male",
      birthDate: "2007-06-01",
      heightCm: 178,
      weightKg: 72,
      activity: "moderate",
    });
    expect(result.age).toBe(19);
    expect(result.bmr).toBe(1743);
    expect(result.tdee).toBe(2702);
    vi.useRealTimers();
  });

  it("rejects out-of-range measurements", () => {
    expect(() => calculateEnergy({
      gender: "male", birthDate: "2000-01-01", heightCm: 80, weightKg: 72, activity: "light",
    })).toThrow("Boy 100-250 cm arasında olmalı.");
  });
});

describe("getGoalDetails", () => {
  it("classifies calorie deficits and surpluses", () => {
    expect(getGoalDetails(2500, 2200).goalType).toBe("cut");
    expect(getGoalDetails(2500, 2800).goalType).toBe("bulk");
    expect(getGoalDetails(2500, 2500).goalType).toBe("maintain");
  });
});

describe("nutrient helpers", () => {
  it("normalizes grams and micrograms to canonical units", () => {
    expect(nutrientToCanonical(1, "g", "mg")).toBe(1000);
    expect(nutrientToCanonical(1, "mg", "µg")).toBe(1000);
    expect(nutrientToCanonical(500, "mcg", "mg")).toBe(0.5);
  });

  it("returns no reference targets without a valid profile", () => {
    expect(calculateNutrientTargets(null, 25)).toBeNull();
    expect(calculateNutrientTargets("male", 13)).toBeNull();
  });

  it("uses age-appropriate calcium and iron references", () => {
    expect(calculateNutrientTargets("male", 18)?.calcium).toBe(1300);
    expect(calculateNutrientTargets("female", 55)?.iron).toBe(8);
  });
});
