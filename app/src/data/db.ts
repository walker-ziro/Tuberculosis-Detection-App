import { openDatabaseAsync, SQLiteDatabase } from "expo-sqlite";
import { decryptField, encryptField } from "./crypto";
import {
  RiskAssessment,
  ScreeningInput,
  ScreeningRecord,
  ScreeningSummary,
  ScreeningTrendPoint,
  SyncStatus,
} from "./types";

type SqlResultSet = {
  rows: { _array: Record<string, unknown>[] };
  insertId?: number;
  rowsAffected?: number;
};

let dbPromise: Promise<SQLiteDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDatabaseAsync("tb_dss.db");
  }
  return dbPromise;
}
const SCHEMA_VERSION = "3";

async function executeSql(sql: string, params: (string | number)[] = []) {
  const db = await getDb();
  const normalized = sql.trim().toUpperCase();

  if (normalized.startsWith("SELECT")) {
    const rows = await db.getAllAsync<Record<string, unknown>>(sql, ...params);
    return { rows: { _array: rows } } as SqlResultSet;
  }

  const result = await db.runAsync(sql, ...params);
  return {
    rows: { _array: [] },
    insertId: result.lastInsertRowId != null ? Number(result.lastInsertRowId) : undefined,
    rowsAffected: result.changes,
  } as SqlResultSet;
}

export async function initDb() {
  await executeSql("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)");
  await executeSql(
    "CREATE TABLE IF NOT EXISTS screenings (id INTEGER PRIMARY KEY AUTOINCREMENT, clientId TEXT, patientCode TEXT, age INTEGER, sex TEXT, coughWeeks INTEGER, fever INTEGER, nightSweats INTEGER, weightLoss INTEGER, chestPain INTEGER, fatigue INTEGER, hemoptysis INTEGER, tbContact INTEGER, hivPositive INTEGER, priorTb INTEGER, riskScore INTEGER, riskLevel TEXT, guidance TEXT, reasons TEXT, redFlags TEXT, urgency TEXT, followUpDays INTEGER, recommendedTests TEXT, notes TEXT, syncStatus TEXT, syncedAt TEXT, createdAt TEXT, archivedAt TEXT)"
  );

  const alterStatements = [
    "ALTER TABLE screenings ADD COLUMN reasons TEXT",
    "ALTER TABLE screenings ADD COLUMN redFlags TEXT",
    "ALTER TABLE screenings ADD COLUMN urgency TEXT",
    "ALTER TABLE screenings ADD COLUMN followUpDays INTEGER",
    "ALTER TABLE screenings ADD COLUMN recommendedTests TEXT",
    "ALTER TABLE screenings ADD COLUMN clientId TEXT",
    "ALTER TABLE screenings ADD COLUMN syncStatus TEXT",
    "ALTER TABLE screenings ADD COLUMN syncedAt TEXT",
    "ALTER TABLE screenings ADD COLUMN archivedAt TEXT",
  ];

  for (const statement of alterStatements) {
    try {
      await executeSql(statement);
    } catch {
      // Column already exists.
    }
  }

  await executeSql("CREATE INDEX IF NOT EXISTS idx_screenings_createdAt ON screenings(createdAt)");
  await executeSql("CREATE INDEX IF NOT EXISTS idx_screenings_riskLevel ON screenings(riskLevel)");
  await executeSql("CREATE INDEX IF NOT EXISTS idx_screenings_syncStatus ON screenings(syncStatus)");
  await executeSql("CREATE INDEX IF NOT EXISTS idx_screenings_archivedAt ON screenings(archivedAt)");
  await executeSql("CREATE UNIQUE INDEX IF NOT EXISTS idx_screenings_clientId ON screenings(clientId)");

  await executeSql(
    "UPDATE screenings SET syncStatus = 'pending' WHERE syncStatus IS NULL OR syncStatus = ''"
  );

  const missingClientIds = await executeSql(
    "SELECT id FROM screenings WHERE clientId IS NULL OR clientId = ''"
  );
  for (const row of missingClientIds.rows._array ?? []) {
    await executeSql("UPDATE screenings SET clientId = ? WHERE id = ?", [
      createClientId(),
      Number((row as { id: number }).id),
    ]);
  }

  await setMetaValue("schemaVersion", SCHEMA_VERSION);
}

