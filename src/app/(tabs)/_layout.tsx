import { Tabs } from "expo-router";
import { colors } from "@/theme/colors";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.greenDark,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { height: 72, paddingTop: 7, paddingBottom: 9 },
    }}>
      <Tabs.Screen name="index" options={{ title: "Inicio", tabBarIcon: () => "⌂" }} />
      <Tabs.Screen name="search" options={{ title: "Buscar", tabBarIcon: () => "⌕" }} />
      <Tabs.Screen name="sell" options={{ title: "Vender", tabBarIcon: () => "＋" }} />
      <Tabs.Screen name="messages" options={{ title: "Mensajes", tabBarIcon: () => "▢" }} />
      <Tabs.Screen name="profile" options={{ title: "Perfil", tabBarIcon: () => "○" }} />
    </Tabs>
  );
}
