const { test } = require("node:test");
const assert = require("node:assert");
const supertest = require("supertest");
const createTestServer = require("./helpers/create-test-server.js");

test("an authenticated user passes /check", async () => {
  const app = await createTestServer();
  const client = supertest.agent(app.server.app);

  const login = await client
    .get("/login")
    .query({
      returnTo: "https://inventory.example.com/devices"
    });

  assert.equal(login.status, 302);

  const callback = await client
    .get(login.headers.location);

  assert.equal(callback.status, 302);
  assert.equal(
    callback.headers.location,
    "https://inventory.example.com/devices"
  );

  const check = await client
    .head("/check")
    .set("X-Original-URL", "https://inventory.example.com/devices");

  assert.equal(check.status, 200);
});
