import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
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
import { StripedProgress } from "@/components/ui/striped-progress";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";
import { buildCartGroceryList, buildGroceryList, type GroceryItem } from "@/lib/grocery-list";
import { recipePantryId } from "@/lib/pantry-owned";

const BORDER = 3;

export default function PantryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string }>();
  const fromRecipe = params.from === "recipe";
  const {
    displayRecipe,
    recents,
    servingMultiplier,
    localizeRecipe,
    isIngredientOwned,
    toggleIngredientOwned,
    isIngredientOwnedFor,
    toggleIngredientOwnedFor,
    groceryCart,
    mergeMissingIntoCart,
    removeFromGroceryCart,
  } = useRecipe();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<Record<string, true>>({});
  const [customName, setCustomName] = useState("");
  const [customItems, setCustomItems] = useState<GroceryItem[]>([]);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (event) => {
      setKeyboardInset(event.endCoordinates.height);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    });
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const revealAddForm = useCallback(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (displayRecipe) mergeMissingIntoCart(displayRecipe);
    }, [displayRecipe, mergeMissingIntoCart])
  );

  const recipesById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof localizeRecipe>>();
    for (const recent of recents) {
      const recipe = localizeRecipe(recent.recipeData);
      const id = recipePantryId(recipe) || recent.id;
      if (id) map.set(id, recipe);
    }
    if (displayRecipe) {
      const id = recipePantryId(displayRecipe);
      if (id) map.set(id, displayRecipe);
    }
    return map;
  }, [recents, displayRecipe, localizeRecipe]);

  const cartEntries = useMemo(() => {
    const currentId = recipePantryId(displayRecipe);
    return Object.entries(groceryCart)
      .map(([recipeId, indices]) => {
        const recipe = recipesById.get(recipeId);
        if (!recipe || !indices.length) return null;
        return {
          recipeId,
          recipe,
          indices,
          multiplier: currentId === recipeId ? servingMultiplier : 1,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => !!entry);
  }, [groceryCart, recipesById, displayRecipe, servingMultiplier]);

  const list = useMemo(() => {
    if (cartEntries.length) return buildCartGroceryList(cartEntries);
    if (displayRecipe) {
      return {
        aisles: [],
        sources: [
          {
            id: recipePantryId(displayRecipe) || "live",
            title: displayRecipe.title.toUpperCase(),
            tag: "0 ITEMS",
          },
        ],
        mergedCount: 0,
        demo: false,
      };
    }
    return buildGroceryList({
      displayRecipe: null,
      recents,
      servingMultiplier,
      localizeRecipe,
    });
  }, [cartEntries, displayRecipe, recents, servingMultiplier, localizeRecipe]);

  const fromCart = cartEntries.length > 0 || !!displayRecipe;

  const aisles = useMemo(() => {
    const withCustom = customItems.length
      ? [
          ...list.aisles,
          {
            id: "custom",
            aisle: "",
            title: "CUSTOM / SNACKS",
            tone: "accent" as const,
            items: customItems,
          },
        ]
      : list.aisles;
    return withCustom
      .map((aisle) => ({
        ...aisle,
        items: aisle.items.filter((item) => !hiddenIds[item.id]),
      }))
      .filter((aisle) => aisle.items.length > 0);
  }, [list.aisles, customItems, hiddenIds]);

  useEffect(() => {
    if (editing && !aisles.length) setEditing(false);
  }, [editing, aisles.length]);

  const isOn = (item: GroceryItem) => {
    if (item.origins?.length) {
      return item.origins.every((origin) => isIngredientOwnedFor(origin.recipeId, origin.index));
    }
    if (item.ingredientIndex != null) return isIngredientOwned(item.ingredientIndex);
    return !!checked[item.id];
  };

  const allItems = useMemo(() => aisles.flatMap((aisle) => aisle.items), [aisles]);
  const total = allItems.length;
  const done = allItems.filter((item) => isOn(item)).length;
  const missing = Math.max(0, total - done);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const sourceCount = list.sources.length;
  const recipesNeedingBuy = useMemo(() => {
    const ids = new Set<string>();
    for (const item of allItems) {
      const owned =
        item.origins?.length
          ? item.origins.every((origin) => isIngredientOwnedFor(origin.recipeId, origin.index))
          : item.ingredientIndex != null
            ? isIngredientOwned(item.ingredientIndex)
            : !!checked[item.id];
      if (owned) continue;
      if (item.origins?.length) {
        for (const origin of item.origins) ids.add(origin.recipeId);
      }
    }
    if (ids.size) return ids.size;
    return missing > 0 ? sourceCount : 0;
  }, [allItems, checked, isIngredientOwned, isIngredientOwnedFor, missing, sourceCount]);

  const toggle = (item: GroceryItem) => {
    if (item.origins?.length) {
      const shouldOwn = !isOn(item);
      for (const origin of item.origins) {
        if (isIngredientOwnedFor(origin.recipeId, origin.index) !== shouldOwn) {
          toggleIngredientOwnedFor(origin.recipeId, origin.index);
        }
      }
      return;
    }
    if (item.ingredientIndex != null) {
      toggleIngredientOwned(item.ingredientIndex);
      return;
    }
    setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
  };

  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    const item: GroceryItem = {
      id: `custom-${Date.now()}`,
      name: name.toUpperCase(),
      qty: "1",
      note: "Added on this run",
    };
    setCustomItems((prev) => [...prev, item]);
    setCustomName("");
    setAdding(false);
    Keyboard.dismiss();
  };

  const removeItem = (item: GroceryItem) => {
    if (item.origins?.length) {
      removeFromGroceryCart(item.origins);
      return;
    }
    if (item.id.startsWith("custom-")) {
      setCustomItems((prev) => prev.filter((entry) => entry.id !== item.id));
      return;
    }
    setHiddenIds((prev) => ({ ...prev, [item.id]: true }));
  };

  const handleFindSupermarkets = async () => {
    const url = "https://www.google.com/maps/search/?api=1&query=supermarket+grocery+near+me";
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Error", "Unable to open maps. Please install Google Maps or a web browser.");
    }
  };

  const chompBody = fromCart
    ? total
      ? `Merged duplicate aromatics & combined dairy volumes across your ${sourceCount} pinned TikTok clip${sourceCount === 1 ? "" : "s"}. Saved you ${list.mergedCount || 0} duplicate run${list.mergedCount === 1 ? "" : "s"}!`
      : "Everything on this list is already ticked. Untick an ingredient on a recipe if you still need to buy it."
    : list.demo
      ? "We merged duplicate aromatics & combined dairy across your last 2 TikTok recipes."
      : list.mergedCount > 0
        ? `We merged ${list.mergedCount} overlapping item${list.mergedCount === 1 ? "" : "s"} across ${sourceCount} TikTok recipe${sourceCount === 1 ? "" : "s"}.`
        : `Shopping list pulled from ${list.sources[0]?.title ?? "this extract"}. Tick each box when it’s in the trolley.`;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: TAB_BAR_HEIGHT + 24 + keyboardInset },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onContentSizeChange={() => {
          if (adding) scrollRef.current?.scrollToEnd({ animated: true });
        }}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            {fromRecipe ? (
              <TouchableOpacity style={styles.backBtn} onPress={() => router.replace("/recipe")} activeOpacity={0.8}>
                <Ionicons name="arrow-back" size={16} color={COLORS.ink} />
              </TouchableOpacity>
            ) : (
              <Ionicons name="cart-outline" size={18} color={COLORS.ink} />
            )}
            <View>
              <Text style={styles.brand}>RESEPEEK</Text>
              <Text style={styles.brandSub}>GROCERY RUN</Text>
            </View>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.kicker}>
            {recipesNeedingBuy} RECIPE{recipesNeedingBuy === 1 ? "" : "S"} NEED ITEMS
          </Text>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{String(missing).padStart(2, "0")}</Text>
            <Text style={styles.statLabel}>TOTAL MISSING ITEMS</Text>
          </View>
        </View>
        <View style={styles.progressWrap}>
          <StripedProgress progress={pct} label={`${pct}% COMPLETE`} />
        </View>

        <View style={styles.chomp}>
          <View style={styles.chompHead}>
            <MaterialCommunityIcons name="robot-outline" size={18} color={COLORS.ink} />
            <Text style={styles.chompTitle}>CHOMP'S OPTIMIZER</Text>
          </View>
          <Text style={styles.chompBody}>{chompBody}</Text>
        </View>

        <View style={styles.sourceHead}>
          <Text style={styles.sectionLabel}>{sourceCount} CLIP SOURCES</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.syncRow}>
          {list.sources.map((item) => (
            <View key={item.id} style={styles.syncCard}>
              <Text style={styles.syncTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.syncTag}>{item.tag}</Text>
            </View>
          ))}
        </ScrollView>
        {list.mergedCount > 0 ? (
          <View style={styles.mergeBanner}>
            <Text style={styles.mergeText}>
              {list.mergedCount} DUPLICATE{list.mergedCount === 1 ? "" : "S"} COMBINED ACROSS YOUR SAVED RECIPES
            </Text>
          </View>
        ) : null}

        <View style={styles.marketHead}>
          <Text style={styles.marketTitle}>My Grocery List</Text>
          {aisles.length ? (
            <TouchableOpacity
              style={[styles.editBtn, editing && styles.editBtnOn]}
              onPress={() => setEditing((on) => !on)}
              activeOpacity={0.85}
            >
              <Text style={styles.editBtnText}>{editing ? "DONE" : "EDIT"}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {fromCart && !aisles.length ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>YOUR LIST IS EMPTY</Text>
            <Text style={styles.emptyBody}>
              Add missing ingredients from a recipe, or add a custom snack below.
            </Text>
          </View>
        ) : null}

        {aisles.map((aisle) => {
          const got = aisle.items.filter((item) => isOn(item)).length;
          return (
            <View key={aisle.id} style={styles.aisle}>
              <View style={styles.aisleHead}>
                <Text style={styles.aisleTitle} numberOfLines={2}>
                  {aisle.title}
                </Text>
                <Text style={styles.aisleCount}>
                  {got}/{aisle.items.length}
                </Text>
              </View>
              {aisle.items.map((item, index) => {
                const on = isOn(item);
                return (
                  <View
                    key={item.id}
                    style={[styles.itemRow, index === aisle.items.length - 1 && styles.itemLast]}
                  >
                    <TouchableOpacity
                      style={styles.itemMain}
                      onPress={() => {
                        if (!editing) toggle(item);
                      }}
                      activeOpacity={editing ? 1 : 0.85}
                    >
                      <View style={[styles.box, on && styles.boxOn]}>{on ? <Text style={styles.check}>✓</Text> : null}</View>
                      <View style={styles.itemCopy}>
                        <View style={styles.itemLine}>
                          <Text style={[styles.itemName, on && styles.struck]}>{item.name}</Text>
                          {item.qty && !/^to taste$/i.test(item.qty.trim()) ? (
                            <Text style={[styles.itemQty, item.inPantry && styles.itemQtyPantry, on && styles.struck]}>
                              {item.qty}
                            </Text>
                          ) : null}
                        </View>
                        {item.note ? <Text style={styles.itemNote}>{item.note}</Text> : null}
                      </View>
                    </TouchableOpacity>
                    {editing ? (
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => removeItem(item)}
                        activeOpacity={0.85}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={16} color={COLORS.chili} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </View>
          );
        })}

        {adding ? (
          <View style={styles.addForm} onLayout={revealAddForm}>
            <TextInput
              value={customName}
              onChangeText={setCustomName}
              placeholder="SNACK / EXTRA ITEM"
              placeholderTextColor={COLORS.ink}
              style={styles.addInput}
              autoFocus
              onSubmitEditing={addCustom}
              returnKeyType="done"
              onFocus={revealAddForm}
            />
            <TouchableOpacity style={styles.addGo} onPress={addCustom} activeOpacity={0.85}>
              <Text style={styles.addGoText}>ADD</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.addRow}
            onPress={() => {
              setAdding(true);
              revealAddForm();
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.addText}>+ ADD CUSTOM INGREDIENT / SNACK</Text>
          </TouchableOpacity>
        )}

        <PressInButton
          label="FIND SUPERMARKETS NEARBY"
          icon={<Ionicons name="map-outline" size={16} color={COLORS.ink} />}
          onPress={handleFindSupermarkets}
          style={styles.nearbyBtn}
        />
      </ScrollView>
      </KeyboardAvoidingView>
      <MainTabBar active="ingredients" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.base },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 14, paddingTop: 8 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  brand: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink },
  brandSub: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink },
  hero: { marginBottom: 12 },
  kicker: { fontFamily: "SpaceMono_400Regular", fontSize: 9, color: COLORS.ink, marginBottom: 4 },
  title: { fontFamily: "ArchivoBlack_400Regular", fontSize: 26, color: COLORS.ink, lineHeight: 30 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 8 },
  stat: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingVertical: 10,
    alignItems: "center",
  },
  statNum: { fontFamily: "ArchivoBlack_400Regular", fontSize: 18, color: COLORS.ink },
  statLabel: { fontFamily: "SpaceMono_700Bold", fontSize: 7, color: COLORS.ink, marginTop: 4 },
  progressWrap: { marginBottom: 12 },
  chomp: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.live,
    padding: 12,
    marginBottom: 14,
  },
  chompHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  chompTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink },
  chompBody: { fontFamily: "DMSans_400Regular", fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  sourceHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionLabel: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  sourceMeta: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.olive,
  },
  syncRow: { gap: 8, paddingBottom: 8 },
  syncCard: {
    width: 140,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 10,
  },
  syncTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 11, color: COLORS.ink },
  syncTag: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink, marginTop: 6 },
  mergeBanner: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: "#E8D9A8",
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 14,
  },
  mergeText: { fontFamily: "SpaceMono_700Bold", fontSize: 8, color: COLORS.ink },
  marketHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  marketTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 16, color: COLORS.ink },
  editBtn: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editBtnOn: { backgroundColor: COLORS.accent },
  editBtnText: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  emptyCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 14,
    marginBottom: 10,
  },
  emptyTitle: { fontFamily: "ArchivoBlack_400Regular", fontSize: 13, color: COLORS.ink, marginBottom: 6 },
  emptyBody: { fontFamily: "DMSans_400Regular", fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  aisle: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    marginBottom: 10,
  },
  aisleHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.accent,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.ink,
  },
  aisleTitle: { flex: 1, fontFamily: "ArchivoBlack_400Regular", fontSize: 11, color: COLORS.ink },
  aisleCount: { fontFamily: "SpaceMono_700Bold", fontSize: 9, color: COLORS.ink },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  itemLast: { borderBottomWidth: 0 },
  itemMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: "#F4D6D2",
    alignItems: "center",
    justifyContent: "center",
  },
  box: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: COLORS.live },
  check: { color: COLORS.navIcon, fontFamily: "DMSans_700Bold", fontSize: 12 },
  itemCopy: { flex: 1, minWidth: 0 },
  itemLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  itemQty: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 12,
    color: COLORS.ink,
    flexShrink: 0,
    textAlign: "right",
  },
  itemName: {
    fontFamily: "DMSans_700Bold",
    fontSize: 13,
    color: COLORS.ink,
    flex: 1,
  },
  itemNote: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 8,
    color: COLORS.ink,
    marginTop: 3,
    opacity: 0.45,
  },
  itemQtyPantry: { color: COLORS.olive },
  struck: { textDecorationLine: "line-through", color: COLORS.muted, opacity: 0.7 },
  addRow: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  addText: { fontFamily: "ArchivoBlack_400Regular", fontSize: 11, color: COLORS.ink },
  addForm: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  addInput: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 10,
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.ink,
    minHeight: 44,
  },
  addGo: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  addGoText: { fontFamily: "ArchivoBlack_400Regular", fontSize: 11, color: COLORS.ink },
  nearbyBtn: { marginTop: 6, marginBottom: 8 },
});
