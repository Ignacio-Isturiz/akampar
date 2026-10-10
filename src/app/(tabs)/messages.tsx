import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";

export default function Messages() {
  return (
    <View style={styles.page}>
      <Text style={styles.title}>Mensajes</Text>
      <Pressable style={styles.chat} onPress={() => router.push("/chat/bike-gw")}>
        <View style={styles.avatar}><Text style={{ fontWeight: "900", color: colors.greenDark }}>JP</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Juan Pérez</Text>
          <Text style={styles.product}>Bicicleta MTB GW · $1.200.000</Text>
          <Text style={styles.last}>Podemos dejarla en $1.100.000</Text>
        </View>
        <Text style={styles.time}>10:19</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 18 },
  title: { fontSize: 28, fontWeight: "900", marginBottom: 18 },
  chat: { backgroundColor: "#fff", borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.line },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" },
  name: { fontWeight: "900", fontSize: 15 },
  product: { fontSize: 11, color: colors.greenDark, marginTop: 2 },
  last: { fontSize: 12, color: colors.muted, marginTop: 5 },
  time: { fontSize: 10, color: colors.muted },
});
