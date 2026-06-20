import { openDatabaseAsync, SQLiteDatabase } from "expo-sqlite";
import { decryptField, encryptField } from "./crypto";
import { TB_RULE_ENGINE_VERSION } from "./risk";
import {
  RiskAssessment,
  CaseStatus,
  DetectionCategory,
  DetectionRule,
  TestStatus,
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
const SCHEMA_VERSION = "5";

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
    insertId:
      result.lastInsertRowId != null
        ? Number(result.lastInsertRowId)
        : undefined,
    rowsAffected: result.changes,
  } as SqlResultSet;
}

export async function initDb() {
  await executeSql(
    "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)",
  );
  await executeSql(
    "CREATE TABLE IF NOT EXISTS screenings (id INTEGER PRIMARY KEY AUTOINCREMENT, clientId TEXT, patientCode TEXT, age INTEGER, sex TEXT, coughWeeks INTEGER, fever INTEGER, nightSweats INTEGER, weightLoss INTEGER, chestPain INTEGER, fatigue INTEGER, hemoptysis INTEGER, sputumProduction INTEGER, appetiteLoss INTEGER, shortnessOfBreath INTEGER, swollenLymphNodes INTEGER, tbContact INTEGER, householdTbContact INTEGER, hivPositive INTEGER, diabetes INTEGER, smokingHistory INTEGER, malnutrition INTEGER, pregnancy INTEGER, crowdedExposure INTEGER, healthcareWorkerExposure INTEGER, priorTb INTEGER, failedPriorTreatment INTEGER, geneXpertAvailable INTEGER, sputumSmearAvailable INTEGER, chestXrayAvailable INTEGER, riskScore INTEGER, riskLevel TEXT, detectionCategory TEXT, guidance TEXT, reasons TEXT, redFlags TEXT, triggeredRules TEXT, urgency TEXT, followUpDays INTEGER, recommendedTests TEXT, infectionControlAdvice TEXT, ruleVersion TEXT, notes TEXT, syncStatus TEXT, syncedAt TEXT, createdAt TEXT, archivedAt TEXT, caseStatus TEXT, testStatus TEXT, followUpAt TEXT, updatedAt TEXT)",
  );
  await executeSql(
    "CREATE TABLE IF NOT EXISTS audit_events (id INTEGER PRIMARY KEY AUTOINCREMENT, recordId INTEGER, action TEXT, details TEXT, createdAt TEXT)",
  );

  const screeningAlterStatements = [
    "ALTER TABLE screenings ADD COLUMN reasons TEXT",
    "ALTER TABLE screenings ADD COLUMN redFlags TEXT",
    "ALTER TABLE screenings ADD COLUMN detectionCategory TEXT",
    "ALTER TABLE screenings ADD COLUMN triggeredRules TEXT",
    "ALTER TABLE screenings ADD COLUMN urgency TEXT",
    "ALTER TABLE screenings ADD COLUMN followUpDays INTEGER",
    "ALTER TABLE screenings ADD COLUMN recommendedTests TEXT",
    "ALTER TABLE screenings ADD COLUMN infectionControlAdvice TEXT",
    "ALTER TABLE screenings ADD COLUMN ruleVersion TEXT",
    "ALTER TABLE screenings ADD COLUMN sputumProduction INTEGER",
    "ALTER TABLE screenings ADD COLUMN appetiteLoss INTEGER",
    "ALTER TABLE screenings ADD COLUMN shortnessOfBreath INTEGER",
    "ALTER TABLE screenings ADD COLUMN swollenLymphNodes INTEGER",
    "ALTER TABLE screenings ADD COLUMN householdTbContact INTEGER",
    "ALTER TABLE screenings ADD COLUMN diabetes INTEGER",
    "ALTER TABLE screenings ADD COLUMN smokingHistory INTEGER",
    "ALTER TABLE screenings ADD COLUMN malnutrition INTEGER",
    "ALTER TABLE screenings ADD COLUMN pregnancy INTEGER",
    "ALTER TABLE screenings ADD COLUMN crowdedExposure INTEGER",
    "ALTER TABLE screenings ADD COLUMN healthcareWorkerExposure INTEGER",
    "ALTER TABLE screenings ADD COLUMN failedPriorTreatment INTEGER",
    "ALTER TABLE screenings ADD COLUMN geneXpertAvailable INTEGER",
    "ALTER TABLE screenings ADD COLUMN sputumSmearAvailable INTEGER",
    "ALTER TABLE screenings ADD COLUMN chestXrayAvailable INTEGER",
    "ALTER TABLE screenings ADD COLUMN clientId TEXT",
    "ALTER TABLE screenings ADD COLUMN syncStatus TEXT",
    "ALTER TABLE screenings ADD COLUMN syncedAt TEXT",
    "ALTER TABLE screenings ADD COLUMN archivedAt TEXT",
    "ALTER TABLE screenings ADD COLUMN caseStatus TEXT",
    "ALTER TABLE screenings ADD COLUMN testStatus TEXT",
    "ALTER TABLE screenings ADD COLUMN followUpAt TEXT",
    "ALTER TABLE screenings ADD COLUMN updatedAt TEXT",
  ];

  for (const statement of screeningAlterStatements) {
    await tryMigration(statement);
  }

  const auditAlterStatements = [
    "ALTER TABLE audit_events ADD COLUMN recordId INTEGER",
    "ALTER TABLE audit_events ADD COLUMN action TEXT",
    "ALTER TABLE audit_events ADD COLUMN details TEXT",
    "ALTER TABLE audit_events ADD COLUMN createdAt TEXT",
  ];

  for (const statement of auditAlterStatements) {
    await tryMigration(statement);
  }

  await executeSql(
    "UPDATE audit_events SET createdAt = ? WHERE createdAt IS NULL OR createdAt = ''",
    [new Date().toISOString()],
  );

  await executeSql(
    "UPDATE audit_events SET details = '' WHERE details IS NULL",
  );

  await executeSql(
    "UPDATE audit_events SET action = 'legacy_event' WHERE action IS NULL OR action = ''",
  );

  await executeSql(
    "UPDATE audit_events SET recordId = 0 WHERE recordId IS NULL",
  );

  async function tryMigration(statement: string) {
    try {
      await executeSql(statement);
    } catch {
      // Column already exists.
    }
  }

  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_createdAt ON screenings(createdAt)",
  );
  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_riskLevel ON screenings(riskLevel)",
  );
  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_syncStatus ON screenings(syncStatus)",
  );
  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_archivedAt ON screenings(archivedAt)",
  );
  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_followUpAt ON screenings(followUpAt)",
  );
  await executeSql(
    "CREATE INDEX IF NOT EXISTS idx_screenings_caseStatus ON screenings(caseStatus)",
  );
  await executeSql(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_screenings_clientId ON screenings(clientId)",
  );

  await executeSql(
    "UPDATE screenings SET syncStatus = 'pending' WHERE syncStatus IS NULL OR syncStatus = ''",
  );
  await executeSql(
    "UPDATE screenings SET caseStatus = 'screened' WHERE caseStatus IS NULL OR caseStatus = ''",
  );
  await executeSql(
    "UPDATE screenings SET testStatus = 'not_ordered' WHERE testStatus IS NULL OR testStatus = ''",
  );

  const missingClientIds = await executeSql(
    "SELECT id FROM screenings WHERE clientId IS NULL OR clientId = ''",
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
  assessment: RiskAssessment,
): Promise<number> {
  const createdAt = new Date().toISOString();
  const followUpAt = createFollowUpDate(assessment.followUpDays, createdAt);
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
    input.sputumProduction ? 1 : 0,
    input.appetiteLoss ? 1 : 0,
    input.shortnessOfBreath ? 1 : 0,
    input.swollenLymphNodes ? 1 : 0,
    input.tbContact ? 1 : 0,
    input.householdTbContact ? 1 : 0,
    input.hivPositive ? 1 : 0,
    input.diabetes ? 1 : 0,
    input.smokingHistory ? 1 : 0,
    input.malnutrition ? 1 : 0,
    input.pregnancy ? 1 : 0,
    input.crowdedExposure ? 1 : 0,
    input.healthcareWorkerExposure ? 1 : 0,
    input.priorTb ? 1 : 0,
    input.failedPriorTreatment ? 1 : 0,
    input.geneXpertAvailable ? 1 : 0,
    input.sputumSmearAvailable ? 1 : 0,
    input.chestXrayAvailable ? 1 : 0,
    assessment.score,
    assessment.level,
    assessment.detectionCategory,
    assessment.guidance,
    JSON.stringify(assessment.reasons),
    JSON.stringify(assessment.redFlags),
    JSON.stringify(assessment.triggeredRules),
    assessment.urgency,
    assessment.followUpDays,
    JSON.stringify(assessment.recommendedTests),
    JSON.stringify(assessment.infectionControlAdvice),
    assessment.ruleVersion,
    encryptedNotes,
    "pending",
    "",
    createdAt,
    "",
    "screened",
    "not_ordered",
    followUpAt,
    createdAt,
  ];

  const result = await executeSql(
    "INSERT INTO screenings (clientId, patientCode, age, sex, coughWeeks, fever, nightSweats, weightLoss, chestPain, fatigue, hemoptysis, sputumProduction, appetiteLoss, shortnessOfBreath, swollenLymphNodes, tbContact, householdTbContact, hivPositive, diabetes, smokingHistory, malnutrition, pregnancy, crowdedExposure, healthcareWorkerExposure, priorTb, failedPriorTreatment, geneXpertAvailable, sputumSmearAvailable, chestXrayAvailable, riskScore, riskLevel, detectionCategory, guidance, reasons, redFlags, triggeredRules, urgency, followUpDays, recommendedTests, infectionControlAdvice, ruleVersion, notes, syncStatus, syncedAt, createdAt, archivedAt, caseStatus, testStatus, followUpAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    params,
  );

  const saved = await executeSql(
    "SELECT id FROM screenings WHERE clientId = ?",
    [clientId],
  );
  const savedId = Number(saved.rows._array?.[0]?.id ?? 0);
  const recordId = savedId || result.insertId || 0;
  if (recordId) {
    await insertAuditEvent(
      recordId,
      "screening_created",
      `Risk level: ${assessment.level}`,
    );
  }
  return recordId;
}

