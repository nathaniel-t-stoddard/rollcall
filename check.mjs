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
  const audit = async (name) => {
    await p.evaluate(() => document.fonts.ready);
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
  const go = async (path) => {
    await p.goto(base + "#" + path);
    await p.waitForURL("**/#" + path);
    await p.locator("main").waitFor();
  };
  await p.goto(base);
  await audit("landing");
  await p.getByText("Explore live demo").click();
  await p.getByText("Known deposits").waitFor();
  await audit("overview");
  await p.keyboard.press("Control+k");
  await p.getByRole("searchbox").fill("S102");
  await p.keyboard.press("Enter");
  await btn("Mark reviewed").click();
  await btn("Reopen case").waitFor();
  await p.reload();
  await btn("Reopen case").waitFor();
  await audit("students");
  await go("pipeline");
  await btn("Simulate finance outage").click();
  await btn("Retry").click();
  await p.getByText(/Checkpoint 2 of 3/).waitFor();
  await btn("Sync changes").click();
  await p.getByText(/Checkpoint 3 of 3/).waitFor();
  await btn("Toggle color theme").click();
  await audit("dark");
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
      await p.getByLabel("Search schools").fill("");
    }
  }
  await p.setViewportSize({ width: 375, height: 812 });
  for (const name of [
    ...(process.env.CHECK_DIRECTORY ? ["sources"] : []),
    "relationships",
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
