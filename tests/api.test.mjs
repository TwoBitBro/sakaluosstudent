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

function assertVaryIncludesOrigin(response) {
  const values = (response.headers.get("vary") || "").split(",").map((value) => value.trim().toLowerCase());
  assert.ok(values.includes("origin"), `Expected Vary to include Origin, received: ${values.join(", ")}`);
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
      const body = await readBody(request);
      const payload = JSON.parse(body);
      aiRequests.push({ path: request.url, payload });
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(request.url.includes("generateContent")
        ? {
            candidates: [{ content: { parts: [{ text: "Test Gemini response." }] } }],
            usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 20 },
          }
        : {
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
        GEMINI_API_KEY: "test-gemini-key",
        GEMINI_MODEL: "gemini-test",
        GEMINI_API_URL: `${aiMock.url}/models/gemini-test:generateContent`,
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
    const response = await fetch(`${baseUrl}/api/ai`, {
      headers: { Origin: "https://sakaluosstudent.vercel.app" },
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.deepEqual(data.providers.map((provider) => provider.id), ["gemini", "openrouter"]);
    assert.equal(data.quota.dailyLimit, 100);
    assert.equal(data.quota.monthlyLimit, 100);
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(response.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://sakaluosstudent.vercel.app");
    assertVaryIncludesOrigin(response);
  });

  it("allows preflight only from the website and configured Android origin", async () => {
    for (const origin of ["https://sakaluosstudent.vercel.app", "https://localhost"]) {
      const response = await fetch(`${baseUrl}/api/ai`, {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type",
        },
      });
      assert.equal(response.status, 204);
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
      assert.equal(response.headers.get("access-control-allow-methods"), "GET, POST, OPTIONS");
      assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type");
      assertVaryIncludesOrigin(response);
      assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
    }

    const rejected = await fetch(`${baseUrl}/api/ai`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://unknown.example",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert.equal(rejected.status, 204);
    assert.equal(rejected.headers.get("access-control-allow-origin"), null);
    assertVaryIncludesOrigin(rejected);
  });

  it("does not grant CORS to missing or invalid origins", async () => {
    for (const headers of [
      {},
      { Origin: "null" },
      { Origin: "https://sakaluosstudent.vercel.app.evil.example" },
      { Origin: "capacitor://localhost" },
    ]) {
      const response = await fetch(`${baseUrl}/api/ai`, { headers });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
      assertVaryIncludesOrigin(response);
    }
  });

  it("runs public AI requests and records usage against the shared quota", async () => {
    const form = new FormData();
    form.set("feature", "tutor");
    form.set("provider", "openrouter");
    form.set("prompt", "Explain gravity.");
    const response = await fetch(`${baseUrl}/api/ai`, {
      method: "POST",
      headers: { Origin: "https://localhost" },
      body: form,
    });
    const data = await response.json();
    assert.equal(response.status, 200, data.error);
    assert.equal(data.answer, "Test provider contract response.");
    assert.equal(response.headers.get("access-control-allow-origin"), "https://localhost");
    assert.equal(data.remaining, 99);
    assert.equal(aiRequests.length, 1);
    assert.equal(aiRequests[0].payload.model, "openrouter/free");
    assert.equal(aiRequests[0].payload.input[0].content[0].text.includes("Explain gravity."), true);
  });

  it("keeps other AI features on their selected Gemini provider", async () => {
    const form = new FormData();
    form.set("feature", "tutor");
    form.set("provider", "gemini");
    form.set("prompt", "Explain gravity.");
    const response = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: form });
    const data = await response.json();

    assert.equal(response.status, 200, data.error);
    assert.equal(data.provider, "gemini");
    assert.equal(data.model, "gemini-test");
    assert.equal(data.answer, "Test Gemini response.");
    assert.match(aiRequests[1].path, /generateContent$/);
  });

  it("pins Sujo to Gemini even when the request asks for OpenRouter", async () => {
    const form = new FormData();
    form.set("feature", "tutor");
    form.set("persona", "sujo");
    form.set("provider", "openrouter");
    form.set("prompt", "Explain gravity.");
    const response = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: form });
    const data = await response.json();

    assert.equal(response.status, 200, data.error);
    assert.equal(data.provider, "gemini");
    assert.equal(data.model, "gemini-test");
    assert.match(aiRequests[2].payload.system_instruction.parts[0].text, /simple factual questions, answer in one concise sentence/);
    assert.match(aiRequests[2].payload.system_instruction.parts[0].text, /Never output Markdown image embeds/);
    assert.match(aiRequests[2].path, /generateContent$/);
  });

  it("rejects invalid providers and oversized prompts", async () => {
    const invalidProvider = new FormData();
    invalidProvider.set("feature", "tutor");
    invalidProvider.set("provider", "unknown");
    invalidProvider.set("prompt", "Explain gravity.");
    const invalidResponse = await fetch(`${baseUrl}/api/ai`, {
      method: "POST",
      headers: { Origin: "https://localhost" },
      body: invalidProvider,
    });
    assert.equal(invalidResponse.status, 400);
    assert.equal(invalidResponse.headers.get("access-control-allow-origin"), "https://localhost");

    const oversizedPrompt = new FormData();
    oversizedPrompt.set("feature", "tutor");
    oversizedPrompt.set("provider", "openrouter");
    oversizedPrompt.set("prompt", "x".repeat(12001));
    const oversizedResponse = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: oversizedPrompt });
    assert.equal(oversizedResponse.status, 400);
    assert.equal(aiRequests.length, 3);
  });

  it("sends Sujo attachments to Gemini inline", async () => {
    const attachments = [
      { type: "application/pdf", name: "notes.pdf", bytes: Buffer.from("%PDF-1.7\nstudy notes") },
      { type: "image/png", name: "diagram.png", bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
    ];
    for (const attachment of attachments) {
      const form = new FormData();
      form.set("feature", "explain");
      form.set("persona", "sujo");
      form.set("prompt", "Explain this material.");
      form.set("file", new File([attachment.bytes], attachment.name, { type: attachment.type }));
      const response = await fetch(`${baseUrl}/api/ai`, { method: "POST", body: form });
      const data = await response.json();
      assert.equal(response.status, 200, data.error);
      assert.equal(data.provider, "gemini");
      const request = aiRequests.filter((item) => item.path.endsWith("generateContent")).at(-1);
      assert.ok(request.payload.contents[0].parts.some((part) => part.inline_data?.mime_type === attachment.type));
    }
  });

  it("does not expose authentication, task or library APIs", async () => {
    for (const route of ["/api/auth", "/api/auth/verify", "/api/tasks", "/api/library", "/api/export"]) {
      const response = await fetch(`${baseUrl}${route}`);
      assert.equal(response.status, 404, `${route} should not exist`);
    }
  });
});
