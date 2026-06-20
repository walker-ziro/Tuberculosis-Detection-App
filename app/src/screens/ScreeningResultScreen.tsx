import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";
import {
  archiveScreening,
  getScreeningById,
  updateCaseWorkflow,
} from "../data/db";
import { CaseStatus, ScreeningRecord, TestStatus } from "../data/types";
import { requestAutoSync } from "../data/sync";
import SectionCard from "../components/SectionCard";
import RiskBadge from "../components/RiskBadge";
import ActionButton from "../components/ActionButton";
import { exportReferralSummary } from "../data/reports";
import { formatDateTime } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "ScreeningResult">;

export default function ScreeningResultScreen({ navigation, route }: Props) {
  const [record, setRecord] = useState<ScreeningRecord | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [sharingReferral, setSharingReferral] = useState(false);

  useEffect(() => {
    getScreeningById(route.params.recordId).then(setRecord);
  }, [route.params.recordId]);

  const syncAndRefreshRecord = useCallback(async () => {
    await requestAutoSync().catch(() => undefined);
    const nextRecord = await getScreeningById(route.params.recordId);
    setRecord(nextRecord);
  }, [route.params.recordId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      requestAutoSync()
        .catch(() => undefined)
        .then(() => getScreeningById(route.params.recordId))
        .then((nextRecord) => {
          if (active) {
            setRecord(nextRecord);
          }
        });
      return () => {
        active = false;
      };
    }, [route.params.recordId]),
  );

  useEffect(() => {
    const timer = setInterval(syncAndRefreshRecord, 10000);
    return () => clearInterval(timer);
  }, [syncAndRefreshRecord]);

  const refreshRecord = async () => {
    const nextRecord = await getScreeningById(route.params.recordId);
    setRecord(nextRecord);
  };

  const handleWorkflowUpdate = async (
    caseStatus: CaseStatus,
    testStatus: TestStatus,
  ) => {
    if (!record) {
      return;
    }
    await updateCaseWorkflow(
      route.params.recordId,
      caseStatus,
      testStatus,
      record.followUpAt,
    );
    requestAutoSync();
    await refreshRecord();
  };

  const handleConfirmArchive = async () => {
    await archiveScreening(route.params.recordId);
    requestAutoSync();
    navigation.goBack();
  };

  const handleShareReferral = async () => {
    if (!record) {
      return;
    }
    try {
      setSharingReferral(true);
      const uri = await exportReferralSummary(record);
      Alert.alert("Referral summary ready", `Saved to ${uri}`);
    } catch {
      Alert.alert("Export failed", "Unable to create the referral summary.");
    } finally {
      setSharingReferral(false);
    }
  };

  if (!record) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Loading screening...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.eyebrow}>TB detection result</Text>
          <Text style={styles.title}>
            {formatDetectionCategory(record.detectionCategory)}
          </Text>
          <Text style={styles.subtitle}>
            Screened {formatDateTime(record.createdAt)}
          </Text>
          <Text style={styles.modelText}>
            {record.ruleVersion} · Score {record.score}
          </Text>
        </View>
        <RiskBadge level={record.level} />
      </View>

      <SectionCard title="Guidance" eyebrow="Next step">
        <Text style={styles.bodyText}>{record.guidance}</Text>
        <View style={styles.urgencyPill}>
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.urgencyText}>
            {formatUrgency(record.urgency, record.followUpDays)}
          </Text>
        </View>
        <View style={styles.actionsInline}>
          <ActionButton
            label={
              sharingReferral ? "Preparing summary" : "Share referral summary"
            }
            icon="share-outline"
            onPress={handleShareReferral}
            loading={sharingReferral}
            variant="secondary"
            style={styles.inlineButton}
          />
        </View>
      </SectionCard>

      <SectionCard title="Detection Logic" eyebrow="Triggered rules">
        <Text style={styles.bodyText}>
          {getDetectionSummary(record.detectionCategory)}
        </Text>
        <View style={styles.ruleList}>
          {record.triggeredRules.map((rule) => (
            <View key={rule.id} style={styles.ruleItem}>
              <View style={styles.ruleIcon}>
                <Ionicons
                  name="git-branch-outline"
                  size={16}
                  color={colors.primary}
                />
              </View>
              <View style={styles.ruleCopy}>
                <Text style={styles.ruleTitle}>
                  {rule.label}
                  {typeof rule.weight === "number"
                    ? ` · ${rule.weight >= 0 ? "+" : ""}${rule.weight}`
                    : ""}
                </Text>
                <Text style={styles.ruleText}>{rule.description}</Text>
              </View>
            </View>
          ))}
        </View>
      </SectionCard>

      <SectionCard title="Case Workflow" eyebrow="Follow-up">
        <View style={styles.workflowGrid}>
          <SummaryItem
            label="Case status"
            value={formatStatus(record.caseStatus)}
          />
          <SummaryItem
            label="Test status"
            value={formatStatus(record.testStatus)}
          />
          <SummaryItem
            label="Follow-up"
            value={
              record.followUpAt ? formatDateTime(record.followUpAt) : "Not set"
            }
          />
        </View>
        <View style={styles.workflowActions}>
          <ActionButton
            label="Refer"
            icon="send-outline"
            onPress={() => handleWorkflowUpdate("referred", "ordered")}
            variant={record.caseStatus === "referred" ? "primary" : "secondary"}
            style={styles.workflowButton}
          />
          <ActionButton
            label="Testing"
            icon="flask-outline"
            onPress={() => handleWorkflowUpdate("testing", "pending_result")}
            variant={record.caseStatus === "testing" ? "primary" : "secondary"}
            style={styles.workflowButton}
          />
          <ActionButton
            label="Confirm TB"
            icon="checkmark-circle-outline"
            onPress={() => handleWorkflowUpdate("confirmed", "positive")}
            variant={
              record.caseStatus === "confirmed" ? "primary" : "secondary"
            }
            style={styles.workflowButton}
          />
          <ActionButton
            label="Start treatment"
            icon="medkit-outline"
            onPress={() =>
              handleWorkflowUpdate("treatment_started", "positive")
            }
            variant={
              record.caseStatus === "treatment_started"
                ? "primary"
                : "secondary"
            }
            style={styles.workflowButton}
          />
          <ActionButton
            label="Close"
            icon="folder-outline"
            onPress={() =>
              handleWorkflowUpdate(
                "closed",
                closedTestStatus(record.testStatus),
              )
            }
            variant="secondary"
            style={styles.workflowButton}
          />
        </View>
      </SectionCard>

      {record.redFlags.length > 0 ? (
        <SectionCard title="Red Flags" eyebrow="Urgent signals">
          {record.redFlags.map((flag) => (
            <View key={flag} style={styles.redFlagRow}>
              <Ionicons
                name="warning-outline"
                size={18}
                color={colors.danger}
              />
              <Text style={styles.redFlagText}>{flag}</Text>
            </View>
          ))}
        </SectionCard>
      ) : null}

      {record.recommendedTests.length > 0 ? (
        <SectionCard title="Recommended Checks" eyebrow="Clinical response">
          {record.recommendedTests.map((test) => (
            <View key={test} style={styles.reasonRow}>
              <Ionicons
                name="medkit-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.reasonText}>{test}</Text>
            </View>
          ))}
        </SectionCard>
      ) : null}

      {record.infectionControlAdvice.length > 0 ? (
        <SectionCard title="Infection Control" eyebrow="Safety advice">
          {record.infectionControlAdvice.map((advice) => (
            <View key={advice} style={styles.reasonRow}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.reasonText}>{advice}</Text>
            </View>
          ))}
        </SectionCard>
      ) : null}

      <SectionCard title="Reasons" eyebrow="Signals">
        {record.reasons && record.reasons.length > 0 ? (
          record.reasons.map((reason) => (
            <View key={reason} style={styles.reasonRow}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.primary}
              />
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.bodyText}>No symptoms selected.</Text>
        )}
      </SectionCard>

      <SectionCard title="Patient Summary" eyebrow="Record">
        <View style={styles.summaryGrid}>
          <SummaryItem
            label="Patient code"
            value={record.patientCode || "N/A"}
          />
          <SummaryItem label="Age" value={`${record.age}`} />
          <SummaryItem label="Sex" value={record.sex} />
          <SummaryItem label="Cough" value={`${record.coughWeeks} weeks`} />
          <SummaryItem label="Fever" value={yesNo(record.fever)} />
          <SummaryItem label="Night sweats" value={yesNo(record.nightSweats)} />
          <SummaryItem label="Weight loss" value={yesNo(record.weightLoss)} />
          <SummaryItem label="Chest pain" value={yesNo(record.chestPain)} />
          <SummaryItem label="Fatigue" value={yesNo(record.fatigue)} />
          <SummaryItem label="Hemoptysis" value={yesNo(record.hemoptysis)} />
          <SummaryItem label="Sputum" value={yesNo(record.sputumProduction)} />
          <SummaryItem
            label="Appetite loss"
            value={yesNo(record.appetiteLoss)}
          />
          <SummaryItem
            label="Shortness of breath"
            value={yesNo(record.shortnessOfBreath)}
          />
          <SummaryItem
            label="Swollen lymph nodes"
            value={yesNo(record.swollenLymphNodes)}
          />
          <SummaryItem label="TB contact" value={yesNo(record.tbContact)} />
          <SummaryItem
            label="Household contact"
            value={yesNo(record.householdTbContact)}
          />
          <SummaryItem label="HIV positive" value={yesNo(record.hivPositive)} />
          <SummaryItem label="Diabetes" value={yesNo(record.diabetes)} />
          <SummaryItem label="Smoking" value={yesNo(record.smokingHistory)} />
          <SummaryItem
            label="Malnutrition"
            value={yesNo(record.malnutrition)}
          />
          <SummaryItem label="Pregnancy" value={yesNo(record.pregnancy)} />
          <SummaryItem
            label="Crowded exposure"
            value={yesNo(record.crowdedExposure)}
          />
          <SummaryItem
            label="Health worker exposure"
            value={yesNo(record.healthcareWorkerExposure)}
          />
          <SummaryItem label="Prior TB" value={yesNo(record.priorTb)} />
          <SummaryItem
            label="Failed prior treatment"
            value={yesNo(record.failedPriorTreatment)}
          />
          <SummaryItem
            label="GeneXpert"
            value={yesNo(record.geneXpertAvailable)}
          />
          <SummaryItem
            label="Sputum smear"
            value={yesNo(record.sputumSmearAvailable)}
          />
          <SummaryItem
            label="Chest X-ray"
            value={yesNo(record.chestXrayAvailable)}
          />
          <SummaryItem label="Sync" value={record.syncStatus} />
        </View>
        {record.notes ? (
          <View style={styles.notesBox}>
            <Text style={styles.notesLabel}>Notes</Text>
            <Text style={styles.bodyText}>{record.notes}</Text>
          </View>
        ) : null}
      </SectionCard>

      <View style={styles.actions}>
        <ActionButton
          label="Edit"
          icon="create-outline"
          onPress={() =>
            navigation.navigate("EditScreening", {
              recordId: route.params.recordId,
            })
          }
          variant="secondary"
        />
        <ActionButton
          label="Done"
          icon="checkmark-outline"
          onPress={() => navigation.goBack()}
        />
        <ActionButton
          label="Archive"
          icon="archive-outline"
          onPress={() => setConfirmArchive(true)}
          variant="danger"
        />
      </View>

      {confirmArchive ? (
        <SectionCard title="Archive this screening?" eyebrow="Confirm">
          <Text style={styles.bodyText}>
            This removes the record from active history and reports, but keeps
            it stored locally.
          </Text>
          <View style={styles.confirmActions}>
            <ActionButton
              label="Cancel"
              icon="close-outline"
              onPress={() => setConfirmArchive(false)}
              variant="secondary"
              style={styles.confirmButton}
            />
            <ActionButton
              label="Confirm archive"
              icon="archive-outline"
              onPress={handleConfirmArchive}
              variant="danger"
              style={styles.confirmButton}
            />
          </View>
        </SectionCard>
      ) : null}
    </ScrollView>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function yesNo(value: boolean) {
  return value ? "Yes" : "No";
}

