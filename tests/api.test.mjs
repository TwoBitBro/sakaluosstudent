import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "student-os-api-"));
let server;
let baseUrl;
let serverOutput = "";
let aiServer;
let aiUrl;
const aiRequests = [];

async function listen(handler) {
  const local = createServer(handler);
  await new Promise((resolve, reject) => local.listen(0, "127.0.0.1", (error) => error ? reject(error) : resolve()));
  return { server: local, url: `http://127.0.0.1:${local.address().port}` };
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => listener.listen(0, "127.0.0.1", (error) => error ? reject(error) : resolve()));
  const address = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return address.port;
}

async function waitUntilReady() {
  const end = Date.now() + 30_000;
  while (Date.now() < end) {
    if (server.exitCode !== null) throw new Error(`Next server exited early:\n${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/ai`);
      if (response.status === 200) return;
    } catch { /* wait for the local server to start */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Next server did not become ready:\n${serverOutput}`);
}

describe("Public Student OS API", () => {
  before(async () => {
    const aiMock = await listen(async (request, response) => {
      const payload = JSON.parse(await readBody(request));
      aiRequests.push(payload);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        id: `test-${aiRequests.length}`, model: payload.model,
        output: [{ type: "message", content: [{ type: "output_text", text: "Test provider contract response." }] }],
        usage: { input_tokens: 40, output_tokens: 20 },
      }));
    });
    aiServer = aiMock.server;
    aiUrl = `${aiMock.url}/api/v1/responses`;
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [nextBin, "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
      cwd: projectRoot,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "development",
        STUDENT_DB_PATH: path.join(temporaryRoot, "student-os-test.sqlite"),
        OPENROUTER_API_KEY: "test-provider-key",
        OPENROUTER_MODEL: "openrouter/free",
        OPENROUTER_API_URL: aiUrl,
        GEMINI_API_KEY: "",
        AI_DISABLED: "false",
        MAX_DAILY_AI_REQUESTS: "100",
        MAX_MONTHLY_AI_REQUESTS: "100",
        MAX_DAILY_OPENROUTER_REQUESTS: "50",
        MAX_GLOBAL_DAILY_AI_REQUESTS: "100",
      },
    });
    server.stdout.setEncoding("utf8").on("data", (text) => { serverOutput = (serverOutput + text).slice(-6000); });
    server.stderr.setEncoding("utf8").on("data", (text) => { serverOutput = (serverOutput + text).slice(-6000); });
    await waitUntilReady();
  });

  after(async () => {
    if (server && server.exitCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
    }
    if (aiServer) await new Promise((resolve) => aiServer.close(resolve));
    await rm(temporaryRoot, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  });

  it("offers AI configuration and shared quota without an account", async () => {
    const response = await fetch(`${baseUrl}/api/ai`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.providers.map((provider) => provider.id), ["openrouter"]);
    assert.equal(data.quota.dailyLimit, 100);
    assert.equal(data.quota.monthlyLimit, 100);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(response.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
  });

  it("runs public AI requests and records usage against the shared quota", async () => {
    const form = new FormData();
    form.set("feature", "tutor");
    form.set("provider", "openrouter");
    form.set("prompt", "Explain gravity.");
    const response = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: form });
    const data = await response.json();
    assert.equal(response.status, 200, data.error);
    assert.equal(data.answer, "Test provider contract response.");
    assert.equal(data.remaining, 99);
    assert.equal(aiRequests.length, 1);
    assert.equal(aiRequests[0].input[0].content[0].text.includes("Explain gravity."), true);
  });

  it("rejects invalid providers and oversized prompts", async () => {
    const invalidProvider = new FormData();
    invalidProvider.set("feature", "tutor");
    invalidProvider.set("provider", "unknown");
    invalidProvider.set("prompt", "Explain gravity.");
    const invalidResponse = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: invalidProvider });
    assert.equal(invalidResponse.status, 400);

    const oversizedPrompt = new FormData();
    oversizedPrompt.set("feature", "tutor");
    oversizedPrompt.set("provider", "openrouter");
    oversizedPrompt.set("prompt", "x".repeat(12001));
    const oversizedResponse = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: oversizedPrompt });
    assert.equal(oversizedResponse.status, 400);
    assert.equal(aiRequests.length, 1);
  });

  it("does not expose authentication, task or library APIs", async () => {
    for (const route of ["/api/auth", "/api/auth/verify", "/api/tasks", "/api/library", "/api/export"]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 404, `${route} should not exist`);
    }
  });
});
