import React, { useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Image, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";

export default function Index() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/(tabs)/home");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  if (user) return null;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.hero}>
        <Image
          source={{ uri: "https://static.prod-images.emergentagent.com/jobs/12232dee-f585-4a49-a964-f533ecedf98d/images/8ade3723e0253065b728d6bf8e65f8c1e1e8f0a6aa12ef7ce71ad9a93b7c422f.png" }}
          style={styles.heroImage}
          resizeMode="contain"
        />
      </View>

      <View style={styles.content}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Ionicons name="medkit" size={22} color={Colors.primaryFg} />
          </View>
          <Text style={styles.brand}>MediVue</Text>
        </View>
        <Text style={styles.headline}>Never miss a pill again.</Text>
        <Text style={styles.sub}>
          Scan, schedule, and track medications for you and your family — all in one calm place.
        </Text>

        <View style={styles.featureRow}>
          <Feature icon="scan" label="Scan pills" />
          <Feature icon="notifications" label="Reminders" />
          <Feature icon="people" label="Family" />
        </View>

        <TouchableOpacity
          testID="onboarding-get-started-btn"
          style={styles.primaryBtn}
          onPress={() => router.push("/signup")}
        >
          <Text style={styles.primaryBtnText}>Get started</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="onboarding-login-btn"
          style={styles.secondaryBtn}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.secondaryBtnText}>I already have an account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function Feature({ icon, label }: { icon: any; label: string }) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={20} color={Colors.primary} />
      </View>
      <Text style={styles.featureLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: Colors.background },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: Spacing.lg },
  heroImage: { width: "100%", height: "100%" },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  brandRow: { flexDirection: "row", alignItems: "center", marginBottom: Spacing.md },
  logoBadge: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
    marginRight: Spacing.sm,
  },
  brand: { fontFamily: "Outfit_700Bold", fontSize: 22, color: Colors.textPrimary, letterSpacing: -0.5 },
  headline: { fontFamily: "Outfit_700Bold", fontSize: 34, color: Colors.textPrimary, lineHeight: 40, letterSpacing: -0.8 },
  sub: { fontFamily: "Manrope_400Regular", fontSize: 16, color: Colors.textSecondary, marginTop: Spacing.sm, lineHeight: 22 },
  featureRow: { flexDirection: "row", gap: Spacing.md, marginTop: Spacing.lg, marginBottom: Spacing.lg },
  feature: { flex: 1, alignItems: "center", backgroundColor: Colors.surface, borderRadius: Radius.lg, paddingVertical: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  featureIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.secondary, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  featureLabel: { fontFamily: "Manrope_600SemiBold", fontSize: 13, color: Colors.textPrimary },
  primaryBtn: { backgroundColor: Colors.primary, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", marginTop: Spacing.sm, ...Shadow.floating },
  primaryBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 17, color: Colors.primaryFg },
  secondaryBtn: { height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", marginTop: Spacing.sm },
  secondaryBtnText: { fontFamily: "Manrope_600SemiBold", fontSize: 15, color: Colors.primary },
});
