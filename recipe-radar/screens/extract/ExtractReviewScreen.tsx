import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PressInButton } from "@/components/ui/press-in-button";
import { StripedProgress } from "@/components/ui/striped-progress";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";

const DINO_LOAD = require("@/assets/images/dinoload.gif");
const DINO = require("@/assets/images/resepeek-dino-splash.png");

const CHOMP_LINES = [
  "Chef Chomp is watching the video to write down the recipe...",
  "Sniffing out the ingredients hidden in the TikTok data...",
  "Binge-watching the clip so you don't have to...",
  "Turning this video into a step-by-step recipe...",
  "Chef Chomp is cooking up your recipe data...",
];

const LOGS = [
  { tag: "0.3s", text: "Video stream buffered & keyframes captured", tone: "ok" as const },
  { tag: "1.1s", text: "Audio stem isolated (vocal track clean)", tone: "ok" as const },
  { tag: "2.4s", text: "Whisper speech-to-text transcript generated", tone: "ok" as const },
  { tag: "3.8s", text: "EXTRACTING INGREDIENTS & GRAMMAGE", tone: "hot" as const },
  { tag: "WAIT", text: "Structuring chronological heat settings & steps", tone: "wait" as const },
];

export default function ExtractReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { url, recipeData, displayRecipe, extractStatus, extractError, extractFromCache, abortExtract } =
    useRecipe();
  const cached = extractFromCache && extractStatus === "success" && !!recipeData;
  const [progress, setProgress] = useState(12);
  const [logCount, setLogCount] = useState(1);
  const [chompLine, setChompLine] = useState(0);
  const [showDino, setShowDino] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowDino(true), 80);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (extractStatus !== "success" || !recipeData || extractFromCache) return;
    setProgress(100);
    setLogCount(LOGS.length);
    const t = setTimeout(() => {
      router.replace("/recipe");
    }, 400);
    return () => clearTimeout(t);
  }, [extractStatus, recipeData, extractFromCache, router]);

  useEffect(() => {
    if (extractStatus !== "running") return;
    setProgress(12);
    setLogCount(1);
    const tick = setInterval(() => {
      setProgress((p) => Math.min(92, p + 3));
      setLogCount((n) => Math.min(LOGS.length, n + 1));
    }, 900);
    return () => clearInterval(tick);
  }, [extractStatus, url]);

  useEffect(() => {
    if (extractStatus !== "running") return;
    setChompLine(0);
    const tick = setInterval(() => {
      setChompLine((index) => (index + 1) % CHOMP_LINES.length);
    }, 3000);
    return () => clearInterval(tick);
  }, [extractStatus, url]);

  const ingredients = recipeData?.ingredients ?? [];
  const shown = ingredients.slice(0, 6);
  const extra = Math.max(0, ingredients.length - shown.length);
  const step = Math.min(5, Math.max(1, Math.ceil((progress / 100) * 5)));
  const eta = extractStatus === "success" ? 0 : Math.max(1, Math.round((100 - progress) / 12));
  const match = extractStatus === "success" ? "98.4%" : `${Math.min(97, 70 + Math.round(progress / 5))}%`;

  const visibleLogs = useMemo(() => LOGS.slice(0, logCount), [logCount]);

  const goBack = () => {
    if (extractStatus === "running") abortExtract();
    router.replace("/cook");
  };

  const title = (displayRecipe?.title || recipeData?.title || "Saved recipe").trim();
  const ingredientCount = recipeData?.ingredients?.length ?? 0;
  const stepCount = recipeData?.steps?.length ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={goBack} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={18} color={COLORS.ink} />
        </TouchableOpacity>
        <View style={styles.titleRow}>
          <Text style={styles.headerTitle}>{cached ? "ALREADY EXTRACTED" : "EXTRACTION REVIEW"}</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 12) + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {extractStatus === "error" ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>COULD NOT COOK THIS VIDEO</Text>
            <Text style={styles.errorBody}>
              {extractError || "Check the link and that the backend is reachable."}
            </Text>
            <TouchableOpacity style={styles.errorBtn} onPress={() => router.replace("/cook")} activeOpacity={0.85}>
              <Text style={styles.errorBtnText}>BACK TO HOME</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {cached ? (
          <View style={styles.cachedCard}>
            <View style={styles.cachedBadge}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.ink} />
              <Text style={styles.cachedBadgeText}>SAVED IN VAULT</Text>
            </View>
            <Image source={DINO} style={styles.cachedDino} contentFit="contain" />
            <Text style={styles.cachedKicker}>THIS RECIPE HAS BEEN EXTRACTED BEFORE</Text>
            <Text style={styles.cachedTitle}>{title}</Text>
            <View style={styles.cachedMeta}>
              <Text style={styles.cachedMetaText}>{ingredientCount} INGREDIENTS</Text>
              <Text style={styles.cachedDot}>•</Text>
              <Text style={styles.cachedMetaText}>{stepCount} STEPS</Text>
            </View>
            <PressInButton
              label="OPEN RECIPE"
              icon={<Ionicons name="restaurant-outline" size={16} color={COLORS.ink} />}
              onPress={() => router.replace("/recipe")}
            />
            <TouchableOpacity style={styles.cachedHome} onPress={goBack} activeOpacity={0.8}>
              <Text style={styles.cachedHomeText}>BACK TO HOME</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <>
        <View style={styles.card}>
          <View style={styles.whisperRow}>
            <View style={styles.whisperBanner}>
              <Ionicons name="pulse" size={14} color={COLORS.ink} />
              <Text style={styles.whisperText}>WHISPER AUDIO ENGAGED</Text>
            </View>
            <View style={styles.bars}>
              {[8, 14, 10, 16, 9].map((h, i) => (
                <View key={i} style={[styles.bar, { height: h }]} />
              ))}
            </View>
          </View>

          <View collapsable={false} style={styles.dinoWrap}>
            {showDino ? (
              <Image source={DINO_LOAD} style={styles.dino} contentFit="contain" />
            ) : (
              <View style={styles.dino} />
            )}
          </View>
          <View style={styles.quote}>
            <Text style={styles.quoteText}>
              {extractStatus === "success"
                ? "Recipe ready. Opening overview..."
                : CHOMP_LINES[chompLine]}
            </Text>
          </View>
        </View>

        <View style={styles.pctRow}>
          <Text style={styles.pct}>{progress}% RECIPE EXTRACTION PROGRESS</Text>
          <View>
            <Text style={styles.eta}>ETA ~{eta} SEC</Text>
            <Text style={styles.step}>STEP {step} OF 5</Text>
          </View>
        </View>
        <View collapsable={false} style={styles.barWrap}>
          <StripedProgress progress={progress} />
        </View>

        <View style={styles.discHead}>
          <Text style={styles.discTitle}>EXTRACTED DISCOVERIES</Text>
          <View style={styles.matchBox}>
            <Text style={styles.matchText}>{match} MATCH</Text>
          </View>
        </View>

        <View style={styles.detected}>
          <Ionicons name="restaurant-outline" size={16} color={COLORS.ink} />
          <Text style={styles.detectedText} numberOfLines={2}>
            DETECTED RECIPE: {recipeData?.title ? recipeData.title.toUpperCase() : "SCANNING TITLE..."}
          </Text>
        </View>

        <View style={styles.ingHead}>
          <Text style={styles.ingLabel}>
            ISOLATED INGREDIENTS ({shown.length}/{Math.max(shown.length, ingredients.length || 9)} FOUND)
          </Text>
          <Text style={styles.parsing}>{extractStatus === "success" ? "LOCKED" : "PARSING..."}</Text>
        </View>
        <View style={styles.tags}>
          {shown.length
            ? shown.map((item, index) => (
                <View key={`${item.name}-${index}`} style={styles.tag}>
                  <Ionicons name="checkmark" size={12} color={COLORS.live} />
                  <Text style={styles.tagText}>{item.name}</Text>
                </View>
              ))
            : ["Listening for pantry items..."].map((label) => (
                <View key={label} style={styles.tag}>
                  <Text style={styles.tagText}>{label}</Text>
                </View>
              ))}
          {extra > 0 || extractStatus === "running" ? (
            <View style={[styles.tag, styles.tagAccent]}>
              <Text style={styles.tagText}>
                {extra > 0 ? `• ${extra} more syncing...` : "• more syncing..."}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.console}>
          <View style={styles.consoleHead}>
            <View style={styles.dots}>
              <View style={[styles.dot, { backgroundColor: "#E07A5F" }]} />
              <View style={[styles.dot, { backgroundColor: COLORS.accent }]} />
              <View style={[styles.dot, { backgroundColor: COLORS.live }]} />
            </View>
            <Text style={styles.consoleTitle}>CONSOLE // DECODER_FEED</Text>
            <Text style={styles.stream}>STREAM ACTIVE</Text>
          </View>
          {visibleLogs.map((line) => (
            <Text
              key={line.tag + line.text}
              style={[
                styles.log,
                line.tone === "ok" && styles.logOk,
                line.tone === "hot" && styles.logHot,
                line.tone === "wait" && styles.logWait,
              ]}
            >
              [{line.tag}] {line.tone === "ok" ? "✓" : line.tone === "hot" ? "⚡" : "⏳"} {line.text}
            </Text>
          ))}
        </View>

        <TouchableOpacity style={styles.bgBtn} onPress={() => router.replace("/cook")} activeOpacity={0.85}>
          <View style={styles.bgCopy}>
            <Text style={styles.bgTitle}>RUN IN BACKGROUND</Text>
            <Text style={styles.bgSub}>Return home while the parser keeps working.</Text>
          </View>
          <View style={styles.bell}>
            <Ionicons name="notifications-outline" size={16} color={COLORS.navIcon} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.abort} onPress={goBack} activeOpacity={0.8}>
          <Text style={styles.abortText}>ⓧ  ABORT EXTRACTION PIPELINE</Text>
        </TouchableOpacity>
        </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const BORDER = 3;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.base,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 14,
    color: COLORS.ink,
  },
  headerSpacer: {
    width: 36,
    height: 36,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  card: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    marginBottom: 16,
  },
  whisperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  whisperBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  whisperText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 18,
  },
  bar: {
    width: 4,
    backgroundColor: COLORS.ink,
  },
  dinoWrap: {
    alignItems: "center",
    paddingVertical: 4,
    backgroundColor: COLORS.card,
    marginBottom: 8,
    overflow: "hidden",
  },
  dino: {
    width: "100%",
    height: 168,
    backgroundColor: "transparent",
  },
  quote: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    padding: 8,
    minHeight: 52,
    justifyContent: "center",
  },
  quoteText: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 11,
    color: COLORS.ink,
    textAlign: "center",
  },
  pctRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 8,
    gap: 8,
  },
  pct: {
    flex: 1,
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 16,
    color: COLORS.ink,
  },
  eta: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.chili,
    textAlign: "right",
  },
  step: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    textAlign: "right",
  },
  barWrap: {
    marginBottom: 18,
  },
  discHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  discTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  matchBox: {
    backgroundColor: COLORS.live,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  matchText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.navIcon,
  },
  detected: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 10,
    marginBottom: 12,
  },
  detectedText: {
    flex: 1,
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.ink,
  },
  ingHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  ingLabel: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    flex: 1,
  },
  parsing: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.chili,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tagAccent: {
    backgroundColor: COLORS.accent,
  },
  tagText: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  console: {
    backgroundColor: COLORS.ink,
    padding: 12,
    marginBottom: 16,
  },
  consoleHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  dots: {
    flexDirection: "row",
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  consoleTitle: {
    flex: 1,
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.navIcon,
  },
  stream: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.live,
  },
  log: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    lineHeight: 16,
    marginBottom: 4,
    color: COLORS.navIcon,
  },
  logOk: {
    color: COLORS.live,
  },
  logHot: {
    color: COLORS.accent,
  },
  logWait: {
    color: "rgba(241,250,238,0.55)",
  },
  bgBtn: {
    flexDirection: "row",
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    minHeight: 54,
    marginBottom: 12,
  },
  bgCopy: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  bgTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  bgSub: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    marginTop: 2,
  },
  bell: {
    width: 54,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  abort: {
    alignItems: "center",
    paddingVertical: 8,
  },
  abortText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.chili,
  },
  errorBox: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 14,
    marginBottom: 14,
  },
  errorTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 14,
    color: COLORS.ink,
  },
  errorBody: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 11,
    color: COLORS.ink,
    marginTop: 8,
    lineHeight: 16,
  },
  errorBtn: {
    marginTop: 12,
    backgroundColor: COLORS.ink,
    paddingVertical: 10,
    alignItems: "center",
  },
  errorBtnText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.navIcon,
  },
  cachedCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 16,
    marginTop: 8,
  },
  cachedBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.live,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 10,
  },
  cachedBadgeText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  cachedDino: {
    width: "100%",
    height: 92,
    marginBottom: 10,
  },
  cachedKicker: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
    marginBottom: 6,
  },
  cachedTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 20,
    color: COLORS.ink,
    lineHeight: 24,
    marginBottom: 8,
  },
  cachedMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  cachedMetaText: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  cachedDot: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  cachedHome: {
    alignItems: "center",
    paddingVertical: 12,
  },
  cachedHomeText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.ink,
  },
});
