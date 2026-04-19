import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, formatApiError } from "../../src/api";
import { Colors, Radius, Shadow, Spacing } from "../../src/theme";
import { Pill, prettyTime } from "../../src/data";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function PillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [pill, setPill] = useState<Pill | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/pills/${id}`);
      setPill(data);
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onDelete = () => {
    Alert.alert("Delete pill?", "This will remove all schedules and history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/pills/${id}`);
            router.back();
          } catch (e: any) {
            Alert.alert("Error", formatApiError(e));
          }
        },
      },
    ]);
  };

  if (loading) {
    return <SafeAreaView style={styles.container}><ActivityIndicator style={{ marginTop: 40 }} color={Colors.primary} /></SafeAreaView>;
  }
  if (!pill) {
    return <SafeAreaView style={styles.container}><Text style={styles.error}>Pill not found.</Text></SafeAreaView>;
  }

  const lowStock = pill.stock <= pill.low_stock_threshold;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <TouchableOpacity testID="detail-back" style={styles.iconBtn} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity testID="detail-delete" style={[styles.iconBtn, { backgroundColor: "#FDECEA", borderColor: "#F5CFCC" }]} onPress={onDelete}>
            <Ionicons name="trash-outline" size={20} color={Colors.danger} />
          </TouchableOpacity>
        </View>

        <View style={styles.hero}>
          {pill.image_base64 ? (
            <Image source={{ uri: `data:image/jpeg;base64,${pill.image_base64}` }} style={styles.heroImg} />
          ) : (
            <View style={[styles.heroImg, { alignItems: "center", justifyContent: "center", backgroundColor: Colors.secondary }]}>
              <Ionicons name="medical" size={64} color={Colors.primary} />
            </View>
          )}
        </View>

        <Text style={styles.name}>{pill.name}</Text>
        {pill.dosage ? <Text style={styles.sub}>{pill.dosage}</Text> : null}

        {pill.purpose ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>What it's for</Text>
            <Text style={styles.sectionBody}>{pill.purpose}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>What it looks like</Text>
          <Text style={styles.sectionBody}>
            {[pill.color, pill.shape].filter(Boolean).join(" ") || "—"}
            {pill.imprint ? `  ·  Imprint: ${pill.imprint}` : ""}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Schedule</Text>
          <View style={{ flexDirection: "row", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
            {(pill.times || []).map((t) => (
              <View key={t} style={styles.timePill}>
                <Ionicons name="alarm-outline" size={14} color={Colors.primary} />
                <Text style={styles.timeText}>{prettyTime(t)}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.sectionBody}>{(pill.days_of_week || []).map((d) => DAY_LABELS[d]).join(" · ")}</Text>
        </View>

        <View style={[styles.section, lowStock && { backgroundColor: "#FDECEA", borderColor: "#F5CFCC" }]}>
          <Text style={styles.sectionLabel}>Inventory</Text>
          <Text style={[styles.sectionBody, lowStock && { color: Colors.danger }]}>
            {pill.stock} pills left {lowStock ? "· running low — time to refill" : ""}
          </Text>
        </View>

        {pill.notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Notes</Text>
            <Text style={styles.sectionBody}>{pill.notes}</Text>
          </View>
        ) : null}

        <Text style={styles.disclaimer}>Always follow your doctor's instructions. MediVue is a reminder tool, not medical advice.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  headerRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: Spacing.md },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  hero: { alignItems: "center", marginBottom: Spacing.md },
  heroImg: { width: 180, height: 180, borderRadius: 90, backgroundColor: Colors.secondary },
  name: { fontFamily: "Outfit_700Bold", fontSize: 30, color: Colors.textPrimary, letterSpacing: -0.5, textAlign: "center" },
  sub: { fontFamily: "Manrope_500Medium", fontSize: 16, color: Colors.textSecondary, textAlign: "center", marginTop: 4 },
  section: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginTop: Spacing.md, ...Shadow.card },
  sectionLabel: { fontFamily: "Manrope_600SemiBold", fontSize: 11, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1 },
  sectionBody: { fontFamily: "Manrope_500Medium", fontSize: 15, color: Colors.textPrimary, marginTop: 6, lineHeight: 22 },
  timePill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: Colors.secondary, paddingHorizontal: 12, height: 32, borderRadius: 16, marginTop: 6 },
  timeText: { fontFamily: "Outfit_600SemiBold", fontSize: 13, color: Colors.primary },
  disclaimer: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.mutedFg, textAlign: "center", marginTop: Spacing.lg },
  error: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.danger, margin: 40, textAlign: "center" },
});
