import React from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { colors } from "../theme/colors";

type ToggleFieldProps = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

export default function ToggleField({
  label,
  value,
  onChange,
}: ToggleFieldProps) {
  return (
    <View style={[styles.row, value && styles.rowActive]}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={value ? "#ffffff" : "#f4f4f5"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  rowActive: {
    borderColor: colors.primarySoft,
    backgroundColor: colors.primarySoft,
  },
  label: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
});