export async function listScreenings(limit = 50): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE archivedAt IS NULL OR archivedAt = '' ORDER BY createdAt DESC LIMIT ?",
    [limit],
  );
  return mapRecords(result.rows._array ?? []);
}

export async function getScreeningById(
  id: number,
): Promise<ScreeningRecord | null> {
  const result = await executeSql("SELECT * FROM screenings WHERE id = ?", [
    id,
  ]);
  const rows = result.rows._array ?? [];
  if (!rows?.[0]) {
    return null;
  }
  const [record] = await mapRecords([rows[0]]);
  return record ?? null;
}

export async function getScreeningSummary(): Promise<ScreeningSummary> {
  const result = await executeSql(
    "SELECT COUNT(*) as total, SUM(CASE WHEN riskLevel = 'high' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as high, SUM(CASE WHEN riskLevel = 'moderate' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as moderate, SUM(CASE WHEN riskLevel = 'low' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as low, SUM(CASE WHEN archivedAt IS NOT NULL AND archivedAt != '' THEN 1 ELSE 0 END) as archived, SUM(CASE WHEN syncStatus IS NULL OR syncStatus != 'synced' THEN 1 ELSE 0 END) as pending, SUM(CASE WHEN createdAt >= ? AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as lastSevenDays, SUM(CASE WHEN followUpAt <= ? AND (archivedAt IS NULL OR archivedAt = '') AND caseStatus NOT IN ('closed', 'treatment_started') THEN 1 ELSE 0 END) as dueToday, SUM(CASE WHEN followUpAt < ? AND (archivedAt IS NULL OR archivedAt = '') AND caseStatus NOT IN ('closed', 'treatment_started') THEN 1 ELSE 0 END) as overdue, SUM(CASE WHEN caseStatus IN ('referred', 'testing', 'confirmed', 'treatment_started') AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as referred, SUM(CASE WHEN caseStatus IN ('confirmed', 'treatment_started') AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as confirmed, SUM(CASE WHEN testStatus = 'pending_result' AND (archivedAt IS NULL OR archivedAt = '') THEN 1 ELSE 0 END) as testingPending FROM screenings",
    [
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      endOfTodayIso(),
      startOfTodayIso(),
    ],
  );
  const row = result.rows._array?.[0] ?? {
    total: 0,
    high: 0,
    moderate: 0,
    low: 0,
    archived: 0,
    pending: 0,
    lastSevenDays: 0,
    dueToday: 0,
    overdue: 0,
    referred: 0,
    confirmed: 0,
    testingPending: 0,
  };
  const activeTotal =
    Number(row.high ?? 0) + Number(row.moderate ?? 0) + Number(row.low ?? 0);
  const high = Number(row.high ?? 0);
  const referred = Number(row.referred ?? 0);
  const confirmed = Number(row.confirmed ?? 0);
  return {
    total: Number(row.total ?? 0),
    high,
    moderate: Number(row.moderate ?? 0),
    low: Number(row.low ?? 0),
    archived: Number(row.archived ?? 0),
    pending: Number(row.pending ?? 0),
    highRiskRate: activeTotal > 0 ? Math.round((high / activeTotal) * 100) : 0,
    lastSevenDays: Number(row.lastSevenDays ?? 0),
    dueToday: Number(row.dueToday ?? 0),
    overdue: Number(row.overdue ?? 0),
    referred,
    confirmed,
    referralCompletionRate:
      referred > 0 ? Math.round((confirmed / referred) * 100) : 0,
    testingPending: Number(row.testingPending ?? 0),
  };
}

