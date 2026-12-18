import { z } from "zod";

export function notificationWindow(params: URLSearchParams, now = Date.now()) {
  const userId = z.string().uuid().safeParse(params.get("user_id"));
  if (!userId.success) return null;
  const after = params.get("after");
  if (after && !z.string().datetime({ offset: true }).safeParse(after).success) return null;
  const floor = now - 15 * 60 * 1000;
  return { userId: userId.data, after: new Date(Math.max(floor, after ? Date.parse(after) : floor)).toISOString() };
}

export function publicNotification(row: { id: string; created_at: string; data: unknown }) {
  const data = row.data && typeof row.data === "object" ? row.data as Record<string, unknown> : {};
  const value = Number(data["amount"] ?? data["amount_mzn"] ?? 0);
  return {
    id: row.id, created_at: row.created_at,
    product_name: String(data["product_name"] ?? "").slice(0, 160),
    amount: Number.isFinite(value) ? value : 0,
    currency: /^[A-Z]{3}$/.test(String(data["currency"] ?? "")) ? String(data["currency"]) : "MZN",
    customer_first_name: String(data["customer_name"] ?? "Cliente").trim().split(/\s+/)[0]?.slice(0, 20) ?? "Cliente",
  };
}