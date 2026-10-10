import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { products, money } from "@/data/mock";
import { colors } from "@/theme/colors";

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = products.find(p => p.id === id) ?? products[0];
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={styles.page} contentContainerStyle={{ paddingBottom: 35 }}>
        <Image source={{ uri: product.image }} style={styles.hero} />
        <View style={styles.content}>
          <Text style={styles.category}>{product.category}</Text>
          <Text style={styles.title}>{product.title}</Text>
          <Text style={styles.price}>{money(product.price)}</Text>
          {product.negotiable && <Text style={styles.badge}>NEGOCIABLE</Text>}
          <Text style={styles.meta}>📍 {product.location} · {product.distance} · Publicado recientemente</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Detalles</Text>
            <Text style={styles.detail}>Marca: {product.brand}</Text>
            {product.size && <Text style={styles.detail}>Talla: {product.size}</Text>}
            <Text style={styles.detail}>Estado: {product.condition}</Text>
          </View>
          <Text style={styles.cardTitle}>Descripción</Text>
          <Text style={styles.description}>{product.description}</Text>
          <View style={styles.seller}>
            <View style={styles.sellerAvatar}><Text style={{ fontWeight: "900", color: colors.greenDark }}>{product.seller.slice(0,2).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: "900" }}>{product.seller}</Text><Text style={{ color: colors.greenDark }}>★ {product.rating} · 23 ventas</Text></View>
            <Pressable style={styles.follow}><Text style={{ color: colors.greenDark, fontWeight: "800" }}>Seguir</Text></Pressable>
          </View>
          <View style={styles.actions}>
            <Pressable style={styles.offer} onPress={() => router.push(`/chat/${product.id}`)}><Text style={styles.offerText}>Hacer oferta</Text></Pressable>
            <Pressable style={styles.chat} onPress={() => router.push(`/chat/${product.id}`)}><Text style={styles.chatText}>Chat</Text></Pressable>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  hero: { width: "100%", height: 340, backgroundColor: colors.line },
  content: { padding: 18 },
  category: { color: colors.greenDark, fontWeight: "800", fontSize: 12, textTransform: "uppercase" },
  title: { fontSize: 27, fontWeight: "900", color: colors.ink, marginTop: 5 },
  price: { fontSize: 24, fontWeight: "900", color: colors.greenDark, marginTop: 6 },
  badge: { alignSelf: "flex-start", backgroundColor: "#F5E4CF", color: "#9B5B17", fontWeight: "900", fontSize: 10, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, marginTop: 8 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 10 },
  card: { backgroundColor: "#fff", padding: 15, borderRadius: 16, marginVertical: 18, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontSize: 17, fontWeight: "900", marginTop: 5, marginBottom: 8 },
  detail: { color: colors.muted, marginTop: 5 },
  description: { color: colors.muted, lineHeight: 21 },
  seller: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 22, padding: 13, backgroundColor: "#fff", borderRadius: 16 },
  sellerAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" },
  follow: { borderWidth: 1, borderColor: colors.green, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  offer: { flex: 1, borderWidth: 1, borderColor: colors.green, borderRadius: 13, padding: 15, alignItems: "center" },
  offerText: { color: colors.greenDark, fontWeight: "900" },
  chat: { flex: 1, backgroundColor: colors.green, borderRadius: 13, padding: 15, alignItems: "center" },
  chatText: { color: "#fff", fontWeight: "900" },
});