export async function listAllScreenings(): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE archivedAt IS NULL OR archivedAt = '' ORDER BY createdAt DESC",
  );
  return mapRecords(result.rows._array ?? []);
}

export async function listPendingScreenings(
  limit = 100,
): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE syncStatus IS NULL OR syncStatus != 'synced' ORDER BY createdAt ASC LIMIT ?",
    [limit],
  );
  return mapRecords(result.rows._array ?? []);
}

export async function updateScreening(
  id: number,
  input: ScreeningInput,
  assessment: RiskAssessment,
): Promise<void> {
  const encryptedPatientCode = await encryptField(input.patientCode.trim());
  const encryptedNotes = await encryptField(input.notes.trim());
  await executeSql(
    "UPDATE screenings SET patientCode = ?, age = ?, sex = ?, coughWeeks = ?, fever = ?, nightSweats = ?, weightLoss = ?, chestPain = ?, fatigue = ?, hemoptysis = ?, sputumProduction = ?, appetiteLoss = ?, shortnessOfBreath = ?, swollenLymphNodes = ?, tbContact = ?, householdTbContact = ?, hivPositive = ?, diabetes = ?, smokingHistory = ?, malnutrition = ?, pregnancy = ?, crowdedExposure = ?, healthcareWorkerExposure = ?, priorTb = ?, failedPriorTreatment = ?, geneXpertAvailable = ?, sputumSmearAvailable = ?, chestXrayAvailable = ?, riskScore = ?, riskLevel = ?, detectionCategory = ?, guidance = ?, reasons = ?, redFlags = ?, triggeredRules = ?, urgency = ?, followUpDays = ?, recommendedTests = ?, infectionControlAdvice = ?, ruleVersion = ?, notes = ?, followUpAt = ?, updatedAt = ?, syncStatus = 'pending', syncedAt = '' WHERE id = ?",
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
      input.sputumProduction ? 1 : 0,
      input.appetiteLoss ? 1 : 0,
      input.shortnessOfBreath ? 1 : 0,
      input.swollenLymphNodes ? 1 : 0,
      input.tbContact ? 1 : 0,
      input.householdTbContact ? 1 : 0,
      input.hivPositive ? 1 : 0,
      input.diabetes ? 1 : 0,
      input.smokingHistory ? 1 : 0,
      input.malnutrition ? 1 : 0,
      input.pregnancy ? 1 : 0,
      input.crowdedExposure ? 1 : 0,
      input.healthcareWorkerExposure ? 1 : 0,
      input.priorTb ? 1 : 0,
      input.failedPriorTreatment ? 1 : 0,
      input.geneXpertAvailable ? 1 : 0,
      input.sputumSmearAvailable ? 1 : 0,
      input.chestXrayAvailable ? 1 : 0,
      assessment.score,
      assessment.level,
      assessment.detectionCategory,
      assessment.guidance,
      JSON.stringify(assessment.reasons),
      JSON.stringify(assessment.redFlags),
      JSON.stringify(assessment.triggeredRules),
      assessment.urgency,
      assessment.followUpDays,
      JSON.stringify(assessment.recommendedTests),
      JSON.stringify(assessment.infectionControlAdvice),
      assessment.ruleVersion,
      encryptedNotes,
      createFollowUpDate(assessment.followUpDays),
      new Date().toISOString(),
      id,
    ],
  );
  await insertAuditEvent(
    id,
    "screening_updated",
    `Risk recalculated as ${assessment.level}`,
  );
}

