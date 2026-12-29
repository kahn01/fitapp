import { expect, it, describe } from "vitest";
import { newExercise, recordedExercises, templates, moves } from "../exercises";
import {
  cardioDetails,
  displayMetric,
  restoreDistance,
  stepSummary,
  sessionInfo,
  sessionRow,
  type Session,
} from "../sports";

const session: Session = {
  id: "s",
  activity: "fitness",
  duration_minutes: 30,
  started_at: "2024-05-04T08:00:00.000Z",
  distance_km: null,
  average_heart_rate: null,
  notes: null,
};
describe("sports", () => {
  it("uses swimming pace per 100 m, running pace per km, cycling speed and carry", () => {
    expect(displayMetric("swimming", 20, 1)).toBe("2:00 /100 m");
    expect(displayMetric("running", 30, 5.001)).toBe("6:00 /km");
    expect(displayMetric("cycling", 45, 18)).toBe("24 km/sa");
    expect(displayMetric("running", 20, null)).toBe("");
  });
  it("maintains meter precision on a legacy numeric(7,2) distance column", () => {
    const notes = cardioDetails(1.025, "ilk havuz");
    expect(restoreDistance({ distance_km: 1.03, notes })).toEqual({ distance_km: 1.025, notes: "ilk havuz" });
    expect(cardioDetails(2.5, null)).toBeNull();
    expect(restoreDistance({ distance_km: 50, notes }).distance_km).toBe(50);
  });
  it("ignores missing dates and counts real zero step totals", () => {
    const rows = [0, 8000, 1700].map((value, i) => ({
      value,
      logged_at: ["2024-02-01", "2024-01-31", "2024-01-24"][i],
      note: null,
    }));
    expect(stepSummary(rows, "2024-02-01")).toEqual({ value: 0, mean: 4000, days: 2 });
    expect(stepSummary(rows, "2024-04-01").mean).toBeNull();
  });
  it("uses only checked sets and can repeat previous mobile sets", () => {
    const ex = newExercise("Squat", "Bacak", {
      name: "Squat",
      muscle: "Bacak",
      sets: [
        { reps: 8, weight: 10, done: true },
        { reps: 22, done: false },
      ],
    });
    expect(ex.sets).toEqual([{ reps: "8", weight: "10", done: false }]);
    expect(recordedExercises([ex])).toEqual([]);
    ex.sets[0] = { reps: "8", weight: "12,5", done: true };
    const exercises = recordedExercises([ex]);
    expect(sessionInfo({ ...session, exercises })).toBe("1 set · 100 kg hacim");
    expect(sessionRow({ ...session, exercises })).toMatchObject({
      completed_at: "2024-05-04T08:30:00.000Z",
      exercises,
    });
    ex.sets[0].weight = "-1";
    expect(() => recordedExercises([ex])).toThrow();
  });
  it("resolves every template movement", () => {
    for (const indices of Object.values(templates))
      for (const i of indices) expect(moves[i]?.[2].length).toBeGreaterThan(5);
  });
});
