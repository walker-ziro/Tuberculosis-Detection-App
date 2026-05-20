import React, { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";

import { colors } from "../theme/colors";
import { getPendingCount, getScreeningSummary, getScreeningTrends } from "../data/db";
import { ScreeningSummary, ScreeningTrendPoint } from "../data/types";
import StatCard from "../components/StatCard";
import SectionCard from "../components/SectionCard";
import ActionButton from "../components/ActionButton";
import ScreenShell from "../components/ScreenShell";
import { exportScreeningsToCsv } from "../data/reports";
import { getApiKey, setApiKey } from "../data/secure";
import { getLastSyncAt, getServerUrl, runSync, setServerUrl } from "../data/sync";
import { formatDateTime } from "../utils/format";

export default function ReportsScreen() {
  const [summary, setSummary] = useState<ScreeningSummary | null>(null);
  const [trends, setTrends] = useState<ScreeningTrendPoint[]>([]);
  const [exporting, setExporting] = useState(false);
  const [serverUrl, setServerUrlState] = useState("");
  const [apiKey, setApiKeyState] = useState("");
  const [lastSyncAt, setLastSyncAt] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadSummary = useCallback(() => {
    Promise.all([getScreeningSummary(), getScreeningTrends(7)]).then(([nextSummary, nextTrends]) => {
      setSummary(nextSummary);
      setTrends(nextTrends);
    });
  }, []);

  const loadSyncMeta = useCallback(() => {
    Promise.all([getServerUrl(), getApiKey(), getLastSyncAt(), getPendingCount()])
      .then(([url, key, lastSync, pending]) => {
        setServerUrlState(url ?? "");
        setApiKeyState(key ?? "");
        setLastSyncAt(lastSync ?? "");
        setPendingCount(pending ?? 0);
      })
      .catch(() => {
        // Ignore meta loading failures.
      });
  }, []);

  const refresh = useCallback(() => {
    loadSummary();
    loadSyncMeta();
  }, [loadSummary, loadSyncMeta]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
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

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      await setServerUrl(serverUrl);
      await setApiKey(apiKey);
      refresh();
      Alert.alert("Settings saved", "Server configuration updated.");
    } catch {
      Alert.alert("Save failed", "Unable to save server settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      const result = await runSync();
      if (!result.ok) {
        Alert.alert("Sync failed", result.message ?? "Unable to sync.");
        return;
      }
      refresh();
      Alert.alert("Sync complete", `Pushed ${result.pushed} and pulled ${result.pulled}.`);
    } catch {
      Alert.alert("Sync failed", "Unable to sync right now.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScreenShell
      title="Reports"
      subtitle="Track screening volume, export offline data, and sync records with a clinic server."
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.grid}>
          <View style={styles.gridItem}>
            <StatCard label="Total screenings" value={summary?.total ?? 0} tone="neutral" />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="High risk" value={summary?.high ?? 0} tone="high" />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="Moderate risk" value={summary?.moderate ?? 0} tone="moderate" />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="Low risk" value={summary?.low ?? 0} tone="low" />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="High-risk rate" value={`${summary?.highRiskRate ?? 0}%`} tone="high" />
          </View>
          <View style={styles.gridItem}>
            <StatCard label="Last 7 days" value={summary?.lastSevenDays ?? 0} tone="neutral" />
          </View>
        </View>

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
                        backgroundColor: point.high > 0 ? colors.danger : colors.primary,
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

        <SectionCard
          title="Server Sync"
          eyebrow="Connectivity"
          trailing={<SyncStatus pendingCount={pendingCount} lastSyncAt={lastSyncAt} />}
        >
          <Text style={styles.sectionText}>
            Configure a sync endpoint, then push pending offline records when connectivity is available.
          </Text>
          <Text style={styles.inputLabel}>Server URL</Text>
          <TextInput
            value={serverUrl}
            onChangeText={setServerUrlState}
            placeholder="http://192.168.1.14:4000"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Text style={styles.inputLabel}>API key</Text>
          <TextInput
            value={apiKey}
            onChangeText={setApiKeyState}
            placeholder="Optional"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={styles.input}
          />
          <View style={styles.syncButtons}>
            <ActionButton
              label={saving ? "Saving" : "Save"}
              icon="save-outline"
              onPress={handleSaveSettings}
              loading={saving}
              style={styles.syncButton}
            />
            <ActionButton
              label={syncing ? "Syncing" : "Sync now"}
              icon="sync-outline"
              onPress={handleSync}
              loading={syncing}
              variant="secondary"
              style={styles.syncButton}
            />
          </View>
        </SectionCard>
      </ScrollView>
    </ScreenShell>
  );
}

function SyncStatus({ pendingCount, lastSyncAt }: { pendingCount: number; lastSyncAt: string }) {
  return (
    <View style={styles.statusPill}>
      <Ionicons
        name={pendingCount > 0 ? "cloud-upload-outline" : "checkmark-circle-outline"}
        size={15}
        color={pendingCount > 0 ? colors.warning : colors.success}
      />
      <Text style={styles.statusText}>
        {pendingCount > 0
          ? `${pendingCount} pending`
          : lastSyncAt
            ? `Synced ${formatDateTime(lastSyncAt)}`
            : "No pending"}
      </Text>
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
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 15,
    marginBottom: 14,
  },
  inputLabel: {
    color: colors.text,
    fontWeight: "800",
    marginBottom: 8,
  },
  syncButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  syncButton: {
    flexGrow: 1,
    minWidth: 160,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.background,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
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
});
