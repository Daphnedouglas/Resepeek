import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainTabBar, TAB_BAR_HEIGHT } from "@/components/ui/main-tab-bar";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
import { recipeMatchesCategory, VAULT_CATEGORIES } from "@/lib/categories";
import { formatCreator, recipeCreator, sameCreator, uniqueCreators } from "@/lib/creator";
import type { SavedRecipe } from "@/types/recipe";

type Cluster = {
  id: string;
  title: string;
  blurb: string;
  tag: string;
  icon: (typeof VAULT_CATEGORIES)[number]["icon"];
  count: number;
  featured?: boolean;
  half?: boolean;
  tone?: "card" | "accent" | "live";
};

function ClusterIcon({ name, color }: { name: Cluster["icon"]; color: string }) {
  if (name === "burger") return <MaterialCommunityIcons name="hamburger" size={22} color={color} />;
  if (name === "noodles") return <MaterialCommunityIcons name="noodles" size={22} color={color} />;
  if (name === "utensils") return <MaterialCommunityIcons name="silverware-fork-knife" size={22} color={color} />;
  return <Ionicons name={name} size={22} color={color} />;
}

export default function VaultScreen() {
  const router = useRouter();
  const { recents, openRecent, refreshLibrary, localizeRecipe, isFavourite, removeRecent } = useRecipe();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<"all" | "favourites" | string>("all");
  const [editing, setEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      refreshLibrary();
    }, [refreshLibrary])
  );

  const clusters = useMemo<Cluster[]>(
    () =>
      VAULT_CATEGORIES.map((cluster) => ({
        ...cluster,
        count: recents.filter((item) => recipeMatchesCategory(item.recipeData, cluster.id)).length,
      })),
    [recents]
  );

  const categoryRecipes = useMemo(() => {
    if (!activeCategory) return [];
    return recents.filter((item) => recipeMatchesCategory(item.recipeData, activeCategory));
  }, [activeCategory, recents]);

  const creatorPills = useMemo(
    () => uniqueCreators(categoryRecipes.map((item) => item.recipeData)),
    [categoryRecipes]
  );

  const listed = useMemo(() => {
    if (listFilter === "all") return categoryRecipes;
    if (listFilter === "favourites") return categoryRecipes.filter((item) => isFavourite(item.id));
    return categoryRecipes.filter((item) => sameCreator(recipeCreator(item.recipeData), listFilter));
  }, [categoryRecipes, isFavourite, listFilter]);

  const activeMeta = VAULT_CATEGORIES.find((cluster) => cluster.id === activeCategory);

  const openCategory = (id: string) => {
    setListFilter("all");
    setEditing(false);
    setSelectedIds([]);
    setActiveCategory(id);
  };

  const closeCategory = () => {
    setListFilter("all");
    setEditing(false);
    setSelectedIds([]);
    setActiveCategory(null);
  };

  const toggleEditing = () => {
    setEditing((on) => !on);
    setSelectedIds([]);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]));
  };

  const confirmDeleteSelected = () => {
    const chosen = listed.filter((item) => selectedIds.includes(item.id));
    if (!chosen.length) return;
    const names = chosen.map((item) => localizeRecipe(item.recipeData).title).join("\n");
    Alert.alert(
      chosen.length === 1 ? "Delete this recipe?" : `Delete these ${chosen.length} recipes?`,
      names,
      [
        { text: "Not now", style: "cancel" },
        {
          text: "OK",
          style: "destructive",
          onPress: async () => {
            const failed: string[] = [];
            for (const item of chosen) {
              try {
                await removeRecent(item);
              } catch {
                failed.push(localizeRecipe(item.recipeData).title);
              }
            }
            setSelectedIds([]);
            setEditing(false);
            if (failed.length) {
              Alert.alert("Could not delete", failed.join("\n"));
            }
          },
        },
      ]
    );
  };

  const openRecipe = (item: SavedRecipe) => {
    openRecent(item);
    router.push("/recipe");
  };

  const featured = clusters.filter((c) => c.featured);
  const rest = clusters.filter((c) => !c.featured);
  const rows: Cluster[][] = [];
  for (let i = 0; i < rest.length; ) {
    if (rest[i].half && rest[i + 1]?.half) {
      rows.push([rest[i], rest[i + 1]]);
      i += 2;
    } else {
      rows.push([rest[i]]);
      i += 1;
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, editing && styles.scrollEditing]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>RESEPEEK</Text>
            <Text style={styles.brandSub}>RECIPE VAULT</Text>
          </View>
        </View>

        <View style={styles.titleRow}>
          {activeCategory ? (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={closeCategory}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={16} color={COLORS.ink} />
            </TouchableOpacity>
          ) : null}
          <View style={styles.titleCopy}>
            <Text style={styles.pageTitle}>{activeMeta ? activeMeta.title : "EXPLORE CATEGORIES"}</Text>
            {activeMeta ? (
              <Text style={styles.pageSub}>
                {categoryRecipes.length} SAVED IN THIS CATEGORY
              </Text>
            ) : null}
          </View>
          {activeCategory ? (
            <TouchableOpacity style={[styles.editBtn, editing && styles.editBtnOn]} onPress={toggleEditing} activeOpacity={0.85}>
              <Text style={styles.editBtnText}>{editing ? "DONE" : "EDIT RECIPES"}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {activeCategory ? (
          <>
            <ScrollView
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pills}
            >
              <TouchableOpacity
                style={[styles.pill, listFilter === "all" && styles.pillOn]}
                onPress={() => setListFilter("all")}
                activeOpacity={0.85}
              >
                <Text style={[styles.pillText, listFilter === "all" && styles.pillTextOn]}>ALL</Text>
              </TouchableOpacity>
              {creatorPills.map((name) => {
                const on = sameCreator(listFilter, name);
                return (
                  <TouchableOpacity
                    key={name.toLowerCase()}
                    style={[styles.pill, on && styles.pillOn]}
                    onPress={() => setListFilter(name)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{formatCreator(name)}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[styles.pill, listFilter === "favourites" && styles.pillOn]}
                onPress={() => setListFilter("favourites")}
                activeOpacity={0.85}
              >
                <Text style={[styles.pillText, listFilter === "favourites" && styles.pillTextOn]}>
                  FAVOURITES
                </Text>
              </TouchableOpacity>
            </ScrollView>
          {listed.length ? (
            listed.map((item) => {
              const creator = recipeCreator(item.recipeData);
              return (
              <TouchableOpacity
                key={item.id}
                style={styles.wideCard}
                onPress={() => (editing ? toggleSelected(item.id) : openRecipe(item))}
                activeOpacity={0.9}
              >
                <View style={[styles.wideIcon, editing && selectedIds.includes(item.id) && styles.wideIconOn]}>
                  <Ionicons
                    name={editing ? (selectedIds.includes(item.id) ? "checkbox" : "square-outline") : "restaurant-outline"}
                    size={18}
                    color={COLORS.ink}
                  />
                </View>
                <View style={styles.wideCopy}>
                  <Text style={styles.wideTitle}>{localizeRecipe(item.recipeData).title.toUpperCase()}</Text>
                  <Text style={styles.wideBlurb}>
                    {(item.recipeData.category || "other").toUpperCase()} •{" "}
                    {item.recipeData.ingredients?.length ?? 0} INGR • {item.recipeData.steps?.length ?? 0} STEPS
                    {creator ? ` • ${formatCreator(creator)}` : ""}
                  </Text>
                </View>
                {editing ? null : <Ionicons name="arrow-forward" size={16} color={COLORS.ink} />}
              </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {listFilter === "favourites"
                  ? "NO FAVOURITES IN THIS CATEGORY YET"
                  : categoryRecipes.length
                    ? "NO RECIPES MATCH THIS FILTER"
                    : "NO RECIPES IN THIS CATEGORY YET"}
              </Text>
              <Text style={styles.emptyBody}>
                {listFilter === "favourites"
                  ? "Bookmark a recipe from the overview to keep it here."
                  : "Extract a TikTok from Home. The model will file it here."}
              </Text>
            </View>
          )}
          </>
        ) : (
          <>
            {featured.map((c) => (
              <TouchableOpacity key={c.id} style={styles.featured} onPress={() => openCategory(c.id)} activeOpacity={0.9}>
                <View style={styles.featTop}>
                  <MaterialCommunityIcons name="silverware-fork-knife" size={22} color={COLORS.ink} />
                  <View style={styles.popular}>
                    <Text style={styles.popularText}>ALL SAVED</Text>
                  </View>
                </View>
                <Text style={styles.featTitle}>{c.title}</Text>
                <Text style={styles.featBlurb}>{c.blurb}</Text>
                <View style={styles.featFoot}>
                  <Text style={styles.featCount}>{c.count} DISHES</Text>
                  <Ionicons name="arrow-forward" size={16} color={COLORS.ink} />
                </View>
              </TouchableOpacity>
            ))}

            {rows.map((row, idx) => {
              if (row.length === 2) {
                return (
                  <View key={`r-${idx}`} style={styles.halfRow}>
                    {row.map((c) => (
                      <TouchableOpacity
                        key={c.id}
                        style={styles.halfCard}
                        onPress={() => openCategory(c.id)}
                        activeOpacity={0.9}
                      >
                        <ClusterIcon name={c.icon} color={COLORS.ink} />
                        <Text style={styles.halfTitle}>{c.title}</Text>
                        <View
                          style={[
                            styles.miniTag,
                            c.tone === "accent" && styles.miniTagAccent,
                            c.tone === "live" && styles.miniTagLive,
                          ]}
                        >
                          <Text style={styles.miniTagText}>{c.tag}</Text>
                        </View>
                        <Text style={styles.halfCount}>{c.count} DISHES</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                );
              }
              const c = row[0];
              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.wideCard}
                  onPress={() => openCategory(c.id)}
                  activeOpacity={0.9}
                >
                  <View style={styles.wideIcon}>
                    <ClusterIcon name={c.icon} color={COLORS.ink} />
                  </View>
                  <View style={styles.wideCopy}>
                    <Text style={styles.wideTitle}>{c.title}</Text>
                    <Text style={styles.wideBlurb}>{c.blurb}</Text>
                  </View>
                  <View style={[styles.miniTag, c.tone === "accent" && styles.miniTagAccent]}>
                    <Text style={styles.miniTagText}>{c.count}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>
      {editing ? (
        <View style={styles.deleteDock}>
          <TouchableOpacity
            style={[styles.deleteBtn, !selectedIds.length && styles.deleteBtnOff]}
            onPress={confirmDeleteSelected}
            disabled={!selectedIds.length}
            activeOpacity={0.85}
          >
            <Ionicons name="trash-outline" size={16} color={COLORS.ink} />
            <Text style={styles.deleteBtnText}>
              {selectedIds.length ? `DELETE ${selectedIds.length}` : "SELECT RECIPES"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <MainTabBar active="library" />
    </SafeAreaView>
  );
}

const BORDER = 3;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.base },
  scroll: { paddingHorizontal: 16, paddingBottom: TAB_BAR_HEIGHT + 24 },
  scrollEditing: { paddingBottom: TAB_BAR_HEIGHT + 88 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 6,
    marginBottom: 12,
  },
  brand: { fontFamily: "ArchivoBlack_400Regular", fontSize: 18, color: COLORS.ink },
  brandSub: { fontFamily: "SpaceMono_400Regular", fontSize: 10, color: COLORS.ink },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  iconBtn: {
    width: 32,
    height: 32,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCopy: { flex: 1 },
  pageTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink },
  pageSub: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink, marginTop: 2 },
  editBtn: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 8,
    paddingVertical: 6,
    maxWidth: 108,
  },
  editBtnOn: { backgroundColor: COLORS.accent },
  editBtnText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink, textAlign: "center" },
  wideIconOn: { backgroundColor: COLORS.accent },
  deleteDock: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: TAB_BAR_HEIGHT + 8,
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    minHeight: 48,
  },
  deleteBtnOff: { opacity: 0.45 },
  deleteBtnText: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink },
  pills: { gap: 8, paddingBottom: 12 },
  pill: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillOn: { backgroundColor: COLORS.ink },
  pillText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  pillTextOn: { color: COLORS.navIcon },
  featured: {
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 14,
    marginBottom: 10,
  },
  featTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  popular: { backgroundColor: COLORS.ink, paddingHorizontal: 8, paddingVertical: 3 },
  popularText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.navIcon },
  featTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 20, color: COLORS.ink, marginTop: 8 },
  featBlurb: { fontFamily: "SpaceMono_400Regular", fontSize: 11, color: COLORS.ink, marginTop: 6 },
  featFoot: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 },
  featCount: { fontFamily: "ArchivoBlack_400Regular", fontSize: 12, color: COLORS.ink },
  halfRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  halfCard: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    minHeight: 130,
  },
  halfTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink, marginTop: 8 },
  halfCount: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink, marginTop: 8 },
  miniTag: {
    alignSelf: "flex-start",
    marginTop: 8,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  miniTagAccent: { backgroundColor: COLORS.accent },
  miniTagLive: { backgroundColor: COLORS.live },
  miniTagText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink },
  wideCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    marginBottom: 8,
  },
  wideIcon: {
    width: 40,
    height: 40,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.base,
  },
  wideCopy: { flex: 1 },
  wideTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink },
  wideBlurb: { fontFamily: "SpaceMono_400Regular", fontSize: 10, color: COLORS.ink, marginTop: 2 },
  emptyBox: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 16,
    marginTop: 8,
  },
  emptyTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 14, color: COLORS.ink },
  emptyBody: { fontFamily: "SpaceMono_400Regular", fontSize: 11, color: COLORS.ink, marginTop: 6 },
});
