import { test } from "node:test";
import assert from "node:assert/strict";
import { foundryProvider } from "./foundry.ts";
import { api } from "./provider.ts";
const a = {
  studentId: "S101",
  studentName: "Maya",
  householdId: "H01",
  household: "Chen",
  contractId: "C-101",
  paymentId: "PAY-01",
  contractGrade: 6,
  sisGrade: null,
  depositCents: 100000,
  issues: ["Missing registration"],
};
const b = {
  ...a,
  studentId: "S104",
  sisGrade: 6,
  depositCents: 0,
  issues: ["Deposit pending"],
};
const metrics = Array.from({ length: 3 }, () => ({
  codes: [200],
  rows: 1,
  retries: 0,
  pages: 1,
  ms: 3,
}));
const initial = {
  rows: [a, b],
  metrics,
  cursor: 1,
  stats: { duplicates: 0, rejected: [] },
};
test("delta replay, stale reviews, failed writes and unchanged evidence", async () => {
  let stored,
    body = initial;
  globalThis.localStorage = {
    getItem: () => stored,
    setItem: (_, value) => {
      stored = value;
    },
  };
  globalThis.fetch = async () => Response.json(body);
  let state = await api.reset();
  const otherTab = await api.load();
  state = await api.review(state, state.rows[1]);
  await assert.rejects(api.review(otherTab, otherTab.rows[0]), /another tab/);
  const committed = stored;
  for (const registrations of [
    [],
    [{ studentId: "S101", grade: 0 }],
    [{ studentId: "S999", grade: 7 }],
    [{ studentId: "S104", grade: 7 }],
    [
      { studentId: "S101", grade: 6 },
      { studentId: "S101", grade: 7 },
    ],
  ]) {
    body = { ...initial, cursor: 2, registrations, payments: [] };
    await assert.rejects(api.sync(state));
    assert.equal(stored, committed);
  }
  body = {
    ...initial,
    cursor: 2,
    registrations: [{ studentId: "S101", grade: 6 }],
    payments: [],
  };
  state = await api.sync(state);
  assert.equal(state.rows[1].reviewed, true);
  assert.deepEqual(state.rows[0].issues, []);
  await assert.rejects(api.review(state, b));
  body = {
    ...initial,
    cursor: 3,
    registrations: [],
    payments: [{ reference: "S-104", deposit: "$1,000.00" }],
  };
  state = await api.sync(state);
  assert.equal(state.rows[1].depositCents, 100000);
  assert.equal(state.rows[1].reviewed, false);
  body.payments = [];
  for (let i = 0; i < 3; i++) {
    const updated = await api.sync(state);
    assert.deepEqual(updated.rows, state.rows);
    state = updated;
  }
  const before = stored;
  globalThis.localStorage.setItem = () => {
    throw Error();
  };
  await assert.rejects(api.sync(state));
  assert.equal(stored, before);
});
test("mock Foundry port paginates, passes expectedVersion, rejects stale Action and refetches", async () => {
  let decision = false,
    calls = 0;
  const port = {
    page: async (token) => {
      calls++;
      return {
        data: [
          {
            recordId: token ? "b" : "a",
            sourceVersion: "v1",
            row: token ? b : { ...a, reviewed: decision },
          },
        ],
        nextPageToken: token ? null : "next",
      };
    },
    metadata: async () => ({
      metrics,
      cursor: 1,
      history: [],
      stats: initial.stats,
    }),
    review: async (payload) => {
      assert.deepEqual(payload, {
        recordId: "a",
        expectedVersion: "v1",
        reviewed: true,
      });
      if (decision) throw Error("stale");
      decision = true;
    },
  };
  const adapter = foundryProvider(port);
  const state = await adapter.load();
  assert.equal(state.rows.length, 2);
  assert.equal(
    (await adapter.review(state, state.rows[0])).rows[0].reviewed,
    true,
  );
  assert.equal(calls, 4);
  await assert.rejects(adapter.review(state, state.rows[0]), /stale/);
  await assert.rejects(adapter.reset());
  await assert.rejects(adapter.sync(state, true));
  port.page = async () => ({ data: [], nextPageToken: "loop" });
  await assert.rejects(adapter.load(), /stalled/);
});
