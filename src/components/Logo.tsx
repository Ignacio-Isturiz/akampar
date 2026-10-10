import { Text, View } from "react-native";
import { colors } from "@/theme/colors";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={{
        fontSize: 34,
        fontWeight: "900",
        letterSpacing: -1.5,
        color: light ? "#FFFFFF" : colors.ink,
      }}>
        AKAMPAR
      </Text>
      <Text style={{
        fontSize: 11,
        letterSpacing: 2.2,
        fontWeight: "700",
        color: light ? "#DDE7C7" : colors.green,
        marginTop: -2,
      }}>
        VIVE LA AVENTURA
      </Text>
    </View>
  );
}
