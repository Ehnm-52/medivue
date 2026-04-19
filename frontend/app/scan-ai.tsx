import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image, ActivityIndicator, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api, formatApiError } from "../src/api";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";

export default function ScanAI() {
  const router = useRouter();
  const [image, setImage] = useState<string | null>(null); // base64
  const [preview, setPreview] = useState<string | null>(null); // data URI
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const pickFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera permission needed", "Enable camera access to scan pills.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.7, base64: true, allowsEditing: true, mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setImage(res.assets[0].base64);
      setPreview(res.assets[0].uri);
      setResult(null);
    }
  };

  const pickFromGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photo permission needed", "Allow access to pick a photo.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      quality: 0.7, base64: true, allowsEditing: true, mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setImage(res.assets[0].base64);
      setPreview(res.assets[0].uri);
      setResult(null);
    }
  };

  const identify = async () => {
    if (!image) return;
    setLoading(true);
    try {
      const { data } = await api.post("/pills/identify", { image_base64: image });
      setResult(data);
    } catch (e: any) {
      Alert.alert("AI error", formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  const continueToForm = () => {
    router.replace({
      pathname: "/manual-entry",
      params: {
        prefillName: result?.name || "",
        prefillPurpose: result?.purpose || "",
        prefillDosage: result?.dosage || "",
        prefillShape: result?.shape || "",
        prefillColor: result?.color || "",
        prefillImprint: result?.imprint || "",
        prefillImage: image || "",
      },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="scanai-close" style={styles.close} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>AI pill scan</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.body}>
        {preview ? (
          <Image source={{ uri: preview }} style={styles.preview} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="camera-outline" size={56} color={Colors.mutedFg} />
            <Text style={styles.placeholderText}>Take or pick a clear photo of the pill or bottle</Text>
          </View>
        )}

        {result ? (
          <View style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultName}>{result.name || "Unknown"}</Text>
              <View style={[styles.confidence, confidenceStyle(result.confidence)]}>
                <Text style={styles.confidenceText}>{(result.confidence || "low").toUpperCase()}</Text>
              </View>
            </View>
            {result.dosage ? <Text style={styles.resultLine}>Dosage: {result.dosage}</Text> : null}
            {result.purpose ? <Text style={styles.resultLine}>Purpose: {result.purpose}</Text> : null}
            {(result.shape || result.color) ? <Text style={styles.resultLine}>Looks: {[result.color, result.shape].filter(Boolean).join(" ")}</Text> : null}
            {result.imprint ? <Text style={styles.resultLine}>Imprint: {result.imprint}</Text> : null}
            {result.notes ? <Text style={[styles.resultLine, { color: Colors.accent }]}>{result.notes}</Text> : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {!result ? (
            <>
              <TouchableOpacity testID="scanai-camera-btn" style={styles.primaryBtn} onPress={pickFromCamera}>
                <Ionicons name="camera" size={18} color="#fff" />
                <Text style={styles.primaryBtnText}>Take photo</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="scanai-gallery-btn" style={styles.secondaryBtn} onPress={pickFromGallery}>
                <Ionicons name="images-outline" size={18} color={Colors.primary} />
                <Text style={styles.secondaryBtnText}>Pick from gallery</Text>
              </TouchableOpacity>
              {image && !loading && (
                <TouchableOpacity testID="scanai-identify-btn" style={styles.accentBtn} onPress={identify}>
                  <Ionicons name="sparkles" size={18} color="#fff" />
                  <Text style={styles.primaryBtnText}>Identify with AI</Text>
                </TouchableOpacity>
              )}
              {loading && (
                <View style={{ alignItems: "center", paddingVertical: 12 }}>
                  <ActivityIndicator color={Colors.primary} />
                  <Text style={styles.loadingText}>Analyzing image…</Text>
                </View>
              )}
            </>
          ) : (
            <>
              <TouchableOpacity testID="scanai-continue-btn" style={styles.primaryBtn} onPress={continueToForm}>
                <Text style={styles.primaryBtnText}>Continue to add pill</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="scanai-retry-btn" style={styles.secondaryBtn} onPress={() => { setResult(null); setImage(null); setPreview(null); }}>
                <Text style={styles.secondaryBtnText}>Try another photo</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {Platform.OS === "web" && (
          <Text style={styles.hint}>Tip: On web, use "Pick from gallery" to upload a picture.</Text>
        )}
      </View>
    </SafeAreaView>
  );
}

function confidenceStyle(level: string) {
  if (level === "high") return { backgroundColor: Colors.success };
  if (level === "medium") return { backgroundColor: Colors.warning };
  return { backgroundColor: Colors.mutedFg };
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: Spacing.md },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  title: { fontFamily: "Outfit_700Bold", fontSize: 18, color: Colors.textPrimary },
  body: { flex: 1, padding: Spacing.md },
  preview: { width: "100%", height: 260, borderRadius: Radius.xl, backgroundColor: Colors.muted },
  placeholder: { width: "100%", height: 260, borderRadius: Radius.xl, backgroundColor: Colors.surface, borderWidth: 2, borderColor: Colors.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center", padding: Spacing.md },
  placeholderText: { fontFamily: "Manrope_500Medium", fontSize: 14, color: Colors.textSecondary, textAlign: "center", marginTop: 10 },
  actions: { marginTop: Spacing.md, gap: 10 },
  primaryBtn: { backgroundColor: Colors.primary, height: 54, borderRadius: 27, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, ...Shadow.floating },
  accentBtn: { backgroundColor: Colors.accent, height: 54, borderRadius: 27, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, ...Shadow.floating },
  primaryBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: "#fff" },
  secondaryBtn: { borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, height: 50, borderRadius: 25, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  secondaryBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 15, color: Colors.primary },
  loadingText: { fontFamily: "Manrope_500Medium", fontSize: 13, color: Colors.textSecondary, marginTop: 6 },
  resultCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginTop: Spacing.md, ...Shadow.card },
  resultHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  resultName: { fontFamily: "Outfit_700Bold", fontSize: 20, color: Colors.textPrimary, flex: 1 },
  confidence: { paddingHorizontal: 8, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  confidenceText: { fontFamily: "Outfit_700Bold", fontSize: 10, color: "#fff", letterSpacing: 1 },
  resultLine: { fontFamily: "Manrope_500Medium", fontSize: 13, color: Colors.textSecondary, marginTop: 4 },
  hint: { fontFamily: "Manrope_400Regular", fontSize: 12, color: Colors.mutedFg, textAlign: "center", marginTop: 12 },
});