export async function archiveScreening(id: number): Promise<void> {
  await executeSql(
    "UPDATE screenings SET archivedAt = ?, updatedAt = ?, syncStatus = 'pending', syncedAt = '' WHERE id = ?",
    [new Date().toISOString(), new Date().toISOString(), id],
  );
  await insertAuditEvent(
    id,
    "screening_archived",
    "Record removed from active workflow",
  );
}

export async function updateCaseWorkflow(
  id: number,
  caseStatus: CaseStatus,
  testStatus: TestStatus,
  followUpAt?: string,
): Promise<void> {
  const updatedAt = new Date().toISOString();
  await executeSql(
    "UPDATE screenings SET caseStatus = ?, testStatus = ?, followUpAt = ?, updatedAt = ?, syncStatus = 'pending', syncedAt = '' WHERE id = ?",
    [caseStatus, testStatus, followUpAt ?? "", updatedAt, id],
  );
  await insertAuditEvent(
    id,
    "case_workflow_updated",
    `Case: ${caseStatus}; Test: ${testStatus}; Follow-up: ${followUpAt || "not set"}`,
  );
}

export async function listDueFollowUps(limit = 5): Promise<ScreeningRecord[]> {
  const result = await executeSql(
    "SELECT * FROM screenings WHERE followUpAt IS NOT NULL AND followUpAt != '' AND followUpAt <= ? AND (archivedAt IS NULL OR archivedAt = '') AND caseStatus NOT IN ('closed', 'treatment_started') ORDER BY followUpAt ASC LIMIT ?",
    [endOfTodayIso(), limit],
  );
  return mapRecords(result.rows._array ?? []);
}

