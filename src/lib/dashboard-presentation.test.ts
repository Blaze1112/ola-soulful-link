import { expect, it } from "vitest";
import { dashboardVariation, previousDashboardPeriod } from "./dashboard-presentation";
it("compares the preceding equivalent calendar period without inventing all-time comparisons", () => {
  const range = previousDashboardPeriod(7, new Date(2026, 11, 18, 12));
  expect(range?.includes(new Date(2026, 11, 5, 0).toISOString())).toBe(true);
  expect(range?.includes(new Date(2026, 11, 12, 0).toISOString())).toBe(false);
  expect(previousDashboardPeriod(0)).toBeNull();
});
it("shows no variation without a prior baseline", () => {
  expect(dashboardVariation(500, 400)).toBe(25);
  expect(dashboardVariation(300, 400)).toBe(-25);
  expect(dashboardVariation(500, 0)).toBeNull();
});