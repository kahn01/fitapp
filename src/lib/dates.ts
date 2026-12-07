// Local-calendar date helpers (YYYY-MM-DD) shared by the dashboard and food pages.
export const toLocalDate = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export const shiftDate = (date: string, days: number) => {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + days);
  return toLocalDate(d);
};

// Reads ?date=YYYY-MM-DD from the URL. Rejects impossible dates and future dates.
export function readLogDate(): string {
  const today = toLocalDate(new Date());
  if (typeof window === "undefined") return today;
  const value = new URLSearchParams(window.location.search).get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const parsed = new Date(value + "T12:00:00");
  if (Number.isNaN(parsed.getTime()) || toLocalDate(parsed) !== value) return today;
  return value > today ? today : value;
}
