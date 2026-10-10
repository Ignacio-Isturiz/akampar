import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { colors } from "@/theme/colors";
import { products } from "@/data/mock";
import { ProductCard } from "@/components/ProductCard";

export default function Search() {
  const params = useLocalSearchParams<{ category?: string }>();
  const category = typeof params.category === "string" ? params.category : "";
  const filtered = category ? products.filter(p => p.category === category) : products;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Buscar</Text>
      <View style={styles.inputWrap}><Text style={styles.icon}>⌕</Text><TextInput placeholder={category || "Buscar artículos"} defaultValue={category} style={styles.input} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {["Ubicación", "Marca", "Precio", "Estado"].map(f => <Pressable key={f} style={styles.filter}><Text>{f}⌄</Text></Pressable>)}
      </ScrollView>
      <Text style={styles.count}>{filtered.length} resultados · Más recientes</Text>
      <View style={styles.grid}>{filtered.map(p => <ProductCard key={p.id} product={p} />)}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, paddingBottom: 30 },
  title: { fontSize: 28, fontWeight: "900", color: colors.ink, marginBottom: 14 },
  inputWrap: { backgroundColor: "#fff", borderRadius: 14, borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  icon: { fontSize: 23, color: colors.greenDark },
  input: { flex: 1, padding: 14, fontSize: 15 },
  filters: { gap: 8, paddingVertical: 13 },
  filter: { backgroundColor: "#fff", borderColor: colors.line, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  count: { color: colors.muted, fontSize: 12, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
});
