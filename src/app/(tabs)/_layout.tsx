
import { Tabs } from "expo-router";
import { colors } from "@/theme/colors";
import { Text } from "react-native";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.greenDark,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 72,
          paddingTop: 7,
          paddingBottom: 9,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: () => <Text>⌂</Text>,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: "Buscar",
          tabBarIcon: () => <Text>⌕</Text>,
        }}
      />
      <Tabs.Screen
        name="sell"
        options={{
          title: "Vender",
          tabBarIcon: () => <Text>+</Text>,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Mensajes",
          tabBarIcon: () => <Text>□</Text>,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: () => <Text>○</Text>,
        }}
      />
    </Tabs>
  );
}
