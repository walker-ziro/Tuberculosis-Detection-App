import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { listAllScreenings } from "./db";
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
    "tbContact",
    "hivPositive",
    "priorTb",
    "riskScore",
    "riskLevel",
    "detectionCategory",
    "guidance",
    "reasons",
    "redFlags",
    "triggeredRules",
    "urgency",
    "followUpDays",
    "recommendedTests",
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
          const reasons = row.reasons ?? [];
          return escapeCsv(Array.isArray(reasons) ? reasons.join(" | ") : reasons);
        }
        if (key === "redFlags") {
          return escapeCsv((row.redFlags ?? []).join(" | "));
        }
        if (key === "triggeredRules") {
          return escapeCsv((row.triggeredRules ?? []).map((rule) => rule.label).join(" | "));
        }
        if (key === "recommendedTests") {
          return escapeCsv((row.recommendedTests ?? []).join(" | "));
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
