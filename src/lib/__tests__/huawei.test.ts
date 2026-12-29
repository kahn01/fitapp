import { expect, it, describe } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { parseHuawei, readArchive } from "../huawei";
const parse = (data: unknown) => parseHuawei([{ name: "Health data.json", text: JSON.stringify(data) }]);
const ts = Date.parse("2024-01-12T10:00:00Z");
describe("Huawei file import", () => {
  it("reads legacy and new swim formats, drops traces and activity steps", () => {
    const old = {
      startTime: ts,
      totalTime: 1800000,
      sportType: 102,
      totalSteps: 809,
      totalDistance: 1025,
      avgHeartRate: 132,
      attribute: "HW_EXT_TRACK_DETAIL@isprivate-location&&HW_EXT_TRACK_SIMPLIFY@is{}",
    };
    const fresh = {
      startTime: ts + 86400000,
      detailData: "private-location",
      summaryData: JSON.stringify({ sportType: 262, totalDistance: 800, totalTime: 1200000 }),
    };
    const result = parse([{ motionPathData: [old, fresh, old] }]);
    expect(result.sessions).toHaveLength(2);
    expect(result.steps).toHaveLength(0);
    expect(result.sessions[1]).toMatchObject({
      activity: "swimming",
      duration_minutes: 30,
      distance_km: 1.025,
      average_heart_rate: 132,
    });
    expect(result.sessions[0]).toMatchObject({
      activity: "swimming",
      duration_minutes: 20,
      distance_km: 0.8,
    });
    expect(JSON.stringify(result)).not.toContain("private-location");
  });
  it("sums distinct deltas once and prefers daily totals", () => {
    const point = (startTime: number, n: number) => ({
      startTime,
      endTime: startTime + 15000,
      value: [{ fieldName: "steps", integerValue: n }],
    });
    const fitnessData = [
      {
        dataTypeName: "com.huawei.continuous.steps.delta",
        samplePoints: [point(ts, 11), point(ts, 11), point(ts + 18000, 44)],
      },
    ];
    const steps = parse({ fitnessData }).steps;
    expect(steps).toHaveLength(1);
    expect(steps[0].value).toBe(55);
    expect(parse([{ fitnessData }, { date: steps[0].logged_at, steps: 91 }]).steps[0].value).toBe(91);
  });
  it("ignores unrelated measurements, malformed or implausible rows", () => {
    const result = parse([
      { startTime: ts, value: [{ fieldName: "bpm", integerValue: 99 }] },
      { date: "2024-02-31", steps: 101 },
      { startTime: ts, sportType: 999999, totalTime: 66000 },
      { date: "2024-01-10", steps: -1 },
      { date: "2999-04-10", steps: 1 },
    ]);
    expect(result.steps).toEqual([]);
    expect(result.sessions).toEqual([]);
  });
  it("reads Turkish CSV with decimal commas and explicit units", () => {
    const { sessions, steps } = parseHuawei([
      {
        name: "veri.csv",
        text: 'Tarih;Saat;Adım Sayısı;Spor;Süre (dk);Mesafe (km)\n14.01.2024;;6001;;;\n14.01.2024;17:00;;Koşu;35;"5,2"',
      },
    ]);
    expect(steps[0]).toMatchObject({ logged_at: "2024-01-14", value: 6001 });
    expect(sessions[0]).toMatchObject({ distance_km: 5.2, activity: "running", duration_minutes: 35 });
  });
  it("extracts supported nested archives without using file paths", () => {
    const raw = zipSync({
      "backup.zip": zipSync({
        "folder/activity.JSON": strToU8(
          JSON.stringify([{ sportType: 3, startTime: ts, totalTime: 3000000, totalDistance: 15000 }]),
        ),
      }),
      "health.csv": strToU8("date,steps\n2024-02-01,111"),
      "random.jpg": strToU8("ignored"),
    });
    const report = readArchive(raw, "Huawei.ZIP");
    expect(report.steps[0].value).toBe(111);
    expect(report.sessions[0]).toMatchObject({ activity: "cycling", distance_km: 15, duration_minutes: 50 });
  });
  it("supports running, fitness and walking and rejects invalid durations", () => {
    const data = parse(
      [4, 145, 5, 101].map((sportType, i) => ({
        sportType,
        startTime: ts,
        totalTime: i === 3 ? -120000 : 61000,
      })),
    );
    expect(data.sessions.map((s) => s.activity).sort()).toEqual(["fitness", "running", "walking"]);
  });
});
