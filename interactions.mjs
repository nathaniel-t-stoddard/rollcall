import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
const root = process.env.DEMO_URL || "http://127.0.0.1:8135/";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chromium",
});
try {
  const p = await (await browser.newContext()).newPage();
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const btn = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(root + "#pipeline");
  await btn("Simulate finance outage").click();
  await p.getByText(/HTTP 503 → 503 → 503/).waitFor();
  if (process.env.SHOTS)
    await p.screenshot({
      path: process.env.SHOTS + "/failure.png",
      fullPage: true,
    });
  const audit = async () => {
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      result.violations.map((v) => v.id),
      [],
    );
  };
  await audit();
  await p.setViewportSize({ width: 320, height: 720 });
  await audit();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await btn("Retry").click();
  await p.getByText(/Checkpoint 2 of 3/).waitFor();
  await p.goto(root + "#relationships/S101");
  await p.getByRole("combobox", { name: "Family" }).click();
  await p.getByRole("option", { name: /Brooks family/ }).click();
  await p.waitForURL(root + "#relationships/H02");
  for (const node of await p.locator(".tree button").all()) {
    await node.click();
    assert.equal(await node.getAttribute("aria-pressed"), "true");
  }
  await p.getByRole("button", { name: /Theo Brooks/ }).click();
  await p.getByText("Open student profile").click();
  await p.waitForURL(root + "#students/S102");
  await p.getByText("See how the family’s records connect").click();
  await p.waitForURL(root + "#relationships/H02");
  await p.goto(root + "#review");
  await p.getByLabel("Search records").fill("xxxxzzz");
  await btn("Clear filters").click();
  await p.locator(".record").first().click();
  await p.goto(root + "#sources");
  await p.route("**/api?source=nyc", (r) => r.fulfill({ json: { rows: [] } }));
  await btn("Refresh directory").click();
  await btn("Try again").waitFor();
  await p.unroute("**/api?source=nyc");
  await btn("Try again").click();
  await p.getByText(/440 records/).waitFor({ timeout: 21000 });
  await p.getByLabel("Search schools").fill("02M260");
  for (const name of ["Supabase", "Neon", "NYC Open Data"]) {
    await p.getByRole("button", { name: new RegExp(name) }).click();
    await p.getByText(/Clinton School Writers/).waitFor({ timeout: 23000 });
    assert.equal(await p.getByLabel("Search schools").inputValue(), "02M260");
  }
  await p.setViewportSize({ width: 1366, height: 860 });
  await p.goto(root + "#overview");
  for (const path of await p
    .locator("main a")
    .evaluateAll((links) => links.map((a) => a.hash))) {
    await p
      .locator('main a[href="' + path + '"]')
      .first()
      .click();
    await p.waitForURL(root + path);
    await p.goto(root + "#overview");
  }
  await p.goto(root + "#pipeline");
  await p.route("**/api?after=*", (r) =>
    r.fulfill({ json: { cursor: 3, rows: [] } }),
  );
  await btn("Sync changes").click();
  await p.getByText(/Invalid source data/).waitFor();
  await p.getByText(/Checkpoint 2 of 3/).waitFor();
  await p.unroute("**/api?after=*");
  await btn("Retry").click();
  await p.getByText(/Checkpoint 3 of 3/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Supplementary checks passed");
} finally {
  await browser.close();
}
