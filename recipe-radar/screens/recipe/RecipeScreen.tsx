import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { LanguageToggle } from "@/components/ui/language-toggle";
import { PressInButton } from "@/components/ui/press-in-button";
import { RecipeVideo } from "@/components/ui/recipe-video";
import { StepIngredientTags } from "@/components/ui/step-ingredient-tags";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
import { getEstimatedTotalTime } from "@/lib/cook-time";
import { formatCreator, recipeCreator } from "@/lib/creator";
import { recipePantryId } from "@/lib/pantry-owned";
import { formatScaledIngredient } from "@/lib/scale-amount";
import { canOfferVegMode, resolveVegSubstitute, vegIngredientName, vegIngredients, vegStepText } from "@/lib/veg-swap";
import type { Ingredient } from "@/types/recipe";

const SCALE_OPTIONS = [
  { value: 0.5, label: "Just Me" },
  { value: 1, label: "Original Recipe" },
  { value: 2, label: "Family Size" },
  { value: 4, label: "Party" },
] as const;

function tiktokWatchUrl(
  recipe: { sourceUrl?: string | null; tiktokVideoId?: string | null },
  fallbackUrl?: string
) {
  const source = recipe.sourceUrl || fallbackUrl || "";
  if (/tiktok\.com/i.test(source) || /^https?:\/\//i.test(source)) return source;
  const id = recipe.tiktokVideoId;
  if (!id) return source;
  const handle = recipeCreator(recipe);
  return handle
    ? `https://www.tiktok.com/@${encodeURIComponent(handle)}/video/${id}`
    : `https://www.tiktok.com/video/${id}`;
}

export default function RecipeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { displayRecipe, url, videoUrl, recents, servingMultiplier, setServingMultiplier, isVegMode, setIsVegMode, isIngredientOwned, toggleIngredientOwned, mergeMissingIntoCart, isFavourite, toggleFavourite, removeRecent } =
    useRecipe();
  const recipeData = displayRecipe;
  const footerInset = Math.max(insets.bottom, 12);
  const [tab, setTab] = useState<"ingredients" | "steps">("ingredients");
  const [showVideo, setShowVideo] = useState(true);
  const showVegToggle = canOfferVegMode(recipeData);

  const ingredients = recipeData?.ingredients ?? [];
  const steps = recipeData?.steps ?? [];
  const recipeId = recipeData ? recipeData.tiktokVideoId || recipePantryId(recipeData) : null;
  const creator = recipeData ? recipeCreator(recipeData) : "";
  const saved = isFavourite(recipeId);
  const acquired = ingredients.filter((_, index) => isIngredientOwned(index)).length;
  const estimatedCookTime = useMemo(
    () => getEstimatedTotalTime(recipeData?.steps),
    [recipeData?.steps]
  );
  const hasCookEstimate = estimatedCookTime !== "Masa tidak dinyatakan";

  useEffect(() => {
    if (!recipeData) router.replace("/cook");
  }, [recipeData, router]);

  const goHome = () => {
    setShowVideo(false);
    requestAnimationFrame(() => router.replace("/cook"));
  };

  const startCooking = (stepIndex = 0) => {
    if (!steps.length) return;
    setShowVideo(false);
    requestAnimationFrame(() => {
      router.push({ pathname: "/cook-session", params: { step: String(stepIndex) } });
    });
  };

  const displayName = (item: Ingredient) => vegIngredientName(item, isVegMode);

  const footerLabel = useMemo(() => {
    if (tab === "ingredients") return "ADD MISSING INGREDIENTS TO THE CART";
    return steps.length ? "START COOKING" : "NO STEPS TO COOK";
  }, [tab, steps.length]);

  const tiktokUrl = recipeData ? tiktokWatchUrl(recipeData, url) : "";

  const deleteCurrent = () => {
    if (!recipeData || !recipeId) return;
    const savedItem =
      recents.find(
        (item) => item.id === recipeId || item.recipeData.tiktokVideoId === recipeData.tiktokVideoId
      ) ?? {
        id: recipeId,
        sourceUrl: recipeData.sourceUrl || url,
        videoUrl,
        recipeData,
      };
    Alert.alert("Delete this recipe?", recipeData.title, [
      { text: "Not now", style: "cancel" },
      {
        text: "OK",
        style: "destructive",
        onPress: async () => {
          try {
            setShowVideo(false);
            await removeRecent(savedItem);
            router.replace("/cook");
          } catch (error) {
            Alert.alert("Could not delete", error instanceof Error ? error.message : "Try again.");
          }
        },
      },
    ]);
  };

  const openInTikTok = async () => {
    if (!tiktokUrl) {
      Alert.alert("Unavailable", "This recipe has no TikTok link saved.");
      return;
    }
    try {
      await Linking.openURL(tiktokUrl);
    } catch {
      Alert.alert("Error", "Could not open TikTok. Check that the app or a browser is installed.");
    }
  };

  if (!recipeData) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconBtn} onPress={goHome} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={18} color={COLORS.ink} />
        </TouchableOpacity>
        <View style={styles.headerMid}>
          <Ionicons name="book-outline" size={18} color={COLORS.ink} />
          <Text style={styles.headerTitle}>RECIPE OVERVIEW</Text>
        </View>
        <LanguageToggle />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <View collapsable={false} style={styles.player}>
          {showVideo ? (
            <RecipeVideo uri={videoUrl} style={styles.video} nativeControls />
          ) : (
            <View style={[styles.video, { backgroundColor: "#111" }]} />
          )}
        </View>

        <View style={styles.titleRow}>
          <Text style={styles.title}>{recipeData.title.toUpperCase()}</Text>
          <View style={styles.titleActions}>
            <TouchableOpacity
              style={[styles.bookmark, saved && styles.bookmarkOn]}
              onPress={() => toggleFavourite(recipeId)}
              activeOpacity={0.8}
            >
              <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={16} color={COLORS.ink} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.bookmark} onPress={deleteCurrent} activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={16} color={COLORS.ink} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={[styles.chip, hasCookEstimate ? styles.chipAccent : styles.chip]}>
            <Ionicons name="hourglass-outline" size={12} color={COLORS.ink} />
            <View>
              <Text style={styles.chipKicker}>EST. COOK TIME</Text>
              <Text style={styles.chipText}>{estimatedCookTime}</Text>
            </View>
          </View>
          {recipeData.category ? (
            <View style={styles.chip}>
              <Ionicons name="pricetag-outline" size={12} color={COLORS.ink} />
              <Text style={styles.chipText}>{recipeData.category.toUpperCase()}</Text>
            </View>
          ) : null}
          {recipeData.isQuick ? (
            <View style={styles.chip}>
              <Ionicons name="flash-outline" size={12} color={COLORS.ink} />
              <Text style={styles.chipText}>QUICK</Text>
            </View>
          ) : null}
          {creator ? (
            <View style={styles.chip}>
              <Ionicons name="person-outline" size={12} color={COLORS.ink} />
              <Text style={styles.chipText}>{formatCreator(creator)}</Text>
            </View>
          ) : null}
          <View style={styles.chip}>
            <Ionicons name="list-outline" size={12} color={COLORS.ink} />
            <Text style={styles.chipText}>{steps.length} STEPS</Text>
          </View>
          {showVegToggle ? (
            <View style={[styles.chip, styles.chipLive]}>
              <Ionicons name="leaf-outline" size={12} color={COLORS.ink} />
              <Text style={styles.chipText}>VEG OPTION AVAILABLE</Text>
            </View>
          ) : null}
        </View>

        {tiktokUrl ? (
          <TouchableOpacity style={styles.openTikTok} onPress={openInTikTok} activeOpacity={0.85}>
            <Ionicons name="logo-tiktok" size={14} color={COLORS.ink} />
            <Text style={styles.openTikTokText}>OPEN THIS RECIPE IN TIKTOK</Text>
            <Ionicons name="open-outline" size={14} color={COLORS.ink} />
          </TouchableOpacity>
        ) : null}

        {showVegToggle ? (
          <View style={styles.vegRow}>
            <Text style={styles.vegLabel}>Vegetarian substitutes</Text>
            <Switch
              value={isVegMode}
              onValueChange={setIsVegMode}
              trackColor={{ false: COLORS.card, true: COLORS.accent }}
              thumbColor={COLORS.navIcon}
            />
          </View>
        ) : null}

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, tab === "ingredients" && styles.tabOn]}
            onPress={() => setTab("ingredients")}
          >
            <Text style={styles.tabText}>INGREDIENTS ({ingredients.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tab, tab === "steps" && styles.tabOn]} onPress={() => setTab("steps")}>
            {tab === "steps" ? <Ionicons name="checkmark" size={14} color={COLORS.ink} /> : null}
            <Text style={styles.tabText}>STEPS ({steps.length})</Text>
          </TouchableOpacity>
        </View>

        {tab === "ingredients" ? (
          <View>
            <View style={styles.scaleRow}>
              <Text style={styles.scaleLabel}>SCALE // MEAL PREP</Text>
              <View style={styles.scaleBtns}>
                {SCALE_OPTIONS.map((option) => {
                  const on = servingMultiplier === option.value;
                  const mulLabel = `${option.value}x`;
                  return (
                    <TouchableOpacity
                      key={mulLabel}
                      style={[styles.scaleBtn, on && styles.scaleBtnOn]}
                      onPress={() => setServingMultiplier(option.value)}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.scaleBtnMul, on && styles.scaleBtnTextOn]}>{mulLabel}</Text>
                      <Text style={[styles.scaleBtnText, on && styles.scaleBtnTextOn]}>{option.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            <View style={styles.pantryBar}>
              <Text style={styles.pantryLabel}>PANTRY STATUS CHECK</Text>
              <Text style={styles.pantryCount}>
                {acquired} OF {ingredients.length} ITEMS ACQUIRED
              </Text>
            </View>
            {ingredients.map((item, index) => {
              const on = isIngredientOwned(index);
              const name = displayName(item);
              const { qty, name: shownName } = formatScaledIngredient(item, servingMultiplier, name);
              const line = [qty, shownName].filter(Boolean).join(" ");
              const swap = resolveVegSubstitute(item);
              const canSwap = !!swap && swap.toLowerCase() !== item.name.toLowerCase();
              return (
                <View key={`${item.name}-${index}`} style={styles.ingCard}>
                  <TouchableOpacity style={styles.ingRow} onPress={() => toggleIngredientOwned(index)}>
                    <View style={[styles.box, on && styles.boxOn]}>{on ? <Text style={styles.check}>✓</Text> : null}</View>
                    <Text style={[styles.ingName, on && styles.struck]} numberOfLines={1}>
                      {line}
                    </Text>
                    {canSwap ? (
                      <TouchableOpacity
                        style={styles.swapBtn}
                        onPress={() =>
                          Alert.alert("Smart swap", `Try: ${swap}`, [
                            { text: "USE", onPress: () => setIsVegMode(true) },
                            { text: "Close" },
                          ])
                        }
                      >
                        <Text style={styles.swapText}>SWAP</Text>
                      </TouchableOpacity>
                    ) : null}
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : (
          <View>
            <Text style={styles.overviewKicker}>OVERVIEW // TAP A STEP TO START THERE</Text>
            {steps.map((step, index) => {
              const spoken = step.spokenDuration?.trim();
              const duration = spoken && spoken.toLowerCase() !== "null" ? spoken : null;
              return (
                <TouchableOpacity
                  key={`step-${index}`}
                  style={styles.stepCard}
                  onPress={() => startCooking(index)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.stepNum}>{String(index + 1).padStart(2, "0")}</Text>
                  <View style={styles.stepCopy}>
                    <Text style={styles.stepBody} numberOfLines={2}>
                      {vegStepText(step.description, ingredients, isVegMode)}
                    </Text>
                    <StepIngredientTags
                      step={step}
                      ingredients={vegIngredients(ingredients, isVegMode)}
                      multiplier={servingMultiplier}
                      emptyMode="hidden"
                    />
                    <Text style={styles.stepMeta}>{duration ? `~ ${duration}` : "Masa tidak dinyatakan"}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.ink} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footerDock, { paddingBottom: footerInset }]}>
        <PressInButton
          label={footerLabel}
          icon={
            tab === "ingredients" ? (
              <Ionicons name="cart-outline" size={16} color={COLORS.ink} />
            ) : (
              <Ionicons name="restaurant-outline" size={16} color={COLORS.ink} />
            )
          }
          onPress={() => {
            if (tab === "ingredients") {
              if (displayRecipe) mergeMissingIntoCart(displayRecipe);
              router.push({ pathname: "/pantry", params: { from: "recipe" } });
              return;
            }
            startCooking(0);
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const BORDER = 3;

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
  scroll: { paddingHorizontal: 14, paddingBottom: 20 },
  player: { marginBottom: 12 },
  video: { width: "100%", height: 200, backgroundColor: "#111" },
  openTikTok: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2,
    marginBottom: 12,
  },
  openTikTokText: { fontFamily: "SpaceMono_700Bold", fontSize: 10, color: COLORS.ink },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  title: { flex: 1, fontFamily: "ArchivoBlack_400Regular", fontSize: 22, color: COLORS.ink },
  titleActions: { flexDirection: "row", gap: 6 },
  bookmark: {
    width: 36,
    height: 36,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  bookmarkOn: { backgroundColor: COLORS.accent },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipAccent: { backgroundColor: COLORS.accent },
  chipLive: { backgroundColor: COLORS.live },
  chipKicker: { fontFamily: "SpaceMono_700Bold", fontSize: 7, color: COLORS.ink, letterSpacing: 0.6 },
  chipText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  vegRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  vegLabel: { fontFamily: "SpaceMono_700Bold", fontSize: 11, color: COLORS.ink },
  tabs: { flexDirection: "row", gap: 8, marginBottom: 12 },
  tab: {
    flex: 1,
    minHeight: 44,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  tabOn: { backgroundColor: COLORS.accent },
  tabText: { fontFamily: "ArchivoBlack_400Regular", fontSize: 12, color: COLORS.ink },
  scaleRow: {
    marginBottom: 12,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 10,
  },
  scaleLabel: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
    marginBottom: 8,
  },
  scaleBtns: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  scaleBtn: {
    width: "48%",
    flexGrow: 1,
    minHeight: 48,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  scaleBtnOn: {
    backgroundColor: COLORS.accent,
  },
  scaleBtnMul: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  scaleBtnText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 10,
    color: COLORS.ink,
    textAlign: "center",
  },
  scaleBtnTextOn: {
    color: COLORS.ink,
  },
  pantryBar: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  pantryLabel: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink },
  pantryCount: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.chili },
  ingCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    marginBottom: 8,
  },
  ingRow: { flexDirection: "row", alignItems: "center", padding: 10, gap: 10 },
  box: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.base,
  },
  boxOn: { backgroundColor: COLORS.live, borderColor: COLORS.ink },
  check: { color: COLORS.navIcon, fontFamily: "DMSans_700Bold", fontSize: 12 },
  ingName: { flex: 1, fontFamily: "DMSans_700Bold", fontSize: 14, color: COLORS.ink },
  struck: { textDecorationLine: "line-through", color: COLORS.muted },
  swapBtn: {
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  swapText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  overviewKicker: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
    marginBottom: 8,
  },
  stepCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    marginBottom: 8,
  },
  stepNum: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink },
  stepCopy: { flex: 1 },
  stepBody: { fontFamily: "DMSans_400Regular", fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  stepMeta: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink, marginTop: 4 },
  footerDock: {
    backgroundColor: COLORS.base,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
});
