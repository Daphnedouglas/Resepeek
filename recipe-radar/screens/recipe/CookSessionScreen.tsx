import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useVideoPlayer, VideoView } from "expo-video";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguageToggle } from "@/components/ui/language-toggle";
import { PressInButton } from "@/components/ui/press-in-button";
import { StripedProgress } from "@/components/ui/striped-progress";
import { StepIngredientTags } from "@/components/ui/step-ingredient-tags";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
import { vegIngredients, vegStepText } from "@/lib/veg-swap";
import type { RecipeStep } from "@/types/recipe";

const BORDER = 3;

function parseStartIndex(raw: string | string[] | undefined, max: number) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number.parseInt(value ?? "0", 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, Math.max(0, max));
}

export default function CookSessionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { step: stepParam } = useLocalSearchParams<{ step?: string }>();
  const { displayRecipe, videoUrl, servingMultiplier, isVegMode } = useRecipe();
  const recipeData = displayRecipe;
  const steps = recipeData?.steps ?? [];
  const [index, setIndex] = useState(() => parseStartIndex(stepParam, steps.length - 1));
  const [allowVideo, setAllowVideo] = useState(false);
  const [stepPickerOpen, setStepPickerOpen] = useState(false);
  const stopTimeRef = useRef<number | null>(null);
  const footerInset = Math.max(insets.bottom, 12);
  const player = useVideoPlayer(videoUrl || null, (instance) => {
    instance.loop = false;
    instance.pause();
    instance.timeUpdateEventInterval = 0.1;
  });

  useEffect(() => {
    if (!recipeData) router.replace("/cook");
  }, [recipeData, router]);

  useEffect(() => {
    if (!videoUrl) return;
    player.replace(videoUrl);
  }, [player, videoUrl]);

  useEffect(() => {
    if (!focused) {
      setAllowVideo(false);
      return;
    }
    const t = setTimeout(() => setAllowVideo(true), 280);
    return () => clearTimeout(t);
  }, [focused]);

  useEffect(() => {
    setIndex(parseStartIndex(stepParam, steps.length - 1));
  }, [stepParam, steps.length]);

  const step: RecipeStep | undefined = steps[index];
  const progress = steps.length ? ((index + 1) / steps.length) * 100 : 0;
  const isLast = index >= steps.length - 1;
  const footerLabel = isLast ? "FINISH COOKING" : `NEXT: STEP ${index + 2}`;

  const spoken = useMemo(() => {
    const value = step?.spokenDuration?.trim();
    return value && value.toLowerCase() !== "null" ? value : null;
  }, [step?.spokenDuration]);

  const playCurrent = (target: RecipeStep) => {
    stopTimeRef.current = target.endTime ?? 0;
    player.currentTime = target.startTime ?? 0;
    player.play();
  };

  useEffect(() => {
    const sub = player.addListener("timeUpdate", ({ currentTime }) => {
      if (stopTimeRef.current != null && currentTime >= stopTimeRef.current) {
        player.pause();
        stopTimeRef.current = null;
      }
    });
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    if (!step || !allowVideo) return;
    playCurrent(step);
  }, [index, allowVideo]);

  const goToOverview = () => {
    setAllowVideo(false);
    requestAnimationFrame(() => router.replace("/recipe"));
  };

  const goPrev = () => {
    if (index <= 0) {
      goToOverview();
      return;
    }
    setIndex((n) => n - 1);
  };

  const goNext = () => {
    if (isLast) {
      Alert.alert("Done", "That's the last step from this extract.", [
        { text: "Back to recipe", onPress: goToOverview },
      ]);
      return;
    }
    setIndex((n) => n + 1);
  };

  if (!recipeData || !step) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={goToOverview} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={18} color={COLORS.ink} />
        </TouchableOpacity>
        <View style={styles.headerMid}>
          <Ionicons name="flame-outline" size={18} color={COLORS.ink} />
          <Text style={styles.headerTitle}>COOK SESSION</Text>
        </View>
        <LanguageToggle />
      </View>

      <View style={styles.body}>
        <View style={styles.progressBlock}>
          <View style={styles.progressMeta}>
            <Text style={styles.progressKicker}>STEP {String(index + 1).padStart(2, "0")}</Text>
            <Text style={styles.progressTotal}>/ {String(steps.length).padStart(2, "0")}</Text>
          </View>
          <StripedProgress progress={progress} />
        </View>

        <View collapsable={false} style={styles.player}>
          {allowVideo && videoUrl ? (
            <VideoView
              player={player}
              style={styles.video}
              nativeControls={false}
              contentFit="contain"
              surfaceType="textureView"
            />
          ) : (
            <View style={[styles.video, styles.videoEmpty]}>
              <Ionicons name="videocam-outline" size={28} color={COLORS.navIcon} />
            </View>
          )}
          <View style={styles.liveRow}>
            <View style={styles.liveTag}>
              <Text style={styles.liveText}>NOW // STEP {index + 1}</Text>
            </View>
            <TouchableOpacity style={styles.skipBtn} onPress={() => setStepPickerOpen(true)} activeOpacity={0.85}>
              <Text style={styles.skipBtnText}>SKIP TO STEP</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.card} contentContainerStyle={styles.cardInner} showsVerticalScrollIndicator={false}>
          <View style={styles.cardHead}>
            <Text style={styles.stepNum}>{String(index + 1).padStart(2, "0")}</Text>
            {spoken ? (
              <View style={styles.durationChip}>
                <Ionicons name="hourglass-outline" size={12} color={COLORS.ink} />
                <Text style={styles.durationText}>~ {spoken}</Text>
              </View>
            ) : (
              <Text style={styles.noDuration}>Masa tidak dinyatakan</Text>
            )}
          </View>
          <Text style={styles.recipeName} numberOfLines={1}>
            {recipeData.title.toUpperCase()}
          </Text>
          <Text style={styles.stepBody}>
            {vegStepText(step.description, recipeData.ingredients ?? [], isVegMode)}
          </Text>
          <StepIngredientTags
            step={step}
            ingredients={vegIngredients(recipeData.ingredients ?? [], isVegMode)}
            multiplier={servingMultiplier}
          />

          <TouchableOpacity style={styles.replay} onPress={() => playCurrent(step)} activeOpacity={0.85}>
            <Ionicons name="play" size={12} color={COLORS.ink} />
            <Text style={styles.replayText}>REPLAY THIS CLIP</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <View style={[styles.footerDock, { paddingBottom: footerInset }]}>
        <View style={styles.footerRow}>
          <TouchableOpacity style={styles.prevBtn} onPress={goPrev} activeOpacity={0.85}>
            <Ionicons name="arrow-back" size={16} color={COLORS.ink} />
            <Text style={styles.prevText}>{index === 0 ? "OVERVIEW" : "PREV"}</Text>
          </TouchableOpacity>
          <PressInButton
            style={styles.nextWrap}
            label={footerLabel}
            icon={<Ionicons name="restaurant-outline" size={16} color={COLORS.ink} />}
            onPress={goNext}
          />
        </View>
      </View>

      <Modal visible={stepPickerOpen} transparent animationType="fade" onRequestClose={() => setStepPickerOpen(false)}>
        <Pressable style={styles.pickerBackdrop} onPress={() => setStepPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <Text style={styles.pickerTitle}>SKIP TO STEP</Text>
            <ScrollView style={styles.pickerList} showsVerticalScrollIndicator={false}>
              {steps.map((item, stepIndex) => {
                const on = stepIndex === index;
                return (
                  <TouchableOpacity
                    key={`${stepIndex}-${item.startTime}`}
                    style={[styles.pickerRow, on && styles.pickerRowOn]}
                    onPress={() => {
                      setIndex(stepIndex);
                      setStepPickerOpen(false);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pickerNum}>{String(stepIndex + 1).padStart(2, "0")}</Text>
                    <Text style={styles.pickerName}>{item.description}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.base },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  headerMid: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink },
  body: { flex: 1, paddingHorizontal: 14 },
  progressBlock: { marginBottom: 10, gap: 6 },
  progressMeta: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  progressKicker: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink },
  progressTotal: { fontFamily: "SpaceMono_700Bold", fontSize: 11, color: COLORS.ink },
  player: { marginBottom: 12 },
  video: { width: "100%", height: 210, backgroundColor: "#111" },
  videoEmpty: { alignItems: "center", justifyContent: "center" },
  liveRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  liveTag: {
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  liveText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink },
  skipBtn: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  skipBtnText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  pickerSheet: {
    maxHeight: "70%",
    backgroundColor: COLORS.card,
    borderTopWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 16,
    paddingBottom: 28,
  },
  pickerTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink, marginBottom: 12 },
  pickerList: { flexGrow: 0 },
  pickerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    padding: 10,
    marginBottom: 8,
  },
  pickerRowOn: { backgroundColor: COLORS.accent },
  pickerNum: { fontFamily: "ArchivoBlack_400Regular", fontSize: 14, color: COLORS.ink },
  pickerName: { flex: 1, fontFamily: "DMSans_400Regular", fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  card: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  cardInner: { padding: 14, paddingBottom: 18 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  stepNum: { fontFamily: "ArchivoBlack_400Regular", fontSize: 28, color: COLORS.ink },
  durationChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durationText: { fontFamily: "SpaceMono_700Bold", fontSize: 10, color: COLORS.ink },
  noDuration: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink },
  recipeName: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink, marginBottom: 10 },
  stepBody: { fontFamily: "DMSans_400Regular", fontSize: 18, color: COLORS.ink, lineHeight: 26 },
  replay: {
    marginTop: 12,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  replayText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  footerDock: {
    backgroundColor: COLORS.base,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  footerRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  prevBtn: {
    width: 92,
    height: 52,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  prevText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  nextWrap: { flex: 1 },
});
