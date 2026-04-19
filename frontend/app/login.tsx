import React, { useState } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../src/AuthContext";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("demo@medivue.com");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="login-back-btn" style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.sub}>Sign in to continue caring for your health.</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            testID="login-email-input"
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com"
            placeholderTextColor={Colors.mutedFg}
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            testID="login-password-input"
            style={styles.input}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={Colors.mutedFg}
            value={password}
            onChangeText={setPassword}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity
            testID="login-submit-btn"
            style={[styles.btn, loading && { opacity: 0.6 }]}
            onPress={onSubmit}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign in</Text>}
          </TouchableOpacity>

          <TouchableOpacity testID="login-goto-signup" style={styles.link} onPress={() => router.replace("/signup")}>
            <Text style={styles.linkText}>New to MediVue? <Text style={{ color: Colors.primary, fontFamily: "Outfit_600SemiBold" }}>Create account</Text></Text>
          </TouchableOpacity>

          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>Demo account</Text>
            <Text style={styles.demoText}>demo@medivue.com · demo1234</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.lg },
  title: { fontFamily: "Outfit_700Bold", fontSize: 32, color: Colors.textPrimary, letterSpacing: -0.5 },
  sub: { fontFamily: "Manrope_400Regular", fontSize: 15, color: Colors.textSecondary, marginTop: 6, marginBottom: Spacing.lg },
  label: { fontFamily: "Manrope_600SemiBold", fontSize: 12, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1, marginTop: Spacing.md, marginBottom: 6 },
  input: { backgroundColor: Colors.surface, height: 52, borderRadius: Radius.md, paddingHorizontal: Spacing.md, fontFamily: "Manrope_500Medium", fontSize: 16, color: Colors.textPrimary, borderWidth: 1, borderColor: Colors.border },
  error: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.danger, marginTop: Spacing.md },
  btn: { backgroundColor: Colors.primary, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", marginTop: Spacing.lg, ...Shadow.floating },
  btnText: { fontFamily: "Outfit_600SemiBold", fontSize: 17, color: "#fff" },
  link: { alignItems: "center", marginTop: Spacing.md, padding: Spacing.sm },
  linkText: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.textSecondary },
  demoBox: { marginTop: Spacing.xl, backgroundColor: Colors.secondary, borderRadius: Radius.lg, padding: Spacing.md, alignItems: "center" },
  demoTitle: { fontFamily: "Outfit_600SemiBold", fontSize: 13, color: Colors.primary, textTransform: "uppercase", letterSpacing: 1 },
  demoText: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.primary, marginTop: 4 },
});
