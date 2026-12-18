import { expect, it } from "vitest";
import { workspaceNavigation } from "./workspace-navigation";
it("hides privileged navigation from ordinary users", () => {
  expect(workspaceNavigation(false).flatMap(g => g.items).map(i => i.to)).not.toContain("/dashboard/admin");
  expect(workspaceNavigation(false).flatMap(g => g.items).map(i => i.to)).not.toContain("/dashboard/email-logs");
  expect(workspaceNavigation(true).flatMap(g => g.items).map(i => i.to)).toContain("/dashboard/admin");
});