export async function insertScreening(
  input: ScreeningInput,
  assessment: RiskAssessment
): Promise<number> {
  const createdAt = new Date().toISOString();
  const clientId = createClientId();
  const encryptedPatientCode = await encryptField(input.patientCode.trim());
  const encryptedNotes = await encryptField(input.notes.trim());
  const params: (string | number)[] = [
    clientId,
    encryptedPatientCode,
    input.age,
    input.sex,
    input.coughWeeks,
    input.fever ? 1 : 0,
    input.nightSweats ? 1 : 0,
    input.weightLoss ? 1 : 0,
    input.chestPain ? 1 : 0,
    input.fatigue ? 1 : 0,
    input.hemoptysis ? 1 : 0,
    input.tbContact ? 1 : 0,
    input.hivPositive ? 1 : 0,
    input.priorTb ? 1 : 0,
    assessment.score,
    assessment.level,
    assessment.guidance,
    JSON.stringify(assessment.reasons),
    JSON.stringify(assessment.redFlags),
    assessment.urgency,
    assessment.followUpDays,
    JSON.stringify(assessment.recommendedTests),
    encryptedNotes,
    "pending",
    "",
    createdAt,
    "",
  ];

  const result = await executeSql(
    "INSERT INTO screenings (clientId, patientCode, age, sex, coughWeeks, fever, nightSweats, weightLoss, chestPain, fatigue, hemoptysis, tbContact, hivPositive, priorTb, riskScore, riskLevel, guidance, reasons, redFlags, urgency, followUpDays, recommendedTests, notes, syncStatus, syncedAt, createdAt, archivedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    params
  );

  const saved = await executeSql("SELECT id FROM screenings WHERE clientId = ?", [clientId]);
  const savedId = Number(saved.rows._array?.[0]?.id ?? 0);
  return savedId || result.insertId || 0;
}

export async function listScreenings(limit = 50): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE archivedAt IS NULL OR archivedAt = '' ORDER BY createdAt DESC LIMIT ?",
    [limit]
  );
  return mapRecords(result.rows._array ?? []);
}

export async function getScreeningById(id: number): Promise<ScreeningRecord | null> {
  const result = await executeSql("SELECT * FROM screenings WHERE id = ?", [id]);
  const rows = result.rows._array ?? [];
  if (!rows?.[0]) {
    return null;
  }
  const [record] = await mapRecords([rows[0]]);
  return record ?? null;
}

export async function getScreeningSummary(): Promise<ScreeningSummary> {
  const result = await executeSql(
    "SELECT COUNT(*) as total, SUM(CASE WHEN riskLevel = 'high' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as high, SUM(CASE WHEN riskLevel = 'moderate' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as moderate, SUM(CASE WHEN riskLevel = 'low' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as low, SUM(CASE WHEN archivedAt IS NOT NULL AND archivedAt != '' THEN 1 ELSE 0 END) as archived, SUM(CASE WHEN syncStatus IS NULL OR syncStatus != 'synced' THEN 1 ELSE 0 END) as pending, SUM(CASE WHEN createdAt >= ? AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as lastSevenDays FROM screenings",
    [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()]
  );
  const row = result.rows._array?.[0] ?? {
    total: 0,
    high: 0,
    moderate: 0,
    low: 0,
    archived: 0,
    pending: 0,
    lastSevenDays: 0,
  };
  const activeTotal = Number(row.high ?? 0) + Number(row.moderate ?? 0) + Number(row.low ?? 0);
  const high = Number(row.high ?? 0);
  return {
    total: Number(row.total ?? 0),
    high,
    moderate: Number(row.moderate ?? 0),
    low: Number(row.low ?? 0),
    archived: Number(row.archived ?? 0),
    pending: Number(row.pending ?? 0),
    highRiskRate: activeTotal > 0 ? Math.round((high / activeTotal) * 100) : 0,
    lastSevenDays: Number(row.lastSevenDays ?? 0),
  };
}

export async function listAllScreenings(): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE archivedAt IS NULL OR archivedAt = '' ORDER BY createdAt DESC"
  );
  return mapRecords(result.rows._array ?? []);
}

export async function listPendingScreenings(limit = 100): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE (syncStatus IS NULL OR syncStatus != 'synced') AND (archivedAt IS NULL OR archivedAt = '') ORDER BY createdAt ASC LIMIT ?",
    [limit]
  );
  return mapRecords(result.rows._array ?? []);
}

