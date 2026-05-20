import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import SectionCard from "../components/SectionCard";
import ScreenShell from "../components/ScreenShell";
import { colors } from "../theme/colors";

const highlights = [
  { icon: "wifi-outline", label: "Offline-first", body: "Stores screening records locally in SQLite." },
  { icon: "lock-closed-outline", label: "Private fields", body: "Encrypts patient code and notes on-device." },
  { icon: "cloud-upload-outline", label: "Sync ready", body: "Pushes pending records when a server is configured." },
] as const;

export default function AboutScreen() {
  return (
    <ScreenShell
      title="About"
      subtitle="A focused decision-support tool for early TB screening in primary healthcare settings."
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.highlightGrid}>
          {highlights.map((item) => (
            <View key={item.label} style={styles.highlightCard}>
              <Ionicons name={item.icon} size={22} color={colors.primary} />
              <Text style={styles.highlightTitle}>{item.label}</Text>
              <Text style={styles.highlightText}>{item.body}</Text>
            </View>
          ))}
        </View>

        <SectionCard title="Decision Logic" eyebrow="Model">
          <Text style={styles.body}>
            Risk levels are derived from key TB symptoms including persistent cough, fever, night
            sweats, and weight loss, then adjusted by additional symptoms and risk factors such as TB
            contact, HIV status, and prior TB history.
          </Text>
        </SectionCard>

        <SectionCard title="Clinical Use" eyebrow="Safety">
          <Text style={styles.body}>
            This tool supports triage and documentation. It does not replace confirmatory testing,
            national TB guidelines, or clinician judgment.
          </Text>
        </SectionCard>

        <SectionCard title="Offline Workflow" eyebrow="Operations">
          <Text style={styles.body}>
            Screenings can be captured without internet access. The Reports tab exports CSV files and
            can sync records with a configured server when connectivity is available.
          </Text>
        </SectionCard>
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  highlightGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  highlightCard: {
    flexGrow: 1,
    flexBasis: 180,
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  highlightTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 10,
    marginBottom: 6,
  },
  highlightText: {
    color: colors.muted,
    lineHeight: 20,
  },
  body: {
    color: colors.text,
    lineHeight: 22,
  },
});