export async function getScreeningTrends(
  days = 7,
): Promise<ScreeningTrendPoint[]> {
  const since = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000);
  since.setHours(0, 0, 0, 0);
  const result = await executeSql(
    "SELECT substr(createdAt, 1, 10) as date, COUNT(*) as total, SUM(CASE WHEN riskLevel = 'high' THEN 1 ELSE 0 END) as high, SUM(CASE WHEN riskLevel = 'moderate' THEN 1 ELSE 0 END) as moderate, SUM(CASE WHEN riskLevel = 'low' THEN 1 ELSE 0 END) as low FROM screenings WHERE createdAt >= ? AND (archivedAt IS NULL OR archivedAt = '') GROUP BY substr(createdAt, 1, 10) ORDER BY date ASC",
    [since.toISOString()],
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
    ]),
  );

  return Array.from({ length: days }).map((_, index) => {
    const date = new Date(since);
    date.setDate(since.getDate() + index);
    const key = date.toISOString().slice(0, 10);
    return (
      byDate.get(key) ?? { date: key, total: 0, high: 0, moderate: 0, low: 0 }
    );
  });
}

export async function updateScreeningSyncStatus(
  clientIds: string[],
  status: SyncStatus,
) {
  if (clientIds.length === 0) {
    return;
  }
  const placeholders = clientIds.map(() => "?").join(",");
  const syncedAt = status === "synced" ? new Date().toISOString() : "";
  await executeSql(
    `UPDATE screenings SET syncStatus = ?, syncedAt = ? WHERE clientId IN (${placeholders})`,
    [status, syncedAt, ...clientIds],
  );
}

