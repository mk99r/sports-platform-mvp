import { analyze, badges } from "./analytics.mjs";
import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

test("container includes local runtime imports and build inputs", () => {
  const read = (file) => readFileSync(file, "utf8");
  const allowed = new Set(read(".dockerignore").split(/\r?\n/));
  const [, build, runtime] = read("Dockerfile").split(/^FROM /m);
  const inputs = (stage) =>
    new Set(
      stage
        .split(/\r?\n/)
        .filter((line) => line.startsWith("COPY "))
        .flatMap((line) => line.split(/\s+/).slice(1, -1)),
    );
  const modules = inputs(runtime);
  const seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    expect(modules.has(file), file).toBeTruthy();
    expect(allowed.has("!" + file), file).toBeTruthy();
    for (const [, dep] of read(file).matchAll(
      /(?:from\s+|import\s*\(?\s*)["']\.\/([^"']+\.mjs)["']/g,
    ))
      visit(dep);
  }
  visit("server.mjs");
  for (const file of inputs(build)) {
    if (file.endsWith(".mjs"))
      expect(allowed.has("!" + file), file).toBeTruthy();
  }
});
test("verified leaderboard calculations and evidence", () => {
  execFileSync(process.execPath, ["rankings.test.mjs"], { stdio: "inherit" });
});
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
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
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
  if (await page.getByRole("navigation", { name: "Player" }).count())
    await click("Open profile");
  await click("Sign out");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Create account");
  await field("name", "Aisha Noor");
  await page.locator("[name=sport]").selectOption({ label: "Football" });
  await field("email", "aisha@example.com");
  await field("password", "secret12345");
  await click("Create account");
  await field("position", "Forward");
  await click("Save changes");
  await see("Profile saved");
  await click("Challenges");
  await click("Find or create a team");
  await expect(page.locator(".teamList")).toBeVisible();
  await click("Play");
  await width();
  await click("Play");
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
  await click("Open menu");
  await click("Bookings & receipts");
  await see("Cancelled");
  await click("Play");
  await page.getByText("Football · Doubles").click();
  await click("Join match");
  await page.getByText("Confirm & pay", { exact: false }).click();
  await see("Upcoming");
  if (await page.getByRole("navigation", { name: "Player" }).count())
    await click("Open profile");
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
  await expect(page.getByText("Publish result")).toHaveCount(0);
  await click("Finish friendly");
  await see("Friendly finished");
  await click("Attach sample video");
  await expect(page.locator("video")).toBeVisible();
  await click("Finance");
  await see("Receipts");
  if (await page.getByRole("navigation", { name: "Player" }).count())
    await click("Open profile");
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
  await page.locator("[name=method]").selectOption("Manual");
  await page.locator("[name=payment]").selectOption("Refund pending");
  await expect(page.getByText("Refunds due", { exact: true })).toBeVisible();
  await width();
});

import AxeBuilder from "@axe-core/playwright";
test("player accessibility and responsive layouts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  const t = Date.now();
  await page.getByRole("button", { name: "player" }).click();
  await page.getByText("Upcoming matches").waitFor();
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
  const drawer = page.getByRole("dialog", { name: "Player menu" });
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 930 });
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(drawer).toBeVisible();
    await page.screenshot({ path: "test-results/menu-" + width + ".png" });
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await page.getByRole("button", { name: "Open menu" }).click();
    await drawer.getByText("Bookings & receipts").click();
    await expect(page.getByRole("heading", { name: "Upcoming" })).toBeVisible();
    await page
      .getByRole("navigation", { name: "Player" })
      .getByText("Teams")
      .click();
    await expect(
      page.getByText("You don’t belong to a team yet."),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Team rankings", exact: true })
      .click();
    await expect(page.getByLabel("Ranking area")).toHaveValue("city");
    await page.getByLabel("Ranking area").selectOption("uae");
    await page.getByRole("button", { name: "My teams", exact: true }).click();
    await expect(page.locator(".teamList h2")).toBeInViewport();
    await page.getByRole("button", { name: "Open menu" }).click();
    await drawer.getByText("Switch sport").click();
    await expect(page.locator(".sportSwitcher")).toHaveAttribute("open", "");
    await page
      .getByRole("navigation", { name: "Player" })
      .getByText("Play")
      .click();
  }
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual([]);
});

