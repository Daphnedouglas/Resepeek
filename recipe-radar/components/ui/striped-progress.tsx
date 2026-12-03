import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { COLORS } from "@/constants/colors";

type Props = {
  progress: number;
  label?: string;
};

export function StripedProgress({ progress, label }: Props) {
  const pct = Math.max(0, Math.min(100, progress));

  return (
    <View collapsable={false} style={styles.track}>
      <View style={[styles.fill, { width: `${pct}%` }]} />
      {label ? (
        <View style={styles.labelWrap} pointerEvents="none">
          <Text style={styles.label}>{label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 22,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    overflow: "hidden",
    justifyContent: "center",
  },
  fill: {
    height: "100%",
    backgroundColor: COLORS.accent,
  },
  labelWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
});
