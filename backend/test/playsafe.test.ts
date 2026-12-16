import assert from "node:assert/strict";
import test from "node:test";

test("sign-ins retry failed discovery and share pending and successful requests", async (t) => {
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

  // Finish both PKCE challenges in the same turn, before discovery can settle.
  const digest = t.mock.method(crypto.subtle, "digest", async () => new ArrayBuffer(32));
  const [first, second] = await Promise.all([startSignIn(), startSignIn()]);
  digest.mock.restore();
  assert.equal(requests, 2);
  assert.equal(new URL(first.authorisationUrl).origin, issuer);
  assert.notEqual(first.state, second.state);
  await startSignIn();
  assert.equal(requests, 2);
});
