import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { COLORS } from "@/constants/colors";
import { formatStepIngredient, ingredientsForStep } from "@/lib/step-ingredients";
import type { Ingredient, RecipeStep } from "@/types/recipe";

type Props = {
  step: RecipeStep;
  ingredients: Ingredient[];
  multiplier?: number;
  emptyMode?: "badge" | "hidden";
};

export function StepIngredientTags({ step, ingredients, multiplier = 1, emptyMode = "badge" }: Props) {
  const items = ingredientsForStep(step, ingredients);
  if (!items.length) {
    if (emptyMode === "hidden") return null;
    return (
      <View style={styles.emptyBadge}>
        <Text style={styles.emptyText}>Tiada bahan tambahan</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {items.map((item, index) => (
        <View key={`${item.name}-${index}`} style={styles.tag}>
          <Text style={styles.tagText}>{formatStepIngredient(item, multiplier)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  tag: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  emptyBadge: {
    alignSelf: "flex-start",
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.ink,
    backgroundColor: "transparent",
    paddingHorizontal: 7,
    paddingVertical: 3,
    opacity: 0.55,
  },
  emptyText: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 8,
    color: COLORS.ink,
    letterSpacing: 0.3,
  },
});
