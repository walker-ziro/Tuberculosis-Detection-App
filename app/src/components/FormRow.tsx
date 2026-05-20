import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";

type FormRowProps = {
  label: string;
  helper?: string;
  children: React.ReactNode;
};

export default function FormRow({ label, helper, children }: FormRowProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginBottom: 16,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 8,
  },
  helper: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 6,
  },
});
