import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { RiskLevel } from "../data/types";
import { colors } from "../theme/colors";
import { formatRiskLabel } from "../utils/format";

type RiskBadgeProps = {
  level: RiskLevel;
  compact?: boolean;
};

const riskStyles: Record<RiskLevel, { backgroundColor: string; color: string }> = {
  high: { backgroundColor: colors.dangerSoft, color: colors.danger },
  moderate: { backgroundColor: colors.warningSoft, color: colors.warning },
  low: { backgroundColor: colors.successSoft, color: colors.success },
};

export default function RiskBadge({ level, compact = false }: RiskBadgeProps) {
  const tone = riskStyles[level];
  return (
    <View style={[styles.badge, { backgroundColor: tone.backgroundColor }, compact && styles.compact]}>
      <Text style={[styles.text, { color: tone.color }, compact && styles.compactText]}>
        {formatRiskLabel(level)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  compact: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  text: {
    fontSize: 13,
    fontWeight: "900",
  },
  compactText: {
    fontSize: 12,
  },
});
