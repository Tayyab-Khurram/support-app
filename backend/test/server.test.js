const { test, before, after } = require("node:test");
const assert = require("node:assert");
const http = require("node:http");

// A fake AI server: the first call fails with 500, the second one works.
let aiCalls = 0;
const fakeAI = http.createServer((req, res) => {
  aiCalls++;
  if (aiCalls === 1) {
    res.writeHead(500, { "content-type": "application/json" });
    return res.end("{}");
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: "test answer" } }] }));
});

let server;
let base;
let callAI;

before(async () => {
  await new Promise((resolve) => fakeAI.listen(0, resolve));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${fakeAI.address().port}`;
  process.env.OPENAI_API_KEY = "test-key";

  const loaded = require("../server");
  callAI = loaded.callAI;
  server = await new Promise((resolve) => {
    const s = loaded.app.listen(0, () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fakeAI.close();
});

test("callAI retries a temporary error and then succeeds", async () => {
  const answer = await callAI("hello");
  assert.strictEqual(answer, "test answer");
  assert.strictEqual(aiCalls, 2);
});

test("POST /ask without a question returns 400", async () => {
  const res = await fetch(`${base}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.strictEqual(res.status, 400);
});

test("POST /tickets with missing fields returns 400", async () => {
  const res = await fetch(`${base}/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customer: "Ayesha" }),
  });
  assert.strictEqual(res.status, 400);
});
