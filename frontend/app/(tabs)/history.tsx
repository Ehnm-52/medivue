import React, { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { format, subDays } from "date-fns";
import { api, formatApiError } from "../../src/api";
import { Colors, Radius, Shadow, Spacing } from "../../src/theme";
import { DoseLog, Pill, prettyTime } from "../../src/data";

export default function History() {
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [pills, setPills] = useState<Pill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const start = format(subDays(new Date(), 29), "yyyy-MM-dd");
      const end = format(new Date(), "yyyy-MM-dd");
      const [logRes, pillRes] = await Promise.all([
        api.get("/doses", { params: { start_date: start, end_date: end } }),
        api.get("/pills"),
      ]);
      setLogs(logRes.data);
      setPills(pillRes.data);
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const stats = useMemo(() => {
    const taken = logs.filter((l) => l.status === "taken").length;
    const skipped = logs.filter((l) => l.status === "skipped").length;
    const total = logs.length;
    const rate = total > 0 ? Math.round((taken / total) * 100) : 0;
    return { taken, skipped, total, rate };
  }, [logs]);

  const pillMap = useMemo(() => Object.fromEntries(pills.map((p) => [p.id, p])), [pills]);

  // Group logs by date
  const grouped = useMemo(() => {
    const map: Record<string, DoseLog[]> = {};
    for (const l of logs) {
      map[l.scheduled_date] = map[l.scheduled_date] || [];
      map[l.scheduled_date].push(l);
    }
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.statsRow}>
          <StatCard label="Adherence" value={`${stats.rate}%`} color={Colors.primary} icon="trending-up" />
          <StatCard label="Taken" value={`${stats.taken}`} color={Colors.success} icon="checkmark-circle" />
          <StatCard label="Skipped" value={`${stats.skipped}`} color={Colors.accent} icon="close-circle" />
        </View>

        <Text style={styles.section}>Last 30 days</Text>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 32 }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : grouped.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="stats-chart-outline" size={42} color={Colors.mutedFg} />
            <Text style={styles.emptyTitle}>No history yet</Text>
            <Text style={styles.emptySub}>Start marking your doses to see adherence.</Text>
          </View>
        ) : (
          grouped.map(([date, items]) => (
            <View key={date} style={styles.day}>
              <Text style={styles.dayLabel}>{format(new Date(date + "T00:00:00"), "EEE, MMM d")}</Text>
              {items.map((log) => {
                const pill = pillMap[log.pill_id];
                const color = log.status === "taken" ? Colors.success : log.status === "skipped" ? Colors.accent : Colors.danger;
                return (
                  <View key={log.id} style={styles.logRow} testID={`history-log-${log.id}`}>
                    <View style={[styles.logDot, { backgroundColor: color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.logName}>{pill?.name || "Medication"}</Text>
                      <Text style={styles.logMeta}>{prettyTime(log.scheduled_time)}</Text>
                    </View>
                    <Text style={[styles.logStatus, { color }]}>{log.status}</Text>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value, color, icon }: { label: string; value: string; color: string; icon: any }) {
  return (
    <View style={[styles.statCard, { borderColor: color + "33" }]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontFamily: "Outfit_700Bold", fontSize: 28, color: Colors.textPrimary, letterSpacing: -0.5 },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: Spacing.lg },
  statCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1, ...Shadow.card },
  statValue: { fontFamily: "Outfit_700Bold", fontSize: 22, color: Colors.textPrimary, marginTop: 6 },
  statLabel: { fontFamily: "Manrope_500Medium", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  section: { fontFamily: "Outfit_700Bold", fontSize: 16, color: Colors.textPrimary, marginBottom: Spacing.sm },
  error: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.danger, marginVertical: 16, textAlign: "center" },
  empty: { alignItems: "center", paddingVertical: Spacing.xxl },
  emptyTitle: { fontFamily: "Outfit_700Bold", fontSize: 20, color: Colors.textPrimary, marginTop: 12 },
  emptySub: { fontFamily: "Manrope_400Regular", fontSize: 14, color: Colors.textSecondary, marginTop: 4 },
  day: { marginBottom: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  dayLabel: { fontFamily: "Outfit_600SemiBold", fontSize: 14, color: Colors.textPrimary, marginBottom: 8 },
  logRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  logDot: { width: 8, height: 8, borderRadius: 4 },
  logName: { fontFamily: "Manrope_600SemiBold", fontSize: 14, color: Colors.textPrimary },
  logMeta: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  logStatus: { fontFamily: "Outfit_600SemiBold", fontSize: 12, textTransform: "capitalize" },
});