test("mobile filters, decline, last place conflict, waitlist and receipt", async ({
  page,
  playwright,
  baseURL,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const admin = await playwright.request.newContext({ baseURL });
  const other = await playwright.request.newContext({ baseURL });
  async function api(ctx, action, data = {}) {
    const res = await ctx.post("/api", { data: { ...data, action } });
    const result = await res.json();
    expect(res.ok(), result.error).toBeTruthy();
    return result;
  }
  await api(admin, "login", {
    email: "manager@playra.test",
    password: "KickDemo!26",
  });
  const { facilities } = await api(admin, "state");
  const day = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
  const { id: game } = await api(admin, "schedule", {
    kind: "Match",
    facility: facilities.find((f) => f.sport_name === "Football").id,
    format: "Final spot",
    capacity: 1,
    minimum: 1,
    skill: "Beginner",
    status: "Open",
    starts: day + "T15:00Z",
    ends: day + "T16:00Z",
    deadline: day + "T14:00Z",
    price: 48,
  });
  await api(other, "register", {
    name: "Opponent",
    sport: facilities.find((f) => f.sport_name === "Football").sport,
    email: "race@test.example",
    password: "KickDemo!26",
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  async function scan(name) {
    await page.screenshot({ path: "test-results/" + name + ".png" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => [v.id, v.nodes[0].failureSummary])).toEqual(
      [],
    );
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await click("player");
  await click("Play");
  await click("Football");
  await click("Filter matches");
  await page.getByText("More filters").click();
  await page.locator("[name=date]").fill(day);
  await page.locator("[name=format]").selectOption("Final spot");
  await page.locator("[name=from]").fill("20:00");
  await click("Apply filters");
  await expect(page.locator(".matchStrip")).toHaveCount(0);
  await click("Filter matches");
  await page.getByText("More filters").click();
  await page.locator("[name=from]").fill("18:00");
  await click("Apply filters");
  await scan("play");
  await page.getByText("Football · Final spot").click();
  await click("Back");
  await expect(page.locator(".matchStrip")).toHaveCount(1);
  await page.getByText("Football · Final spot").click();
  await click("Join match");
  await scan("review");
  await click("Simulate decline");
  await expect(page.getByRole("alert")).toContainText("failed");
  const { id: booking } = await api(other, "join", { game, price: 48 });
  await click("Confirm & pay AED 48");
  await expect(page.getByRole("alert")).toContainText("Availability changed");
  await click("Join waitlist");
  await expect(page.getByRole("heading", { name: "Waiting" })).toBeVisible();
  await api(other, "leave", { game, booking });
  await click("Open menu");
  await click("Bookings & receipts");
  await page.getByText("Football · Final spot").first().click();
  await click("Join match");
  await click("Confirm & pay AED 48");
  await expect(page.getByText(/Booking reference/)).toBeVisible();
  await scan("receipt");
  await page.reload();
  await expect(page.getByText(/Booking reference/)).toBeVisible();
  await click("Play");
  const booked = page.locator(".matchStrip").filter({ hasText: "Final spot" });
  await expect(booked.locator(".spotStatus")).toHaveText("Booked");
  await expect(booked.locator(".matchInfo")).toContainText("Full");
  await expect(booked.locator(".spotStatus")).toHaveCSS(
    "color",
    "rgb(255, 114, 123)",
  );
  await expect(page.locator(".matchFeed")).not.toContainText("AED");
  const group = page.locator(".dayGroup").filter({ hasText: "Final spot" });
  await expect(group.locator(".dayVenue")).toHaveText("Kick Sports · RAK");
  await expect(group.getByText(/Kick Sports/)).toHaveCount(1);
  await expect(
    group.locator('.spotStatus[data-state="Open"]').first(),
  ).toHaveCSS("color", "rgb(89, 230, 155)");
  await page.clock.install({ time: new Date(day + "T15:59:30Z") });
  await click("Open profile");
  await expect(page.locator(".bookedGames")).toContainText("Final spot");
  await page.clock.fastForward(31000);
  await expect(page.locator(".bookedGames")).not.toContainText("Final spot");
  await click("Find or create a team");
  await click("Create team");
  await page.getByLabel("Team name").fill("RAK United");
  await click("Create team now");
  await expect(page.locator(".clubRow")).toContainText("Captain");
  await click("Open profile");
  await expect(page.locator(".teamList")).toContainText("RAK United");
  expect(errors).toEqual([]);
  await admin.dispose();
  await other.dispose();
});

test("narrow layouts across roles", async ({ page }) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  async function checkWidth() {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await checkWidth();
  await click("player");
  await click("Play");
  await click("Filter matches");
  await checkWidth();
  await click("Close");
  await click("Open profile");
  await checkWidth();
  if (await page.getByRole("navigation", { name: "Player" }).count())
    await click("Open profile");
  await click("Sign out");
  for (const role of ["manager", "staff", "admin"]) {
    await click(role);
    await page.getByRole("navigation").waitFor();
    await checkWidth();
    if (role !== "staff") {
      await click("Schedule");
      await checkWidth();
      await click("Finance");
      await checkWidth();
    }
    if (await page.getByRole("navigation", { name: "Player" }).count())
      await click("Open profile");
    await click("Sign out");
  }
  expect(failures).toEqual([]);
});
test("welcome, sports and navigation with photography disabled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByText("Get Started").waitFor();
  await page.screenshot({ path: "test-results/welcome.png" });
  await click("Show Find your");
  await click("Get Started");
  await expect(page.locator("input[name=name]")).toBeVisible();
  await click("← Welcome");
  await click("Sign In");
  await click("player");
  await click("Basketball");
  await expect(page.locator(".matchStrip").first()).toContainText("Basketball");
  await click("Open menu");
  await click("Venues");
  await page
    .locator(".venueCard")
    .filter({ hasText: "Kick Sports" })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Upcoming matches" }),
  ).toBeVisible();
  await click("Open profile");
  await page.screenshot({ path: "test-results/profile.png" });
  await click("Play");
  await page.addStyleTag({
    content: ".matchFeed * {background-image:none!important}",
  });
  await expect(page.locator(".matchStrip").first()).toBeVisible();
  await expect(page.getByText("Upcoming matches")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await click("Play");
  await expect(page.locator(".matchStrip").first()).toBeVisible();
});

test("two weeks of real schedule data, sport, date and toolbar filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await click("Sign In");
  await click("player");
  await expect(
    page.getByRole("button", { name: "Football", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".calendarTrack button")).toHaveCount(14);
  await expect(page.locator(".matchStrip").first()).toContainText("Football");
  await expect(
    page.locator(".feature,.recordCard,.venueCard,.sunsetCard"),
  ).toHaveCount(0);

  const track = page.locator(".calendarTrack button");
  await expect(track.first()).toHaveAttribute("aria-pressed", "true");
  const rowHeight = await page
    .locator(".matchStrip")
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(rowHeight).toBeGreaterThanOrEqual(44);
  expect(rowHeight).toBeLessThanOrEqual(58);
  await expect(page.getByRole("button", { name: "14 days" })).toHaveCount(0);
  await expect(page.locator(".dayGroup")).toHaveCount(14);
  await track.nth(5).click();
  await expect(track.nth(5)).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(track.first()).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() =>
    window.scrollBy(
      0,
      document.querySelectorAll(".dayGroup")[1].getBoundingClientRect().top -
        76,
    ),
  );
  await expect(track.nth(1)).toHaveAttribute("aria-pressed", "true");
  await track.last().click();
  await expect(track.last()).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(track.first()).toHaveAttribute("aria-pressed", "true");
  await click("Filter matches");
  await page.locator("[name=classification]").selectOption("Friendly");
  await page.locator("[name=period]").selectOption("morning");
  await click("Apply filters");
  await expect(page.locator(".matchStrip")).toHaveCount(0);
  await click("Filter matches");
  await click("Clear");
  await click("Subscription");
  await expect(page.getByText(/Coming soon/)).toBeVisible();
  await click("Close");
  await page.locator(".matchStrip").first().click();
  await expect(page.getByText("Game details")).toBeVisible();
  await click("Back");
  await expect(page.locator(".dayGroup").first()).toBeVisible();
});
test("five sports and read-only player tier", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Sign In");
  await click("player");
  await expect(page.locator(".sportStrip button")).toHaveText([
    "Football",
    "Cricket",
    "Basketball",
    "Badminton",
    "Tennis",
  ]);
  for (const sport of [
    "Football",
    "Basketball",
    "Cricket",
    "Badminton",
    "Tennis",
  ]) {
    await click(sport);
    expect(
      await page
        .locator(".dayGroup")
        .evaluateAll((groups) =>
          groups
            .slice(1)
            .every((g) => g.querySelectorAll(".matchStrip").length >= 3),
        ),
    ).toBe(true);
    await expect(page.locator(".matchStrip").first()).toContainText(sport);
  }
  await click("Open profile");
  await expect(page.locator(".tierTitle")).toContainText("Beginner");
  await expect(page.locator(".tierProgress")).toContainText(
    "Next tier · Amateur",
  );
  await page.getByText("How to progress").click();
  await expect(page.locator(".tierProgress tbody tr")).toHaveCount(5);
  await page.locator(".tierProgress").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/tier.png" });
  await page.getByText("How to progress").click();
  await expect(page.locator(".recordStats span")).toHaveText([
    "Played",
    "Wins",
    "Losses",
    "Draws",
    "Goals",
    "Assists",
    "G/A",
  ]);
  await expect(page.locator("nav button")).toHaveText([
    "Play",
    "Teams",
    "Challenges",
    "Tournaments",
    "Rankings",
  ]);
  await click("Rankings");
  await expect(page.getByLabel("Ranking area")).toHaveValue("city");
  await expect(page.locator(".boardRow")).toHaveCount(6);
  await expect(page.locator(".boardRow summary b").first()).toHaveText("1");
  await expect(page.locator(".rankTabs")).toHaveCount(0);
  await page.getByLabel("Ranking area").selectOption("uae");
  await expect(page.locator(".boardRow")).toHaveCount(10);
  await page.locator(".boardRow summary").first().click();
  await expect(page.locator(".playerFacts").first()).toContainText("G/A");
  await page
    .locator(".boardFace")
    .first()
    .evaluate(async (el) => {
      const img = new Image();
      img.src = getComputedStyle(el).backgroundImage.split('"')[1];
      await img.decode();
    });
  await page.screenshot({ path: "test-results/football-board.png" });
  await click("Compare");
  await expect(page.locator(".versus")).toContainText("G/A");
  const chart = page.locator(".analysisBox svg[role=img]");
  await chart.scrollIntoViewIfNeeded();
  expect((await chart.boundingBox()).height).toBeGreaterThan(140);
  await page.screenshot({ path: "test-results/comparison.png" });
  await click("Leaders");
  await page.locator(".analysisBox select").selectOption("stat1");
  await expect(page.locator(".analysisBox .dataRow").first()).toBeVisible();
  await click("Open profile");
  await page.locator(".editProfile summary").click();
  await expect(
    page.locator("[name=skill],[name=tier],[name=sports]"),
  ).toHaveCount(0);
});

test("captain recruits and manages a player on mobile", async ({
  page,
  browser,
  baseURL,
}) => {
  const candidate = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
  });
  await page.setViewportSize({ width: 375, height: 812 });
  const api = async (p, action, data = {}) => {
    const res = await p.request.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), json.error).toBeTruthy();
    return json;
  };
  const sport = (await api(page, "state")).sports.find(
    (s) => s.name === "Basketball",
  ).id;
  const press = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  for (const [p, name] of [
    [page, "Captain Test"],
    [candidate, "Player Test"],
  ]) {
    await api(p, "register", {
      name,
      sport,
      email: name.split(" ")[0] + Date.now() + "@example.com",
      password: "basketball123",
    });
    await p.goto("/#Teams");
  }
  await press(page, "Create team");
  await page.getByLabel("Team name").fill("RAK Hoops");
  await press(page, "Create team now");
  await page
    .getByRole("navigation", { name: "Player" })
    .getByText("Teams")
    .click();
  await expect(page.locator(".clubRow")).toContainText("RAK Hoops");
  await page.getByText("Manage team", { exact: true }).click();
  await page.getByLabel("My team availability").selectOption("Available");
  await expect(page.getByText("Availability saved")).toBeVisible();
  await page.getByText("Squad details", { exact: true }).click();
  await page.getByLabel("Squad number").fill("23");
  await page.getByLabel("Team position").fill("Guard");
  await press(page, "Save squad details");
  await expect(
    page.locator(".teamTools").filter({ hasText: "Manage team" }).first(),
  ).toContainText("Guard");
  await page.getByText("Team settings & recruitment").click();
  await page.getByLabel("Open recruitment").check();
  await page.getByLabel("Players needed").fill("Point guard on Fridays");
  await press(page, "Save team");
  await expect(page.getByText("Team updated")).toBeVisible();
  await candidate.reload();
  await candidate.getByText(/Find a team/).click();
  await candidate.getByLabel("Message to captain").fill("Free Fridays");
  await press(candidate, "Apply to join");
  await expect(candidate.getByText("Application sent")).toBeVisible();
  await page.reload();
  await page.getByText(/Manage team/).click();
  await press(page, "Approve");
  await expect(page.locator(".clubRow")).toContainText("2 members");
  await candidate.reload();
  await candidate.getByText("View roster").click();
  await expect(candidate.locator(".clubRow")).toContainText("Captain Test");
  await expect(candidate.getByText("Make captain")).toHaveCount(0);
  await page.locator(".clubRow").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/roster.png" });
  for (const p of [page, candidate])
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  page.on("dialog", (dialog) => dialog.accept());
  await press(page, "Remove");
  await expect(page.locator(".clubRow")).toContainText("1 member");
  await page.getByText("Invite a player", { exact: true }).click();
  await page
    .getByLabel("Player code", { exact: true })
    .fill(await candidate.locator(".playerCode input").inputValue());
  await press(page, "Send invitation");
  await expect(page.getByText("Invitation sent")).toBeVisible();
  await candidate.reload();
  await press(candidate, "Accept");
  await expect(candidate.locator(".clubRow")).toContainText("2 members");
  await candidate.close();
});

