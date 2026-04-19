import React, { useCallback, useMemo, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { api, formatApiError } from "../../src/api";
import { useAuth } from "../../src/AuthContext";
import { Colors, Radius, Shadow, Spacing } from "../../src/theme";
import { buildTodaySchedule, prettyTime, Pill, DoseLog, Profile, ScheduleSlot, todayYMD } from "../../src/data";

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [pills, setPills] = useState<Pill[]>([]);
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [pRes] = await Promise.all([api.get("/profiles")]);
      const profs: Profile[] = pRes.data;
      setProfiles(profs);
      const current = activeProfileId && profs.find((p) => p.id === activeProfileId)
        ? activeProfileId
        : profs[0]?.id ?? null;
      setActiveProfileId(current);
      if (!current) {
        setPills([]);
        setLogs([]);
        return;
      }
      const [pillRes, logRes] = await Promise.all([
        api.get("/pills", { params: { profile_id: current } }),
        api.get("/doses", { params: { profile_id: current, start_date: todayYMD(), end_date: todayYMD() } }),
      ]);
      setPills(pillRes.data);
      setLogs(logRes.data);
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeProfileId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const schedule = useMemo(() => buildTodaySchedule(pills, logs), [pills, logs]);
  const taken = schedule.filter((s) => s.status === "taken").length;
  const total = schedule.length;
  const lowStock = pills.filter((p) => p.stock <= p.low_stock_threshold);

  const markDose = async (slot: ScheduleSlot, status: "taken" | "skipped") => {
    if (!activeProfileId) return;
    try {
      await api.post("/doses", {
        pill_id: slot.pill.id,
        profile_id: activeProfileId,
        scheduled_time: slot.time,
        scheduled_date: todayYMD(),
        status,
      });
      await load();
    } catch (e: any) {
      setError(formatApiError(e));
    }
  };

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.primary} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{format(new Date(), "EEEE, MMM d")}</Text>
            <Text style={styles.title}>Hi, {user?.name?.split(" ")[0] || "there"}</Text>
          </View>
          <TouchableOpacity
            testID="home-profile-switcher"
            style={styles.avatar}
            onPress={() => router.push("/(tabs)/profile")}
          >
            {activeProfile?.avatar_url ? (
              <Image source={{ uri: activeProfile.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} />
            ) : (
              <Text style={styles.avatarText}>{(activeProfile?.name || "U").slice(0, 1).toUpperCase()}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Profile chips */}
        {profiles.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {profiles.map((p) => {
              const active = p.id === activeProfileId;
              return (
                <TouchableOpacity
                  key={p.id}
                  testID={`home-profile-chip-${p.id}`}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setActiveProfileId(p.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{p.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Progress */}
        <View style={styles.progressCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.progressLabel}>Today's progress</Text>
            <Text style={styles.progressValue}>{taken} of {total} doses</Text>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: total === 0 ? "0%" : `${(taken / total) * 100}%` }]} />
            </View>
          </View>
          <View style={styles.progressBadge}>
            <Text style={styles.progressBadgeText}>{total === 0 ? "—" : `${Math.round((taken / Math.max(total, 1)) * 100)}%`}</Text>
          </View>
        </View>

        {lowStock.length > 0 && (
          <View style={styles.lowStockCard} testID="home-lowstock-banner">
            <Ionicons name="warning" size={18} color={Colors.danger} />
            <Text style={styles.lowStockText}>
              {lowStock.length === 1
                ? `${lowStock[0].name} is running low — refill soon.`
                : `${lowStock.length} medications running low.`}
            </Text>
          </View>
        )}

        {/* Schedule */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Schedule</Text>
          <TouchableOpacity testID="home-add-pill-btn" onPress={() => router.push("/add-pill")}>
            <Text style={styles.sectionAction}>+ Add pill</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 32 }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : schedule.length === 0 ? (
          <EmptyState onAdd={() => router.push("/add-pill")} />
        ) : (
          schedule.map((slot, idx) => (
            <DoseCard key={`${slot.pill.id}-${slot.time}-${idx}`} slot={slot} onTake={() => markDose(slot, "taken")} onSkip={() => markDose(slot, "skipped")} onOpen={() => router.push(`/pill/${slot.pill.id}`)} />
          ))
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function DoseCard({ slot, onTake, onSkip, onOpen }: { slot: ScheduleSlot; onTake: () => void; onSkip: () => void; onOpen: () => void }) {
  const taken = slot.status === "taken";
  const skipped = slot.status === "skipped";
  return (
    <TouchableOpacity
      testID={`dose-card-${slot.pill.id}-${slot.time}`}
      style={[styles.doseCard, taken && styles.doseCardTaken]}
      onPress={onOpen}
      activeOpacity={0.85}
    >
      <View style={styles.pillThumb}>
        {slot.pill.image_base64 ? (
          <Image source={{ uri: `data:image/jpeg;base64,${slot.pill.image_base64}` }} style={{ width: 48, height: 48, borderRadius: 12 }} />
        ) : (
          <Ionicons name="medical" size={22} color={Colors.primary} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.doseTime}>{prettyTime(slot.time)}</Text>
        <Text style={styles.doseName}>{slot.pill.name}</Text>
        <Text style={styles.doseMeta} numberOfLines={1}>
          {[slot.pill.dosage, slot.pill.purpose].filter(Boolean).join(" · ") || "Tap for details"}
        </Text>
      </View>
      {taken ? (
        <View style={styles.takenBadge}>
          <Ionicons name="checkmark-circle" size={26} color={Colors.success} />
        </View>
      ) : skipped ? (
        <View style={styles.skipBadge}>
          <Ionicons name="close-circle" size={26} color={Colors.mutedFg} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity testID={`skip-${slot.pill.id}-${slot.time}`} style={styles.iconBtn} onPress={(e) => { e.stopPropagation(); onSkip(); }}>
            <Ionicons name="close" size={18} color={Colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity testID={`take-${slot.pill.id}-${slot.time}`} style={styles.takeBtn} onPress={(e) => { e.stopPropagation(); onTake(); }}>
            <Ionicons name="checkmark" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View style={styles.empty}>
      <Image
        source={{ uri: "https://static.prod-images.emergentagent.com/jobs/12232dee-f585-4a49-a964-f533ecedf98d/images/e1aa9a3d359cf2b995070afe5f8b16e95d17ea087e89bf286ea6044be2deedea.png" }}
        style={{ width: 160, height: 160 }}
        resizeMode="contain"
      />
      <Text style={styles.emptyTitle}>Nothing scheduled today</Text>
      <Text style={styles.emptySub}>Add your first medication to get reminders.</Text>
      <TouchableOpacity testID="empty-add-pill-btn" style={styles.emptyBtn} onPress={onAdd}>
        <Text style={styles.emptyBtnText}>Add a pill</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: Spacing.lg },
  greeting: { fontFamily: "Manrope_500Medium", fontSize: 13, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1.2 },
  title: { fontFamily: "Outfit_700Bold", fontSize: 28, color: Colors.textPrimary, letterSpacing: -0.5, marginTop: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarText: { fontFamily: "Outfit_600SemiBold", color: "#fff", fontSize: 16 },
  chipsRow: { gap: 8, marginBottom: Spacing.md },
  chip: { paddingHorizontal: Spacing.md, height: 34, borderRadius: 17, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: "Manrope_600SemiBold", fontSize: 13, color: Colors.textSecondary },
  chipTextActive: { color: "#fff" },
  progressCard: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.primary, borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.md, ...Shadow.card },
  progressLabel: { fontFamily: "Manrope_500Medium", fontSize: 12, color: "rgba(255,255,255,0.7)", textTransform: "uppercase", letterSpacing: 1 },
  progressValue: { fontFamily: "Outfit_700Bold", fontSize: 22, color: "#fff", marginTop: 4 },
  progressBarTrack: { marginTop: 10, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  progressBarFill: { height: "100%", backgroundColor: Colors.accent, borderRadius: 3 },
  progressBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center", marginLeft: Spacing.md },
  progressBadgeText: { fontFamily: "Outfit_700Bold", fontSize: 18, color: "#fff" },
  lowStockCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#FDECEA", borderRadius: Radius.lg, padding: Spacing.md, marginBottom: Spacing.md },
  lowStockText: { flex: 1, fontFamily: "Manrope_500Medium", fontSize: 13, color: Colors.danger },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: Spacing.md, marginBottom: Spacing.sm },
  sectionTitle: { fontFamily: "Outfit_700Bold", fontSize: 18, color: Colors.textPrimary },
  sectionAction: { fontFamily: "Manrope_600SemiBold", fontSize: 14, color: Colors.primary },
  error: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.danger, marginVertical: 16, textAlign: "center" },
  doseCard: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginBottom: 10, gap: Spacing.md, ...Shadow.card },
  doseCardTaken: { backgroundColor: "#F0F6F2", borderColor: "#C8DECF" },
  pillThumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: Colors.secondary, alignItems: "center", justifyContent: "center" },
  doseTime: { fontFamily: "Outfit_700Bold", fontSize: 14, color: Colors.primary },
  doseName: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: Colors.textPrimary, marginTop: 2 },
  doseMeta: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.muted, alignItems: "center", justifyContent: "center" },
  takeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  takenBadge: { padding: 4 },
  skipBadge: { padding: 4 },
  empty: { alignItems: "center", paddingVertical: Spacing.xl, paddingHorizontal: Spacing.md },
  emptyTitle: { fontFamily: "Outfit_700Bold", fontSize: 20, color: Colors.textPrimary, marginTop: Spacing.md },
  emptySub: { fontFamily: "Manrope_400Regular", fontSize: 14, color: Colors.textSecondary, marginTop: 6, textAlign: "center" },
  emptyBtn: { backgroundColor: Colors.primary, height: 48, paddingHorizontal: 28, borderRadius: 24, alignItems: "center", justifyContent: "center", marginTop: Spacing.lg, ...Shadow.floating },
  emptyBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: "#fff" },
});
