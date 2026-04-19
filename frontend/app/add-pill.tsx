import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Colors, Radius, Shadow, Spacing } from "../src/theme";

export default function AddPill() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity testID="addpill-close-btn" style={styles.close} onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Add a pill</Text>
        <Text style={styles.sub}>Choose how you'd like to add this medication.</Text>

        <Image
          source={{ uri: "https://static.prod-images.emergentagent.com/jobs/12232dee-f585-4a49-a964-f533ecedf98d/images/b6279afa0a7c0cc53914adbbc4ef814c78dc9064d366e34a2d90c679585badb7.png" }}
          style={styles.hero}
          resizeMode="contain"
        />

        <Option
          testID="option-ai-scan"
          icon="scan-outline"
          title="AI photo scan"
          subtitle="Snap a pill or bottle — AI fills in the details"
          highlight
          onPress={() => router.replace("/scan-ai")}
        />
        <Option
          testID="option-barcode"
          icon="barcode-outline"
          title="Barcode scan"
          subtitle="Scan the barcode on the medication box"
          onPress={() => router.replace("/scan-barcode")}
        />
        <Option
          testID="option-manual"
          icon="create-outline"
          title="Enter manually"
          subtitle="Type in the details yourself"
          onPress={() => router.replace("/manual-entry")}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Option({ icon, title, subtitle, onPress, highlight, testID }: any) {
  return (
    <TouchableOpacity testID={testID} style={[styles.option, highlight && styles.optionHighlight]} onPress={onPress}>
      <View style={[styles.optionIcon, highlight && { backgroundColor: Colors.primary }]}>
        <Ionicons name={icon} size={22} color={highlight ? "#fff" : Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionSub}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.mutedFg} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.md },
  title: { fontFamily: "Outfit_700Bold", fontSize: 28, color: Colors.textPrimary, letterSpacing: -0.5 },
  sub: { fontFamily: "Manrope_400Regular", fontSize: 15, color: Colors.textSecondary, marginTop: 4, marginBottom: Spacing.md },
  hero: { width: "100%", height: 200, marginBottom: Spacing.md },
  option: { flexDirection: "row", alignItems: "center", gap: Spacing.md, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginBottom: 10, ...Shadow.card },
  optionHighlight: { borderColor: Colors.primary, backgroundColor: "#F2F6F3" },
  optionIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: Colors.secondary, alignItems: "center", justifyContent: "center" },
  optionTitle: { fontFamily: "Outfit_600SemiBold", fontSize: 16, color: Colors.textPrimary },
  optionSub: { fontFamily: "Manrope_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
});