test("two captains and venue confirm a private team fixture", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
  });
  const manager = await browser.newPage({ baseURL });
  const api = async (p, action, data = {}) => {
    const res = await p.request.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), json.error).toBeTruthy();
    return json;
  };
  const sport = (await api(page, "state")).sports.find(
    (s) => s.name === "Badminton",
  ).id;
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await page.setViewportSize({ width: 375, height: 812 });
  for (const [p, name] of [
    [page, "Shuttles"],
    [other, "Falcons BC"],
  ]) {
    await api(p, "register", {
      name,
      email: name.replace(" ", "") + Date.now() + "@example.com",
      password: "badminton123",
      sport,
    });
    await api(p, "club.create", { name, sport });
  }
  await api(manager, "login", {
    email: "manager@playra.test",
    password: "KickDemo!26",
  });
  await page.goto("/#Home");
  await click(page, "Challenges");
  await page.getByText("Challenge a team").click();
  const day = new Date(Date.now() + 18 * 86400000).toISOString().slice(0, 10);
  await page.locator(".challenges [name=starts]").fill(day + "T10:00");
  await page.locator(".challenges [name=price]").fill("20");
  await click(page, "Send challenge");
  await expect(page.locator(".challengePanel")).toContainText("Proposed");
  await other.goto("/#Challenges");
  await click(other, "Accept challenge");
  await expect(other.locator(".challengePanel")).toContainText(
    "Awaiting venue",
  );
  await manager.goto("/");
  await manager.locator(".workQueue summary").click();
  await click(manager, "Review fixture requests");
  await click(manager, "Schedule fixture");
  await expect(manager.getByText("Fixture scheduled")).toBeVisible();
  await page.reload();
  await click(page, "Teams");
  await expect(page.locator(".teamFixtures")).toContainText("Falcons BC");
  const answer = page.getByLabel("My availability for this fixture");
  await answer.selectOption("Unavailable");
  await expect(page.locator(".teamFixtures")).toContainText(
    "No eligible players",
  );
  await click(page, "Ask venue for replacements");
  await expect(page.getByText("Withdraw replacement request")).toBeVisible();
  await manager.reload();
  await click(manager, "Schedule");
  await expect(manager.getByText(/Replacement help/)).toBeVisible();
  await answer.selectOption("Available");
  await expect(answer).toHaveValue("Available");
  for (const p of [page, other]) {
    await p.reload();
    await click(p, "Nominate");
    await expect(p.getByText("Review & confirm")).toBeVisible();
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (p === page) {
      await click(p, "Notifications");
      await p
        .locator(".inboxFeed section")
        .filter({ hasText: "Confirm your place" })
        .getByRole("button", { name: /View match/ })
        .click();
    } else await click(p, "Review & confirm");
    await click(p, "Review my place");
    await click(p, "Confirm & pay AED 20");
    await expect(p.getByText(/Booking reference/)).toBeVisible();
  }
  await click(page, "Challenges");
  await expect(page.locator(".challengePanel")).toContainText("2/2 confirmed");
  await page
    .locator(".challengePanel")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: "test-results/fixture.png" });
  await manager.reload();
  await click(manager, "Schedule");
  await expect(manager.getByText(/Replacement help/)).toHaveCount(0);
  const game = (await api(page, "state")).challenges.find(
    (c) => c.guest_name === "Falcons BC",
  ).game;
  await api(manager, "finish", { game });
  await click(page, "Teams");
  await page.getByText("Fixture history", { exact: false }).click();
  await expect(page.locator(".teamFixtures")).toContainText(
    "Participation only",
  );
  await expect(page.locator(".teamFixtures")).toContainText("0 played");
  await manager.close();
  await other.close();
});

