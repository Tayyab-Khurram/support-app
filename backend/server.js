require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const express = require("express");
const cors = require("cors");
const { pool, init } = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;

console.log("Starting server on port", PORT);

// ---------- helpers ----------

// Trim user input and cap its length. Returns "" if it is not a string.
function clean(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const backoff = (attempt) => Math.min(8000, 500 * 2 ** attempt) + Math.random() * 300;

class AIError extends Error {
  constructor(status) {
    super(`AI request failed: ${status}`);
    this.status = status;
  }
}

// Ask the AI. Gives up after a timeout, retries temporary errors (429 and 5xx) with a growing delay,
// and never retries errors that retrying cannot fix (for example a wrong API key).
async function callAI(question, { attempts = 3, timeoutMs = Number(process.env.AI_TIMEOUT_MS) || 8000 } = {}) {
  const baseUrl = process.env.OPENAI_BASE_URL || "https://api.openai.com";

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: "You are a helpful customer support assistant." },
            { role: "user", content: question },
          ],
        }),
        signal: controller.signal,
      });

      if (response.ok) {
        const data = await response.json();
        const answer = data?.choices?.[0]?.message?.content;
        if (!answer) throw new AIError("empty_answer");
        return answer;
      }

      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === attempts) throw new AIError(response.status);

      const retryAfter = Number(response.headers.get("retry-after")) * 1000;
      await sleep(retryAfter || backoff(attempt));
    } catch (err) {
      if (err instanceof AIError) throw err;
      // network error or timeout
      if (attempt === attempts) throw new AIError(err.name === "AbortError" ? "timeout" : "network");
      await sleep(backoff(attempt));
    } finally {
      clearTimeout(timer);
    }
  }
}

// ---------- routes ----------

app.get("/", (req, res) => {
  res.send("Support API is running");
});

// Health check: is the app up AND can it reach the database?
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Health check failed:", err.message);
    res.status(503).json({ status: "db_down" });
  }
});

app.get("/tickets", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM tickets ORDER BY created_at DESC LIMIT 50");
    res.json(result.rows);
  } catch (err) {
    console.error("Could not load tickets:", err.message);
    res.status(500).json({ error: "Could not load tickets." });
  }
});

app.post("/tickets", async (req, res) => {
  const customer = clean(req.body.customer, 100);
  const subject = clean(req.body.subject, 200);
  const message = clean(req.body.message, 2000);

  if (!customer || !subject || !message) {
    return res.status(400).json({ error: "Customer, subject and message are required." });
  }

  try {
    const result = await pool.query(
      "INSERT INTO tickets (customer, subject, message) VALUES ($1, $2, $3) RETURNING *",
      [customer, subject, message]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Could not create ticket:", err.message);
    res.status(500).json({ error: "Could not create the ticket." });
  }
});

// AI feature: suggest an answer to a customer question
app.post("/ask", async (req, res) => {
  const question = clean(req.body.question, 1000);
  if (!question) {
    return res.status(400).json({ error: "Please type a question." });
  }

  try {
    const answer = await callAI(question);

    // Saving the conversation is nice to have. If it fails, the user still gets the answer.
    try {
      await pool.query("INSERT INTO conversations (question, answer) VALUES ($1, $2)", [question, answer]);
    } catch (dbErr) {
      console.error("Could not save conversation:", dbErr.message);
    }

    res.json({ answer });
  } catch (err) {
    console.error("AI request failed:", err.status || err.message);
    res.status(503).json({ error: "Our assistant is busy right now. Please try again in a minute." });
  }
});

// Last-resort error handler (for example, a request with broken JSON). Never leaks details.
app.use((err, req, res, next) => {
  console.error("Request error:", err.message);
  res.status(err.status || 500).json({ error: "Something went wrong." });
});

// Log problems instead of letting one bad request take the whole server down.
process.on("unhandledRejection", (err) => console.error("Unhandled rejection:", err));
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  process.exit(1); // Docker restarts the container
});

// Only start listening when run directly (so tests can import the app without starting it).
if (require.main === module) {
  init()
    .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
    .catch((err) => {
      console.error("Startup failed:", err.message);
      process.exit(1);
    });
}

module.exports = { app, callAI };
