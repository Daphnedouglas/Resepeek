import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useEffect, useState } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { COLORS } from "@/constants/colors";

type Props = {
  uri?: string | null;
  style: StyleProp<ViewStyle>;
  nativeControls?: boolean;
  onReady?: () => void;
};

export function RecipeVideo({ uri, style, nativeControls = true, onReady }: Props) {
  const focused = useIsFocused();
  const [mounted, setMounted] = useState(false);
  const player = useVideoPlayer(uri || null, (instance) => {
    instance.loop = false;
  });

  useEffect(() => {
    if (!focused || !uri) {
      setMounted(false);
      return;
    }
    const t = setTimeout(() => setMounted(true), 280);
    return () => {
      clearTimeout(t);
      setMounted(false);
    };
  }, [focused, uri]);

  if (!uri || !mounted) {
    return (
      <View style={[style, styles.empty]}>
        <Ionicons name="videocam-outline" size={28} color={COLORS.navIcon} />
      </View>
    );
  }

  return (
    <View collapsable={false} style={style}>
      <VideoView
        player={player}
        style={styles.fill}
        nativeControls={nativeControls}
        contentFit="contain"
        surfaceType="textureView"
        onFirstFrameRender={onReady}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    width: "100%",
    height: "100%",
    backgroundColor: "#111",
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#111",
  },
});
