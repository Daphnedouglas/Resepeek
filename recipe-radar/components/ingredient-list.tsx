import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { COLORS } from "@/constants/colors";
import { vegIngredientName } from "@/lib/veg-swap";
import type { Ingredient } from "@/types/recipe";

type Props = {
  ingredients: Ingredient[];
  isVegMode: boolean;
  checked: { [key: number]: boolean };
  onToggle: (index: number) => void;
};

export function IngredientList({ ingredients, isVegMode, checked, onToggle }: Props) {
  return (
    <View style={styles.list}>
      {ingredients.map((item, index) => {
        const isChecked = !!checked[index];
        const displayName = vegIngredientName(item, isVegMode);
        const isSub = isVegMode && displayName !== item.name;

        return (
          <TouchableOpacity
            key={`${item.name}-${index}`}
            style={styles.row}
            onPress={() => onToggle(index)}
            activeOpacity={0.7}
          >
            <View style={[styles.box, isChecked && styles.boxChecked]}>
              {isChecked ? <Text style={styles.check}>✓</Text> : null}
            </View>
            <Text style={[styles.name, isChecked && styles.struck]}>{displayName}</Text>
            {isSub ? <Text style={styles.badge}>SUB</Text> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.oliveSoft,
    marginRight: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  boxChecked: {
    backgroundColor: COLORS.olive,
    borderColor: COLORS.olive,
  },
  check: {
    color: COLORS.white,
    fontSize: 13,
    fontFamily: "DMSans_700Bold",
  },
  name: {
    flex: 1,
    fontSize: 16,
    color: COLORS.charcoal,
    fontFamily: "DMSans_400Regular",
  },
  struck: {
    textDecorationLine: "line-through",
    color: COLORS.muted,
  },
  badge: {
    backgroundColor: COLORS.amber,
    color: COLORS.ink,
    fontSize: 10,
    fontFamily: "DMSans_700Bold",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: "hidden",
  },
});
