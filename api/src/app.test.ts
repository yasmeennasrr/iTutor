import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buildApp } from "./create-app.js";

let app: Awaited<ReturnType<typeof buildApp>>;

before(async () => {
  app = await buildApp();
});

after(async () => {
  await app.close();
});

test("health endpoint reports that the API is available", async () => {
  const response = await app.inject({ method: "GET", url: "/health" });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
});

test("OpenAPI document is served as JSON", async () => {
  const response = await app.inject({ method: "GET", url: "/openapi.json" });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().info.title, "iLearn API");
  assert.ok(response.json().paths["/api/v1/courses"]);
});

test("account route requires a bearer token", async () => {
  const response = await app.inject({ method: "GET", url: "/api/v1/me" });
  assert.equal(response.statusCode, 401);
});