export async function updateScreening(
  id: number,
  input: ScreeningInput,
  assessment: RiskAssessment
): Promise<void> {
  const encryptedPatientCode = await encryptField(input.patientCode.trim());
  const encryptedNotes = await encryptField(input.notes.trim());
  await executeSql(
    "UPDATE screenings SET patientCode = ?, age = ?, sex = ?, coughWeeks = ?, fever = ?, nightSweats = ?, weightLoss = ?, chestPain = ?, fatigue = ?, hemoptysis = ?, tbContact = ?, hivPositive = ?, priorTb = ?, riskScore = ?, riskLevel = ?, guidance = ?, reasons = ?, redFlags = ?, urgency = ?, followUpDays = ?, recommendedTests = ?, notes = ?, syncStatus = 'pending', syncedAt = '' WHERE id = ?",
    [
      encryptedPatientCode,
      input.age,
      input.sex,
      input.coughWeeks,
      input.fever ? 1 : 0,
      input.nightSweats ? 1 : 0,
      input.weightLoss ? 1 : 0,
      input.chestPain ? 1 : 0,
      input.fatigue ? 1 : 0,
      input.hemoptysis ? 1 : 0,
      input.tbContact ? 1 : 0,
      input.hivPositive ? 1 : 0,
      input.priorTb ? 1 : 0,
      assessment.score,
      assessment.level,
      assessment.guidance,
      JSON.stringify(assessment.reasons),
      JSON.stringify(assessment.redFlags),
      assessment.urgency,
      assessment.followUpDays,
      JSON.stringify(assessment.recommendedTests),
      encryptedNotes,
      id,
    ]
  );
}

export async function archiveScreening(id: number): Promise<void> {
  await executeSql(
    "UPDATE screenings SET archivedAt = ?, syncStatus = 'pending', syncedAt = '' WHERE id = ?",
    [new Date().toISOString(), id]
  );
}

export async function getScreeningTrends(days = 7): Promise<ScreeningTrendPoint[]> {
  const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  since.setHours(0, 0, 0, 0);
  const result = await executeSql(
    "SELECT substr(createdAt, 1, 10) as date, COUNT(*) as total, SUM(CASE WHEN riskLevel = 'high' THEN 1 ELSE 0 END) as high, SUM(CASE WHEN riskLevel = 'moderate' THEN 1 ELSE 0 END) as moderate, SUM(CASE WHEN riskLevel = 'low' THEN 1 ELSE 0 END) as low FROM screenings WHERE createdAt >= ? AND (archivedAt IS NULL OR archivedAt = '') GROUP BY substr(createdAt, 1, 10) ORDER BY date ASC",
    [since.toISOString()]
  );
  const byDate = new Map(
    (result.rows._array ?? []).map((row) => [
      String(row.date),
      {
        date: String(row.date),
        total: Number(row.total ?? 0),
        high: Number(row.high ?? 0),
        moderate: Number(row.moderate ?? 0),
        low: Number(row.low ?? 0),
      },
    ])
  );

  return Array.from({ length: days }).map((_, index) => {
    const date = new Date(since);
    date.setDate(since.getDate() + index);
    const key = date.toISOString().slice(0, 10);
    return byDate.get(key) ?? { date: key, total: 0, high: 0, moderate: 0, low: 0 };
  });
}

export async function updateScreeningSyncStatus(
  clientIds: string[],
  status: SyncStatus
) {
  if (clientIds.length === 0) {
    return;
  }
  const placeholders = clientIds.map(() => "?").join(",");
  const syncedAt = status === "synced" ? new Date().toISOString() : "";
  await executeSql(
    `UPDATE screenings SET syncStatus = ?, syncedAt = ? WHERE clientId IN (${placeholders})`,
    [status, syncedAt, ...clientIds]
  );
}

export async function getPendingCount() {
  const result = await executeSql(
    "SELECT COUNT(*) as total FROM screenings WHERE syncStatus IS NULL OR syncStatus != 'synced'"
  );
  const row = result.rows._array?.[0] ?? { total: 0 };
  return Number(row.total ?? 0);
}

