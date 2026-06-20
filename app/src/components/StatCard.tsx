import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";

type StatCardProps = {
  label: string;
  value: number | string;
  tone?: "neutral" | "high" | "moderate" | "low";
};

const toneColors: Record<NonNullable<StatCardProps["tone"]>, string> = {
  neutral: colors.accent,
  high: colors.danger,
  moderate: colors.warning,
  low: colors.success,
};

export default function StatCard({
  label,
  value,
  tone = "neutral",
}: StatCardProps) {
  return (
    <View style={[styles.card, { borderTopColor: toneColors[tone] }]}>
      <Text
        style={[styles.value, { color: toneColors[tone] }]}
        numberOfLines={1}
      >
        {value}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 4,
    alignItems: "center",
    minHeight: 112,
    shadowColor: colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
    justifyContent: "center",
  },
  value: {
    fontSize: 26,
    fontWeight: "900",
    marginBottom: 6,
  },
  label: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
});
