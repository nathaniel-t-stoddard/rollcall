import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const url = process.env.DEMO_URL ?? "http://127.0.0.1:3847/rollcall";
const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? "chromium",
});
try {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const btn = (name) => p.getByRole("button", { name, exact: true });
  p.setDefaultTimeout(10000);
  await p.goto(url + "#pipeline");
  await p.getByText(/Checkpoint 1 of 3/).waitFor();
  await p.evaluate(() => {
    const key = "rollcall-demo-v3";
    const s = JSON.parse(localStorage.getItem(key));
    delete s.lastSuccess;
    for (const m of s.metrics) delete m.failed;
    localStorage.setItem(key, JSON.stringify(s));
  });
  await p.reload();
  await p.getByText(/Checkpoint 1 of 3/).waitFor();
  const old = await ctx.newPage();
  await old.goto(url + "#pipeline");
  await old.getByText(/Checkpoint 1 of 3/).waitFor();
  await btn("Sync changes").click();
  await p.getByText(/Checkpoint 2 of 3/).waitFor();
  await old.getByRole("button", { name: "Sync changes" }).click();
  await old.getByText(/changed in another tab/).waitFor();
  await old.close();
  await p.route("**/api?after=0*", (r) => r.fulfill({ json: {} }), {
    times: 1,
  });
  await btn("Reset demo").click();
  await btn("Restart demo").click();
  await p.getByText(/Invalid source data/).waitFor();
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("rollcall-demo-v3")).cursor,
    ),
    2,
  );
  await btn("Retry").click();
  await p.getByText(/Checkpoint 1 of 3/).waitFor();
  console.log("Previous snapshot, stale tab and reset retry checks passed");
} finally {
  await browser.close();
}
