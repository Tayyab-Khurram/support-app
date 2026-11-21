"use client";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Home() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({ customer: "", subject: "", message: "" });

  async function loadTickets() {
    const res = await fetch(`${API}/tickets`);
    setTickets(await res.json());
  }

  useEffect(() => {
    loadTickets();
  }, []);

  async function ask(e) {
    e.preventDefault();
    setAnswer("Thinking...");
    const res = await fetch(`${API}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    const data = await res.json();
    setAnswer(data.answer);
  }

  async function createTicket(e) {
    e.preventDefault();
    await fetch(`${API}/tickets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ customer: "", subject: "", message: "" });
    loadTickets();
  }

  return (
    <main>
      <h1>Support Desk</h1>

      <h2>Ask the AI assistant</h2>
      <form onSubmit={ask}>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Customer question..."
          style={{ width: "70%", padding: 8 }}
        />
        <button type="submit" style={{ padding: 8, marginLeft: 8 }}>Ask</button>
      </form>
      {answer && <p><strong>Suggested answer:</strong> {answer}</p>}

      <h2>New ticket</h2>
      <form onSubmit={createTicket} style={{ display: "grid", gap: 8 }}>
        <input placeholder="Customer" value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} />
        <input placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <textarea placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        <button type="submit">Create ticket</button>
      </form>

      <h2>Tickets</h2>
      <ul>
        {tickets.map((t) => (
          <li key={t.id}>
            <strong>{t.subject}</strong> from {t.customer} ({t.status})
          </li>
        ))}
      </ul>
    </main>
  );
}
