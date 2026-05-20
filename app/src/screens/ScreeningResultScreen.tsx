import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";
import { archiveScreening, getScreeningById } from "../data/db";
import { ScreeningRecord } from "../data/types";
import SectionCard from "../components/SectionCard";
import RiskBadge from "../components/RiskBadge";
import ActionButton from "../components/ActionButton";
import { formatDateTime } from "../utils/format";

type Props = NativeStackScreenProps<RootStackParamList, "ScreeningResult">;

export default function ScreeningResultScreen({ navigation, route }: Props) {
  const [record, setRecord] = useState<ScreeningRecord | null>(null);

  useEffect(() => {
    getScreeningById(route.params.recordId).then(setRecord);
  }, [route.params.recordId]);

  const handleArchive = () => {
    Alert.alert(
      "Archive screening?",
      "This removes the record from active history and reports, but keeps it stored locally.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            await archiveScreening(route.params.recordId);
            navigation.goBack();
          },
        },
      ]
    );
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
          <Text style={styles.eyebrow}>Decision support result</Text>
          <Text style={styles.title}>Score {record.score}</Text>
          <Text style={styles.subtitle}>Screened {formatDateTime(record.createdAt)}</Text>
        </View>
        <RiskBadge level={record.level} />
      </View>

      <SectionCard title="Guidance" eyebrow="Next step">
        <Text style={styles.bodyText}>{record.guidance}</Text>
        <View style={styles.urgencyPill}>
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.urgencyText}>{formatUrgency(record.urgency, record.followUpDays)}</Text>
        </View>
      </SectionCard>

      {record.redFlags.length > 0 ? (
        <SectionCard title="Red Flags" eyebrow="Urgent signals">
          {record.redFlags.map((flag) => (
            <View key={flag} style={styles.redFlagRow}>
              <Ionicons name="warning-outline" size={18} color={colors.danger} />
              <Text style={styles.redFlagText}>{flag}</Text>
            </View>
          ))}
        </SectionCard>
      ) : null}

      {record.recommendedTests.length > 0 ? (
        <SectionCard title="Recommended Checks" eyebrow="Clinical response">
          {record.recommendedTests.map((test) => (
            <View key={test} style={styles.reasonRow}>
              <Ionicons name="medkit-outline" size={18} color={colors.primary} />
              <Text style={styles.reasonText}>{test}</Text>
            </View>
          ))}
        </SectionCard>
      ) : null}

      <SectionCard title="Reasons" eyebrow="Signals">
        {record.reasons && record.reasons.length > 0 ? (
          record.reasons.map((reason) => (
            <View key={reason} style={styles.reasonRow}>
              <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.bodyText}>No symptoms selected.</Text>
        )}
      </SectionCard>

      <SectionCard title="Patient Summary" eyebrow="Record">
        <View style={styles.summaryGrid}>
          <SummaryItem label="Patient code" value={record.patientCode || "N/A"} />
          <SummaryItem label="Age" value={`${record.age}`} />
          <SummaryItem label="Sex" value={record.sex} />
          <SummaryItem label="Cough" value={`${record.coughWeeks} weeks`} />
          <SummaryItem label="Fever" value={yesNo(record.fever)} />
          <SummaryItem label="Night sweats" value={yesNo(record.nightSweats)} />
          <SummaryItem label="Weight loss" value={yesNo(record.weightLoss)} />
          <SummaryItem label="Chest pain" value={yesNo(record.chestPain)} />
          <SummaryItem label="Fatigue" value={yesNo(record.fatigue)} />
          <SummaryItem label="Hemoptysis" value={yesNo(record.hemoptysis)} />
          <SummaryItem label="TB contact" value={yesNo(record.tbContact)} />
          <SummaryItem label="HIV positive" value={yesNo(record.hivPositive)} />
          <SummaryItem label="Prior TB" value={yesNo(record.priorTb)} />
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
          onPress={() => navigation.navigate("EditScreening", { recordId: route.params.recordId })}
          variant="secondary"
        />
        <ActionButton label="Done" icon="checkmark-outline" onPress={() => navigation.goBack()} />
        <ActionButton
          label="Archive"
          icon="archive-outline"
          onPress={handleArchive}
          variant="danger"
        />
      </View>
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

function formatUrgency(urgency: ScreeningRecord["urgency"], followUpDays: number) {
  if (urgency === "urgent") {
    return "Review today";
  }
  if (urgency === "soon") {
    return `Follow up within ${followUpDays} days`;
  }
  return `Routine follow-up within ${followUpDays} days if symptoms persist`;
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
  bodyText: {
    color: colors.text,
    lineHeight: 22,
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
  actions: {
    gap: 10,
    marginTop: 2,
    marginBottom: 8,
  },
});
