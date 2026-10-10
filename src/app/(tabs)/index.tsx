import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { categories, products } from "@/data/mock";
import { ProductCard } from "@/components/ProductCard";

export default function Home() {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.location}>⌖ Medellín</Text>
          <Text style={styles.title}>Hola, aventurero 🤠</Text>
        </View>
        <Pressable onPress={() => router.push("/(tabs)/profile")}><Text style={styles.avatar}>V</Text></Pressable>
      </View>

      <Pressable onPress={() => router.push("/(tabs)/search")} style={styles.search}>
        <TextInput editable={false} placeholder="¿Qué estás buscando?" placeholderTextColor={colors.muted} />
        <Text style={styles.searchIcon}>⌕</Text>
      </Pressable>

      <Text style={styles.section}>Categorías</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {categories.slice(0, 8).map(c => (
          <Pressable key={c.id} style={styles.category} onPress={() => router.push({ pathname: "/(tabs)/search", params: { category: c.name } })}>
            <Text style={styles.catIcon}>{c.icon}</Text>
            <Text style={styles.catName}>{c.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Pressable style={styles.sportRow} onPress={() => router.push({ pathname: "/(tabs)/search", params: { category: "Tiro deportivo" } })}>
        <Text style={styles.sportIcon}>🎯</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.sportTitle}>Tiro deportivo</Text>
          <Text style={styles.sportSub}>Explora artículos permitidos y regulados por categoría.</Text>
        </View>
        <Text style={styles.arrow}>›</Text>
      </Pressable>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Cerca de ti</Text>
        <Text style={styles.link}>Ver todo</Text>
      </View>

      <View style={styles.grid}>
        {products.slice(0, 4).map(p => <ProductCard key={p.id} product={p} />)}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, paddingBottom: 30 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  location: { color: colors.greenDark, fontWeight: "800", fontSize: 13 },
  title: { color: colors.ink, fontSize: 22, fontWeight: "900", marginTop: 3 },
  avatar: { backgroundColor: colors.greenSoft, color: colors.greenDark, fontWeight: "900", fontSize: 18, width: 42, height: 42, textAlign: "center", paddingTop: 10, borderRadius: 21 },
  search: { backgroundColor: "#fff", borderColor: colors.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, flexDirection: "row", alignItems: "center" },
  searchIcon: { fontSize: 24, color: colors.greenDark },
  section: { fontSize: 18, fontWeight: "900", color: colors.ink, marginTop: 22, marginBottom: 12 },
  category: { width: 78, alignItems: "center" },
  catIcon: { backgroundColor: "#fff", width: 58, height: 58, borderRadius: 29, textAlign: "center", paddingTop: 16, fontSize: 24 },
  catName: { fontSize: 11, fontWeight: "700", color: colors.ink, textAlign: "center", marginTop: 5 },
  sportRow: { marginTop: 18, padding: 14, borderRadius: 16, backgroundColor: colors.greenSoft, flexDirection: "row", alignItems: "center", gap: 12 },
  sportIcon: { fontSize: 30 },
  sportTitle: { fontSize: 15, fontWeight: "900", color: colors.greenDark },
  sportSub: { fontSize: 11, color: colors.muted, marginTop: 3 },
  arrow: { fontSize: 28, color: colors.greenDark },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  link: { color: colors.greenDark, fontWeight: "800", fontSize: 13 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
});
