import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { colors } from "@/theme/colors";
import { Logo } from "@/components/Logo";

export default function Register() {
  return (
    <View style={styles.page}>
      <Logo />
      <Text style={styles.heading}>Crea tu cuenta</Text>
      <TextInput placeholder="Nombre completo" style={styles.input} />
      <TextInput placeholder="Correo electrónico" keyboardType="email-address" style={styles.input} />
      <TextInput placeholder="Teléfono" keyboardType="phone-pad" style={styles.input} />
      <TextInput placeholder="Contraseña" secureTextEntry style={styles.input} />
      <Pressable style={styles.button} onPress={() => router.replace("/(tabs)")}>
        <Text style={styles.buttonText}>Crear cuenta</Text>
      </Pressable>
      <Text style={styles.legal}>Al crear una cuenta aceptas los términos y la política de privacidad de Akampar.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, padding: 24, justifyContent: "center" },
  heading: { fontSize: 28, fontWeight: "900", color: colors.ink, marginTop: 38, marginBottom: 20 },
  input: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 15, marginBottom: 12, fontSize: 15 },
  button: { backgroundColor: colors.green, borderRadius: 12, padding: 16, alignItems: "center", marginTop: 6 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "900" },
  legal: { textAlign: "center", color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 16 },
});
