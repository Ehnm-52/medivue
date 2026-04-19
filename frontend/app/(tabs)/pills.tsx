import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, formatApiError } from "../../src/api";
import { Colors, Radius, Shadow, Spacing } from "../../src/theme";
import { Pill } from "../../src/data";

export default function Pills() {
  const router = useRouter();
  const [pills, setPills] = useState<Pill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get("/pills");
      setPills(data);
    } catch (e: any) {
      setError(formatApiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>My pills</Text>
        <TouchableOpacity testID="pills-add-btn" style={styles.addBtn} onPress={() => router.push("/add-pill")}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : pills.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="medkit-outline" size={42} color={Colors.mutedFg} />
            <Text style={styles.emptyTitle}>No pills yet</Text>
            <Text style={styles.emptySub}>Scan or add your first medication.</Text>
            <TouchableOpacity testID="pills-empty-add-btn" style={styles.cta} onPress={() => router.push("/add-pill")}>
              <Text style={styles.ctaText}>Add a pill</Text>
            </TouchableOpacity>
          </View>
        ) : (
          pills.map((p) => (
            <TouchableOpacity
              key={p.id}
              testID={`pill-row-${p.id}`}
              style={styles.card}
              onPress={() => router.push(`/pill/${p.id}`)}
            >
              <View style={styles.thumb}>
                {p.image_base64 ? (
                  <Image source={{ uri: `data:image/jpeg;base64,${p.image_base64}` }} style={{ width: 56, height: 56, borderRadius: 14 }} />
                ) : (
                  <Ionicons name="medical" size={26} color={Colors.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {[p.dosage, p.purpose].filter(Boolean).join(" · ") || "—"}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.chip}>
                    <Ionicons name="time-outline" size={12} color={Colors.mutedFg} />
                    <Text style={styles.chipText}>{(p.times || []).length} × daily</Text>
                  </View>
                  <View style={[styles.chip, p.stock <= p.low_stock_threshold && { backgroundColor: "#FDECEA" }]}>
                    <Ionicons name="cube-outline" size={12} color={p.stock <= p.low_stock_threshold ? Colors.danger : Colors.mutedFg} />
                    <Text style={[styles.chipText, p.stock <= p.low_stock_threshold && { color: Colors.danger }]}>{p.stock} left</Text>
                  </View>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.mutedFg} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontFamily: "Outfit_700Bold", fontSize: 28, color: Colors.textPrimary, letterSpacing: -0.5 },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center", ...Shadow.floating },
  scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },
  error: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.danger, marginVertical: 16, textAlign: "center" },
  empty: { alignItems: "center", paddingVertical: Spacing.xxl },
  emptyTitle: { fontFamily: "Outfit_700Bold", fontSize: 20, color: Colors.textPrimary, marginTop: Spacing.md },
  emptySub: { fontFamily: "Manrope_400Regular", fontSize: 14, color: Colors.textSecondary, marginTop: 4 },
  cta: { backgroundColor: Colors.primary, height: 48, paddingHorizontal: 28, borderRadius: 24, alignItems: "center", justifyContent: "center", marginTop: Spacing.lg },
  ctaText: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: "#fff" },
  card: { flexDirection: "row", alignItems: "center", gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginBottom: 10, ...Shadow.card },
  thumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: Colors.secondary, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: Colors.textPrimary },
  meta: { fontFamily: "Manrope_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: Colors.muted, paddingHorizontal: 10, height: 24, borderRadius: 12 },
  chipText: { fontFamily: "Manrope_600SemiBold", fontSize: 11, color: Colors.textSecondary },
});
