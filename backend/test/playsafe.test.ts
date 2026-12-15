import assert from "node:assert/strict";
import test from "node:test";

test("the next sign-in retries failed discovery and reuses a successful result", async (t) => {
  const issuer = "https://issuer.example";
  process.env.PLAYSAFE_ISSUER = issuer;
  process.env.OAUTH_CLIENT_ID = "example-client";
  process.env.OAUTH_CLIENT_SECRET = "example-secret";

  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    if (requests === 1) throw new TypeError("Discovery temporarily offline");
    return Response.json({
      issuer,
      authorization_endpoint: issuer + "/authorize",
      token_endpoint: issuer + "/token",
    });
  });

  const { startSignIn } = await import("../playsafe.ts");
  await assert.rejects(startSignIn(), /Discovery temporarily offline/);
  assert.equal(requests, 1);

  const [first, second] = await Promise.all([startSignIn(), startSignIn()]);
  assert.equal(new URL(first.authorisationUrl).origin, issuer);
  assert.notEqual(first.state, second.state);
  await startSignIn();
  assert.equal(requests, 2);
});
