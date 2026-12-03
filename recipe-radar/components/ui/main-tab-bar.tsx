import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

export type MainTabKey = "library" | "ask-ai" | "home" | "ingredients" | "profile";

type SideTab = {
  key: MainTabKey;
  href: "/vault" | "/ask-ai" | "/cook" | "/pantry" | "/profile";
  icon: (color: string, size: number) => React.ReactNode;
};

function LibraryIcon({ color, size }: { color: string; size: number }) {
  return (
    <View style={{ width: size + 4, height: size, alignItems: "center", justifyContent: "center" }}>
      <MaterialCommunityIcons name="book-open-variant" size={size} color={color} />
      <View style={styles.utensilBadge}>
        <MaterialCommunityIcons name="silverware-fork-knife" size={Math.round(size * 0.5)} color={color} />
      </View>
    </View>
  );
}

const LEFT: SideTab[] = [
  {
    key: "library",
    href: "/vault",
    icon: (color, size) => <LibraryIcon color={color} size={size} />,
  },
  {
    key: "ask-ai",
    href: "/ask-ai",
    icon: (color, size) => <Ionicons name="chatbubble-ellipses-outline" size={size} color={color} />,
  },
];

const RIGHT: SideTab[] = [
  {
    key: "ingredients",
    href: "/pantry",
    icon: (color, size) => <Ionicons name="nutrition-outline" size={size} color={color} />,
  },
  {
    key: "profile",
    href: "/profile",
    icon: (color, size) => <Ionicons name="person-outline" size={size} color={color} />,
  },
];

function TabSlot({
  floating,
  onPress,
  children,
}: {
  floating: boolean;
  onPress: () => void;
  children: (color: string, size: number) => React.ReactNode;
}) {
  return (
    <View collapsable={false} style={styles.slot}>
      <TouchableOpacity
        style={floating ? styles.homeBtn : styles.iconHit}
        onPress={onPress}
        activeOpacity={0.85}
      >
        {children(floating ? COLORS.navIcon : "rgba(255,255,255,0.55)", floating ? 24 : 22)}
      </TouchableOpacity>
    </View>
  );
}

type Props = {
  active: MainTabKey;
};

export const TAB_BAR_HEIGHT = 88;

export function MainTabBar({ active }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      collapsable={false}
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      <View collapsable={false} style={styles.bar}>
        <View style={styles.side}>
          {LEFT.map((tab) => (
            <TabSlot key={tab.key} floating={active === tab.key} onPress={() => router.replace(tab.href)}>
              {tab.icon}
            </TabSlot>
          ))}
        </View>

        <TabSlot floating={active === "home"} onPress={() => router.replace("/cook")}>
          {(color, size) => (
            <MaterialCommunityIcons name="chef-hat" size={size + (active === "home" ? 2 : 0)} color={color} />
          )}
        </TabSlot>

        <View style={styles.side}>
          {RIGHT.map((tab) => (
            <TabSlot key={tab.key} floating={active === tab.key} onPress={() => router.replace(tab.href)}>
              {tab.icon}
            </TabSlot>
          ))}
        </View>
      </View>
    </View>
  );
}

const BAR_H = 58;
const HOME = 46;

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 22,
    paddingTop: 10,
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  bar: {
    height: BAR_H,
    backgroundColor: COLORS.navBar,
    borderRadius: BAR_H / 2,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    overflow: "hidden",
  },
  side: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
  },
  slot: {
    width: HOME + 8,
    height: BAR_H,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  homeBtn: {
    width: HOME,
    height: HOME,
    borderRadius: HOME / 2,
    backgroundColor: COLORS.navHome,
    borderWidth: 3,
    borderColor: COLORS.navBar,
    alignItems: "center",
    justifyContent: "center",
  },
  utensilBadge: {
    position: "absolute",
    right: -4,
    bottom: -2,
  },
});
