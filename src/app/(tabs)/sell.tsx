import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";

export default function SellTab() {
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Vender en Akampar</Text>
      <Text style={styles.sub}>Publica tu artículo en pocos pasos.</Text>
      <View style={styles.box}>
        <Text style={styles.camera}>＋</Text>
        <Text style={styles.boxTitle}>Agregar fotografías</Text>
        <Text style={styles.boxSub}>Fotos reales del artículo ayudan a generar confianza.</Text>
      </View>
      <Pressable style={styles.button} onPress={() => router.push("/sell")}>
        <Text style={styles.buttonText}>Comenzar publicación</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 20 },
  title: { fontSize: 28, fontWeight: "900", color: colors.ink, marginTop: 20 },
  sub: { color: colors.muted, marginTop: 5 },
  box: { marginTop: 30, backgroundColor: "#fff", borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 30, alignItems: "center" },
  camera: { width: 70, height: 70, borderRadius: 35, backgroundColor: colors.greenSoft, color: colors.greenDark, textAlign: "center", paddingTop: 12, fontSize: 42 },
  boxTitle: { fontWeight: "900", fontSize: 18, marginTop: 15 },
  boxSub: { textAlign: "center", color: colors.muted, marginTop: 5, lineHeight: 19 },
  button: { backgroundColor: colors.green, borderRadius: 14, padding: 17, alignItems: "center", marginTop: 18 },
  buttonText: { color: "#fff", fontWeight: "900", fontSize: 16 },
});
