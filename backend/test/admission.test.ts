import assert from "node:assert/strict";
import test from "node:test";
import "./environment.ts";
import { decide } from "../admission.ts";
import { worldFor } from "../worlds.ts";

const protectedWorld = worldFor("protected")!;
const minorWorld = worldFor("minor")!;
const active = { networkStatus: "ACTIVE", partnerStatus: "ACTIVE" };

test("a key for the wrong API version is a game setup problem in both protected worlds", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { code: "PS_14038", message: "Version mismatch", hint: "For the backend log only" },
      { status: 403 },
    ),
  );

  for (const world of [protectedWorld, minorWorld]) {
    assert.deepEqual(await decide(world, "player"), {
      admitted: false,
      reason: "UNAVAILABLE",
      ageBand: null,
      issue: "PS_14038",
    });
  }
});

for (const [status, body] of [
  [401, { code: "PS_14009" }],
  [403, { code: "PS_14005" }],
  [404, { message: "Unknown route" }],
] as const) {
  test(`HTTP ${status} from a refused key or bad route points to game configuration`, async (t) => {
    t.mock.method(console, "error", () => {});
    t.mock.method(globalThis, "fetch", async () => Response.json(body, { status }));
    assert.deepEqual(await decide(protectedWorld, "player"), {
      admitted: false,
      reason: "UNAVAILABLE",
      ageBand: null,
      issue: "API_CONFIGURATION",
    });
  });
}

test("a missing player prompts sign-in", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "PS_14015" }, { status: 404 }),
  );
  assert.deepEqual(await decide(protectedWorld, "player"), {
    admitted: false,
    reason: "NONE",
    ageBand: null,
  });
});

test("an unavailable age band matters only after a successful check in the under-18 world", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json({ ...active, age: null }));
  assert.deepEqual(await decide(protectedWorld, "player"), { admitted: true, ageBand: null });
  assert.deepEqual(await decide(minorWorld, "player"), {
    admitted: false,
    reason: "UNAVAILABLE",
    ageBand: null,
    issue: "AGE_UNAVAILABLE",
  });
});

test("a refusal on standing takes priority over a missing age band", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ...active, partnerStatus: "TEMP", age: null }),
  );
  assert.deepEqual(await decide(minorWorld, "player"), {
    admitted: false,
    reason: "TEMP",
    ageBand: null,
  });
});

test("a temporary lookup failure stays retryable and the open world skips the lookup", async (t) => {
  t.mock.method(console, "error", () => {});
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "PS_0006" }, { status: 503 }),
  );
  assert.deepEqual(await decide(minorWorld, "player"), {
    admitted: false,
    reason: "UNAVAILABLE",
    ageBand: null,
  });
  assert.equal((await decide(worldFor("open")!, "player")).admitted, true);
  assert.equal(request.mock.callCount(), 1);
});
