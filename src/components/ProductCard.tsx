import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Product, money } from "@/data/mock";
import { colors } from "@/theme/colors";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Pressable style={styles.card} onPress={() => router.push(`/product/${product.id}`)}>
      <Image source={{ uri: product.image }} style={styles.image} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>{product.title}</Text>
        <Text style={styles.price}>{money(product.price)}</Text>
        <Text style={styles.meta}>{product.location} · {product.distance}</Text>
        <Text style={styles.condition}>{product.condition} · {product.brand}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "48%",
    backgroundColor: colors.surface,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  image: { width: "100%", height: 145, backgroundColor: colors.line },
  body: { padding: 11 },
  title: { fontSize: 14, fontWeight: "800", color: colors.ink },
  price: { fontSize: 16, fontWeight: "900", color: colors.greenDark, marginTop: 4 },
  meta: { fontSize: 11, color: colors.muted, marginTop: 5 },
  condition: { fontSize: 11, color: colors.muted, marginTop: 3 },
});
