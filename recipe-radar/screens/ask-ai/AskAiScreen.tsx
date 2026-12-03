import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainTabBar, TAB_BAR_HEIGHT } from "@/components/ui/main-tab-bar";
import { COLORS } from "@/constants/colors";
import {
  useRecipe,
  type AskChatContext,
  type AskChatMsg,
} from "@/context/recipe-context";
import { askAi } from "@/lib/ask-ai";
import type { RecipeData, SavedRecipe } from "@/types/recipe";

const DINO = require("@/assets/images/resepeek-dino-splash.png");
const DINO_AVATAR = require("@/assets/images/resepeek-dino-avatar.png");

function nowStamp() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function recipeKey(recipe: RecipeData, fallback?: string) {
  return recipe.tiktokVideoId || recipe.sourceUrl || fallback || recipe.title;
}

export default function AskAiScreen() {
  const {
    displayRecipe,
    recents,
    localizeRecipe,
    refreshLibrary,
    askMessages: messages,
    setAskMessages: setMessages,
    askChatContext,
    setAskChatContext,
    askContextLocked,
    setAskContextLocked,
  } = useRecipe();
  const [askContext, setAskContext] = useState<AskChatContext>(
    () =>
      askChatContext ||
      (displayRecipe
        ? { mode: "recipe", recipe: displayRecipe, recipeId: recipeKey(displayRecipe) }
        : { mode: "general" })
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [kbPad, setKbPad] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setAskChatContext(askContext);
  }, [askContext, setAskChatContext]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setKbPad(Math.round(e.endCoordinates.height));
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setKbPad(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshLibrary();
      if (askContextLocked) return;
      if (displayRecipe) {
        setAskContext({
          mode: "recipe",
          recipe: displayRecipe,
          recipeId: recipeKey(displayRecipe),
        });
      }
    }, [askContextLocked, displayRecipe, refreshLibrary])
  );

  const recipeTitle =
    askContext.mode === "recipe" ? askContext.recipe.title.toUpperCase() : "GENERAL QUESTIONS";
  const headerMeta =
    askContext.mode === "recipe" ? "CONTEXT ACTIVE // SAVED RECIPE" : "NO RECIPE CONTEXT";
  const placeholder = askContext.mode === "recipe" ? "Ask about this recipe..." : "Ask a cooking question...";

  const pickerRecipes = useMemo(() => {
    const seen = new Set<string>();
    const list: SavedRecipe[] = [];
    for (const item of recents) {
      const id = item.id || recipeKey(item.recipeData);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      list.push(item);
    }
    if (displayRecipe) {
      const id = recipeKey(displayRecipe);
      if (id && !seen.has(id)) {
        list.unshift({
          id,
          sourceUrl: displayRecipe.sourceUrl || "",
          videoUrl: "",
          recipeData: displayRecipe,
        });
      }
    }
    return list;
  }, [recents, displayRecipe]);

  const applyContext = (next: AskChatContext) => {
    setAskContextLocked(true);
    setAskContext(next);
    setMessages([]);
    setPickerOpen(false);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;

    const user: AskChatMsg = { id: `u-${Date.now()}`, role: "user", text, time: nowStamp() };
    const nextMessages = [...messages, user];
    setMessages(nextMessages);
    setDraft("");
    setSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await askAi({
        question: text,
        recipeData: askContext.mode === "recipe" ? askContext.recipe : null,
        history: nextMessages.map((msg) => ({
          role: msg.role,
          content: msg.text,
        })),
        signal: controller.signal,
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: result.reply || "" },
      ]);
    } catch (error) {
      if ((error as { name?: string }).name === "AbortError") return;
      const message = error instanceof Error ? error.message : "Could not reach Ask AI.";
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", text: message },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const selectedId = askContext.mode === "recipe" ? askContext.recipeId : "general";

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.flex}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.brand}>RESEPEEK</Text>
            <Text style={styles.brandSub}>AI SOUS CHEF</Text>
          </View>
        </View>

        <View style={styles.contextCard}>
          <View style={styles.contextCopy}>
            <Text style={styles.contextKicker}>{headerMeta}</Text>
            <Text style={styles.contextTitle} numberOfLines={1}>
              {recipeTitle}
            </Text>
          </View>
          <TouchableOpacity style={styles.changeBtn} onPress={() => setPickerOpen(true)} activeOpacity={0.85}>
            <Text style={styles.changeText}>CHANGE</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.chompBanner}>
          <Image source={DINO} style={styles.chompDino} resizeMode="contain" />
          <View style={styles.chompCopy}>
            <Text style={styles.chompName}>SOUS-BOT CHOMP</Text>
            <Text style={styles.chompDesc}>
              {askContext.mode === "recipe"
                ? "Answers use this saved recipe as context"
                : "General cooking help — no recipe attached"}
            </Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 && !sending ? (
            <View style={styles.emptyCard}>
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={COLORS.ink} />
              <Text style={styles.emptyTitle}>NO QUESTIONS YET</Text>
              <Text style={styles.emptyBody}>
                {askContext.mode === "recipe"
                  ? "Ask about ingredients, swaps, or steps in this recipe."
                  : "Ask any cooking question, or tap CHANGE to attach a saved recipe."}
              </Text>
            </View>
          ) : null}

          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <View key={msg.id} style={styles.userBlock}>
                  <Text style={styles.metaRight}>YOU • {msg.time}</Text>
                  <View style={styles.userBubble}>
                    <Text style={styles.userText}>{msg.text}</Text>
                  </View>
                </View>
              );
            }
            return (
              <View key={msg.id} style={styles.botRow}>
                <View style={styles.botFace}>
                  <Image source={DINO_AVATAR} style={styles.botDino} resizeMode="contain" />
                </View>
                <View style={styles.botBubble}>
                  <Text style={styles.botText}>{msg.text}</Text>
                </View>
              </View>
            );
          })}

          {sending ? (
            <View style={styles.botRow}>
              <View style={styles.botFace}>
                <Image source={DINO_AVATAR} style={styles.botDino} resizeMode="contain" />
              </View>
              <View style={styles.botBubble}>
                <ActivityIndicator color={COLORS.ink} />
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[
            styles.composer,
            { marginBottom: kbPad > 0 ? Math.max(12, kbPad - TAB_BAR_HEIGHT + 12) : 0 },
          ]}
        >
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder={placeholder}
            placeholderTextColor="rgba(74,78,105,0.45)"
            multiline
            editable={!sending}
            underlineColorAndroid="transparent"
          />
          <TouchableOpacity style={styles.send} onPress={send} activeOpacity={0.85} disabled={sending}>
            <Ionicons name="arrow-up" size={18} color={COLORS.navIcon} />
          </TouchableOpacity>
        </View>
        <MainTabBar active="ask-ai" />
      </View>

      <Modal visible={pickerOpen} animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
          <View style={styles.pickerHead}>
            <Text style={styles.pickerTitle}>CHOOSE CONTEXT</Text>
            <TouchableOpacity style={styles.changeBtn} onPress={() => setPickerOpen(false)} activeOpacity={0.85}>
              <Text style={styles.changeText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.pickerList}>
            <TouchableOpacity
              style={[styles.pickCard, selectedId === "general" && styles.pickCardOn]}
              onPress={() => applyContext({ mode: "general" })}
              activeOpacity={0.85}
            >
              <Text style={styles.pickKicker}>NO RECIPE</Text>
              <Text style={styles.pickTitle}>GENERAL QUESTIONS</Text>
              <Text style={styles.pickBody}>Cooking tips, swaps, and pantry help without a specific extract.</Text>
            </TouchableOpacity>

            {pickerRecipes.map((item) => {
              const recipe = localizeRecipe(item.recipeData);
              const id = item.id || recipeKey(recipe);
              return (
                <TouchableOpacity
                  key={id}
                  style={[styles.pickCard, selectedId === id && styles.pickCardOn]}
                  onPress={() => applyContext({ mode: "recipe", recipe, recipeId: id })}
                  activeOpacity={0.85}
                >
                  <Text style={styles.pickKicker}>{(recipe.category || "RECIPE").toUpperCase()}</Text>
                  <Text style={styles.pickTitle}>{recipe.title.toUpperCase()}</Text>
                  <Text style={styles.pickBody}>
                    {recipe.ingredients?.length ?? 0} INGR • {recipe.steps?.length ?? 0} STEPS
                  </Text>
                </TouchableOpacity>
              );
            })}

            {!pickerRecipes.length ? (
              <Text style={styles.pickEmpty}>No saved recipes yet. Extract a TikTok from Home, or stay on general questions.</Text>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const BORDER = 3;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.base,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 6,
    marginBottom: 10,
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
  contextCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  contextCopy: {
    flex: 1,
  },
  contextKicker: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  contextTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
    marginTop: 2,
  },
  changeBtn: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: COLORS.base,
  },
  changeText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  chompBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chompDino: {
    width: 44,
    height: 44,
  },
  chompCopy: {
    flex: 1,
  },
  chompName: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  chompDesc: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    marginTop: 2,
  },
  thread: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 10,
  },
  emptyCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 6,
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
  userBlock: {
    alignItems: "flex-end",
  },
  metaRight: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    marginBottom: 4,
  },
  userBubble: {
    maxWidth: "86%",
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 10,
  },
  userText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: COLORS.ink,
  },
  botRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  botFace: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  botDino: {
    width: 22,
    height: 22,
  },
  botBubble: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 10,
  },
  botText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: COLORS.ink,
    lineHeight: 20,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: COLORS.base,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: COLORS.ink,
    includeFontPadding: false,
    textAlignVertical: "top",
  },
  send: {
    width: 40,
    height: 40,
    marginBottom: 2,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    marginBottom: 12,
  },
  pickerTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 16,
    color: COLORS.ink,
  },
  pickerList: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 8,
  },
  pickCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
  },
  pickCardOn: {
    backgroundColor: COLORS.accent,
  },
  pickKicker: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  pickTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 14,
    color: COLORS.ink,
    marginTop: 4,
  },
  pickBody: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
    marginTop: 4,
  },
  pickEmpty: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 11,
    color: COLORS.ink,
    marginTop: 8,
  },
});