test("season from registration to published league standings", async ({
  page,
  browser,
  baseURL,
}) => {
  const player = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
  });
  const peer = await browser.newPage({ baseURL });
  const api = async (p, action, data = {}) => {
    const res = await p.request.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), action + " " + json.error).toBeTruthy();
    return json;
  };
  const sport = (await api(page, "state")).sports.find(
    (s) => s.name === "Badminton",
  ).id;
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  for (const [p, name] of [
    [player, "Robin"],
    [peer, "Sky"],
  ])
    await api(p, "register", {
      name,
      email: name + Date.now() + "@example.com",
      password: "badminton123",
      sport,
    });
  await api(page, "login", {
    email: "admin@playra.test",
    password: "KickDemo!26",
  });
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await click(page, "Tournaments");
  await page.getByText("Create tournament or season").click();
  const day = new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10);
  const fill = (k, v) =>
    page
      .locator(".seasonHub [name=" + k + "]")
      .first()
      .fill(v);
  await fill("title", "RAK Singles");
  await fill("name", "Winter");
  await page
    .locator(".seasonHub [name=sport]")
    .selectOption({ label: "Badminton" });
  await fill("last_day", day);
  await click(page, "Open registration");
  const title = (p) =>
    p.locator(".seasonCard summary").filter({ hasText: "RAK Singles" }).first();
  await expect(title(page)).toBeVisible();
  const season = (await api(page, "state")).seasons.find(
    (s) => s.title === "RAK Singles",
  ).id;
  const localSeason = (await api(page, "state")).seasons.find(
    (s) => s.id === season,
  );
  await api(page, "competition.create", {
    title: "Dubai Singles",
    name: "Winter",
    city: "Dubai",
    sport: localSeason.sport,
    size: 1,
    kind: "League",
    first_day: localSeason.first_day,
    last_day: day,
  });
  await player.goto("/#Profile");
  await click(player, "Tournaments");
  await expect(player.getByLabel("Tournament area")).toHaveValue("city");
  const dubai = player
    .locator(".seasonCard summary")
    .filter({ hasText: "Dubai Singles" });
  await expect(dubai).toHaveCount(0);
  await player.getByLabel("Tournament area").selectOption("uae");
  await expect(dubai).toBeVisible();
  await player.getByLabel("Tournament area").selectOption("city");
  await title(player).click();
  await click(player, "Request entry");
  await expect(player.locator(".seasonRow")).toContainText("Pending");
  await api(peer, "competition.enter", { season });
  await click(page, "Tournaments");
  await title(page).click();
  for (const n of [1, 2]) {
    await click(page, "Approve");
    await expect(
      page
        .locator(".seasonCard[open] .seasonRow small")
        .filter({ hasText: /^Approved$/ }),
    ).toHaveCount(n);
  }
  await click(page, "Start season");
  await page
    .locator(".seasonCard[open]")
    .getByText("Assign venue & time")
    .click();
  await fill("starts", day + "T10:00");
  await fill("price", "20");
  await click(page, "Send to venue");
  await expect(page.locator(".seasonCard[open] .seasonGame")).toContainText(
    "Venue approval pending",
  );
  const view = async () =>
    (await api(page, "state")).seasons.find((s) => s.id === season);
  const facility = (await api(page, "state")).facilities.find(
    (f) => f.sport === sport,
  ).id;
  const { id: game } = await api(page, "schedule", {
    facility,
    challenge: (await view()).fixtures[0].proposal,
    referee: "self",
  });
  await player.reload();
  await title(player).click();
  await click(player, "Review fixture");
  await click(player, "Review my place");
  await click(player, "Confirm & pay AED 20");
  await expect(player.getByText(/Booking reference/)).toBeVisible();
  const { id: second } = await api(peer, "join", { game, price: 20 });
  const first = (await api(player, "state")).bookings.find(
    (b) => b.game === game,
  ).id;
  await api(page, "status", { game, status: "Confirmed" });
  await api(page, "check", { game, booking: first, side: "A" });
  await api(page, "check", { game, booking: second, side: "B" });
  await api(page, "score", {
    game,
    a: 2,
    b: 0,
    details: { [first]: { smashes: 6, netWinners: 3, aces: 1 } },
  });
  await player.goto("/#Profile");
  await player.reload();
  await expect(player.locator(".sportBreakdown")).toContainText("Unrated");
  await expect(player.locator(".pastGames")).toContainText("Unverified");
  await expect(player.locator(".sportBreakdown div b")).toHaveText([
    "6",
    "3",
    "1",
  ]);
  await player.locator(".sportBreakdown").scrollIntoViewIfNeeded();
  await player.screenshot({ path: "test-results/badminton-stats.png" });
  await api(page, "competition.advance", { season });
  await player.goto("/#Tournaments");
  await player.reload();
  await title(player).click();
  await player.getByLabel("Season status").selectOption("Archive");
  await expect(player.locator(".seasonTable")).toContainText("Final standings");
  expect((await view()).table.map((r) => [r.name, r.points])).toEqual([
    ["Robin", 1],
    ["Sky", 0],
  ]);
  expect(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await player.screenshot({ path: "test-results/league.png" });
  await click(player, "Rankings");
  await expect(player.locator(".rankHub")).toContainText(
    "Awaiting verification (1)",
  );
  await expect(player.locator(".rankAward.earned")).toHaveCount(0);
  await player.getByLabel("Ranking period").selectOption(season);
  await expect(player.getByText("Your qualification · 0 / 5")).toBeVisible();
  await player.getByLabel("Ranking area").selectOption("uae");
  await expect(player.locator(".boardRow")).toHaveCount(10);
  await player.getByLabel("Ranking format").selectOption("2");
  await expect(
    player.getByRole("button", { name: "Pairs", exact: true }),
  ).toHaveCount(0);
  await expect(player.locator(".rankPanel").first()).toContainText("Players");
  await player.getByLabel("Ranking format").selectOption("1");
  expect(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await player.screenshot({ path: "test-results/rankings.png" });
  await click(player, "Notifications");
  await expect(player.locator(".inboxFeed")).toContainText(
    "Final standings published",
  );
  await player.screenshot({ path: "test-results/inbox.png" });
  await click(player, "Mark all read");
  await expect(player.locator(".inboxFeed .fresh")).toHaveCount(0);
  await click(player, "Unread only");
  await expect(player.getByText("You're all caught up.")).toBeVisible();
  await player.goto("/#Details/" + game);
  await player.reload();
  await player.getByText("Appeal this score").click();
  await player.getByLabel("Reason for appeal").fill("Check the second game");
  await click(player, "Submit appeal");
  await expect(player.getByText(/Ranking credit paused/)).toBeVisible();
  expect((await api(peer, "state")).appeals).toEqual([]);
  await page.reload();
  await click(page, "Matches");
  await expect(page.getByText("Score appeals (1)")).toBeVisible();
  await page
    .getByRole("button", { name: /Badminton.*Review/ })
    .first()
    .click();
  await page
    .getByLabel("Decision reason")
    .fill("Both games confirmed by replay");
  await click(page, "Uphold recorded score");
  await expect(page.getByText(/Score upheld/)).toBeVisible();
  await player.reload();
  await expect(
    player.getByText("Both games confirmed by replay"),
  ).toBeVisible();
  // Render a verified historical projection in this browser only. The scheduled
  // fixture above is still in the future and must not be verified on the server.
  const snapshot = await api(player, "state");
  const source = {
    game,
    season,
    season_name: "Winter",
    competition: "RAK Singles",
    starts: Date.now() - 86400000,
    a: 2,
    b: 0,
    size: 1,
  };
  const { reports, histories } = analyze(
    [
      {
        ...source,
        identity: "me",
        side: "A",
        outcome: "Win",
        details: { smashes: 6, netWinners: 3, aces: 1 },
      },
      {
        ...source,
        identity: "peer",
        side: "B",
        outcome: "Loss",
        details: { smashes: 1, netWinners: 0, aces: 1 },
      },
    ],
    "Badminton",
    "me",
  );
  const history = histories.get("me");
  snapshot.rankings.reports = reports;
  snapshot.rankings.badges = badges(history, "Badminton");
  snapshot.rankings.players = [
    { mine: true, history, rank: 1, played: 1, wins: 1 },
  ];
  snapshot.results.find((r) => r.game === game).ranking_verified_at =
    new Date().toISOString();
  await player.route("**/api", (route) =>
    route.request().postDataJSON().action === "state"
      ? route.fulfill({ json: snapshot })
      : route.continue(),
  );
  await player.addInitScript(() =>
    Object.defineProperty(navigator, "canShare", { value: () => false }),
  );
  await player.goto("/#Profile");
  await player.reload();
  await expect(player.locator(".statTiles")).toContainText("100%");
  await player.locator(".analysisBox button.dataRow").first().click();
  await expect(player.getByText(/Player of the Match · You/)).toBeVisible();
  await player.locator(".analysisBox").scrollIntoViewIfNeeded();
  await player.screenshot({ path: "test-results/match-report.png" });
  const save = player.waitForEvent("download");
  await click(player, "Share or save scorecard");
  await (await save).saveAs("test-results/scorecard.png");
  snapshot.rankings.players = [];
  const pairs = snapshot.rankings.teamHistory.find((b) => b.days === 90).teams;
  pairs.ranked = ["Falcons", "Dunes", "Waves"].map((name, i) => ({
    name,
    rank: i + 1,
    played: 5,
    wins: 5 - i,
    losses: i,
    draws: 0,
    points: 3 * (5 - i),
    winRate: 100 - i * 20,
    best: 5 - i,
    scored: 10 - 2 * i,
    conceded: i * 2,
    local: i > 0,
    cityRank: i || undefined,
    form: Array.from("WWWWW".slice(i) + "L".repeat(i)),
  }));
  await player.goto("/#Teams");
  await player.reload();
  await click(player, "Team rankings");
  await expect(player.getByLabel("Ranking format")).toHaveCount(0);
  await player.getByLabel("Ranking period").selectOption("0");
  await player.getByLabel("Ranking period").selectOption("30");
  await player.getByLabel("Ranking period").selectOption("");
  await player.getByLabel("Ranking area").selectOption("uae");
  const comparison = player.locator(".teamCompare");
  await comparison.getByLabel("Compare with").selectOption("2");
  await expect(comparison).toContainText("60%");
  await expect(comparison.locator(".formRun b")).toHaveCount(10);
  expect(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await comparison.screenshot({ path: "test-results/team-comparison.png" });
  await player.getByLabel("Ranking area").selectOption("city");
  const table = player.locator(".rankPanel tbody tr");
  await expect(table).toHaveCount(2);
  await expect(table.first()).toContainText("Dunes");
  await expect(table.first().locator("td").first()).toHaveText("1");
  await player.screenshot({
    path: "test-results/local-teams.png",
    animations: "disabled",
  });
  await player.getByLabel("Ranking area").selectOption("uae");
  await expect(table).toHaveCount(3);
  await expect(table.first()).toContainText("Falcons");
  await expect(table.nth(1).locator("td").first()).toHaveText("2");
  await player.close();
  await peer.close();
});

test("primary community and casual booking notice", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("/");
  await click("Get Started");
  await page.locator("[name=name]").fill("Court Player");
  await page
    .locator("[name=email]")
    .fill("court" + Date.now() + "@example.com");
  await page.locator("[name=password]").fill("demoPassword123");
  await expect(page.locator("[name=sport]")).toHaveValue("");
  await page.locator("[name=sport]").selectOption({ label: "Badminton" });
  await click("Create account");
  await expect(page.locator(".personalGrid")).toContainText("Badminton");
  await click("Play");
  await expect(page.locator(".sportStrip [aria-pressed=true]")).toHaveText(
    "Badminton",
  );
  await click("Play");
  await expect(page.locator(".sportStrip [aria-pressed=true]")).toHaveText(
    "Badminton",
  );
  await click("Tennis");
  await page.locator(".matchStrip").first().click();
  await expect(page.locator(".casualNotice")).toContainText("Badminton");
  await click("Open profile");
  await expect(page.locator(".personalGrid")).toContainText("Badminton");
  await expect(page.locator(".recordStats b")).toHaveText(["0", "0", "0", "0"]);
  const toggle = page.locator(".sportSwitcher summary");
  await toggle.click();
  await page.locator(".sportSwitcher select").selectOption({ label: "Tennis" });
  await click("Add & switch");
  await expect(toggle).toContainText("Tennis");
  await page.reload();
  await expect(toggle).toContainText("Tennis");
  await toggle.click();
  await expect(page.locator(".sportSwitcher select option")).toHaveCount(4);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/switcher.png" });
  await page
    .locator(".sportSwitcher>button")
    .filter({ hasText: "Badminton" })
    .click();
  await expect(toggle).toContainText("Badminton");
  await click("Play");
  await click("Tennis");
  await click("Filter matches");
  await page.locator("[name=classification]").selectOption("Friendly");
  await click("Apply filters");
  await page
    .locator(".matchStrip")
    .filter({ hasText: /spots? open/ })
    .first()
    .click();
  await click("Switch to Tennis");
  await expect(page.locator(".casualNotice")).toHaveCount(0);
  await click("Play");
  await click("Filter matches");
  await expect(page.locator("[name=classification]")).toHaveValue("");
  await click("Close");
  await click("Challenges");
  await expect(page.locator(".challenges")).toContainText("Tennis");
  await click("Notifications");
  await page.getByText("Tennis notification preferences").click();
  await page.getByLabel("Reminders", { exact: true }).uncheck();
  await click("Save preferences");
  await expect(page.getByText("Preferences saved")).toBeVisible();
  await page
    .locator(".inboxTabs button")
    .filter({ hasText: "Badminton" })
    .click();
  await page.getByText("Badminton notification preferences").click();
  await expect(page.getByLabel("Reminders", { exact: true })).toBeChecked();
  await page.locator(".inboxTabs button").filter({ hasText: "Tennis" }).click();
  await page.getByText("Tennis notification preferences").click();
  await expect(page.getByLabel("Reminders", { exact: true })).not.toBeChecked();
  await click("Play");
  await expect(page.locator(".sportStrip [aria-pressed=true]")).toHaveText(
    "Tennis",
  );
});

