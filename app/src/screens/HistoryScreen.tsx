import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { RootStackParamList } from "../navigation/types";
import { colors } from "../theme/colors";
import { listScreenings } from "../data/db";
import { requestAutoSync } from "../data/sync";
import { RiskLevel, ScreeningRecord } from "../data/types";
import { formatDate, formatRiskLabel } from "../utils/format";
import RiskBadge from "../components/RiskBadge";
import ScreenShell from "../components/ScreenShell";

type RiskFilter = "all" | RiskLevel;

const filters: RiskFilter[] = ["all", "high", "moderate", "low"];

export default function HistoryScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [records, setRecords] = useState<ScreeningRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RiskFilter>("all");

  const loadRecords = useCallback(() => {
    setLoading(true);
    // Load local records immediately so the list is never blocked by sync.
    listScreenings(100)
      .then(setRecords)
      .finally(() => setLoading(false));
    // Sync in the background; refresh the list when it completes.
    requestAutoSync()
      .catch(() => undefined)
      .then(() => listScreenings(100))
      .then(setRecords)
      .catch(() => undefined);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, [loadRecords]),
  );

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return records.filter((record) => {
      const matchesFilter = filter === "all" || record.level === filter;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        record.patientCode.toLowerCase().includes(normalizedQuery) ||
        record.createdAt.toLowerCase().includes(normalizedQuery) ||
        formatRiskLabel(record.level).toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, records]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScreenShell
      title="History"
      subtitle="Review recent screenings, find patients quickly, and reopen a saved result."
    >
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search patient, date, or risk"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            style={styles.searchInput}
          />
        </View>
        <View style={styles.filters}>
          {filters.map((item) => {
            const active = filter === item;
            return (
              <Pressable
                accessibilityRole="button"
                key={item}
                onPress={() => setFilter(item)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {item === "all" ? "All" : formatRiskLabel(item)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {records.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="clipboard-outline" size={36} color={colors.primary} />
          <Text style={styles.emptyTitle}>No screenings yet</Text>
          <Text style={styles.emptyText}>
            Create a new screening to start the offline case list.
          </Text>
        </View>
      ) : filteredRecords.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={36} color={colors.primary} />
          <Text style={styles.emptyTitle}>No matching records</Text>
          <Text style={styles.emptyText}>
            Adjust the search text or risk filter.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredRecords}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}
              onPress={() =>
                navigation.navigate("ScreeningResult", { recordId: item.id })
              }
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleGroup}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.patientCode ? item.patientCode : "Uncoded patient"}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {formatDate(item.createdAt)}
                  </Text>
                </View>
                <RiskBadge level={item.level} compact />
              </View>
              <View style={styles.cardMeta}>
                <MetaItem
                  icon="speedometer-outline"
                  label={`Score ${item.score}`}
                />
                <MetaItem
                  icon="cloud-upload-outline"
                  label={formatSync(item.syncStatus)}
                />
                <MetaItem
                  icon="person-outline"
                  label={`${item.age} yrs, ${item.sex}`}
                />
              </View>
            </Pressable>
          )}
        />
      )}
    </ScreenShell>
  );
}

function MetaItem({
  icon,
  label,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
}) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={15} color={colors.muted} />
      <Text style={styles.metaText}>{label}</Text>
    </View>
  );
}

function formatSync(status: ScreeningRecord["syncStatus"]) {
  if (status === "synced") {
    return "Synced";
  }
  if (status === "failed") {
    return "Sync failed";
  }
  return "Pending sync";
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  toolbar: {
    gap: 12,
    marginBottom: 14,
  },
  searchBox: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 10,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    color: colors.muted,
    fontWeight: "800",
    fontSize: 13,
  },
  filterTextActive: {
    color: "#ffffff",
  },
  list: {
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
    shadowColor: colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ translateY: 1 }],
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  cardTitleGroup: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: colors.text,
  },
  cardSubtitle: {
    marginTop: 5,
    color: colors.muted,
    fontWeight: "600",
  },
  cardMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    backgroundColor: colors.background,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metaText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    padding: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: colors.text,
    marginTop: 12,
    marginBottom: 8,
  },
  emptyText: {
    color: colors.muted,
    textAlign: "center",
    lineHeight: 21,
  },
});
