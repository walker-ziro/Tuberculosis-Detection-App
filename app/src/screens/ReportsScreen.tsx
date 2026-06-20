import React, { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";

import { colors } from "../theme/colors";
import {
  getScreeningSummary,
  getScreeningTrends,
  listDueFollowUps,
} from "../data/db";
import { requestAutoSync } from "../data/sync";
import {
  ScreeningRecord,
  ScreeningSummary,
  ScreeningTrendPoint,
} from "../data/types";
import { evaluateRuleModel } from "../data/evaluation";
import StatCard from "../components/StatCard";
import SectionCard from "../components/SectionCard";
import ActionButton from "../components/ActionButton";
import ScreenShell from "../components/ScreenShell";
import { exportScreeningsToCsv } from "../data/reports";
import { formatDateTime } from "../utils/format";

export default function ReportsScreen() {
  const [summary, setSummary] = useState<ScreeningSummary | null>(null);
  const [trends, setTrends] = useState<ScreeningTrendPoint[]>([]);
  const [dueFollowUps, setDueFollowUps] = useState<ScreeningRecord[]>([]);
  const [exporting, setExporting] = useState(false);

  const loadSummary = useCallback(() => {
    // Load local data immediately — never block reports on sync.
    Promise.all([
      getScreeningSummary(),
      getScreeningTrends(7),
      listDueFollowUps(5),
    ])
      .then(([nextSummary, nextTrends, nextDue]) => {
        setSummary(nextSummary);
        setTrends(nextTrends);
        setDueFollowUps(nextDue);
      })
      .catch(() => undefined);
    // Then refresh once sync completes in the background.
    requestAutoSync()
      .catch(() => undefined)
      .then(() =>
        Promise.all([
          getScreeningSummary(),
          getScreeningTrends(7),
          listDueFollowUps(5),
        ]),
      )
      .then(([nextSummary, nextTrends, nextDue]) => {
        setSummary(nextSummary);
        setTrends(nextTrends);
        setDueFollowUps(nextDue);
      })
      .catch(() => undefined);
  }, []);

  const refresh = useCallback(() => {
    loadSummary();
  }, [loadSummary]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const handleExport = async () => {
    try {
      setExporting(true);
      const uri = await exportScreeningsToCsv();
      Alert.alert("Export complete", `Saved to ${uri}`);
    } catch {
      Alert.alert("Export failed", "Unable to export the CSV file.");
    } finally {
      setExporting(false);
    }
  };

  const evaluation = evaluateRuleModel();

  return (
    <ScreenShell
      title="Reports"
      subtitle="Track screening volume, follow-ups, model metrics, and CSV exports."
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.grid}>
          <View style={styles.gridItem}>
            <StatCard
              label="Total screenings"
              value={summary?.total ?? 0}
              tone="neutral"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="High risk"
              value={summary?.high ?? 0}
              tone="high"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Moderate risk"
              value={summary?.moderate ?? 0}
              tone="moderate"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="Low risk" value={summary?.low ?? 0} tone="low" />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="High-risk rate"
              value={`${summary?.highRiskRate ?? 0}%`}
              tone="high"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Last 7 days"
              value={summary?.lastSevenDays ?? 0}
              tone="neutral"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Due follow-ups"
              value={summary?.dueToday ?? 0}
              tone="moderate"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Confirmed/referrals"
              value={`${summary?.confirmed ?? 0}/${summary?.referred ?? 0}`}
              tone="low"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Referral completion"
              value={`${summary?.referralCompletionRate ?? 0}%`}
              tone="low"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Testing pending"
              value={summary?.testingPending ?? 0}
              tone="moderate"
            />
          </View>
          <View style={styles.gridItem}>
            <StatCard
              label="Overdue"
              value={summary?.overdue ?? 0}
              tone="high"
            />
          </View>
        </View>

        <SectionCard title="Follow-up Queue" eyebrow="Case management">
          {dueFollowUps.length > 0 ? (
            dueFollowUps.map((item) => (
              <View key={item.id} style={styles.followUpRow}>
                <View style={styles.followUpCopy}>
                  <Text style={styles.followUpTitle}>
                    {item.patientCode || "Uncoded patient"}
                  </Text>
                  <Text style={styles.followUpText}>
                    {item.level.toUpperCase()} risk ·{" "}
                    {item.caseStatus.replace("_", " ")} · due{" "}
                    {item.followUpAt
                      ? formatDateTime(item.followUpAt)
                      : "today"}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward-outline"
                  size={18}
                  color={colors.muted}
                />
              </View>
            ))
          ) : (
            <Text style={styles.sectionText}>No follow-ups are due today.</Text>
          )}
        </SectionCard>

        <SectionCard title="7-Day Trend" eyebrow="Activity">
          <View style={styles.trendChart}>
            {trends.map((point) => (
              <View key={point.date} style={styles.trendColumn}>
                <View style={styles.trendTrack}>
                  <View
                    style={[
                      styles.trendBar,
                      {
                        height: `${Math.max(8, Math.min(100, point.total * 18))}%`,
                        backgroundColor:
                          point.high > 0 ? colors.danger : colors.primary,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.trendValue}>{point.total}</Text>
                <Text style={styles.trendLabel}>{point.date.slice(5)}</Text>
              </View>
            ))}
          </View>
        </SectionCard>

        <SectionCard title="Model Evaluation" eyebrow="Research metrics">
          <View style={styles.metricGrid}>
            <Metric label="Accuracy" value={`${evaluation.accuracy}%`} />
            <Metric label="Sensitivity" value={`${evaluation.sensitivity}%`} />
            <Metric label="Specificity" value={`${evaluation.specificity}%`} />
            <Metric label="PPV" value={`${evaluation.ppv}%`} />
            <Metric label="NPV" value={`${evaluation.npv}%`} />
            <Metric label="F1 score" value={`${evaluation.f1Score}%`} />
            <Metric
              label="Balanced accuracy"
              value={`${evaluation.balancedAccuracy}%`}
            />
            <Metric
              label="Validation cases"
              value={String(evaluation.totalCases)}
            />
          </View>
          <View style={styles.confusionGrid}>
            <Metric
              label="True positive"
              value={String(evaluation.truePositive)}
            />
            <Metric
              label="False positive"
              value={String(evaluation.falsePositive)}
            />
            <Metric
              label="False negative"
              value={String(evaluation.falseNegative)}
            />
            <Metric
              label="True negative"
              value={String(evaluation.trueNegative)}
            />
          </View>
          <Text style={styles.sectionText}>
            Dataset: {evaluation.datasetName}. Evaluated{" "}
            {evaluation.evaluatedAt} using {evaluation.ruleVersion}. Sensitivity
            supports early detection by measuring how often actionable
            presumptive TB cases are flagged.
          </Text>
        </SectionCard>

        <SectionCard title="Offline Export" eyebrow="CSV">
          <Text style={styles.sectionText}>
            Export all stored screenings as a CSV file for reporting or backup.
          </Text>
          <ActionButton
            label={exporting ? "Exporting" : "Export CSV"}
            icon="download-outline"
            onPress={handleExport}
            loading={exporting}
          />
        </SectionCard>
      </ScrollView>
    </ScreenShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  gridItem: {
    flexGrow: 1,
    flexBasis: 150,
  },
  sectionText: {
    color: colors.muted,
    lineHeight: 21,
    marginBottom: 16,
  },
  followUpRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
  },
  followUpCopy: {
    flex: 1,
  },
  followUpTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 4,
  },
  followUpText: {
    color: colors.muted,
    lineHeight: 19,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  trendChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 150,
  },
  trendColumn: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  trendTrack: {
    height: 94,
    width: "100%",
    maxWidth: 34,
    borderRadius: 8,
    backgroundColor: colors.background,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  trendBar: {
    width: "100%",
    borderRadius: 8,
  },
  trendValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "900",
  },
  trendLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  confusionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: 130,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  metricValue: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 4,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
  },
});