test("time requests stay with one sport and inform venue scheduling without booking", async ({
  page,
  browser,
  baseURL,
}) => {
  const manager = await browser.newPage({ baseURL });
  const api = async (p, action, data = {}, ok = true) => {
    const res = await p.request.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), json.error).toBe(ok);
    return json;
  };
  const sports = (await api(page, "state")).sports;
  const sport = (name) => sports.find((s) => s.name === name).id;
  await api(page, "register", {
    name: "Request Test",
    email: "request" + Date.now() + "@example.com",
    password: "request12345",
    sport: sport("Football"),
  });
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/#Play");
  await page.locator(".playInterest summary").click();
  const starts =
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10) + "T10:15";
  await page.getByLabel("Preferred start").fill(starts);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.locator(".requestLine")).toContainText("10:15");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const before = await api(page, "state");
  const r = before.interest[0],
    expectedIdentity = before.me.identity.id;
  expect(before.bookings).toHaveLength(0);
  await api(page, "interest.add", { ...r, expectedIdentity }, false);
  await api(
    page,
    "interest.add",
    { ...r, expectedIdentity, starts: new Date(0) },
    false,
  );
  await api(page, "identity.add", { sport: sport("Tennis") });
  const switched = await api(page, "state");
  expect(switched.interest).toHaveLength(0);
  await api(
    page,
    "interest.remove",
    { id: r.id, expectedIdentity: switched.me.identity.id },
    false,
  );
  await api(page, "interest.add", { ...r, expectedIdentity }, false);
  await api(manager, "login", {
    email: "manager@playra.test",
    password: "KickDemo!26",
  });
  const demand = (await api(manager, "state")).interest.find(
    (x) => x.starts === r.starts,
  );
  expect(demand.interested).toBe(1);
  expect(demand.identity_id).toBeUndefined();
  await manager.goto("/");
  await manager
    .getByRole("button", { name: "Schedule", exact: true })
    .first()
    .click();
  await manager.locator(".playInterest summary").click();
  await manager.getByRole("button", { name: "Plan game" }).click();
  await expect(manager.locator("[name=starts]")).toHaveValue(starts);
  await expect(manager.locator("[name=status]")).toHaveValue("Draft");
  await manager.locator("[name=format]").fill("Requested friendly");
  await manager.locator("[name=status]").selectOption("Open");
  await manager.getByRole("button", { name: "Save slot" }).click();
  await expect(manager.getByText("Saved", { exact: true })).toBeVisible();
  const alerts = async () =>
    (await api(page, "state")).notes.filter((n) =>
      n.message.startsWith("Requested time published"),
    );
  expect(await alerts()).toHaveLength(0);
  await api(page, "identity.switch", { identity: expectedIdentity });
  await page.reload();
  expect(await alerts()).toHaveLength(1);
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page
    .locator(".inboxFeed section")
    .filter({ hasText: "Requested time published" })
    .getByRole("button", { name: /View match/ })
    .click();
  await expect(page.getByText(/Requested friendly/).first()).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).first().click();
  await page.locator(".playInterest summary").click();
  await expect(page.locator(".requestLine")).toContainText("View game");
  expect((await api(page, "state")).bookings).toHaveLength(0);
  await page.getByRole("button", { name: "Withdraw", exact: true }).click();
  await expect(page.locator(".requestLine")).toHaveCount(0);
  expect(await alerts()).toHaveLength(0);
  expect((await api(manager, "state")).interest).toHaveLength(0);
  await manager.close();
});

