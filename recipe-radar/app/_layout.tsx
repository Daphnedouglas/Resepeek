import { ArchivoBlack_400Regular } from "@expo-google-fonts/archivo-black";
import { DMSans_400Regular, DMSans_700Bold } from "@expo-google-fonts/dm-sans";
import { Fraunces_600SemiBold, Fraunces_700Bold } from "@expo-google-fonts/fraunces";
import { SpaceMono_400Regular, SpaceMono_700Bold } from "@expo-google-fonts/space-mono";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { ShareIntentProvider } from "expo-share-intent";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import "react-native-reanimated";

import { ShareIntentBridge } from "@/components/share-intent-bridge";
import { COLORS } from "@/constants/colors";
import { RecipeProvider } from "@/context/recipe-context";

function RootNavigation() {
  const [fontsLoaded] = useFonts({
    ArchivoBlack_400Regular,
    DMSans_400Regular,
    DMSans_700Bold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    SpaceMono_400Regular,
    SpaceMono_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.base }}>
        <ActivityIndicator color={COLORS.accent} size="large" />
      </View>
    );
  }

  return (
    <RecipeProvider>
      <ShareIntentBridge />
      <Stack screenOptions={{ headerShown: false, animation: "none", contentStyle: { backgroundColor: COLORS.base } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(main)" />
      </Stack>
      <StatusBar style="dark" />
    </RecipeProvider>
  );
}

export default function RootLayout() {
  return (
    <ShareIntentProvider options={{ resetOnBackground: false }}>
      <RootNavigation />
    </ShareIntentProvider>
  );
}
