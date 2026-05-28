import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ActionButton from "../components/ActionButton";
import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

const capabilities = [
  {
    icon: "pulse-outline",
    title: "Clinical triage",
    body: "Scores symptoms, red flags, urgency, and suggested next checks.",
  },
  {
    icon: "cloud-offline-outline",
    title: "Offline ready",
    body: "Captures encrypted records locally, then syncs when a server is available.",
  },
  {
    icon: "analytics-outline",
    title: "Program insight",
    body: "Tracks high-risk volume, weekly trends, CSV exports, and pending sync.",
  },
] as const;

export default function WelcomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top + 18, 28) }]}
      >
        <View style={styles.brandRow}>
          <View style={styles.logoMark}>
            <Ionicons name="medical-outline" size={28} color="#ffffff" />
          </View>
          <View>
            <Text style={styles.brand}>Offline TB DSS</Text>
            <Text style={styles.brandSub}>Primary care decision support</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>Tuberculosis screening</Text>
          <Text style={styles.title}>Fast, offline TB risk assessment for field clinics.</Text>
          <Text style={styles.subtitle}>
            Capture symptoms, flag urgent cases, preserve records securely, and prepare clean reports
            without waiting for connectivity.
          </Text>
        </View>

        <View style={styles.capabilityGrid}>
          {capabilities.map((item) => (
            <View key={item.title} style={styles.capabilityCard}>
              <View style={styles.iconCircle}>
                <Ionicons name={item.icon} size={22} color={colors.primary} />
              </View>
              <Text style={styles.capabilityTitle}>{item.title}</Text>
              <Text style={styles.capabilityBody}>{item.body}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <ActionButton
            label="Start screening"
            icon="clipboard-outline"
            onPress={() => navigation.replace("Tabs", { screen: "Screening" })}
          />
          <ActionButton
            label="Open dashboard"
            icon="bar-chart-outline"
            variant="secondary"
            onPress={() => navigation.replace("Tabs", { screen: "Reports" })}
          />
        </View>

        <View style={styles.footerNote}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          <Text style={styles.footerText}>
            Decision support only. Confirm diagnosis using approved clinical testing and local TB
            guidelines.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: "100%",
    maxWidth: 980,
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingBottom: 28,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 34,
  },
  logoMark: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
  },
  brandSub: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  hero: {
    marginBottom: 24,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    marginBottom: 10,
  },
  title: {
    color: colors.text,
    fontSize: 38,
    lineHeight: 44,
    fontWeight: "900",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 14,
  },
  capabilityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  capabilityCard: {
    flexGrow: 1,
    flexBasis: 190,
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  capabilityTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 6,
  },
  capabilityBody: {
    color: colors.muted,
    lineHeight: 20,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    padding: 14,
    marginTop: 18,
  },
  footerText: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
  },
});
