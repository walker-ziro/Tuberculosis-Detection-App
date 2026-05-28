const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3");
const { MongoClient } = require("mongodb");
const { open } = require("sqlite");

const dataDir = path.join(__dirname, "data");
const dbPath = path.join(dataDir, "screenings.db");
const jsonPath = path.join(dataDir, "screenings.json");

const mongoUri = process.env.MONGODB_URI || "";
const mongoDbName = process.env.MONGODB_DB || "tb_dss";
const mongoCollectionName = process.env.MONGODB_COLLECTION || "screenings";

let sqliteDb;
let mongoClient;
let mongoCollection;

function getStorageMode() {
  return mongoUri ? "mongodb" : "sqlite";
}

async function initDb() {
  if (mongoUri) {
    await initMongo();
    return;
  }
  await initSqlite();
}

async function insertScreenings(incoming) {
  const rows = Array.isArray(incoming) ? incoming : [incoming];
  if (mongoUri) {
    return insertMongoScreenings(rows);
  }
  return insertSqliteScreenings(rows);
}

async function listScreenings(since) {
  if (mongoUri) {
    return listMongoScreenings(since);
  }
  return listSqliteScreenings(since);
}

async function getScreening(clientId) {
  if (mongoUri) {
    return getMongoScreening(clientId);
  }
  return getSqliteScreening(clientId);
}

async function updateScreening(clientId, patch) {
  if (mongoUri) {
    return updateMongoScreening(clientId, patch);
  }
  return updateSqliteScreening(clientId, patch);
}

async function deleteScreening(clientId) {
  if (mongoUri) {
    return deleteMongoScreening(clientId);
  }
  return deleteSqliteScreening(clientId);
}

async function initMongo() {
  if (mongoCollection) {
    return;
  }
  mongoClient = new MongoClient(mongoUri, {
    appName: "tb-dss-server",
  });
  await mongoClient.connect();
  const db = mongoClient.db(mongoDbName);
  mongoCollection = db.collection(mongoCollectionName);
  await mongoCollection.createIndex({ clientId: 1 }, { unique: true });
  await mongoCollection.createIndex({ createdAt: -1 });
  await mongoCollection.createIndex({ riskLevel: 1 });
}

