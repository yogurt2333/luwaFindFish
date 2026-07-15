import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { afterEach, test } from "node:test";
import type { Server } from "node:http";
import type { AnalyzeExampleResponse, HealthResponse } from "@luwafindfish/contracts";
import { createApp } from "./app.js";

const servers = new Set<Server>();

afterEach(async () => {
  await Promise.all(
    [...servers].map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
  servers.clear();
});

async function startApp(): Promise<string> {
  const server = createApp();
  servers.add(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

test("GET /health reports a healthy API", async () => {
  const baseUrl = await startApp();
  const response = await fetch(`${baseUrl}/health`);
  const body = (await response.json()) as HealthResponse;

  assert.equal(response.status, 200);
  assert.equal(body.status, "ok");
  assert.equal(body.service, "luwa-find-fish-api");
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
});

test("POST /api/analyses/example returns map-ready candidate points", async () => {
  const baseUrl = await startApp();
  const response = await fetch(`${baseUrl}/api/analyses/example`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      region: {
        center: { latitude: 31.2304, longitude: 121.4737 },
        sizeMeters: 1000,
      },
    }),
  });
  const body = (await response.json()) as AnalyzeExampleResponse;

  assert.equal(response.status, 200);
  assert.equal(body.region.sizeMeters, 1000);
  assert.equal(body.candidates.length, 3);
  assert.ok(body.candidates.every((candidate) => candidate.score >= 0 && candidate.score <= 100));
  assert.ok(body.candidates.every((candidate) => candidate.evidenceType === "visible"));
  assert.match(body.disclaimer, /不保证存在鱼群/);
});

test("POST /api/analyses/example rejects an invalid region", async () => {
  const baseUrl = await startApp();
  const response = await fetch(`${baseUrl}/api/analyses/example`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      region: {
        center: { latitude: 120, longitude: 121.4737 },
        sizeMeters: 500,
      },
    }),
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "region 必须是合法的 1×1 公里分析区域",
  });
});
