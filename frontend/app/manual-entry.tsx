import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, formatApiError } from "../src/api";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";
import { requestNotificationPermissions, scheduleDailyReminder } from "../src/notifications";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

export default function ManualEntry() {
  const router = useRouter();
  const params = useLocalSearchParams<{ prefillName?: string; prefillPurpose?: string; prefillDosage?: string; prefillShape?: string; prefillColor?: string; prefillImprint?: string; prefillImage?: string; prefillNotes?: string }>();

  const [profileId, setProfileId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [name, setName] = useState(params.prefillName || "");
  const [purpose, setPurpose] = useState(params.prefillPurpose || "");
  const [dosage, setDosage] = useState(params.prefillDosage || "");
  const [shape, setShape] = useState(params.prefillShape || "");
  const [color, setColor] = useState(params.prefillColor || "");
  const [imprint, setImprint] = useState(params.prefillImprint || "");
  const [notes, setNotes] = useState(params.prefillNotes || "");
  const [times, setTimes] = useState<string[]>(["08:00"]);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [stock, setStock] = useState("30");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/profiles").then((res) => {
      setProfiles(res.data);
      if (res.data[0]) setProfileId(res.data[0].id);
    });
  }, []);

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const updateTime = (idx: number, val: string) => {
    // Basic sanitization: only digits and colon
    let v = val.replace(/[^0-9:]/g, "").slice(0, 5);
    if (v.length === 2 && !v.includes(":")) v = v + ":";
    setTimes((prev) => prev.map((t, i) => (i === idx ? v : t)));
  };
  const addTime = () => setTimes((prev) => [...prev, "20:00"]);
  const removeTime = (idx: number) => setTimes((prev) => prev.filter((_, i) => i !== idx));

  const save = async () => {
    if (!name.trim()) { Alert.alert("Missing name", "Please enter the pill name."); return; }
    if (!profileId) { Alert.alert("No profile", "Please create a profile first."); return; }
    const cleanTimes = times.map((t) => t.trim()).filter((t) => /^\d{1,2}:\d{2}$/.test(t));
    if (cleanTimes.length === 0) { Alert.alert("Time required", "Add at least one reminder time (e.g. 08:00)."); return; }
    setSaving(true);
    try {
      const body = {
        profile_id: profileId,
        name: name.trim(),
        purpose: purpose.trim(),
        dosage: dosage.trim(),
        shape, color, imprint,
        image_base64: params.prefillImage || null,
        times: cleanTimes,
        days_of_week: days,
        stock: parseInt(stock || "0", 10) || 0,
        low_stock_threshold: 5,
        notes,
      };
      const { data } = await api.post("/pills", body);
      // Schedule notifications
      const granted = await requestNotificationPermissions();
      if (granted) {
        for (const t of cleanTimes) {
          await scheduleDailyReminder(data.name, t, data.id);
        }
      }
      router.replace("/(tabs)/home");
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity testID="manual-close" style={styles.close} onPress={() => router.back()}>
            <Ionicons name="close" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>New pill</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {profiles.length > 1 && (
            <>
              <Text style={styles.label}>For</Text>
              <View style={styles.chipsRow}>
                {profiles.map((p) => (
                  <TouchableOpacity key={p.id} style={[styles.chip, profileId === p.id && styles.chipActive]} onPress={() => setProfileId(p.id)}>
                    <Text style={[styles.chipText, profileId === p.id && styles.chipTextActive]}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={styles.label}>Name</Text>
          <TextInput testID="manual-name" style={styles.input} placeholder="e.g. Ibuprofen" placeholderTextColor={Colors.mutedFg} value={name} onChangeText={setName} />

          <Text style={styles.label}>What's it for?</Text>
          <TextInput testID="manual-purpose" style={styles.input} placeholder="e.g. Pain and inflammation" placeholderTextColor={Colors.mutedFg} value={purpose} onChangeText={setPurpose} />

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Dosage</Text>
              <TextInput testID="manual-dosage" style={styles.input} placeholder="200 mg" placeholderTextColor={Colors.mutedFg} value={dosage} onChangeText={setDosage} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Stock</Text>
              <TextInput testID="manual-stock" style={styles.input} keyboardType="number-pad" placeholder="30" placeholderTextColor={Colors.mutedFg} value={stock} onChangeText={setStock} />
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Shape</Text>
              <TextInput testID="manual-shape" style={styles.input} placeholder="round" placeholderTextColor={Colors.mutedFg} value={shape} onChangeText={setShape} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Color</Text>
              <TextInput testID="manual-color" style={styles.input} placeholder="white" placeholderTextColor={Colors.mutedFg} value={color} onChangeText={setColor} />
            </View>
          </View>

          <Text style={styles.label}>Imprint</Text>
          <TextInput testID="manual-imprint" style={styles.input} placeholder="e.g. I-200" placeholderTextColor={Colors.mutedFg} value={imprint} onChangeText={setImprint} />

          <Text style={styles.label}>Days</Text>
          <View style={styles.daysRow}>
            {DAYS.map((d, i) => {
              const active = days.includes(i);
              return (
                <TouchableOpacity key={i} testID={`manual-day-${i}`} style={[styles.dayPill, active && styles.dayPillActive]} onPress={() => toggleDay(i)}>
                  <Text style={[styles.dayPillText, active && { color: "#fff" }]}>{d}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Reminder times (24h)</Text>
          {times.map((t, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <TextInput
                testID={`manual-time-${i}`}
                style={[styles.input, { flex: 1 }]}
                placeholder="HH:MM"
                placeholderTextColor={Colors.mutedFg}
                value={t}
                onChangeText={(v) => updateTime(i, v)}
                keyboardType="numbers-and-punctuation"
              />
              {times.length > 1 && (
                <TouchableOpacity testID={`manual-remove-time-${i}`} onPress={() => removeTime(i)} style={styles.removeBtn}>
                  <Ionicons name="remove" size={20} color={Colors.danger} />
                </TouchableOpacity>
              )}
            </View>
          ))}
          <TouchableOpacity testID="manual-add-time" style={styles.addTime} onPress={addTime}>
            <Ionicons name="add" size={18} color={Colors.primary} />
            <Text style={styles.addTimeText}>Add another time</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Notes</Text>
          <TextInput testID="manual-notes" style={[styles.input, { height: 80, textAlignVertical: "top", paddingTop: 12 }]} placeholder="With food, before sleep..." placeholderTextColor={Colors.mutedFg} value={notes} onChangeText={setNotes} multiline />

          <TouchableOpacity testID="manual-save-btn" style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save pill</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: Spacing.md },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  title: { fontFamily: "Outfit_700Bold", fontSize: 20, color: Colors.textPrimary },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  label: { fontFamily: "Manrope_600SemiBold", fontSize: 11, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1, marginTop: Spacing.md, marginBottom: 6 },
  input: { backgroundColor: Colors.surface, height: 50, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontFamily: "Manrope_500Medium", fontSize: 15, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border },
  chipsRow: { flexDirection: "row", gap: 8, marginBottom: 4, flexWrap: "wrap" },
  chip: { paddingHorizontal: Spacing.md, height: 34, borderRadius: 17, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: "Manrope_600SemiBold", fontSize: 13, color: Colors.textSecondary },
  chipTextActive: { color: "#fff" },
  daysRow: { flexDirection: "row", gap: 6 },
  dayPill: { flex: 1, height: 40, borderRadius: 20, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: "center", justifyContent: "center" },
  dayPillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  dayPillText: { fontFamily: "Outfit_600SemiBold", fontSize: 13, color: Colors.textSecondary },
  removeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#FDECEA", alignItems: "center", justifyContent: "center" },
  addTime: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8 },
  addTimeText: { fontFamily: "Manrope_600SemiBold", fontSize: 14, color: Colors.primary },
  saveBtn: { backgroundColor: Colors.primary, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", marginTop: Spacing.xl, ...Shadow.floating },
  saveText: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: "#fff" },
});