async function insertMongoScreenings(incoming) {
  await initMongo();
  let saved = 0;

  for (const row of incoming) {
    const normalized = normalizeRecord(row);
    if (!normalized) {
      continue;
    }
    const payload = JSON.parse(normalized.payload);
    const existing = await mongoCollection.findOne(
      { clientId: normalized.clientId },
      { projection: { _id: 0, updatedAt: 1 } }
    );
    if (existing && isNewerThan(payload.updatedAt || normalized.createdAt, existing.updatedAt)) {
      continue;
    }
    const result = await mongoCollection.updateOne(
      { clientId: normalized.clientId },
      {
        $set: {
          ...payload,
          clientId: normalized.clientId,
          createdAt: normalized.createdAt,
          syncedAt: normalized.syncedAt,
          updatedAt: new Date().toISOString(),
        },
        $setOnInsert: {
          insertedAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
    saved += result.upsertedCount || result.modifiedCount ? 1 : 0;
  }

  return saved;
}

async function listMongoScreenings(since) {
  await initMongo();
  const query = since
    ? {
        $or: [
          { createdAt: { $gt: since } },
          { syncedAt: { $gt: since } },
          { updatedAt: { $gt: since } },
        ],
      }
    : {};
  const rows = await mongoCollection
    .find(query, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .limit(1000)
    .toArray();

  return rows.map((row) => normalizePayloadForClient(row));
}

async function getMongoScreening(clientId) {
  await initMongo();
  const row = await mongoCollection.findOne({ clientId }, { projection: { _id: 0 } });
  return row ? normalizePayloadForClient(row) : null;
}

async function updateMongoScreening(clientId, patch) {
  await initMongo();
  const row = await getMongoScreening(clientId);
  if (!row) {
    return null;
  }
  const next = normalizePayloadForClient({
    ...row,
    ...normalizeAdminPatch(patch),
    clientId,
    createdAt: row.createdAt,
    updatedAt: new Date().toISOString(),
  });
  await mongoCollection.updateOne({ clientId }, { $set: next });
  return next;
}

async function deleteMongoScreening(clientId) {
  await initMongo();
  const result = await mongoCollection.deleteOne({ clientId });
  return result.deletedCount > 0;
}

async function getSqliteDb() {
  if (sqliteDb) {
    return sqliteDb;
  }
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  sqliteDb = await open({ filename: dbPath, driver: sqlite3.Database });
  return sqliteDb;
}

async function initSqlite() {
  const instance = await getSqliteDb();
  await instance.exec(
    "CREATE TABLE IF NOT EXISTS screenings (clientId TEXT PRIMARY KEY, createdAt TEXT, syncedAt TEXT, payload TEXT NOT NULL)"
  );
  await instance.exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)");
  await migrateFromJson();
}

async function getMetaValue(key) {
  const instance = await getSqliteDb();
  const row = await instance.get("SELECT value FROM meta WHERE key = ?", [key]);
  return row?.value ?? null;
}

async function setMetaValue(key, value) {
  const instance = await getSqliteDb();
  await instance.run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", [
    key,
    value,
  ]);
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const record = normalizePayloadForClient(raw);
  const clientId = String(record.clientId || record.id || `${Date.now()}-${Math.random()}`);
  const createdAtValue = record.createdAt ? String(record.createdAt) : "";
  const createdAt = !Number.isNaN(Date.parse(createdAtValue))
    ? new Date(createdAtValue).toISOString()
    : new Date().toISOString();
  const syncedAt = new Date().toISOString();
  const payload = JSON.stringify({ ...record, clientId, createdAt, syncedAt });
  return { clientId, createdAt, syncedAt, payload };
}

function isNewerThan(incomingValue, existingValue) {
  const incomingTime = Date.parse(String(incomingValue || ""));
  const existingTime = Date.parse(String(existingValue || ""));
  if (Number.isNaN(incomingTime) || Number.isNaN(existingTime)) {
    return false;
  }
  return existingTime > incomingTime;
}

function normalizePayloadForClient(raw) {
  const record = { ...raw };
  const riskLevel = record.riskLevel || record.level || "low";
  const riskScore = record.riskScore ?? record.score ?? 0;
  return {
    ...record,
    riskLevel,
    level: riskLevel,
    riskScore,
    score: riskScore,
    reasons: Array.isArray(record.reasons) ? record.reasons : parseArray(record.reasons),
    redFlags: Array.isArray(record.redFlags) ? record.redFlags : parseArray(record.redFlags),
    triggeredRules: Array.isArray(record.triggeredRules)
      ? record.triggeredRules
      : parseArray(record.triggeredRules),
    recommendedTests: Array.isArray(record.recommendedTests)
      ? record.recommendedTests
      : parseArray(record.recommendedTests),
    detectionCategory: record.detectionCategory || detectionCategoryFromLevel(riskLevel),
    urgency: record.urgency || "routine",
    followUpDays: Number(record.followUpDays ?? 14),
    archivedAt: record.archivedAt || "",
    caseStatus: record.caseStatus || "screened",
    testStatus: record.testStatus || "not_ordered",
    followUpAt: record.followUpAt || "",
    updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(),
  };
}

function safeParsePayload(value) {
  try {
    return normalizePayloadForClient(JSON.parse(value));
  } catch {
    return null;
  }
}

async function insertSqliteScreenings(incoming) {
  const instance = await getSqliteDb();
  let saved = 0;

  await instance.exec("BEGIN");
  const statement = await instance.prepare(
    "INSERT OR REPLACE INTO screenings (clientId, createdAt, syncedAt, payload) VALUES (?, ?, ?, ?)"
  );

  try {
    for (const row of incoming) {
      const normalized = normalizeRecord(row);
      if (!normalized) {
        continue;
      }
      const existing = await instance.get("SELECT payload FROM screenings WHERE clientId = ?", [
        normalized.clientId,
      ]);
      const existingPayload = existing ? safeParsePayload(existing.payload) : null;
      const incomingPayload = JSON.parse(normalized.payload);
      if (existingPayload && isNewerThan(incomingPayload.updatedAt, existingPayload.updatedAt)) {
        continue;
      }
      const result = await statement.run([
        normalized.clientId,
        normalized.createdAt,
        normalized.syncedAt,
        normalized.payload,
      ]);
      saved += result?.changes ?? 0;
    }
    await instance.exec("COMMIT");
  } catch (error) {
    await instance.exec("ROLLBACK");
    throw error;
  } finally {
    await statement.finalize();
  }

  return saved;
}

async function listSqliteScreenings(since) {
  const instance = await getSqliteDb();
  const rows = since
    ? await instance.all(
        "SELECT payload FROM screenings WHERE createdAt > ? OR syncedAt > ? ORDER BY createdAt DESC",
        [since, since]
      )
    : await instance.all("SELECT payload FROM screenings ORDER BY createdAt DESC");

  return rows
    .map((row) => safeParsePayload(row.payload))
    .filter((row) => row !== null);
}

async function getSqliteScreening(clientId) {
  const instance = await getSqliteDb();
  const row = await instance.get("SELECT payload FROM screenings WHERE clientId = ?", [clientId]);
  return row ? safeParsePayload(row.payload) : null;
}

async function updateSqliteScreening(clientId, patch) {
  const instance = await getSqliteDb();
  const row = await instance.get("SELECT payload, createdAt FROM screenings WHERE clientId = ?", [
    clientId,
  ]);
  if (!row) {
    return null;
  }

  const current = safeParsePayload(row.payload);
  if (!current) {
    return null;
  }

  const next = normalizePayloadForClient({
    ...current,
    ...normalizeAdminPatch(patch),
    clientId,
    createdAt: current.createdAt || row.createdAt,
    updatedAt: new Date().toISOString(),
  });
  const syncedAt = new Date().toISOString();
  await instance.run(
    "UPDATE screenings SET createdAt = ?, syncedAt = ?, payload = ? WHERE clientId = ?",
    [next.createdAt, syncedAt, JSON.stringify({ ...next, syncedAt }), clientId]
  );
  return { ...next, syncedAt };
}

async function deleteSqliteScreening(clientId) {
  const instance = await getSqliteDb();
  const result = await instance.run("DELETE FROM screenings WHERE clientId = ?", [clientId]);
  return (result?.changes ?? 0) > 0;
}

async function migrateFromJson() {
  const migrated = await getMetaValue("jsonMigrated");
  if (migrated === "1") {
    return;
  }

  if (!fs.existsSync(jsonPath)) {
    await setMetaValue("jsonMigrated", "1");
    return;
  }

  const raw = fs.readFileSync(jsonPath, "utf8");
  let rows = [];
  try {
    const parsed = JSON.parse(raw);
    rows = Array.isArray(parsed) ? parsed : [];
  } catch {
    rows = [];
  }

  if (rows.length > 0) {
    await insertSqliteScreenings(rows);
  }

  await setMetaValue("jsonMigrated", "1");
}

function parseArray(value) {
  if (!value) {
    return [];
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== "string") {
    return [];
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return value
      .split("|")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

function detectionCategoryFromLevel(level) {
  if (level === "high") {
    return "high_risk_presumptive_tb";
  }
  if (level === "moderate") {
    return "presumptive_tb";
  }
  return "low_tb_likelihood";
}

function normalizeAdminPatch(patch) {
  const allowed = [
    "caseStatus",
    "testStatus",
    "followUpAt",
    "archivedAt",
    "notes",
    "guidance",
    "syncStatus",
  ];
  const next = {};
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    return next;
  }
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      next[key] = patch[key] == null ? "" : patch[key];
    }
  }
  return next;
}

module.exports = {
  getStorageMode,
  getScreening,
  initDb,
  insertScreenings,
  updateScreening,
  deleteScreening,
  listScreenings,
};
