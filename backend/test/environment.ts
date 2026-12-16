// The backend reads configuration at import time. Keep all tests on the same
// example endpoints even when they share one Node process.
export const issuer = "https://issuer.example";
process.env.PLAYSAFE_ISSUER = issuer;
process.env.PLAYSAFE_API_BASE = "https://api.example/v3";
process.env.PLAYSAFE_API_KEY = "example-key";
process.env.OAUTH_CLIENT_ID = "example-client";
process.env.OAUTH_CLIENT_SECRET = "example-secret";