function formatUrgency(
  urgency: ScreeningRecord["urgency"],
  followUpDays: number,
) {
  if (urgency === "urgent") {
    return "Review today";
  }
  if (urgency === "soon") {
    return `Follow up within ${followUpDays} days`;
  }
  return `Routine follow-up within ${followUpDays} days if symptoms persist`;
}

function formatStatus(value: string) {
  if (value === "closed") {
    return "completed";
  }
  return value.replace(/_/g, " ");
}

function closedTestStatus(status: TestStatus): TestStatus {
  if (status === "positive" || status === "negative") {
    return status;
  }
  return "negative";
}

function formatDetectionCategory(
  category: ScreeningRecord["detectionCategory"],
) {
  if (category === "urgent_review") {
    return "Urgent TB Review";
  }
  if (category === "high_risk_presumptive_tb") {
    return "High-Risk Presumptive TB";
  }
  if (category === "presumptive_tb") {
    return "Presumptive TB";
  }
  return "Low TB Likelihood";
}

function getDetectionSummary(category: ScreeningRecord["detectionCategory"]) {
  if (category === "urgent_review") {
    return "The app detected a red-flag TB-compatible presentation that needs same-day clinical review and confirmatory testing.";
  }
  if (category === "high_risk_presumptive_tb") {
    return "The app detected a high-risk symptom pattern consistent with presumptive TB and recommends urgent referral or testing.";
  }
  if (category === "presumptive_tb") {
    return "The app detected TB-compatible symptoms or risk factors that should be followed up with confirmatory testing where available.";
  }
  return "The app did not detect enough TB-compatible symptoms or risk factors for immediate referral, but symptoms should be monitored.";
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: "100%",
    maxWidth: 980,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.muted,
    marginTop: 10,
  },
  hero: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 16,
  },
  heroCopy: {
    flex: 1,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  title: {
    fontSize: 32,
    fontWeight: "900",
    color: colors.text,
  },
  subtitle: {
    color: colors.muted,
    marginTop: 6,
    fontWeight: "600",
  },
  modelText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 8,
  },
  bodyText: {
    color: colors.text,
    lineHeight: 22,
  },
  ruleList: {
    gap: 10,
    marginTop: 14,
  },
  ruleItem: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  ruleIcon: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  ruleCopy: {
    flex: 1,
  },
  ruleTitle: {
    color: colors.text,
    fontWeight: "900",
    marginBottom: 4,
  },
  ruleText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 7,
  },
  reasonText: {
    flex: 1,
    color: colors.text,
    fontWeight: "700",
  },
  redFlagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 7,
  },
  redFlagText: {
    flex: 1,
    color: colors.danger,
    fontWeight: "800",
    lineHeight: 20,
  },
  urgencyPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 14,
  },
  urgencyText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "900",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  workflowGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  workflowActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  workflowButton: {
    flexGrow: 1,
    minWidth: 145,
  },
  summaryItem: {
    flexGrow: 1,
    flexBasis: 132,
    borderRadius: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    textTransform: "capitalize",
  },
  notesBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
    marginTop: 14,
  },
  notesLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  actionsInline: {
    marginTop: 14,
  },
  inlineButton: {
    alignSelf: "stretch",
  },
  actions: {
    gap: 10,
    marginTop: 4,
    marginBottom: 24,
  },
  confirmActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },
  confirmButton: {
    flexGrow: 1,
    minWidth: 160,
  },
});
