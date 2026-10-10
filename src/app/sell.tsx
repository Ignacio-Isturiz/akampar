import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";

export default function Sell() {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Publicar un artículo</Text>
      <Text style={styles.sub}>Cuéntale a la comunidad qué estás vendiendo.</Text>
      <View style={styles.photos}><Text style={{ fontSize: 32 }}>＋</Text><Text style={styles.photoText}>Agregar fotos</Text></View>
      {[
        ["Título", "Ej. Bicicleta MTB GW"],
        ["Precio", "1.200.000"],
        ["Marca", "GW"],
        ["Modelo", "Lynx 2023"],
        ["Descripción", "Describe el estado, uso y accesorios."]
      ].map(([label, placeholder]) => <View key={label} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput placeholder={placeholder} style={styles.input} multiline={label === "Descripción"} /></View>)}
      <Text style={styles.label}>Categoría</Text>
      <View style={styles.select}><Text>Ciclismo › Bicicletas</Text><Text>⌄</Text></View>
      <Text style={styles.label}>Tipo de operación</Text>
      <View style={styles.ops}><Pressable style={styles.opActive}><Text style={{ color: "#fff", fontWeight: "800" }}>💰 Solo venta</Text></Pressable><Pressable style={styles.op}><Text>🔄 Intercambio</Text></Pressable><Pressable style={styles.op}><Text>💰🔄 Ambos</Text></Pressable></View>
      <Pressable style={styles.publish} onPress={() => router.replace("/(tabs)")}>
        <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>Publicar</Text>
      </Pressable>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, paddingBottom: 40 },
  title: { fontSize: 27, fontWeight: "900", marginTop: 10 },
  sub: { color: colors.muted, marginTop: 5, marginBottom: 20 },
  photos: { height: 125, borderRadius: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderStyle: "dashed", alignItems: "center", justifyContent: "center", marginBottom: 18 },
  photoText: { fontWeight: "800", color: colors.greenDark },
  field: { marginBottom: 13 },
  label: { fontWeight: "800", marginBottom: 6, color: colors.ink },
  input: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 13, minHeight: 48 },
  select: { backgroundColor: "#fff", borderRadius: 12, padding: 15, borderWidth: 1, borderColor: colors.line, flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  ops: { flexDirection: "row", gap: 7, marginBottom: 20 },
  op: { flex: 1, padding: 12, borderRadius: 11, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, alignItems: "center" },
  opActive: { flex: 1, padding: 12, borderRadius: 11, backgroundColor: colors.green, alignItems: "center" },
  publish: { backgroundColor: colors.green, borderRadius: 13, padding: 16, alignItems: "center" },
});