export async function insertAuditEvent(
  recordId: number,
  action: string,
  details: string,
) {
  try {
    await executeSql(
      "INSERT INTO audit_events (recordId, action, details, createdAt) VALUES (?, ?, ?, ?)",
      [recordId, action, details, new Date().toISOString()],
    );
  } catch (error) {
    console.warn("Unable to write audit event", error);
  }
}

export async function getPendingCount() {
  const result = await executeSql(
    "SELECT COUNT(*) as total FROM screenings WHERE syncStatus IS NULL OR syncStatus != 'synced'",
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
    const encryptedPatientCode = await encryptField(
      String(record.patientCode ?? ""),
    );
    const encryptedNotes = await encryptField(String(record.notes ?? ""));
    const reasons = Array.isArray(record.reasons)
      ? JSON.stringify(record.reasons)
      : String(record.reasons ?? "[]");

    const rawLevel = String(record.riskLevel ?? record.level ?? "low");
    const rawScore = Number(record.riskScore ?? record.score ?? 0);

    const redFlags = Array.isArray(record.redFlags)
      ? JSON.stringify(record.redFlags)
      : String(record.redFlags ?? "[]");
    const triggeredRules = Array.isArray(record.triggeredRules)
      ? JSON.stringify(record.triggeredRules)
      : String(record.triggeredRules ?? "[]");
    const recommendedTests = Array.isArray(record.recommendedTests)
      ? JSON.stringify(record.recommendedTests)
      : String(record.recommendedTests ?? "[]");
    const infectionControlAdvice = Array.isArray(record.infectionControlAdvice)
      ? JSON.stringify(record.infectionControlAdvice)
      : String(record.infectionControlAdvice ?? "[]");

    await executeSql(
      "INSERT INTO screenings (clientId, patientCode, age, sex, coughWeeks, fever, nightSweats, weightLoss, chestPain, fatigue, hemoptysis, sputumProduction, appetiteLoss, shortnessOfBreath, swollenLymphNodes, tbContact, householdTbContact, hivPositive, diabetes, smokingHistory, malnutrition, pregnancy, crowdedExposure, healthcareWorkerExposure, priorTb, failedPriorTreatment, geneXpertAvailable, sputumSmearAvailable, chestXrayAvailable, riskScore, riskLevel, detectionCategory, guidance, reasons, redFlags, triggeredRules, urgency, followUpDays, recommendedTests, infectionControlAdvice, ruleVersion, notes, syncStatus, syncedAt, createdAt, archivedAt, caseStatus, testStatus, followUpAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(clientId) DO UPDATE SET patientCode = excluded.patientCode, age = excluded.age, sex = excluded.sex, coughWeeks = excluded.coughWeeks, fever = excluded.fever, nightSweats = excluded.nightSweats, weightLoss = excluded.weightLoss, chestPain = excluded.chestPain, fatigue = excluded.fatigue, hemoptysis = excluded.hemoptysis, sputumProduction = excluded.sputumProduction, appetiteLoss = excluded.appetiteLoss, shortnessOfBreath = excluded.shortnessOfBreath, swollenLymphNodes = excluded.swollenLymphNodes, tbContact = excluded.tbContact, householdTbContact = excluded.householdTbContact, hivPositive = excluded.hivPositive, diabetes = excluded.diabetes, smokingHistory = excluded.smokingHistory, malnutrition = excluded.malnutrition, pregnancy = excluded.pregnancy, crowdedExposure = excluded.crowdedExposure, healthcareWorkerExposure = excluded.healthcareWorkerExposure, priorTb = excluded.priorTb, failedPriorTreatment = excluded.failedPriorTreatment, geneXpertAvailable = excluded.geneXpertAvailable, sputumSmearAvailable = excluded.sputumSmearAvailable, chestXrayAvailable = excluded.chestXrayAvailable, riskScore = excluded.riskScore, riskLevel = excluded.riskLevel, detectionCategory = excluded.detectionCategory, guidance = excluded.guidance, reasons = excluded.reasons, redFlags = excluded.redFlags, triggeredRules = excluded.triggeredRules, urgency = excluded.urgency, followUpDays = excluded.followUpDays, recommendedTests = excluded.recommendedTests, infectionControlAdvice = excluded.infectionControlAdvice, ruleVersion = excluded.ruleVersion, notes = excluded.notes, syncStatus = 'synced', syncedAt = excluded.syncedAt, createdAt = excluded.createdAt, archivedAt = excluded.archivedAt, caseStatus = excluded.caseStatus, testStatus = excluded.testStatus, followUpAt = excluded.followUpAt, updatedAt = excluded.updatedAt WHERE screenings.syncStatus = 'synced' OR screenings.updatedAt IS NULL OR screenings.updatedAt = '' OR excluded.updatedAt >= screenings.updatedAt",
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
        Number(record.sputumProduction ?? 0) ? 1 : 0,
        Number(record.appetiteLoss ?? 0) ? 1 : 0,
        Number(record.shortnessOfBreath ?? 0) ? 1 : 0,
        Number(record.swollenLymphNodes ?? 0) ? 1 : 0,
        Number(record.tbContact ?? 0) ? 1 : 0,
        Number(record.householdTbContact ?? 0) ? 1 : 0,
        Number(record.hivPositive ?? 0) ? 1 : 0,
        Number(record.diabetes ?? 0) ? 1 : 0,
        Number(record.smokingHistory ?? 0) ? 1 : 0,
        Number(record.malnutrition ?? 0) ? 1 : 0,
        Number(record.pregnancy ?? 0) ? 1 : 0,
        Number(record.crowdedExposure ?? 0) ? 1 : 0,
        Number(record.healthcareWorkerExposure ?? 0) ? 1 : 0,
        Number(record.priorTb ?? 0) ? 1 : 0,
        Number(record.failedPriorTreatment ?? 0) ? 1 : 0,
        Number(record.geneXpertAvailable ?? 0) ? 1 : 0,
        Number(record.sputumSmearAvailable ?? 0) ? 1 : 0,
        Number(record.chestXrayAvailable ?? 0) ? 1 : 0,
        rawScore,
        rawLevel,
        String(
          record.detectionCategory ?? detectionCategoryFromLevel(rawLevel),
        ),
        String(record.guidance ?? ""),
        reasons,
        redFlags,
        triggeredRules,
        String(record.urgency ?? "routine"),
        Number(record.followUpDays ?? 14),
        recommendedTests,
        infectionControlAdvice,
        String(record.ruleVersion ?? TB_RULE_ENGINE_VERSION),
        encryptedNotes,
        "synced",
        String(record.syncedAt ?? new Date().toISOString()),
        String(record.createdAt ?? new Date().toISOString()),
        String(record.archivedAt ?? ""),
        String(record.caseStatus ?? "screened"),
        String(record.testStatus ?? "not_ordered"),
        String(record.followUpAt ?? ""),
        String(
          record.updatedAt ?? record.createdAt ?? new Date().toISOString(),
        ),
      ],
    );
  }
}

