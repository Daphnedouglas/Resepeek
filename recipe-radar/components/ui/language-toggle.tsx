import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";

export function LanguageToggle() {
  const { translateToEnglish, setTranslateToEnglish } = useRecipe();

  const chooseLanguage = () => {
    Alert.alert("Recipe language", "Show this recipe in Malay or English.", [
      { text: "Bahasa Melayu", onPress: () => setTranslateToEnglish(false) },
      { text: "English", onPress: () => setTranslateToEnglish(true) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  return (
    <TouchableOpacity style={styles.hit} onPress={chooseLanguage} activeOpacity={0.7}>
      <View style={styles.inner}>
        <Ionicons name="language-outline" size={22} color={COLORS.ink} />
        <Text style={styles.lang}>{translateToEnglish ? "EN" : "BM"}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  hit: {
    minWidth: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  lang: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
});
