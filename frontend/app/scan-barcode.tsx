import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";

export default function ScanBarcode() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const handleScanned = (result: any) => {
    if (scanned) return;
    setScanned(true);
    setCode(result?.data || "unknown");
  };

  const continueToForm = () => {
    router.replace({ pathname: "/manual-entry", params: { prefillNotes: code ? `Barcode: ${code}` : "" } });
  };

  if (Platform.OS === "web") {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Header onClose={() => router.back()} title="Barcode scan" />
        <View style={styles.webNote}>
          <Ionicons name="information-circle-outline" size={32} color={Colors.primary} />
          <Text style={styles.webText}>Barcode scanning requires a mobile device. Use the Expo Go app to test, or enter pill details manually.</Text>
          <TouchableOpacity testID="barcode-manual-btn" style={styles.primaryBtn} onPress={() => router.replace("/manual-entry")}>
            <Text style={styles.primaryBtnText}>Enter manually</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission) {
    return <SafeAreaView style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <Header onClose={() => router.back()} title="Barcode scan" />
        <View style={styles.webNote}>
          <Ionicons name="camera-outline" size={42} color={Colors.primary} />
          <Text style={styles.webText}>We need camera access to scan barcodes.</Text>
          <TouchableOpacity testID="barcode-grant-btn" style={styles.primaryBtn} onPress={requestPermission}>
            <Text style={styles.primaryBtnText}>Grant permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <Header onClose={() => router.back()} title="Barcode scan" />
      <View style={{ flex: 1 }}>
        <CameraView
          style={StyleSheet.absoluteFill as any}
          onBarcodeScanned={scanned ? undefined : handleScanned}
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "qr"] }}
        />
        <View style={styles.frame} pointerEvents="none">
          <View style={styles.reticle} />
          <Text style={styles.frameHint}>Align the barcode in the box</Text>
        </View>
        {scanned && (
          <View style={styles.bottomSheet}>
            <Text style={styles.scannedLabel}>Barcode detected</Text>
            <Text style={styles.scannedCode}>{code}</Text>
            <TouchableOpacity testID="barcode-continue-btn" style={styles.primaryBtn} onPress={continueToForm}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="barcode-retry-btn" style={styles.secondaryBtn} onPress={() => { setScanned(false); setCode(null); }}>
              <Text style={styles.secondaryBtnText}>Scan again</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

function Header({ onClose, title }: { onClose: () => void; title: string }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity testID="barcode-close" style={styles.close} onPress={onClose}>
        <Ionicons name="close" size={24} color={Colors.textPrimary} />
      </TouchableOpacity>
      <Text style={styles.title}>{title}</Text>
      <View style={{ width: 40 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: Spacing.md, backgroundColor: Colors.background },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  title: { fontFamily: "Outfit_700Bold", fontSize: 18, color: Colors.textPrimary },
  frame: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  reticle: { width: 260, height: 170, borderWidth: 3, borderColor: "#fff", borderRadius: 18, backgroundColor: "rgba(255,255,255,0.05)" },
  frameHint: { fontFamily: "Manrope_500Medium", color: "#fff", marginTop: 16, backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  bottomSheet: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: Colors.background, padding: Spacing.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  scannedLabel: { fontFamily: "Manrope_600SemiBold", fontSize: 12, color: Colors.mutedFg, textTransform: "uppercase", letterSpacing: 1 },
  scannedCode: { fontFamily: "Outfit_700Bold", fontSize: 18, color: Colors.textPrimary, marginTop: 6, marginBottom: 14 },
  primaryBtn: { backgroundColor: Colors.primary, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", ...Shadow.floating },
  primaryBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: "#fff" },
  secondaryBtn: { height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", marginTop: 8 },
  secondaryBtnText: { fontFamily: "Outfit_600SemiBold", fontSize: 14, color: Colors.primary },
  webNote: { flex: 1, alignItems: "center", justifyContent: "center", padding: Spacing.xl, backgroundColor: Colors.background, gap: 14 },
  webText: { fontFamily: "Manrope_500Medium", fontSize: 15, color: Colors.textSecondary, textAlign: "center" },
});
