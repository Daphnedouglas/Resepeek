import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { COLORS } from "@/constants/colors";
import type { RecipeStep } from "@/types/recipe";

type Props = {
  steps: RecipeStep[];
  onPlay: (startTime: number, endTime: number) => void;
};

export function StepList({ steps, onPlay }: Props) {
  return (
    <View style={styles.list}>
      {steps.map((step, index) => (
        <View key={`step-${index}`} style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.number}>Step {index + 1}</Text>
            <TouchableOpacity
              style={styles.play}
              onPress={() => onPlay(step.startTime, step.endTime)}
              activeOpacity={0.85}
            >
              <Text style={styles.playText}>Play clip</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.description}>{step.description}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  card: {
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  number: {
    fontFamily: "Fraunces_600SemiBold",
    fontSize: 17,
    color: COLORS.olive,
  },
  play: {
    backgroundColor: COLORS.chili,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  playText: {
    color: COLORS.white,
    fontSize: 12,
    fontFamily: "DMSans_700Bold",
    letterSpacing: 0.2,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.charcoal,
    fontFamily: "DMSans_400Regular",
  },
});
