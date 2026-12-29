import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
test("API isolation and final spot", () => {
  execFileSync(process.execPath, ["acceptance.mjs"], {
    env: { ...process.env, PORT: "4188" },
    stdio: "inherit",
  });
});
test("mobile player and venue operations", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => console.log(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const field = (k, v) => page.locator('[name="' + k + '"]').fill(v);
  const see = (t) =>
    expect(page.getByText(t).first()).toBeVisible({ timeout: 5000 });
  async function width() {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/");
  await click("manager");
  await click("Facilities");
  await click("Add facility");
  await field("name", "Palm pitch");
  await page.locator("[name=sport]").selectOption({ label: "Football" });
  await field("opens", "8");
  await click("Save changes");
  await see("Palm pitch");
  await click("Schedule");
  await click("New slot");
  await page
    .locator("[name=facility]")
    .selectOption({ label: "Palm pitch · Football (8–24)" });
  await field("format", "Doubles");
  await field(
    "starts",
    new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10) + "T18:00",
  );
  await field("price", "25");
  await click("Save slot");
  await page.getByText(/18:00 · Doubles/).click();
  await click("Publish");
  await see("Confirm match");
  await click("Sign out");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Create account");
  await field("name", "Aisha Noor");
  await field("email", "aisha@example.com");
  await field("password", "secret12345");
  await click("Create account");
  await field("position", "Forward");
  await click("Save changes");
  await see("Profile saved");
  await click("Home");
  await width();
  await click("Explore matches");
  await width();
  await click("Football");
  await page.getByText("Football · Doubles").click();
  await click("Join match");
  await page.getByText("Confirm & pay", { exact: false }).click();
  await see("Upcoming");
  await width();
  await page.getByText("Football · Doubles").first().click();
  await click("Cancel booking");
  await see("Booking cancelled");
  await click("My matches");
  await see("Cancelled");
  await click("Discover");
  await page.getByText("Football · Doubles").click();
  await click("Join match");
  await page.getByText("Confirm & pay", { exact: false }).click();
  await see("Upcoming");
  await click("Sign out");
  await page.setViewportSize({ width: 1350, height: 850 });
  await click("manager");
  await click("Matches");
  await field("search", "Doubles");
  await page.getByText(/18:00 · Doubles/).click();
  await see("Aisha Noor");
  await click("Confirm match");
  await click("Check in A");
  await see("Checked in · A");
  await field("a", "1");
  await field("b", "0");
  await click("Publish result");
  await see("A 1 – 0 B · A wins");
  await click("Attach sample video");
  await expect(page.locator("video")).toBeVisible();
  await click("Finance");
  await see("Receipts");
  await click("Sign out");
  await click("admin");
  await click("Venues");
  await click("Add venue");
  await field("name", "Palm Park");
  await field("location", "RAK");
  await click("Save changes");
  await see("Palm Park");
  await click("Users");
  await field("search", "Aisha");
  await page.getByText("Aisha Noor").click();
  await page.locator("[name=role]").selectOption("manager");
  await page.locator("[name=venue]").selectOption({ label: "Palm Park" });
  await click("Save changes");
  await see("aisha@example.com · manager");
  await click("Matches");
  await field("search", "Doubles");
  await see("18:00 · Doubles");
  await click("Finance");
  await see("Export CSV");
  await width();
});

import AxeBuilder from "@axe-core/playwright";
test("player accessibility and responsive layouts", async ({ page }) => {
  await page.goto("/");
  const t = Date.now();
  await page.getByRole("button", { name: "player" }).click();
  await page.getByText("Explore matches").waitFor();
  console.log("Player home load including login (ms)", Date.now() - t);
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 930 });
    await page.screenshot({ path: "test-results/home-" + width + ".png" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual([]);
});
