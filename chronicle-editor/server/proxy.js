// server/proxy.js
require('dotenv').config();
const express = require('express');
const fetch = require('node-fetch'); // or global fetch on Node >= 18
const cors = require('cors');
const app = express();

const PORT = process.env.PORT || 8787;
const GENAI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Optional: list models via server-side call
app.get('/api/list-models', async (req, res) => {
  const apiKey = process.env.GENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Server not configured with GENAI_API_KEY' });
  try {
    const response = await fetch(`${GENAI_BASE}/models?key=${encodeURIComponent(apiKey)}`);
    const data = await response.json();
    return res.json(data);
  } catch (err) {
    console.error('list-models error', err);
    return res.status(500).json({ error: String(err) });
  }
});

// POST /api/generate
app.post('/api/generate', async (req, res) => {
  const apiKey = process.env.GENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Server not configured with GENAI_API_KEY' });

  const { model, prompt, generationConfig } = req.body;
  if (!model) return res.status(400).json({ error: 'Missing model in body' });
  if (!prompt) return res.status(400).json({ error: 'Missing prompt in body' });

  try {
    // model is expected to be like "models/gemini-2.5-pro" (do not encode the slash)
        const modelPath = String(model).trim(); // keep the slash intact
        const url = `${GENAI_BASE}/${modelPath}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: generationConfig || { maxOutputTokens: 150 },
    };

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = await r.json().catch(() => null);
    if (!r.ok) {
      return res.status(r.status).json({ error: data?.error?.message || `Upstream ${r.status}`, raw: data });
    }
    return res.json({ ok: true, data });
  } catch (err) {
    console.error('Proxy /api/generate error', err);
    return res.status(500).json({ error: String(err) });
  }
});

app.listen(PORT, () => {
  console.log(`Proxy listening on http://localhost:${PORT}`);
});
