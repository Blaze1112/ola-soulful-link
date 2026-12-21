import { financePeriod } from "./finance-period";
export function previousDashboardPeriod(days: number, now = new Date()) {
  if (days === 0) return null;
  const current = financePeriod(days, now);
  const duration = current.end.getTime() - current.start.getTime();
  const end = current.start;
  const start = new Date(end.getTime() - duration);
  return { includes: (date: string) => new Date(date) >= start && new Date(date) < end };
}
export function dashboardVariation(current: number, previous: number) { return previous > 0 ? (current - previous) / previous * 100 : null; }