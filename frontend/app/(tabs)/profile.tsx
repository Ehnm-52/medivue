import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, formatApiError } from "../../src/api";
import { useAuth } from "../../src/AuthContext";
import { Colors, Radius, Shadow, Spacing } from "../../src/theme";
import { Profile } from "../../src/data";

const AVATARS = [
  "https://images.unsplash.com/photo-1770393391946-7d9b658deec3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjh8MHwxfHNlYXJjaHw0fHxzbWlsaW5nJTIwZmFjZSUyMHBvcnRyYWl0JTIwY2xlYW4lMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc3NjYxNTg3M3ww&ixlib=rb-4.1.0&q=85",
  "https://images.unsplash.com/photo-1758523672300-500f7148726c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjh8MHwxfHNlYXJjaHwzfHxzbWlsaW5nJTIwZmFjZSUyMHBvcnRyYWl0JTIwY2xlYW4lMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc3NjYxNTg3M3ww&ixlib=rb-4.1.0&q=85",
  "https://images.pexels.com/photos/36813426/pexels-photo-36813426.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
];

const COLORS_CHOICES = ["#2B5341", "#E07A5F", "#4A707A", "#E9C46A", "#D9534F"];

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRelation, setNewRelation] = useState("");
  const [newAvatar, setNewAvatar] = useState<string | null>(AVATARS[0]);
  const [newColor, setNewColor] = useState(COLORS_CHOICES[0]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/profiles");
      setProfiles(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const addProfile = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await api.post("/profiles", {
        name: newName.trim(),
        relation: newRelation || "Family",
        color: newColor,
        avatar_url: newAvatar,
      });
      setNewName("");
      setNewRelation("");
      setShowAdd(false);
      await load();
    } catch (e: any) {
      Alert.alert("Error", formatApiError(e));
    } finally {
      setSaving(false);
    }
  };

  const removeProfile = (p: Profile) => {
    Alert.alert("Remove profile?", `All pills under "${p.name}" will also be deleted.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/profiles/${p.id}`);
            await load();
          } catch (e: any) {
            Alert.alert("Error", formatApiError(e));
          }
        },
      },
    ]);
  };

  const onLogout = async () => {
    await logout();
    router.replace("/");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Profile</Text>

        <View style={styles.userCard}>
          <View style={styles.userAvatar}>
            <Text style={styles.userInitial}>{(user?.name || "U").slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.section}>Family members</Text>
          <TouchableOpacity testID="profile-add-family-btn" onPress={() => setShowAdd(!showAdd)}>
            <Text style={styles.sectionAction}>{showAdd ? "Cancel" : "+ Add"}</Text>
          </TouchableOpacity>
        </View>

        {showAdd && (
          <View style={styles.addCard}>
            <Text style={styles.label}>Name</Text>
            <TextInput testID="new-profile-name" style={styles.input} placeholder="e.g. Mom" placeholderTextColor={Colors.mutedFg} value={newName} onChangeText={setNewName} />
            <Text style={styles.label}>Relation</Text>
            <TextInput testID="new-profile-relation" style={styles.input} placeholder="e.g. Mother" placeholderTextColor={Colors.mutedFg} value={newRelation} onChangeText={setNewRelation} />
            <Text style={styles.label}>Avatar</Text>
            <View style={styles.avatarRow}>
              {AVATARS.map((url) => (
                <TouchableOpacity
                  key={url}
                  style={[styles.avatarPick, newAvatar === url && styles.avatarPickActive]}
                  onPress={() => setNewAvatar(url)}
                >
                  <Image source={{ uri: url }} style={{ width: 48, height: 48, borderRadius: 24 }} />
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Color</Text>
            <View style={styles.colorRow}>
              {COLORS_CHOICES.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.colorPick, { backgroundColor: c }, newColor === c && styles.colorPickActive]}
                  onPress={() => setNewColor(c)}
                />
              ))}
            </View>
            <TouchableOpacity testID="save-new-profile-btn" style={styles.saveBtn} onPress={addProfile} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Add member</Text>}
            </TouchableOpacity>
          </View>
        )}

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 16 }} />
        ) : (
          profiles.map((p) => (
            <View key={p.id} style={styles.profileRow}>
              <View style={[styles.profileAvatar, { backgroundColor: p.color || Colors.primary }]}>
                {p.avatar_url ? (
                  <Image source={{ uri: p.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                ) : (
                  <Text style={styles.profileInitial}>{p.name.slice(0, 1).toUpperCase()}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{p.name}</Text>
                <Text style={styles.profileRel}>{p.relation}</Text>
              </View>
              {p.relation !== "Self" && (
                <TouchableOpacity testID={`remove-profile-${p.id}`} onPress={() => removeProfile(p)}>
                  <Ionicons name="trash-outline" size={20} color={Colors.danger} />
                </TouchableOpacity>
              )}
            </View>
          ))
        )}

        <TouchableOpacity testID="profile-logout-btn" style={styles.logoutBtn} onPress={onLogout}>
          <Ionicons name="log-out-outline" size={18} color={Colors.danger} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>MediVue · For reminders only. Always follow your doctor's advice.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  title: { fontFamily: "Outfit_700Bold", fontSize: 28, color: Colors.textPrimary, letterSpacing: -0.5, marginBottom: Spacing.md },
  userCard: { flexDirection: "row", alignItems: "center", gap: Spacing.md, backgroundColor: Colors.primary, padding: Spacing.md, borderRadius: Radius.xl, ...Shadow.card },
  userAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  userInitial: { fontFamily: "Outfit_700Bold", fontSize: 22, color: "#fff" },
  userName: { fontFamily: "Outfit_700Bold", fontSize: 18, color: "#fff" },
  userEmail: { fontFamily: "Manrope_400Regular", fontSize: 13, color: "rgba(255,255,255,0.7)" },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: Spacing.xl, marginBottom: Spacing.sm },
  section: { fontFamily: "Outfit_700Bold", fontSize: 18, color: Colors.textPrimary },
  sectionAction: { fontFamily: "Manrope_600SemiBold", fontSize: 14, color: Colors.primary },
  addCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.md },
  label: { fontFamily: "Manrope_600SemiBold", fontSize: 11, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1, marginTop: Spacing.sm, marginBottom: 4 },
  input: { backgroundColor: Colors.background, height: 44, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontFamily: "Manrope_500Medium", fontSize: 15, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border },
  avatarRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  avatarPick: { padding: 3, borderRadius: 26, borderWidth: 2, borderColor: "transparent" },
  avatarPickActive: { borderColor: Colors.primary },
  colorRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  colorPick: { width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: "transparent" },
  colorPickActive: { borderColor: Colors.textPrimary },
  saveBtn: { backgroundColor: Colors.primary, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", marginTop: Spacing.md },
  saveBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: "#fff" },
  profileRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md, backgroundColor: Colors.surface, padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, marginBottom: 8 },
  profileAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  profileInitial: { fontFamily: "Outfit_700Bold", color: "#fff", fontSize: 18 },
  profileName: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: Colors.textPrimary },
  profileRel: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#FDECEA", borderRadius: Radius.md, height: 50, marginTop: Spacing.xl },
  logoutText: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: Colors.danger },
  footer: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.mutedFg, textAlign: "center", marginTop: Spacing.lg },
});
