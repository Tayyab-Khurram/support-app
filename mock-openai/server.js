// Practice helper: pretends to be the OpenAI API so you can test slow and failing responses.
//   MODE=ok     normal answers (default)
//   MODE=slow   never answers in time
//   MODE=flaky  every 3rd POST works; the other two fail (429, then 500)
//   MODE=down   always fails with 500
const http = require("node:http");

const MODE = process.env.MODE || "ok";
let count = 0;

http
  .createServer((req, res) => {
    if (req.method === "POST") count++;
    console.log(`#${count} ${req.method} ${req.url} (mode: ${MODE})`);

    if (req.method !== "POST") {
      res.writeHead(200, { "content-type": "text/plain" });
      return res.end("mock openai is running");
    }
    if (MODE === "slow") {
      return setTimeout(() => res.end("{}"), 60000);
    }
    if (MODE === "down" || (MODE === "flaky" && count % 3 !== 0)) {
      const status = MODE === "down" ? 500 : count % 3 === 1 ? 429 : 500;
      res.writeHead(status, { "content-type": "application/json", "retry-after": "1" });
      return res.end(JSON.stringify({ error: { message: `mock error ${status}` } }));
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "This is a mock answer from the practice AI server." } }] }));
  })
  .listen(9000, () => console.log(`Mock OpenAI listening on port 9000 (mode: ${MODE})`));