export async function upsertScreeningsFromServer(rows: unknown[]) {
  for (const raw of rows) {
    if (!raw || typeof raw !== "object") {
      continue;
    }
    const record = raw as Record<string, unknown>;
    const clientId = String(record.clientId ?? "");
    if (!clientId) {
      continue;
    }
    const encryptedPatientCode = await encryptField(String(record.patientCode ?? ""));
    const encryptedNotes = await encryptField(String(record.notes ?? ""));
    const reasons = Array.isArray(record.reasons)
      ? JSON.stringify(record.reasons)
      : String(record.reasons ?? "[]");

    const rawLevel = String(record.riskLevel ?? record.level ?? "low");
    const rawScore = Number(record.riskScore ?? record.score ?? 0);

    const redFlags = Array.isArray(record.redFlags)
      ? JSON.stringify(record.redFlags)
      : String(record.redFlags ?? "[]");
    const recommendedTests = Array.isArray(record.recommendedTests)
      ? JSON.stringify(record.recommendedTests)
      : String(record.recommendedTests ?? "[]");

    await executeSql(
      "INSERT OR IGNORE INTO screenings (clientId, patientCode, age, sex, coughWeeks, fever, nightSweats, weightLoss, chestPain, fatigue, hemoptysis, tbContact, hivPositive, priorTb, riskScore, riskLevel, guidance, reasons, redFlags, urgency, followUpDays, recommendedTests, notes, syncStatus, syncedAt, createdAt, archivedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        clientId,
        encryptedPatientCode,
        Number(record.age ?? 0),
        String(record.sex ?? "other"),
        Number(record.coughWeeks ?? 0),
        Number(record.fever ?? 0) ? 1 : 0,
        Number(record.nightSweats ?? 0) ? 1 : 0,
        Number(record.weightLoss ?? 0) ? 1 : 0,
        Number(record.chestPain ?? 0) ? 1 : 0,
        Number(record.fatigue ?? 0) ? 1 : 0,
        Number(record.hemoptysis ?? 0) ? 1 : 0,
        Number(record.tbContact ?? 0) ? 1 : 0,
        Number(record.hivPositive ?? 0) ? 1 : 0,
        Number(record.priorTb ?? 0) ? 1 : 0,
        rawScore,
        rawLevel,
        String(record.guidance ?? ""),
        reasons,
        redFlags,
        String(record.urgency ?? "routine"),
        Number(record.followUpDays ?? 14),
        recommendedTests,
        encryptedNotes,
        "synced",
        String(record.syncedAt ?? new Date().toISOString()),
        String(record.createdAt ?? new Date().toISOString()),
        String(record.archivedAt ?? ""),
      ]
    );
  }
}

export async function getMetaValue(key: string) {
  const result = await executeSql("SELECT value FROM meta WHERE key = ?", [key]);
  const row = result.rows._array?.[0] as { value?: string } | undefined;
  return row?.value ?? null;
}

export async function setMetaValue(key: string, value: string) {
  await executeSql("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", [
    key,
    value,
  ]);
}

async function mapRecords(rows: Record<string, unknown>[]) {
  const mapped = await Promise.all(rows.map((row) => mapRecord(row)));
  return mapped;
}

async function mapRecord(row: Record<string, unknown>): Promise<ScreeningRecord> {
  const reasons = parseStringArray(row.reasons, []);
  const redFlags = parseStringArray(row.redFlags, []);
  const recommendedTests = parseStringArray(row.recommendedTests, []);

  const patientCode = await decryptField(String(row.patientCode ?? ""));
  const notes = await decryptField(String(row.notes ?? ""));

  return {
    id: Number(row.id),
    clientId: String(row.clientId ?? ""),
    patientCode,
    age: Number(row.age ?? 0),
    sex: String(row.sex ?? "other") as ScreeningRecord["sex"],
    coughWeeks: Number(row.coughWeeks ?? 0),
    fever: Number(row.fever ?? 0) === 1,
    nightSweats: Number(row.nightSweats ?? 0) === 1,
    weightLoss: Number(row.weightLoss ?? 0) === 1,
    chestPain: Number(row.chestPain ?? 0) === 1,
    fatigue: Number(row.fatigue ?? 0) === 1,
    hemoptysis: Number(row.hemoptysis ?? 0) === 1,
    tbContact: Number(row.tbContact ?? 0) === 1,
    hivPositive: Number(row.hivPositive ?? 0) === 1,
    priorTb: Number(row.priorTb ?? 0) === 1,
    score: Number(row.riskScore ?? 0),
    level: String(row.riskLevel ?? "low") as ScreeningRecord["level"],
    guidance: String(row.guidance ?? ""),
    reasons,
    redFlags,
    urgency: String(row.urgency ?? "routine") as ScreeningRecord["urgency"],
    followUpDays: Number(row.followUpDays ?? 14),
    recommendedTests,
    notes,
    syncStatus: (String(row.syncStatus ?? "pending") as SyncStatus) ?? "pending",
    syncedAt: row.syncedAt ? String(row.syncedAt) : undefined,
    createdAt: String(row.createdAt ?? ""),
    archivedAt: row.archivedAt ? String(row.archivedAt) : undefined,
  };
}

function createClientId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseStringArray(value: unknown, fallback: string[]) {
  if (Array.isArray(value)) {
    return value.map(String);
  }
  if (typeof value !== "string" || !value) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}
