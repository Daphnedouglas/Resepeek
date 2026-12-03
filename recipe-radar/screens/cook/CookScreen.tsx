import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainTabBar, TAB_BAR_HEIGHT } from "@/components/ui/main-tab-bar";
import { PressInButton } from "@/components/ui/press-in-button";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
import { extractTikTokUrl } from "@/lib/tiktok-url";
import type { SavedRecipe } from "@/types/recipe";

export default function CookScreen() {
  const router = useRouter();
  const { loading, startExtract, recents, openRecent, removeRecent, localizeRecipe } = useRecipe();
  const [draftUrl, setDraftUrl] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);
  const urlInputRef = useRef<TextInput>(null);

  const runExtract = (targetUrl: string) => {
    const trimmed = extractTikTokUrl(targetUrl);
    if (!targetUrl.trim()) {
      Alert.alert("Paste a link first", "Add a TikTok URL to extract.");
      return;
    }
    if (!trimmed) {
      Alert.alert("TikTok only", "Resepeek currently extracts recipes from TikTok videos.");
      return;
    }
    startExtract(trimmed);
    setDraftUrl("");
    setMenuId(null);
    Keyboard.dismiss();
    router.replace("/extract-review");
  };

  const deleteRecent = (item: SavedRecipe) => {
    setMenuId(null);
    Alert.alert("Remove this recipe?", localizeRecipe(item.recipeData).title, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeRecent(item);
          } catch (error) {
            Alert.alert("Could not delete", error instanceof Error ? error.message : "Try again.");
          }
        },
      },
    ]);
  };

  const hasRecents = recents.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => setMenuId(null)}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>RESEPEEK</Text>
          <Text style={styles.brandSub}>HOME</Text>
        </View>

        <View collapsable={false} style={styles.extractWrap}>
          <View style={styles.extractShadow} />
          <View style={styles.extractCard}>
            <View style={styles.extractorBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.extractorLabel}>AI VIDEO EXTRACTOR</Text>
            </View>
            <Text style={styles.extractTitle}>PASTE TIKTOK URL</Text>

            <View style={styles.urlRow}>
              <View style={styles.urlIcon}>
                <Ionicons name="link-outline" size={16} color={COLORS.ink} />
              </View>
              <TextInput
                ref={urlInputRef}
                style={styles.urlInput}
                value={draftUrl}
                onChangeText={setDraftUrl}
                placeholder="Paste TikTok URL here"
                placeholderTextColor="rgba(74,78,105,0.4)"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
            </View>

            <PressInButton
              label="EXTRACT RECIPE"
              icon={<Ionicons name="flash-outline" size={16} color={COLORS.ink} />}
              onPress={() => runExtract(draftUrl)}
              disabled={loading}
              busy={loading}
            />

            <View style={styles.compatRow}>
              <Text style={styles.compatLabel}>COMPATIBLE WITH:</Text>
              <View style={styles.compatPill}>
                <Ionicons name="checkmark" size={11} color={COLORS.live} />
                <Text style={styles.compatText}>TIKTOK</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.recentHead}>
          <View style={styles.recentLeft}>
            <View style={styles.recentSq} />
            <Text style={styles.recentTitle}>RECENT EXTRACTIONS</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              if (!hasRecents) return;
              router.push("/vault");
            }}
            disabled={!hasRecents}
            hitSlop={8}
            activeOpacity={0.8}
          >
            <Text style={styles.viewAll}>VIEW ALL ({recents.length})</Text>
          </TouchableOpacity>
        </View>

        {hasRecents ? (
          recents.map((item) => (
            <View key={item.id} style={styles.recentWrap}>
              <View style={styles.recentCard}>
                <Pressable
                  style={styles.recentMain}
                  onPress={() => {
                    setMenuId(null);
                    openRecent(item);
                    router.push("/recipe");
                  }}
                >
                  <View style={styles.thumb}>
                    <Ionicons name="restaurant-outline" size={22} color={COLORS.ink} />
                    <View style={styles.sourceTag}>
                      <Text style={styles.sourceText}>TIKTOK</Text>
                    </View>
                  </View>
                  <View style={styles.recentBody}>
                    <View style={styles.metaRow}>
                      <View style={styles.metaChip}>
                        <Text style={styles.metaText}>{item.recipeData.ingredients?.length ?? 0} INGR.</Text>
                      </View>
                      <View style={styles.metaChip}>
                        <Text style={styles.metaText}>{item.recipeData.steps?.length ?? 0} STEPS</Text>
                      </View>
                    </View>
                    <Text style={styles.recentName}>{localizeRecipe(item.recipeData).title}</Text>
                    <View style={styles.recentFoot}>
                      <Text style={styles.parsed}>✓ PARSED 100%</Text>
                      <Text style={styles.viewRecipe}>VIEW RECIPE &gt;</Text>
                    </View>
                  </View>
                </Pressable>
                <TouchableOpacity
                  style={styles.dotsBtn}
                  onPress={() => setMenuId((id) => (id === item.id ? null : item.id))}
                  hitSlop={8}
                  activeOpacity={0.8}
                >
                  <Ionicons name="ellipsis-vertical" size={16} color={COLORS.ink} />
                </TouchableOpacity>
              </View>
              {menuId === item.id ? (
                <View style={styles.menu}>
                  <TouchableOpacity style={styles.menuItem} onPress={() => deleteRecent(item)} activeOpacity={0.85}>
                    <Ionicons name="trash-outline" size={14} color={COLORS.chili} />
                    <Text style={styles.menuText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ))
        ) : (
          <TouchableOpacity
            style={styles.emptyCard}
            onPress={() => urlInputRef.current?.focus()}
            activeOpacity={0.9}
          >
            <Ionicons name="videocam-outline" size={28} color={COLORS.ink} />
            <Text style={styles.emptyTitle}>NO EXTRACTIONS YET</Text>
            <Text style={styles.emptyBody}>Extract a cooking video now — paste a TikTok URL above.</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <MainTabBar active="home" />
    </SafeAreaView>
  );
}

const BORDER = 3;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.base,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: TAB_BAR_HEIGHT + 24,
  },
  header: {
    paddingTop: 6,
    marginBottom: 14,
  },
  brand: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 18,
    color: COLORS.ink,
  },
  brandSub: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  extractWrap: {
    marginBottom: 18,
    overflow: "hidden",
    paddingRight: 5,
    paddingBottom: 5,
  },
  extractShadow: {
    position: "absolute",
    left: 5,
    right: 0,
    top: 6,
    bottom: 0,
    backgroundColor: COLORS.ink,
  },
  extractCard: {
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 14,
  },
  extractorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.live,
  },
  extractorLabel: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  extractTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 22,
    color: COLORS.ink,
    marginBottom: 12,
  },
  urlRow: {
    flexDirection: "row",
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    minHeight: 48,
    marginBottom: 12,
  },
  urlIcon: {
    width: 40,
    borderRightWidth: BORDER,
    borderRightColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  urlInput: {
    flex: 1,
    paddingHorizontal: 10,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 12,
    color: COLORS.ink,
  },
  compatRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  compatLabel: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  compatPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  compatText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  recentHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  recentLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recentSq: {
    width: 10,
    height: 10,
    backgroundColor: COLORS.ink,
  },
  recentTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 14,
    color: COLORS.ink,
  },
  viewAll: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  recentWrap: {
    marginBottom: 10,
    zIndex: 1,
  },
  recentCard: {
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  recentMain: {
    flex: 1,
    flexDirection: "row",
    gap: 10,
    padding: 10,
  },
  dotsBtn: {
    width: 36,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: BORDER,
    borderLeftColor: COLORS.ink,
  },
  menu: {
    position: "absolute",
    top: 8,
    right: 40,
    minWidth: 128,
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    zIndex: 4,
    elevation: 6,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  menuText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.chili,
  },
  thumb: {
    width: 72,
    height: 72,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    alignItems: "center",
    justifyContent: "center",
  },
  sourceTag: {
    position: "absolute",
    left: 0,
    bottom: 0,
    backgroundColor: COLORS.ink,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  sourceText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 7,
    color: COLORS.card,
  },
  recentBody: {
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 4,
  },
  metaChip: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  metaText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  recentName: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  recentFoot: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  parsed: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.live,
  },
  viewRecipe: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  emptyCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  emptyTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
    letterSpacing: 0.4,
  },
  emptyBody: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 11,
    color: COLORS.ink,
    textAlign: "center",
    lineHeight: 16,
  },
});
