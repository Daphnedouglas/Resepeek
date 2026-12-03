import { Stack } from "expo-router";

import { COLORS } from "@/constants/colors";

export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.base },
        headerTintColor: COLORS.ink,
        headerTitleStyle: { fontFamily: "Fraunces_600SemiBold", fontSize: 18 },
        contentStyle: { backgroundColor: COLORS.base },
        animation: "none",
        freezeOnBlur: true,
        gestureEnabled: false,
      }}
    >
      <Stack.Screen name="cook" options={{ headerShown: false }} />
      <Stack.Screen name="vault" options={{ headerShown: false }} />
      <Stack.Screen name="ask-ai" options={{ headerShown: false }} />
      <Stack.Screen name="pantry" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="extract-review" options={{ headerShown: false }} />
      <Stack.Screen name="recipe" options={{ headerShown: false }} />
      <Stack.Screen name="cook-session" options={{ headerShown: false }} />
    </Stack>
  );
}
