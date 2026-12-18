import { describe, expect, it } from "vitest";
import { notificationWindow, publicNotification } from "./public-notifications";
const uid = "11111111-1111-4111-8111-111111111111";
describe("public notification privacy", () => {
  it("requires a UUID and rejects malformed dates", () => {
    expect(notificationWindow(new URLSearchParams("user_id=bad"))).toBeNull();
    expect(notificationWindow(new URLSearchParams({ user_id: uid, after: "bad" }))).toBeNull();
  });
  it("clamps empty and old windows to fifteen minutes", () => {
    const now = Date.parse("2026-12-18T00:30:00Z");
    for (const after of ["", "2020-01-01T00:00:00Z"]) expect(notificationWindow(new URLSearchParams({ user_id: uid, after }), now)?.after).toBe("2026-12-18T00:15:00.000Z");
  });
  it("returns only approved public fields and the first name", () => {
    expect(publicNotification({ id: "n", created_at: "date", data: { amount_mzn: 250, currency: "MZN", product_name: "Produto", customer_name: "Jailina Agaisse", email: "private", phone: "private", reference: "private" } })).toEqual({ id: "n", created_at: "date", amount: 250, currency: "MZN", product_name: "Produto", customer_first_name: "Jailina" });
  });
});