import { Ionicons } from "@expo/vector-icons";
import React, { useRef, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { COLORS } from "@/constants/colors";

const SHIFT = 4;
const HEIGHT = 52;
const BORDER = 3;

type Props = {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  busy?: boolean;
};

export function PressInButton({ label, onPress, icon, style, disabled, busy }: Props) {
  const pressAnim = useRef(new Animated.Value(0)).current;
  const sink = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [0, SHIFT] });
  const locked = disabled || busy;

  return (
    <View collapsable={false} style={[styles.wrap, style, locked && styles.wrapOff]}>
      <View style={styles.shadow} />
      <Pressable
        style={styles.hit}
        disabled={locked}
        onPress={onPress}
        onPressIn={() => Animated.timing(pressAnim, { toValue: 1, duration: 70, useNativeDriver: true }).start()}
        onPressOut={() => Animated.timing(pressAnim, { toValue: 0, duration: 110, useNativeDriver: true }).start()}
      >
        <Animated.View style={[styles.face, { transform: [{ translateX: sink }, { translateY: sink }] }]}>
          <View style={styles.copy}>
            {busy ? <ActivityIndicator color={COLORS.ink} /> : icon}
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View style={styles.arrow}>
            <Ionicons name="arrow-forward" size={16} color={COLORS.card} />
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: HEIGHT + SHIFT,
    overflow: "hidden",
  },
  wrapOff: {
    opacity: 0.7,
  },
  hit: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  shadow: {
    position: "absolute",
    top: SHIFT,
    left: SHIFT,
    right: 0,
    height: HEIGHT,
    backgroundColor: COLORS.ink,
  },
  face: {
    position: "absolute",
    top: 0,
    left: 0,
    right: SHIFT,
    height: HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
  },
  copy: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 10,
  },
  label: {
    flexShrink: 1,
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
    letterSpacing: 0.4,
  },
  arrow: {
    width: HEIGHT,
    height: HEIGHT - BORDER * 2,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
});
