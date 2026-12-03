import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { MainTabBar } from "@/components/ui/main-tab-bar";
import { COLORS } from "@/constants/colors";
import { useRecipe } from "@/context/recipe-context";

const DINO = require("@/assets/images/resepeek-dino-chef.png");

const TAGS = [
  { id: "protein", label: "HIGH PROTEIN", icon: "barbell-outline" as const, on: true },
  { id: "quick", label: "QUICK & EASY (<20M)", icon: "timer-outline" as const, on: false },
  { id: "asian", label: "ASIAN FUSION", icon: "restaurant-outline" as const, on: false },
  { id: "sodium", label: "LOW SODIUM", icon: "water-outline" as const, on: false },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { translateToEnglish, setTranslateToEnglish, recents } = useRecipe();
  const [servings, setServings] = useState(2);
  const [strict, setStrict] = useState(true);
  const [activeTags, setActiveTags] = useState<string[]>(["protein"]);

  const toggleTag = (id: string) => {
    setActiveTags((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.logoSq}>
              <Ionicons name="play" size={12} color={COLORS.ink} />
            </View>
            <View>
              <Text style={styles.brand}>RESEPEEK</Text>
              <Text style={styles.brandSub}>CHEF PROFILE</Text>
            </View>
          </View>
          <View style={styles.topRight}>
            <View style={styles.gridBtn}>
              {Array.from({ length: 9 }).map((_, i) => (
                <View key={i} style={styles.gridDot} />
              ))}
            </View>
            <Image source={DINO} style={styles.topAvatar} />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.identity}>
            <View style={styles.avatarWrap}>
              <Image source={DINO} style={styles.avatar} />
              <View style={styles.lvl}>
                <Text style={styles.lvlText}>LVL 4</Text>
              </View>
            </View>
            <View style={styles.who}>
              <View style={styles.proTag}>
                <Ionicons name="checkmark" size={12} color={COLORS.ink} />
                <Text style={styles.proText}>PRO PARSER / HOME CHEF</Text>
              </View>
              <Text style={styles.name}>DAPHNE</Text>
              <Text style={styles.handle}>@daphne_cooks</Text>
            </View>
          </View>
          <View style={styles.botRow}>
            <MaterialCommunityIcons name="robot-outline" size={18} color={COLORS.live} />
            <Text style={styles.botText}>SOUS-BOT: CHOMP / Auto-transcribing video steps</Text>
            <View style={styles.activeChip}>
              <Text style={styles.activeText}>ACTIVE</Text>
            </View>
          </View>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{recents.length}</Text>
            <Text style={styles.statLabel}>EXTRACTED</Text>
          </View>
          <View style={[styles.stat, styles.statAccent]}>
            <Text style={styles.statNum}>18</Text>
            <Text style={styles.statLabel}>COOKED</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>94%</Text>
            <Text style={styles.statLabel}>ACCURACY</Text>
          </View>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>PREFERENCES // TAG MATRIX</Text>
          <Text style={styles.sectionMeta}>{String(activeTags.length).padStart(2, "0")} ACTIVE</Text>
        </View>
        <View style={styles.tags}>
          {TAGS.map((tag) => {
            const on = activeTags.includes(tag.id);
            return (
              <TouchableOpacity
                key={tag.id}
                style={[styles.tag, on && styles.tagOn]}
                onPress={() => toggleTag(tag.id)}
                activeOpacity={0.85}
              >
                <Ionicons name={tag.icon} size={13} color={COLORS.ink} />
                <Text style={styles.tagText}>{tag.label}</Text>
              </TouchableOpacity>
            );
          })}
          <View style={[styles.tag, styles.tagMuted]}>
            <Text style={styles.tagText}>+ ADD TAG</Text>
          </View>
        </View>
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={14} color={COLORS.ink} />
          <Text style={styles.infoText}>Parser prioritizes recipes strictly tagging these dietary tags.</Text>
        </View>

        <Text style={styles.sectionTitle}>PANTRY & HARDWARE SETUP</Text>
        <View style={styles.listCard}>
          <View style={styles.row}>
            <Ionicons name="people-outline" size={18} color={COLORS.ink} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowKicker}>DEFAULT SERVING SIZE</Text>
              <Text style={styles.rowValue}>{servings} Servings</Text>
            </View>
            <View style={styles.stepper}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setServings((n) => Math.max(1, n - 1))}>
                <Text style={styles.stepTxt}>−</Text>
              </TouchableOpacity>
              <View style={styles.stepMid}>
                <Text style={styles.stepTxt}>{String(servings).padStart(2, "0")}</Text>
              </View>
              <TouchableOpacity
                style={[styles.stepBtn, styles.stepPlus]}
                onPress={() => setServings((n) => Math.min(12, n + 1))}
              >
                <Text style={styles.stepTxt}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.row}>
            <Ionicons name="funnel-outline" size={18} color={COLORS.ink} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowKicker}>DIETARY FILTER MODE</Text>
              <Text style={styles.rowValue}>Strict Parsing</Text>
            </View>
            <Switch
              value={strict}
              onValueChange={setStrict}
              trackColor={{ false: COLORS.card, true: COLORS.accent }}
              thumbColor={COLORS.navIcon}
            />
          </View>
          <View style={[styles.row, styles.rowLast]}>
            <Ionicons name="language-outline" size={18} color={COLORS.ink} />
            <View style={styles.rowCopy}>
              <Text style={styles.rowKicker}>TRANSLATE TO ENGLISH</Text>
              <Text style={styles.rowValue}>
                {translateToEnglish
                  ? "Ingredients & steps in English (on-device)"
                  : "Keep names as the creator said them"}
              </Text>
            </View>
            <Switch
              value={translateToEnglish}
              onValueChange={setTranslateToEnglish}
              trackColor={{ false: COLORS.card, true: COLORS.accent }}
              thumbColor={COLORS.navIcon}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>ACCOUNT & INTEGRATIONS</Text>
        <View style={styles.listCard}>
          {[
            { icon: "play-circle-outline" as const, k: "SAVED VIDEO SOURCES", v: "TIKTOK", chip: "1 CONNECTED", tone: "accent" as const },
            { icon: "notifications-outline" as const, k: "PANTRY WATCHLIST ALERTS", v: "LOW-STOCK & RESTOCK ALERTS", chip: "3 ACTIVE", tone: "chili" as const },
            { icon: "cloud-download-outline" as const, k: "DOWNLOADED / OFFLINE RECIPES", v: "LOCAL CACHED STEPS & MEDIA", chip: "14 RECIPES", tone: "muted" as const },
            { icon: "resize-outline" as const, k: "PREFERENCES & MEASUREMENTS", v: "SCALE, GRAMS/CUPS, THERMAL UNIT", chip: "METRIC (°C)", tone: "accent" as const },
          ].map((item, index, arr) => (
            <View key={item.k} style={[styles.row, index === arr.length - 1 && styles.rowLast]}>
              <Ionicons name={item.icon} size={18} color={COLORS.ink} />
              <View style={styles.rowCopy}>
                <Text style={styles.rowKicker}>{item.k}</Text>
                <Text style={styles.rowValue}>{item.v}</Text>
              </View>
              <View
                style={[
                  styles.rowChip,
                  item.tone === "accent" && styles.chipAccent,
                  item.tone === "chili" && styles.chipChili,
                ]}
              >
                <Text style={[styles.rowChipText, item.tone === "chili" && styles.chipChiliText]}>{item.chip}</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={COLORS.ink} />
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.exportBtn}
          onPress={() => Alert.alert("Export", "JSON export will hook to saved recipes later. Backend is unchanged.")}
          activeOpacity={0.85}
        >
          <Text style={styles.exportText}>EXPORT ALL RECIPES (.JSON)</Text>
          <View style={styles.exportIcon}>
            <Ionicons name="download-outline" size={16} color={COLORS.navIcon} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={() => router.replace("/login")} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.chili} />
          <Text style={styles.logoutText}>LOG OUT OF WORKSPACE</Text>
        </TouchableOpacity>

        <Text style={styles.build}>RESEPEEK ENGINE BUILD V2.4.9 • NODE: LOCAL</Text>
      </ScrollView>
      <MainTabBar active="profile" />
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
    paddingBottom: 20,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoSq: {
    width: 28,
    height: 28,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 16,
    color: COLORS.ink,
  },
  brandSub: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  gridBtn: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 2,
    padding: 5,
    justifyContent: "center",
    alignContent: "center",
  },
  gridDot: {
    width: 3,
    height: 3,
    backgroundColor: COLORS.ink,
  },
  topAvatar: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  subHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 8,
    marginBottom: 12,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.base,
  },
  subCopy: {
    flex: 1,
  },
  subTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 12,
    color: COLORS.ink,
  },
  subId: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  card: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    marginBottom: 12,
  },
  identity: {
    flexDirection: "row",
    gap: 12,
  },
  avatarWrap: {
    width: 84,
    height: 84,
    borderWidth: 3,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.base,
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  lvl: {
    position: "absolute",
    right: -2,
    bottom: -2,
    backgroundColor: COLORS.ink,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  lvlText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.navIcon,
  },
  who: {
    flex: 1,
  },
  proTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  proText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  name: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 22,
    color: COLORS.ink,
  },
  handle: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 11,
    color: COLORS.ink,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  live: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.live,
  },
  status: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  botRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.base,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: 8,
  },
  botText: {
    flex: 1,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  activeChip: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  activeText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  stats: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  stat: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    borderBottomWidth: 6,
    backgroundColor: COLORS.card,
    paddingVertical: 12,
    alignItems: "center",
  },
  statAccent: {
    backgroundColor: COLORS.accent,
  },
  statNum: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 20,
    color: COLORS.ink,
  },
  statLabel: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
    marginTop: 4,
  },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
    marginBottom: 8,
    marginTop: 4,
  },
  sectionMeta: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.accent,
    marginBottom: 8,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tagOn: {
    backgroundColor: COLORS.accent,
  },
  tagMuted: {
    backgroundColor: COLORS.base,
  },
  tagText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 2,
    borderColor: COLORS.ink,
    padding: 8,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  listCard: {
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.ink,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowCopy: {
    flex: 1,
  },
  rowKicker: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  rowValue: {
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
    marginTop: 2,
  },
  rowChip: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: COLORS.base,
  },
  chipAccent: {
    backgroundColor: COLORS.accent,
  },
  chipChili: {
    backgroundColor: COLORS.chili,
    borderColor: COLORS.ink,
  },
  rowChipText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 8,
    color: COLORS.ink,
  },
  chipChiliText: {
    color: COLORS.navIcon,
  },
  stepper: {
    flexDirection: "row",
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  stepBtn: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.base,
  },
  stepPlus: {
    backgroundColor: COLORS.accent,
  },
  stepMid: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
  },
  stepTxt: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 12,
    color: COLORS.ink,
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    minHeight: 50,
    marginBottom: 10,
  },
  exportText: {
    flex: 1,
    textAlign: "center",
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  exportIcon: {
    width: 50,
    alignSelf: "stretch",
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: "#F4D6D2",
    minHeight: 48,
    marginBottom: 12,
  },
  logoutText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.chili,
  },
  build: {
    textAlign: "center",
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
    marginBottom: 8,
  },
});
