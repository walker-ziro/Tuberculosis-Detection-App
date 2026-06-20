import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { getMetaValue, listAllScreenings } from "./db";
import { ScreeningRecord } from "./types";

function escapeCsv(value: string | number) {
  const text = String(value ?? "");
  if (text.includes(",") || text.includes("\n") || text.includes('"')) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function toCsv(rows: ScreeningRecord[]) {
  const headers = [
    "id",
    "clientId",
    "patientCode",
    "age",
    "sex",
    "coughWeeks",
    "fever",
    "nightSweats",
    "weightLoss",
    "chestPain",
    "fatigue",
    "hemoptysis",
    "sputumProduction",
    "appetiteLoss",
    "shortnessOfBreath",
    "swollenLymphNodes",
    "tbContact",
    "householdTbContact",
    "hivPositive",
    "diabetes",
    "smokingHistory",
    "malnutrition",
    "pregnancy",
    "crowdedExposure",
    "healthcareWorkerExposure",
    "priorTb",
    "failedPriorTreatment",
    "geneXpertAvailable",
    "sputumSmearAvailable",
    "chestXrayAvailable",
    "riskScore",
    "riskLevel",
    "detectionCategory",
    "ruleVersion",
    "guidance",
    "reasons",
    "redFlags",
    "triggeredRules",
    "urgency",
    "followUpDays",
    "recommendedTests",
    "infectionControlAdvice",
    "notes",
    "syncStatus",
    "syncedAt",
    "createdAt",
    "archivedAt",
    "caseStatus",
    "testStatus",
    "followUpAt",
    "updatedAt",
  ];

  const lines = rows.map((row) => {
    return headers
      .map((key) => {
        if (key === "reasons") {
          return escapeCsv((row.reasons ?? []).join(" | "));
        }
        if (key === "redFlags") {
          return escapeCsv((row.redFlags ?? []).join(" | "));
        }
        if (key === "triggeredRules") {
          return escapeCsv(
            (row.triggeredRules ?? [])
              .map(
                (rule) =>
                  `${rule.label}${typeof rule.weight === "number" ? ` (${rule.weight})` : ""}`,
              )
              .join(" | "),
          );
        }
        if (key === "recommendedTests") {
          return escapeCsv((row.recommendedTests ?? []).join(" | "));
        }
        if (key === "infectionControlAdvice") {
          return escapeCsv((row.infectionControlAdvice ?? []).join(" | "));
        }
        return escapeCsv(getCsvValue(row, key));
      })
      .join(",");
  });

  return [headers.join(","), ...lines].join("\n");
}

function getCsvValue(row: ScreeningRecord, key: string) {
  if (key === "riskScore") {
    return row.score;
  }
  if (key === "riskLevel") {
    return row.level;
  }

  const value = row[key as keyof ScreeningRecord];
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  return "";
}

export async function exportScreeningsToCsv() {
  const rows = await listAllScreenings();
  const csv = toCsv(rows);
  const filename = `tb-screenings-${Date.now()}.csv`;
  const uri = `${FileSystem.documentDirectory}${filename}`;

  await FileSystem.writeAsStringAsync(uri, csv, { encoding: "utf8" });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri);
  }

  return uri;
}

export async function exportReferralSummary(record: ScreeningRecord) {
  const summary = await createReferralSummary(record);
  const safeCode = (record.patientCode || record.clientId || "uncoded").replace(
    /[^a-z0-9_-]+/gi,
    "-",
  );
  const filename = `tb-referral-${safeCode}-${Date.now()}.txt`;
  const uri = `${FileSystem.documentDirectory}${filename}`;

  await FileSystem.writeAsStringAsync(uri, summary, { encoding: "utf8" });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri);
  }

  return uri;
}

async function createReferralSummary(record: ScreeningRecord) {
  const facilityName =
    (await getMetaValue("facilityName")) || "Facility not configured";
  const facilityCode = (await getMetaValue("facilityCode")) || "N/A";
  const worker = (await getMetaValue("healthWorkerName")) || "N/A";
  const role = (await getMetaValue("healthWorkerRole")) || "N/A";
  const location =
    [
      await getMetaValue("ward"),
      await getMetaValue("lga"),
      await getMetaValue("state"),
    ]
      .filter(Boolean)
      .join(", ") || "N/A";

  return [
    "TB REFERRAL / CONFIRMATORY TESTING SUMMARY",
    "Decision support only. Confirm diagnosis using approved clinical testing and local TB guidelines.",
    "",
    "FACILITY",
    `Facility: ${facilityName}`,
    `Facility code: ${facilityCode}`,
    `Location: ${location}`,
    `Health worker: ${worker} (${role})`,
    "",
    "PATIENT",
    `Patient code: ${record.patientCode || "N/A"}`,
    `Age/Sex: ${record.age} / ${record.sex}`,
    `Screened: ${record.createdAt}`,
    "",
    "TB DETECTION RESULT",
    `Category: ${record.detectionCategory.replace(/_/g, " ")}`,
    `Risk level: ${record.level}`,
    `Risk score: ${record.score}`,
    `Urgency: ${record.urgency}`,
    `Rule engine: ${record.ruleVersion}`,
    `Follow-up: ${record.followUpAt || "Not set"}`,
    "",
    "RECOMMENDED ACTION",
    record.guidance,
    "",
    "RECOMMENDED CHECKS",
    ...(record.recommendedTests.length
      ? record.recommendedTests.map((item) => `- ${item}`)
      : ["- Clinical review"]),
    "",
    "INFECTION CONTROL ADVICE",
    ...(record.infectionControlAdvice.length
      ? record.infectionControlAdvice.map((item) => `- ${item}`)
      : ["- Routine counselling"]),
    "",
    "TRIGGERED RULES",
    ...record.triggeredRules.map(
      (rule) => `- ${rule.label}: ${rule.description}`,
    ),
    "",
    "SYMPTOM / RISK EVIDENCE",
    ...record.reasons.map((reason) => `- ${reason}`),
    "",
    "RED FLAGS",
    ...(record.redFlags.length
      ? record.redFlags.map((flag) => `- ${flag}`)
      : ["- None recorded"]),
    "",
    "NOTES",
    record.notes || "N/A",
  ].join("\n");
}