export async function getMetaValue(key: string) {
  const result = await executeSql("SELECT value FROM meta WHERE key = ?", [
    key,
  ]);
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

async function mapRecord(
  row: Record<string, unknown>,
): Promise<ScreeningRecord> {
  const reasons = parseStringArray(row.reasons, []);
  const redFlags = parseStringArray(row.redFlags, []);
  const triggeredRules = parseDetectionRules(row.triggeredRules, reasons);
  const recommendedTests = parseStringArray(row.recommendedTests, []);
  const infectionControlAdvice = parseStringArray(
    row.infectionControlAdvice,
    [],
  );

  const patientCode = await decryptField(String(row.patientCode ?? ""));
  const notes = await decryptField(String(row.notes ?? ""));
  const level = String(row.riskLevel ?? "low") as ScreeningRecord["level"];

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
    sputumProduction: Number(row.sputumProduction ?? 0) === 1,
    appetiteLoss: Number(row.appetiteLoss ?? 0) === 1,
    shortnessOfBreath: Number(row.shortnessOfBreath ?? 0) === 1,
    swollenLymphNodes: Number(row.swollenLymphNodes ?? 0) === 1,
    tbContact: Number(row.tbContact ?? 0) === 1,
    householdTbContact: Number(row.householdTbContact ?? 0) === 1,
    hivPositive: Number(row.hivPositive ?? 0) === 1,
    diabetes: Number(row.diabetes ?? 0) === 1,
    smokingHistory: Number(row.smokingHistory ?? 0) === 1,
    malnutrition: Number(row.malnutrition ?? 0) === 1,
    pregnancy: Number(row.pregnancy ?? 0) === 1,
    crowdedExposure: Number(row.crowdedExposure ?? 0) === 1,
    healthcareWorkerExposure: Number(row.healthcareWorkerExposure ?? 0) === 1,
    priorTb: Number(row.priorTb ?? 0) === 1,
    failedPriorTreatment: Number(row.failedPriorTreatment ?? 0) === 1,
    geneXpertAvailable: Number(row.geneXpertAvailable ?? 0) === 1,
    sputumSmearAvailable: Number(row.sputumSmearAvailable ?? 0) === 1,
    chestXrayAvailable: Number(row.chestXrayAvailable ?? 0) === 1,
    score: Number(row.riskScore ?? 0),
    level,
    detectionCategory: parseDetectionCategory(row.detectionCategory, level),
    guidance: String(row.guidance ?? ""),
    reasons,
    redFlags,
    triggeredRules,
    urgency: String(row.urgency ?? "routine") as ScreeningRecord["urgency"],
    followUpDays: Number(row.followUpDays ?? 14),
    recommendedTests,
    infectionControlAdvice,
    ruleVersion: String(row.ruleVersion ?? TB_RULE_ENGINE_VERSION),
    notes,
    syncStatus:
      (String(row.syncStatus ?? "pending") as SyncStatus) ?? "pending",
    syncedAt: row.syncedAt ? String(row.syncedAt) : undefined,
    createdAt: String(row.createdAt ?? ""),
    archivedAt: row.archivedAt ? String(row.archivedAt) : undefined,
    caseStatus: String(
      row.caseStatus ?? "screened",
    ) as ScreeningRecord["caseStatus"],
    testStatus: String(
      row.testStatus ?? "not_ordered",
    ) as ScreeningRecord["testStatus"],
    followUpAt: row.followUpAt ? String(row.followUpAt) : undefined,
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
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

function parseDetectionRules(
  value: unknown,
  reasons: string[],
): DetectionRule[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeDetectionRule(item))
      .filter((item): item is DetectionRule => item !== null);
  }
  if (typeof value === "string" && value) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => normalizeDetectionRule(item))
          .filter((item): item is DetectionRule => item !== null);
      }
    } catch {
      // Fall back to deriving rules from legacy reason text.
    }
  }

  return reasons.map((reason, index) => ({
    id: `legacy-reason-${index + 1}`,
    label: reason,
    description:
      "Derived from a saved screening created before named detection rules were added.",
  }));
}

