import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { colors } from "@/theme/colors";
import { products, money } from "@/data/mock";

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = products.find(p => p.id === id) ?? products[0];
  return (
    <View style={styles.page}>
      <View style={styles.header}><Pressable onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable><View><Text style={styles.name}>{product.seller}</Text><Text style={styles.online}>● En línea</Text></View></View>
      <View style={styles.product}><Text style={{ fontWeight: "900" }}>{product.title}</Text><Text style={{ color: colors.greenDark, fontWeight: "900" }}>{money(product.price)}</Text></View>
      <View style={styles.messages}>
        <Bubble text="Hola, ¿todavía está disponible?" />
        <Bubble text="Sí, está disponible." mine />
        <Bubble text="Te ofrezco $1.000.000" />
        <View style={styles.offerCard}><Text style={{ color: colors.muted }}>Oferta recibida</Text><Text style={styles.offerPrice}>$1.000.000</Text><View style={styles.offerBtns}><Pressable style={styles.reject}><Text>Rechazar</Text></Pressable><Pressable style={styles.accept}><Text style={{ color: "#fff", fontWeight: "800" }}>Aceptar</Text></Pressable></View><Pressable style={styles.counter}><Text style={{ color: colors.greenDark, fontWeight: "800" }}>Contraoferta</Text></Pressable></View>
      </View>
      <View style={styles.composer}><TextInput placeholder="Escribe un mensaje..." style={{ flex: 1 }} /><Text style={{ color: colors.greenDark, fontSize: 22 }}>➤</Text></View>
    </View>
  );
}
function Bubble({ text, mine }: { text: string; mine?: boolean }) {
  return <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}><Text style={{ color: mine ? "#fff" : colors.ink }}>{text}</Text></View>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, paddingBottom: 14 },
  back: { fontSize: 38, lineHeight: 34 },
  name: { fontWeight: "900", fontSize: 16 },
  online: { color: colors.greenDark, fontSize: 11, marginTop: 2 },
  product: { backgroundColor: "#fff", borderRadius: 12, padding: 12, flexDirection: "row", justifyContent: "space-between", borderWidth: 1, borderColor: colors.line },
  messages: { flex: 1, paddingTop: 18 },
  bubble: { maxWidth: "78%", padding: 12, borderRadius: 14, marginBottom: 9 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.green },
  theirs: { alignSelf: "flex-start", backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line },
  offerCard: { backgroundColor: "#fff", borderRadius: 15, padding: 14, borderWidth: 1, borderColor: colors.line, alignSelf: "flex-end", width: "78%" },
  offerPrice: { fontSize: 22, fontWeight: "900", marginTop: 4 },
  offerBtns: { flexDirection: "row", gap: 8, marginTop: 12 },
  reject: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: 9, padding: 9, alignItems: "center" },
  accept: { flex: 1, backgroundColor: colors.green, borderRadius: 9, padding: 9, alignItems: "center" },
  counter: { marginTop: 8, borderWidth: 1, borderColor: colors.green, borderRadius: 9, padding: 9, alignItems: "center" },
  composer: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 5, flexDirection: "row", alignItems: "center" },
});
