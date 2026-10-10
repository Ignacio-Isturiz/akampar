import { StyleSheet, Text, View, Pressable } from "react-native";
import { colors } from "@/theme/colors";

export default function Profile() {
  return (
    <View style={styles.page}>
      <View style={styles.hero}>
        <View style={styles.avatar}><Text style={styles.avatarText}>V</Text></View>
        <Text style={styles.name}>Mi perfil</Text>
        <Text style={styles.location}>📍 Medellín</Text>
        <Text style={styles.rating}>★ 4.8 · 23 valoraciones</Text>
      </View>
      <View style={styles.stats}>
        <Stat n="23" label="Ventas" /><Stat n="17" label="Compras" /><Stat n="5" label="Seguidores" />
      </View>
      {["Mis publicaciones", "Mis compras", "Mis ventas", "Favoritos", "Intercambios", "Configuración"].map(x => (
        <Pressable key={x} style={styles.row}><Text style={styles.rowText}>{x}</Text><Text>›</Text></Pressable>
      ))}
    </View>
  );
}
function Stat({ n, label }: { n: string; label: string }) {
  return <View style={{ alignItems: "center", flex: 1 }}><Text style={styles.statN}>{n}</Text><Text style={styles.statL}>{label}</Text></View>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 18 },
  hero: { alignItems: "center", paddingTop: 18 },
  avatar: { width: 82, height: 82, borderRadius: 41, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 32, fontWeight: "900", color: colors.greenDark },
  name: { fontSize: 23, fontWeight: "900", marginTop: 12 },
  location: { color: colors.muted, marginTop: 3 },
  rating: { color: colors.greenDark, fontWeight: "800", marginTop: 7 },
  stats: { flexDirection: "row", backgroundColor: "#fff", borderRadius: 16, padding: 18, marginTop: 20, borderWidth: 1, borderColor: colors.line },
  statN: { fontSize: 20, fontWeight: "900" },
  statL: { fontSize: 11, color: colors.muted, marginTop: 3 },
  row: { backgroundColor: "#fff", padding: 17, borderBottomWidth: 1, borderBottomColor: colors.line, flexDirection: "row", justifyContent: "space-between" },
  rowText: { fontWeight: "700" },
});