function normalizeDetectionRule(value: unknown): DetectionRule | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const rule = value as Partial<DetectionRule>;
  const label = String(rule.label ?? "").trim();
  if (!label) {
    return null;
  }
  return {
    id: String(rule.id ?? label.toLowerCase().replace(/\s+/g, "-")),
    label,
    description: String(rule.description ?? ""),
    weight: typeof rule.weight === "number" ? rule.weight : undefined,
  };
}

function parseDetectionCategory(
  value: unknown,
  level: ScreeningRecord["level"],
): DetectionCategory {
  const category = String(value ?? "");
  if (
    category === "low_tb_likelihood" ||
    category === "presumptive_tb" ||
    category === "high_risk_presumptive_tb" ||
    category === "urgent_review"
  ) {
    return category;
  }
  return detectionCategoryFromLevel(level);
}

function detectionCategoryFromLevel(level: string): DetectionCategory {
  if (level === "high") {
    return "high_risk_presumptive_tb";
  }
  if (level === "moderate") {
    return "presumptive_tb";
  }
  return "low_tb_likelihood";
}

function createFollowUpDate(
  followUpDays: number,
  fromIso = new Date().toISOString(),
) {
  const date = new Date(fromIso);
  date.setDate(date.getDate() + followUpDays);
  return date.toISOString();
}

function startOfTodayIso() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

function endOfTodayIso() {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}
