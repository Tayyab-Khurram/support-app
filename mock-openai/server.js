// Practice helper: pretends to be the OpenAI API so you can test slow and failing responses.
// Run:  node server.js            (normal answers)
//       MODE=slow  node server.js (never answers in time)
//       MODE=flaky node server.js (errors on 2 of every 3 requests: 429, 500, then OK)
const http = require("node:http");

const MODE = process.env.MODE || "ok";
let count = 0;

http
  .createServer((req, res) => {
    count++;
    console.log(`#${count} ${req.method} ${req.url} (mode: ${MODE})`);

    if (MODE === "slow") {
      return setTimeout(() => res.end("{}"), 60000);
    }
    if (MODE === "flaky" && count % 3 !== 0) {
      const status = count % 3 === 1 ? 429 : 500;
      res.writeHead(status, { "content-type": "application/json", "retry-after": "1" });
      return res.end(JSON.stringify({ error: { message: `mock error ${status}` } }));
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: "This is a mock answer from the practice AI server." } }] }));
  })
  .listen(9000, () => console.log(`Mock OpenAI listening on http://localhost:9000 (mode: ${MODE})`));