test("open opponent search and venue approval queue", async ({
  page,
  browser,
  baseURL,
}) => {
  const away = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
  });
  const api = async (p, action, data = {}) => {
    const res = await p.request.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), json.error).toBeTruthy();
    return json;
  };
  const sport = (await api(page, "state")).sports.find(
    (s) => s.name === "Tennis",
  ).id;
  await page.setViewportSize({ width: 320, height: 812 });
  for (const [p, name] of [
    [page, "Coast A"],
    [away, "Coast B"],
  ]) {
    await api(p, "register", {
      name,
      email: "open" + Date.now() + "@example.com",
      password: "challenge123",
      sport,
    });
    await api(p, "club.create", { name, sport });
  }
  const manager = await browser.newPage({ baseURL });
  await api(manager, "login", {
    email: "manager@playra.test",
    password: "KickDemo!26",
  });
  await manager.goto("/");
  await manager
    .getByRole("button", { name: "Schedule", exact: true })
    .first()
    .click();
  await manager.getByText("Team reservation settings").click();
  await manager.getByLabel("Hold duration (minutes)").fill("12");
  await manager.getByRole("button", { name: "Save team settings" }).click();
  await expect(manager.getByText("Team settings saved")).toBeVisible();
  await page.goto("/#Challenges");
  await page.getByText("Challenge a team", { exact: true }).click();
  await page.getByLabel("Opponent selection").selectOption("Open challenge");
  const day = new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Check availability on").fill(day);
  await page.getByText("Find free times").click();
  await page.locator(".slotTimes button").first().click();
  await page.getByLabel("Proposed AED per player").fill("10");
  await page.getByText("Publish challenge", { exact: true }).click();
  await expect(page.locator(".opponentFeed")).toContainText("Your search");
  expect((await api(manager, "state")).holds).toHaveLength(0);
  await away.goto("/#Challenges");
  await away.getByText("Request to play", { exact: true }).click();
  await expect(away.locator(".opponentFeed")).toContainText("Withdraw request");
  await page.reload();
  await page.getByText(/Choose Coast B/).click();
  await expect(page.locator(".challengePanel")).toContainText("Awaiting venue");
  await expect(page.locator(".opponentFeed article")).toHaveCount(0);
  await expect(page.locator(".challengePanel")).toContainText(
    "Slot held until",
  );
  const holds = (await api(manager, "state")).holds;
  expect(holds).toHaveLength(1);
  await api(manager, "challenge.respond", {
    challenge: holds[0].id,
    status: "Rejected",
  });
  expect((await api(manager, "state")).holds).toHaveLength(0);
  await manager.close();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await away.close();
});

