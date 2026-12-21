import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
const base = process.env.DEMO_URL || "http://127.0.0.1:8135/";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "msedge",
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 860 },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const audit = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    // Let entrance animations (fades) finish; looping and scroll-driven ones never do.
    await p.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter(
            (a) =>
              a.timeline instanceof DocumentTimeline &&
              a.effect?.getTiming().iterations !== Infinity,
          )
          .map((a) => a.finished.catch(() => {})),
      ),
    );
    await p.waitForTimeout(250);
    if (process.env.SHOTS)
      await p.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow",
    );
    if (!process.env.FAST) {
      const a = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      for (const v of a.violations) {
        console.log(name, v.id, v.nodes[0].target, v.nodes[0].failureSummary);
        errors.push(v.id);
      }
    }
  };
  const btn = (name) => p.getByRole("button", { name, exact: true });
  // Pick an option from one of the app's custom dropdowns.
  const choose = async (label, option) => {
    await p.getByRole("combobox", { name: label, exact: true }).click();
    await p.getByRole("option", { name: option, exact: true }).click();
  };
  const go = async (path) => {
    await p.goto(base + "#" + path);
    await p.waitForURL(base + "#" + path);
    await p.locator("main").waitFor();
  };
  await p.goto(base);
  await audit("landing");
  await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await p.locator("main:focus").waitFor();
  await p.getByText("Take a tour").click();
  await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape");
  await p.goto(base);
  await p.getByText("Explore live demo").first().click();
  await p.getByText("Known deposits").waitFor();
  await audit("overview");
  await choose("Group enrollment", "By issue");
  await choose("Group enrollment", "By grade");
  // Keyboard: open with ArrowDown, move, select with Enter, close with Escape.
  const group = p.getByRole("combobox", { name: "Group enrollment" });
  await group.focus();
  await p.keyboard.press("ArrowDown");
  await p.getByRole("listbox").waitFor();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  assert.match(await group.innerText(), /By issue/);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Escape");
  await p.getByRole("listbox").waitFor({ state: "hidden" });
  await choose("Group enrollment", "By grade");
  await btn("Collapse sidebar").click();
  // Collapsed: every item explains itself in a hover card.
  await p.locator("aside .reset").hover();
  assert.match(await p.locator(".side-hint").innerText(), /Reset demo/);
  await p.locator(".side-top").hover();
  await btn("Expand sidebar").click();
  for (const link of await p.locator("aside nav a").all()) {
    if (
      !process.env.CHECK_DIRECTORY &&
      (await link.getAttribute("href")) === "#sources"
    )
      continue;
    await link.click();
    await p.locator("main h1").waitFor();
  }
  await go("overview");
  for (const [i, n] of ["32", "13", "19", "$27,000"].entries())
    assert((await p.locator("main a").nth(i).innerText()).includes(n));
  await p.keyboard.press("Control+k");
  await p.getByRole("searchbox").fill("S102");
  await p.keyboard.press("Enter");
  await btn("Mark reviewed").click();
  await btn("Reopen case").waitFor();
  await p.reload();
  await btn("Reopen case").waitFor();
  await audit("students");
  await btn("Reopen case").click();
  await btn("Mark reviewed").waitFor();
  await go("pipeline");
  await btn("Simulate finance outage").click();
  const card = p.locator(".sources article").last();
  await card.getByText(/HTTP 503 → 503 → 503/).waitFor();
  assert.match(await card.innerText(), /Retries\s+2/);
  assert.match(await card.innerText(), /Last successful sync/);
  await p.reload();
  await card.getByText(/HTTP 503 → 503 → 503/).waitFor();
  await btn("Retry").click();
  await p.getByText(/Checkpoint 2 of 3/).waitFor();
  await btn("Sync changes").click();
  await p.getByText(/Checkpoint 3 of 3/).waitFor();
  await btn("Sync changes").click();
  await p
    .getByText(/Sync complete · no changes/)
    .first()
    .waitFor();
  await go("overview");
  assert.match(await p.locator("main").innerText(), /28,000/);
  await btn("Toggle color theme").click();
  await audit("dark");
  await go("review");
  await audit("dark-filters");
  await go("overview");
  await btn("Toggle color theme").click();
  if (process.env.CHECK_DIRECTORY) {
    await go("sources");
    await p.getByText(/440 records/).waitFor({ timeout: 20000 });
    await audit("sources");
    for (const label of process.env.CHECK_DIRECTORY.split(",")) {
      const source = p.getByRole("button", { name: new RegExp(label) });
      await source.click();
      await source.getByText("Query verified").waitFor({ timeout: 20000 });
      await p.getByText(/440 records/).waitFor();
      await p.getByLabel("Search schools").fill("02M260");
      await p.getByText(/Clinton School Writers/).waitFor();
      const search = p.getByLabel("Search schools");
      await search.fill("American Sign Language");
      await p.getByText(/“47” The American/).waitFor();
      assert(!(await p.locator("table").innerText()).includes("Â"));
      await search.fill("nonexistentxxxxx");
      await p.getByText("No matching schools").waitFor();
      await search.fill("");
      await btn("Next").click();
      await btn("Previous").click();
      await choose("Borough", "Bronx");
      await choose("Order schools", "Largest first");
      await choose("Borough", "All boroughs");
    }
  }
  await go("review");
  await p.getByLabel("Search records").fill("S102");
  await choose("Status", "Open");
  await choose("Grade", "Grade 7");
  await choose("Issue", "Grade mismatch");
  await p.getByText("1 record", { exact: true }).waitFor();
  await btn("Clear filters").click();
  await p.getByText("11 records", { exact: true }).waitFor();
  // Column sorting: first click sorts ascending, second click descending.
  const sorted = async () => p.locator(".roster tbody .col-id").allInnerTexts();
  await btn("Grade").click();
  assert.equal(
    await p.locator('.roster th[aria-sort="ascending"]').innerText(),
    "Grade",
  );
  await btn("ID").click();
  assert.equal((await sorted())[0], "S102");
  await btn("ID").click();
  assert.equal((await sorted())[0], "S131");
  await p.getByLabel("Search records").fill("S102");
  async function download(locator, needle) {
    const ready = p.waitForEvent("download");
    await locator.click();
    const file = await ready;
    const { readFile } = await import("node:fs/promises");
    assert((await readFile(await file.path(), "utf8")).includes(needle));
  }
  await download(btn("CSV"), "Theo Brooks");
  await p.getByLabel("Search records").fill("zzz");
  await p.getByText(/No matching records/).waitFor();
  await go("relationships/S101");
  await p.getByRole("button", { name: /Avery Chen/ }).waitFor();
  await p.locator(".tree button").last().click();
  await p.getByText(/Data lineage · Family payment · PAY-01/).waitFor();
  await choose("Family", "Patel family · 3 students");
  await p.waitForURL(base + "#relationships/H04");
  await p.getByRole("button", { name: /Ravi Patel/ }).waitFor();
  await go("records/payments/S122");
  await p.getByText(/Showing Chidi Okafor/).waitFor();
  assert.match(await p.locator(".payment").innerText(), /Not received/);
  await p.getByRole("link", { name: "Contracts" }).click();
  await p.waitForURL(base + "#records/contracts/S122");
  await p.getByText("C-122").waitFor();
  await go("students/S102");
  await p.locator(".evidence a").nth(1).click();
  await p.waitForURL(base + "#records/registrations/S102");
  await p.getByText(/Contract says grade 7/).waitFor();
  await audit("records");
  await go("architecture");
  await download(
    p.getByText("Download architecture notes"),
    "EnrollmentRecord",
  );
  await audit("architecture");
  await btn("Guided tour").click();
  await btn("Next").click();
  await btn("Next").click();
  await btn("Finish").click();
  await btn("Reset demo").click();
  await btn("Restart demo").click();
  await btn("Sync changes").waitFor();
  await go("pipeline");
  await p.getByText(/Checkpoint 1 of 3/).waitFor();
  await p.keyboard.press("Control+k");
  await p.getByRole("searchbox").waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 768, height: 1024 });
  for (const page of [
    "overview",
    "students",
    "review",
    "relationships",
    "records",
    "pipeline",
    "architecture",
  ]) {
    await go(page);
    await audit("tablet-" + page);
  }
  await p.setViewportSize({ width: 375, height: 812 });
  await btn("Menu").click();
  await p.locator("aside nav a").first().click();
  await go("review");
  await btn("Search").click();
  await p.keyboard.press("Escape");
  for (const name of [
    ...(process.env.CHECK_DIRECTORY ? ["sources"] : []),
    "relationships",
    "records",
    "review",
    "students",
    "pipeline",
    "architecture",
    "overview",
    "",
  ]) {
    await go(name || "workflow");
    if (!name) await p.goto(base);
    await p.waitForTimeout(150);
    await audit("phone-" + name);
  }
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
