require("dotenv").config({ quiet: true });

const crypto = require("crypto");
const path = require("path");
const express = require("express");
const cors = require("cors");
const {
  deleteScreening,
  getStorageMode,
  initDb,
  insertScreenings,
  listScreenings,
  updateScreening,
} = require("./db");

const app = express();
const port = Number(process.env.PORT || 4000);
const adminPublicDir = path.join(__dirname, "public", "admin");

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get(["/admin", "/admin/"], (_req, res) => {
  res.sendFile(path.join(adminPublicDir, "index.html"));
});

app.use("/admin", express.static(adminPublicDir));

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

app.post("/admin/api/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const adminEmail = getAdminEmail();
  const adminPassword = process.env.ADMIN_PASSWORD || "";

  if (!adminEmail || !adminPassword || !safeEqual(email, adminEmail) || !safeEqual(password, adminPassword)) {
    return res.status(401).json({ error: "Invalid admin credentials" });
  }

  res.json({
    admin: {
      email: adminEmail,
      role: "admin",
    },
    token: createAdminToken({ email: adminEmail, role: "admin" }),
  });
});

app.get("/admin/api/me", requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

app.use("/admin/api", requireAdmin);

app.get("/admin/api/screenings", async (req, res) => {
  try {
    const rows = filterScreenings(await listScreenings(null), req.query);
    res.json({ data: rows });
  } catch {
    res.status(500).json({ error: "Unable to load admin screenings" });
  }
});

app.get("/admin/api/analytics", async (_req, res) => {
  try {
    const rows = await listScreenings(null);
    res.json(createAnalytics(rows));
  } catch {
    res.status(500).json({ error: "Unable to compute admin analytics" });
  }
});

app.get("/admin/api/export.csv", async (req, res) => {
  try {
    const rows = filterScreenings(await listScreenings(null), req.query);
    res
      .status(200)
      .set({
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="tb-screenings-${Date.now()}.csv"`,
      })
      .send(toCsv(rows));
  } catch {
    res.status(500).json({ error: "Unable to export CSV" });
  }
});

app.get("/admin/api/export.json", async (req, res) => {
  try {
    const rows = filterScreenings(await listScreenings(null), req.query);
    res
      .status(200)
      .set({
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="tb-screenings-${Date.now()}.json"`,
      })
      .send(JSON.stringify({ data: rows }, null, 2));
  } catch {
    res.status(500).json({ error: "Unable to export JSON" });
  }
});

app.patch("/admin/api/screenings/:clientId", async (req, res) => {
  try {
    const patch = sanitizeAdminPatch(req.body || {});
    const row = await updateScreening(req.params.clientId, patch);
    if (!row) {
      return res.status(404).json({ error: "Screening not found" });
    }
    res.json({ data: row });
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to update screening" });
  }
});

app.delete("/admin/api/screenings/:clientId", async (req, res) => {
  try {
    const deleted = await deleteScreening(req.params.clientId);
    if (!deleted) {
      return res.status(404).json({ error: "Screening not found" });
    }
    res.status(204).send("");
  } catch {
    res.status(500).json({ error: "Unable to delete screening" });
  }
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

app.get("/analytics/summary", async (_req, res) => {
  try {
    const rows = await listScreenings(null);
    const active = rows.filter((row) => !row.archivedAt);
    const total = active.length;
    const high = active.filter((row) => row.riskLevel === "high" || row.level === "high").length;
    const moderate = active.filter(
      (row) => row.riskLevel === "moderate" || row.level === "moderate"
    ).length;
    const low = active.filter((row) => row.riskLevel === "low" || row.level === "low").length;
    const referred = active.filter((row) =>
      ["referred", "testing"].includes(String(row.caseStatus || ""))
    ).length;
    const confirmed = active.filter((row) =>
      ["confirmed", "treatment_started"].includes(String(row.caseStatus || ""))
    ).length;
    res.json({
      total,
      high,
      moderate,
      low,
      highRiskRate: total ? Math.round((high / total) * 100) : 0,
      referred,
      confirmed,
      storage: getStorageMode(),
    });
  } catch {
    res.status(500).json({ error: "Unable to compute analytics" });
  }
});

app.post("/screenings", async (req, res) => {
  if (!requireApiKey(req, res)) {
    return;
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

function requireApiKey(req, res, next) {
  const configuredKey = process.env.API_KEY || null;
  const apiKey = req.headers["x-api-key"] || req.query.apiKey || null;
  if (configuredKey && configuredKey !== apiKey) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  if (typeof next === "function") {
    next();
  }
  return true;
}

function requireAdmin(req, res, next) {
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = verifyAdminToken(token);
  if (!payload || payload.role !== "admin") {
    res.status(401).json({ error: "Admin sign-in required" });
    return false;
  }
  req.admin = payload;
  if (typeof next === "function") {
    next();
  }
  return true;
}

function createAdminToken(admin) {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = toBase64Url(
    JSON.stringify({
      email: admin.email,
      role: admin.role,
      exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60,
    })
  );
  const signature = signTokenParts(header, payload);
  return `${header}.${payload}.${signature}`;
}

function verifyAdminToken(token) {
  const [header, payload, signature] = String(token || "").split(".");
  if (!header || !payload || !signature) {
    return null;
  }
  if (!safeEqual(signature, signTokenParts(header, payload))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed.exp && Number(parsed.exp) < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (String(parsed.email || "").toLowerCase() !== getAdminEmail()) {
      return null;
    }
    return { email: String(parsed.email), role: String(parsed.role || "") };
  } catch {
    return null;
  }
}

function signTokenParts(header, payload) {
  return crypto
    .createHmac("sha256", getAdminSessionSecret())
    .update(`${header}.${payload}`)
    .digest("base64url");
}

function getAdminEmail() {
  return String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
}

function getAdminSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.API_KEY || "dev-admin-session-secret";
}

function toBase64Url(value) {
  return Buffer.from(value).toString("base64url");
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function filterScreenings(rows, query) {
  const search = String(query.search || "").trim().toLowerCase();
  const risk = String(query.risk || "all");
  const caseStatus = String(query.caseStatus || "all");
  const testStatus = String(query.testStatus || "all");
  const archived = String(query.archived || "all");
  const limit = Math.min(Number(query.limit || 500) || 500, 2000);

  return rows
    .filter((row) => {
      const level = String(row.riskLevel || row.level || "low");
      if (risk !== "all" && level !== risk) {
        return false;
      }
      if (caseStatus !== "all" && String(row.caseStatus || "screened") !== caseStatus) {
        return false;
      }
      if (testStatus !== "all" && String(row.testStatus || "not_ordered") !== testStatus) {
        return false;
      }
      if (archived === "active" && row.archivedAt) {
        return false;
      }
      if (archived === "archived" && !row.archivedAt) {
        return false;
      }
      if (!search) {
        return true;
      }
      const haystack = [
        row.patientCode,
        row.clientId,
        row.createdAt,
        row.riskLevel,
        row.level,
        row.caseStatus,
        row.testStatus,
        row.notes,
      ]
        .map((value) => String(value || "").toLowerCase())
        .join(" ");
      return haystack.includes(search);
    })
    .slice(0, limit);
}

function sanitizeAdminPatch(body) {
  const caseStatuses = new Set([
    "screened",
    "referred",
    "testing",
    "confirmed",
    "treatment_started",
    "closed",
  ]);
  const testStatuses = new Set(["not_ordered", "ordered", "pending_result", "negative", "positive"]);
  const patch = {};

  if (body.caseStatus != null) {
    const value = String(body.caseStatus);
    if (!caseStatuses.has(value)) {
      throw new Error("Invalid case status");
    }
    patch.caseStatus = value;
  }
  if (body.testStatus != null) {
    const value = String(body.testStatus);
    if (!testStatuses.has(value)) {
      throw new Error("Invalid test status");
    }
    patch.testStatus = value;
  }
  if (body.followUpAt != null) {
    const value = String(body.followUpAt).trim();
    patch.followUpAt = value ? new Date(value).toISOString() : "";
  }
  if (body.archived != null) {
    patch.archivedAt = body.archived ? new Date().toISOString() : "";
  }
  if (body.notes != null) {
    patch.notes = String(body.notes).slice(0, 2000);
  }
  if (body.guidance != null) {
    patch.guidance = String(body.guidance).slice(0, 2000);
  }
  return patch;
}

function createAnalytics(rows) {
  const active = rows.filter((row) => !row.archivedAt);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  const lastSeven = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  lastSeven.setHours(0, 0, 0, 0);
  const dueQueue = active
    .filter((row) => {
      const followUp = row.followUpAt ? Date.parse(row.followUpAt) : Number.NaN;
      return (
        !Number.isNaN(followUp) &&
        followUp <= todayEnd.getTime() &&
        !["closed", "treatment_started"].includes(String(row.caseStatus || ""))
      );
    })
    .sort((a, b) => Date.parse(a.followUpAt) - Date.parse(b.followUpAt))
    .slice(0, 8);

  const trendMap = new Map();
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(lastSeven);
    date.setDate(lastSeven.getDate() + index);
    trendMap.set(date.toISOString().slice(0, 10), { date: date.toISOString().slice(0, 10), total: 0, high: 0 });
  }
  for (const row of active) {
    const key = String(row.createdAt || "").slice(0, 10);
    if (trendMap.has(key)) {
      const point = trendMap.get(key);
      point.total += 1;
      if ((row.riskLevel || row.level) === "high") {
        point.high += 1;
      }
    }
  }

  return {
    total: rows.length,
    active: active.length,
    archived: rows.length - active.length,
    high: active.filter((row) => (row.riskLevel || row.level) === "high").length,
    moderate: active.filter((row) => (row.riskLevel || row.level) === "moderate").length,
    low: active.filter((row) => (row.riskLevel || row.level) === "low").length,
    referred: active.filter((row) => ["referred", "testing"].includes(String(row.caseStatus || ""))).length,
    confirmed: active.filter((row) =>
      ["confirmed", "treatment_started"].includes(String(row.caseStatus || ""))
    ).length,
    dueToday: dueQueue.filter((row) => Date.parse(row.followUpAt) >= todayStart.getTime()).length,
    overdue: dueQueue.filter((row) => Date.parse(row.followUpAt) < todayStart.getTime()).length,
    highRiskRate: active.length
      ? Math.round(
          (active.filter((row) => (row.riskLevel || row.level) === "high").length / active.length) *
            100
        )
      : 0,
    dueQueue,
    trend: Array.from(trendMap.values()),
    storage: getStorageMode(),
  };
}

function toCsv(rows) {
  const headers = [
    "clientId",
    "patientCode",
    "age",
    "sex",
    "riskLevel",
    "riskScore",
    "detectionCategory",
    "caseStatus",
    "testStatus",
    "followUpAt",
    "createdAt",
    "archivedAt",
    "notes",
  ];
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header] ?? "")).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function csvEscape(value) {
  const text = String(value);
  if (!/[",\n\r]/.test(text)) {
    return text;
  }
  return `"${text.replace(/"/g, '""')}"`;
}
