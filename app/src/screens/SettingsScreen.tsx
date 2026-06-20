import React, { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import ActionButton from "../components/ActionButton";
import FormRow from "../components/FormRow";
import ScreenShell from "../components/ScreenShell";
import SectionCard from "../components/SectionCard";
import { getMetaValue, getPendingCount, setMetaValue } from "../data/db";
import { getApiKey, setApiKey } from "../data/secure";
import { getLastSyncAt, getServerUrl, runSync, setServerUrl } from "../data/sync";
import { colors } from "../theme/colors";
import { formatDateTime } from "../utils/format";

type Draft = {
  facilityName: string;
  facilityCode: string;
  state: string;
  lga: string;
  ward: string;
  healthWorkerName: string;
  healthWorkerRole: string;
  serverUrl: string;
  apiKey: string;
};

const emptyDraft: Draft = {
  facilityName: "",
  facilityCode: "",
  state: "",
  lga: "",
  ward: "",
  healthWorkerName: "",
  healthWorkerRole: "",
  serverUrl: "",
  apiKey: "",
};

export default function SettingsScreen() {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [pending, setPending] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState("");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    const [serverUrl, storedApiKey, pendingCount, syncAt] = await Promise.all([
      getServerUrl(),
      getApiKey(),
      getPendingCount(),
      getLastSyncAt(),
    ]);

    setDraft({
      facilityName: (await getMetaValue("facilityName")) || "",
      facilityCode: (await getMetaValue("facilityCode")) || "",
      state: (await getMetaValue("state")) || "",
      lga: (await getMetaValue("lga")) || "",
      ward: (await getMetaValue("ward")) || "",
      healthWorkerName: (await getMetaValue("healthWorkerName")) || "",
      healthWorkerRole: (await getMetaValue("healthWorkerRole")) || "",
      serverUrl,
      apiKey: storedApiKey || "",
    });
    setPending(pendingCount);
    setLastSyncAt(syncAt || "");
    setApiKeyConfigured(Boolean(storedApiKey));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const update = (key: keyof Draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await Promise.all([
        setMetaValue("facilityName", draft.facilityName.trim()),
        setMetaValue("facilityCode", draft.facilityCode.trim()),
        setMetaValue("state", draft.state.trim()),
        setMetaValue("lga", draft.lga.trim()),
        setMetaValue("ward", draft.ward.trim()),
        setMetaValue("healthWorkerName", draft.healthWorkerName.trim()),
        setMetaValue("healthWorkerRole", draft.healthWorkerRole.trim()),
        setServerUrl(draft.serverUrl.trim()),
        setApiKey(draft.apiKey.trim()),
      ]);
      await load();
      Alert.alert("Settings saved", "Facility and sync settings have been updated.");
    } catch {
      Alert.alert("Save failed", "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      const result = await runSync();
      await load();
      Alert.alert(
        result.ok ? "Sync complete" : "Sync incomplete",
        result.ok
          ? `Pushed ${result.pushed ?? 0}, pulled ${result.pulled ?? 0}.`
          : result.message
      );
    } catch {
      Alert.alert("Sync failed", "Unable to complete sync right now.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScreenShell
      title="Settings"
      subtitle="Configure facility identity, secure sync, and deployment readiness."
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SectionCard title="Facility Profile" eyebrow="Setup">
          <FormRow label="Facility name">
            <TextInput
              value={draft.facilityName}
              onChangeText={(value) => update("facilityName", value)}
              placeholder="Primary Healthcare Centre"
              placeholderTextColor={colors.faint}
              style={styles.input}
            />
          </FormRow>
          <FormRow label="Facility code">
            <TextInput
              value={draft.facilityCode}
              onChangeText={(value) => update("facilityCode", value)}
              placeholder="PHC-001"
              placeholderTextColor={colors.faint}
              autoCapitalize="characters"
              style={styles.input}
            />
          </FormRow>
          <FormRow label="State / LGA / Ward">
            <TextInput
              value={draft.state}
              onChangeText={(value) => update("state", value)}
              placeholder="State"
              placeholderTextColor={colors.faint}
              style={styles.input}
            />
            <TextInput
              value={draft.lga}
              onChangeText={(value) => update("lga", value)}
              placeholder="LGA"
              placeholderTextColor={colors.faint}
              style={[styles.input, styles.stackedInput]}
            />
            <TextInput
              value={draft.ward}
              onChangeText={(value) => update("ward", value)}
              placeholder="Ward"
              placeholderTextColor={colors.faint}
              style={[styles.input, styles.stackedInput]}
            />
          </FormRow>
        </SectionCard>

        <SectionCard title="Health Worker" eyebrow="Account context">
          <FormRow label="Name">
            <TextInput
              value={draft.healthWorkerName}
              onChangeText={(value) => update("healthWorkerName", value)}
              placeholder="Nurse / CHEW name"
              placeholderTextColor={colors.faint}
              style={styles.input}
            />
          </FormRow>
          <FormRow label="Role">
            <TextInput
              value={draft.healthWorkerRole}
              onChangeText={(value) => update("healthWorkerRole", value)}
              placeholder="CHEW, Nurse, Data officer..."
              placeholderTextColor={colors.faint}
              style={styles.input}
            />
          </FormRow>
        </SectionCard>

        <SectionCard title="Secure Sync" eyebrow="Operations">
          <Text style={styles.syncText}>Pending sync records: {pending}</Text>
          <Text style={styles.syncText}>
            Last sync: {lastSyncAt ? formatDateTime(lastSyncAt) : "Not synced yet"}
          </Text>
          <Text style={styles.syncText}>API key: {apiKeyConfigured ? "Configured" : "Not configured"}</Text>
          <FormRow label="Server URL" helper="Use HTTPS for hosted production deployments.">
            <TextInput
              value={draft.serverUrl}
              onChangeText={(value) => update("serverUrl", value)}
              placeholder="https://your-server.example.com"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              keyboardType="url"
              style={styles.input}
            />
          </FormRow>
          <FormRow label="API key" helper="Stored with SecureStore on mobile devices.">
            <TextInput
              value={draft.apiKey}
              onChangeText={(value) => update("apiKey", value)}
              placeholder="Optional sync API key"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              secureTextEntry
              style={styles.input}
            />
          </FormRow>
          <ActionButton
            label={syncing ? "Syncing" : "Run sync now"}
            icon="cloud-upload-outline"
            onPress={handleSync}
            loading={syncing}
            variant="secondary"
          />
        </SectionCard>

        <SectionCard title="Production Readiness" eyebrow="Trust">
          <Text style={styles.note}>Recommended before live deployment:</Text>
          <Text style={styles.bullet}>• Use HTTPS sync and a configured API key.</Text>
          <Text style={styles.bullet}>• Configure facility identity before exporting referrals.</Text>
          <Text style={styles.bullet}>• Use the app as decision support only; confirm with approved clinical testing.</Text>
        </SectionCard>

        <ActionButton
          label={saving ? "Saving" : "Save settings"}
          icon="save-outline"
          onPress={handleSave}
          loading={saving}
        />
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    backgroundColor: colors.card,
    fontSize: 15,
  },
  stackedInput: {
    marginTop: 10,
  },
  syncText: {
    color: colors.text,
    fontWeight: "800",
    marginBottom: 8,
  },
  note: {
    color: colors.text,
    fontWeight: "900",
    marginBottom: 10,
  },
  bullet: {
    color: colors.muted,
    lineHeight: 21,
    marginBottom: 6,
  },
});
