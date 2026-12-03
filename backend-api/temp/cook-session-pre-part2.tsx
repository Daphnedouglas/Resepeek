import { Ionicons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguageToggle } from "@/components/ui/language-toggle";
import { PressInButton } from "@/components/ui/press-in-button";
import { StripedProgress } from "@/components/ui/striped-progress";
import { StepIngredientTags } from "@/components/ui/step-ingredient-tags";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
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
  const { step: stepParam } = useLocalSearchParams<{ step?: string }>();
  const { displayRecipe, videoUrl, servingMultiplier } = useRecipe();
  const recipeData = displayRecipe;
  const steps = recipeData?.steps ?? [];
  const [index, setIndex] = useState(() => parseStartIndex(stepParam, steps.length - 1));
  const videoRef = useRef<Video>(null);
  const stopTimeRef = useRef<number | null>(null);
  const footerInset = Math.max(insets.bottom, 12);

  useEffect(() => {
    if (!recipeData) router.replace("/cook");
  }, [recipeData, router]);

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

  const playCurrent = async (target: RecipeStep) => {
    if (!videoRef.current) return;
    try {
      stopTimeRef.current = (target.endTime ?? 0) * 1000;
      await videoRef.current.setPositionAsync((target.startTime ?? 0) * 1000);
      await videoRef.current.playAsync();
    } catch (error) {
      console.error("Playback Error:", error);
    }
  };

  const onVideoReady = () => {
    if (step) playCurrent(step);
  };

  useEffect(() => {
    if (!step) return;
    playCurrent(step);
  }, [index]);

  const handlePlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded && status.isPlaying && stopTimeRef.current !== null) {
      if (status.positionMillis >= stopTimeRef.current) {
        videoRef.current?.pauseAsync();
        stopTimeRef.current = null;
      }
    }
  };

  const goToOverview = () => {
    router.replace("/recipe");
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

        <View style={styles.player}>
          {videoUrl ? (
            <Video
              ref={videoRef}
              source={{ uri: videoUrl }}
              style={styles.video}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              onPlaybackStatusUpdate={handlePlaybackStatusUpdate}
              onReadyForDisplay={onVideoReady}
              progressUpdateIntervalMillis={100}
            />
          ) : (
            <View style={[styles.video, styles.videoEmpty]}>
              <Ionicons name="videocam-outline" size={28} color={COLORS.navIcon} />
            </View>
          )}
          <View style={styles.liveTag}>
            <Text style={styles.liveText}>NOW // STEP {index + 1}</Text>
          </View>
        </View>