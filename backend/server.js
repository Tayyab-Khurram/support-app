require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const express = require("express");
const cors = require("cors");
const { pool, init } = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const OPENAI_URL = process.env.OPENAI_BASE_URL || "https://api.openai.com";

console.log("Starting server on port", PORT);

app.get("/", (req, res) => {
  res.send("Support API is running");
});

app.get("/tickets", async (req, res) => {
  const result = await pool.query("SELECT * FROM tickets ORDER BY created_at DESC LIMIT 50");
  res.json(result.rows);
});

app.post("/tickets", async (req, res) => {
  const { customer, subject, message } = req.body;
  const result = await pool.query(
    "INSERT INTO tickets (customer, subject, message) VALUES ($1, $2, $3) RETURNING *",
    [customer, subject, message]
  );
  res.status(201).json(result.rows[0]);
});

// AI feature: suggest an answer to a customer question
app.post("/ask", async (req, res) => {
  const { question } = req.body;

  const response = await fetch(`${OPENAI_URL}/v1/chat/completions`, {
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
  });

  const data = await response.json();
  const answer = data.choices[0].message.content;

  await pool.query("INSERT INTO conversations (question, answer) VALUES ($1, $2)", [question, answer]);
  res.json({ answer });
});

app.get("/health", async (req, res) => {
  try { await pool.query("SELECT 1"); res.json({ status: "ok" }); }
  catch { res.status(503).json({ status: "db_down" }); }
});

init().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
