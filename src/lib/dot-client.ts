import type { Slot } from "./sports";
export type Connection = {
  linked: boolean;
  direct?: boolean;
  configured?: boolean;
  sharing?: boolean;
  times?: Slot[];
};
export async function bridge(
  action: "status" | "pair" | "sync" | "unlink",
  code?: string,
): Promise<Connection> {
  const result = await fetch("/api/ellem", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, code }),
  });
  const data = await result.json();
  if (!result.ok) throw Error(data.error || "Bağlantı kurulamadı.");
  return data;
}
export async function syncAgenda() {
  try {
    await bridge("sync");
    return true;
  } catch {
    return false;
  }
}
