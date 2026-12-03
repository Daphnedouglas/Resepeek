import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useShareIntentContext } from "expo-share-intent";
import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { StripedProgress } from "@/components/ui/striped-progress";
import { COLORS } from "@/constants/colors";

const DINO = require("@/assets/images/resepeek-dino-splash.png");

export default function SplashScreen() {
  const router = useRouter();
  const { hasShareIntent } = useShareIntentContext();
  const [progress, setProgress] = useState(8);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(18)).current;
  const navigated = useRef(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);

  useEffect(() => {
    if (hasShareIntent) {
      navigated.current = true;
    }
  }, [hasShareIntent]);

  useEffect(() => {
    const started = Date.now();
    const duration = 2600;
    const tick = setInterval(() => {
      const next = Math.min(100, Math.round(((Date.now() - started) / duration) * 100));
      setProgress(next);
      if (next >= 100 && !navigated.current) {
        navigated.current = true;
        clearInterval(tick);
        router.replace("/login");
      }
    }, 50);

    return () => clearInterval(tick);
  }, [router]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right", "bottom"]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <View style={styles.grid}>
          {Array.from({ length: 9 }).map((_, index) => (
            <View key={index} style={styles.gridDot} />
          ))}
        </View>
      </View>

      <Animated.View style={[styles.center, { opacity: fade, transform: [{ translateY: rise }] }]}>
        <View style={styles.cardWrap}>
          <View style={styles.shadow} />
          <View style={styles.card}>
            <View style={styles.aiTag}>
              <Text style={styles.aiText}>AI</Text>
              <View style={styles.aiFold} />
            </View>

            <Image source={DINO} style={styles.dino} contentFit="contain" />
            <Text style={styles.brand}>RESEPEEK</Text>

            <View style={styles.slogan}>
              <Text style={styles.sloganText}>FROM VIDEO FEED TO YOUR PLATE</Text>
            </View>
            <Text style={styles.sub}>[ Cook what you watch ]</Text>
          </View>
        </View>
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.loadCard}>
          <View style={styles.loadRow}>
            <View style={styles.loadLeft}>
              <View style={styles.loadDot} />
              <Text style={styles.loadLabel}>PREPARING RECIPE ENGINE...</Text>
            </View>
            <View style={styles.percentBox}>
              <Text style={styles.percent}>{progress}%</Text>
            </View>
          </View>
          <StripedProgress progress={progress} />
        </View>

        <Text style={styles.meta}>Syncing pantry staples • Decrypting TikTok ingredients</Text>
        <View style={styles.rule} />
        <Text style={styles.footer}>Credit to Daphne • 2026</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.base,
    paddingHorizontal: 22,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  headerSpacer: {
    flex: 1,
  },
  grid: {
    width: 28,
    height: 28,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
    justifyContent: "center",
    alignContent: "center",
  },
  gridDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.ink,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    paddingVertical: 12,
  },
  cardWrap: {
    width: "100%",
    alignSelf: "center",
  },
  shadow: {
    position: "absolute",
    top: 8,
    left: 8,
    right: -8,
    bottom: -8,
    backgroundColor: COLORS.ink,
    borderRadius: 36,
  },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 4,
    borderColor: COLORS.ink,
    borderRadius: 36,
    paddingHorizontal: 22,
    paddingTop: 36,
    paddingBottom: 28,
    alignItems: "center",
  },
  aiTag: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: COLORS.accent,
    borderWidth: 3,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  aiText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 11,
    color: COLORS.ink,
  },
  aiFold: {
    position: "absolute",
    right: -3,
    top: -3,
    width: 10,
    height: 10,
    backgroundColor: COLORS.card,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: COLORS.ink,
  },
  dino: {
    width: 200,
    height: 200,
    marginTop: 8,
    backgroundColor: "transparent",
  },
  brand: {
    marginTop: 6,
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 42,
    letterSpacing: 1,
    color: COLORS.ink,
  },
  slogan: {
    marginTop: 10,
    backgroundColor: COLORS.accent,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sloganText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 10,
    letterSpacing: 0.4,
    color: COLORS.ink,
  },
  sub: {
    marginTop: 12,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 12,
    color: COLORS.ink,
  },
  bottom: {
    paddingBottom: 10,
  },
  loadCard: {
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 12,
    gap: 10,
    backgroundColor: COLORS.card,
  },
  loadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  loadLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  loadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.ink,
  },
  loadLabel: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
    flexShrink: 1,
  },
  percentBox: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: COLORS.base,
  },
  percent: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 12,
    color: COLORS.ink,
  },
  meta: {
    marginTop: 12,
    textAlign: "center",
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  rule: {
    height: 2,
    backgroundColor: COLORS.ink,
    marginTop: 14,
    opacity: 0.35,
  },
  footer: {
    marginTop: 10,
    textAlign: "center",
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
});
