import { ImageBackground, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Logo } from "@/components/Logo";
import { colors } from "@/theme/colors";

export default function Splash() {
  return (
    <ImageBackground
      source={{ uri: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=90" }}
      style={styles.bg}
    >
      <View style={styles.overlay}>
        <Logo light />
        <Text style={styles.tagline}>Compra. Vende. Cambia.</Text>
        <Text style={styles.sub}>Artículos deportivos usados para una comunidad que vive el outdoor.</Text>
        <View style={styles.actions}>
          <Pressable style={styles.primary} onPress={() => router.replace("/(tabs)")}>
            <Text style={styles.primaryText}>Entrar a Akampar</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => router.push("/(auth)/register")}>
            <Text style={styles.secondaryText}>Crear cuenta</Text>
          </Pressable>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(10,16,7,.58)",
    justifyContent: "flex-end",
    padding: 28,
    paddingBottom: 48,
  },
  tagline: { color: "#fff", fontSize: 25, fontWeight: "900", marginTop: 26, textAlign: "center" },
  sub: { color: "#E9EFE0", fontSize: 15, lineHeight: 22, textAlign: "center", marginTop: 10 },
  actions: { marginTop: 28, gap: 12 },
  primary: { backgroundColor: colors.green, padding: 17, borderRadius: 14, alignItems: "center" },
  primaryText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  secondary: { borderColor: "#fff", borderWidth: 1, padding: 16, borderRadius: 14, alignItems: "center" },
  secondaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
