require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");
const { getStorageMode, initDb, insertScreenings, listScreenings } = require("./db");

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, ts: Date.now(), storage: getStorageMode() });
});

app.get("/storage", (_req, res) => {
  res.json({
    mode: getStorageMode(),
    atlasConfigured: Boolean(process.env.MONGODB_URI),
    database: process.env.MONGODB_DB || "tb_dss",
  });
});

app.get("/screenings", async (req, res) => {
  try {
    const since = req.query.since ? String(req.query.since) : null;
    const rows = await listScreenings(since);
    res.json({ data: rows });
  } catch {
    res.status(500).json({ error: "Unable to load screenings" });
  }
});

app.post("/screenings", async (req, res) => {
  const apiKey = req.headers["x-api-key"] || null;

  // Basic API key check placeholder - in production use a secure store
  const configuredKey = process.env.API_KEY || null;
  if (configuredKey && configuredKey !== apiKey) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const incoming = Array.isArray(req.body) ? req.body : [req.body];
  try {
    const saved = await insertScreenings(incoming);
    res.status(201).json({ saved });
  } catch {
    res.status(500).json({ error: "Unable to save screenings" });
  }
});

initDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`TB DSS server running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize database", error);
    process.exit(1);
  });