test("competitive recording, public referee indicator and enforced entry tier", async ({
  page,
  playwright,
  baseURL,
}) => {
  const ops = await playwright.request.newContext({ baseURL });
  const send = async (ctx, action, data = {}) => {
    const res = await ctx.post("/api", { data: { action, ...data } });
    const json = await res.json();
    expect(res.ok(), json.error).toBeTruthy();
    return json;
  };
  try {
    await send(ops, "login", {
      email: "manager@playra.test",
      password: "KickDemo!26",
    });
    const { facilities } = await send(ops, "state");
    const date = new Date(Date.now() + 10 * 86400000)
      .toISOString()
      .slice(0, 10);
    const slot = {
      kind: "Match",
      facility: facilities.find((f) => f.sport_name === "Football").id,
      format: "Officiated cup",
      status: "Open",
      capacity: 10,
      minimum: 4,
      price: 40,
      starts: date + "T05:00Z",
      ends: date + "T06:00Z",
      deadline: date + "T04:00Z",
      classification: "Competitive",
      minimum_tier: "Pro",
      recording_scheduled: true,
    };
    const missing = await ops.post("/api", {
      data: { ...slot, action: "schedule" },
    });
    expect(missing.ok()).toBeFalsy();
    const { id } = await send(ops, "schedule", { ...slot, referee: "self" });
    await send(page.request, "register", {
      email: "entrycheck@playra.test",
      name: "Entry check",
      password: "KickDemo!26",
      sport: facilities.find((f) => f.sport_name === "Football").sport,
    });
    const game = (await send(page.request, "state")).games.find(
      (g) => g.id === id,
    );
    expect(game.official_assigned).toBe(true);
    expect(game.referee).toBeUndefined();
    expect(game.recording_scheduled).toBe(true);
    const denied = await page.request.post("/api", {
      data: { action: "join", game: id, price: 40 },
    });
    expect((await denied.json()).error).toContain("Requires Pro");
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/#Play");
    const row = page
      .locator(".matchStrip")
      .filter({ hasText: "Officiated cup" });
    await expect(row).toContainText("Competitive");
    await row.click();
    await expect(
      page.getByText("Recording scheduled", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Referee assigned", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Entry requires Pro/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Join match" })).toHaveCount(
      0,
    );
  } finally {
    await ops.dispose();
  }
});

test("startup explains missing hosted database and recovers on retry", async ({
  page,
}) => {
  let offline = true;
  await page.route("**/api", (route) =>
    offline
      ? route.fulfill({
          status: 503,
          json: { error: "Database setup pending." },
        })
      : route.continue(),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toHaveText("Database setup pending.");
  await expect(page.getByRole("button", { name: "Sign In" })).toHaveCount(0);
  offline = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
});
