import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";

const DINO = require("@/assets/images/resepeek-dino-splash.png");
const LOGIN_SHIFT = 4;
const LOGIN_H = 52;

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const pressAnim = useRef(new Animated.Value(0)).current;
  const sink = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [0, LOGIN_SHIFT] });

  const continueToApp = () => {
    router.replace("/cook");
  };

  const pressIn = () => {
    Animated.timing(pressAnim, { toValue: 1, duration: 70, useNativeDriver: true }).start();
  };

  const pressOut = () => {
    Animated.timing(pressAnim, { toValue: 0, duration: 110, useNativeDriver: true }).start();
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.nav}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.replace("/")} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={18} color={COLORS.ink} />
            </TouchableOpacity>
            <Text style={styles.navTitle}>AUTH</Text>
            <View style={styles.navSpacer} />
          </View>

          <View style={styles.brandWrap}>
            <View style={styles.brandShadow} />
            <View style={styles.brandCard}>
              <View style={styles.brandRow}>
                <View style={styles.logoBox}>
                  <Image source={DINO} style={styles.logoDino} contentFit="contain" />
                </View>
                <View style={styles.brandCopy}>
                  <Text style={styles.brand}>RESEPEEK</Text>
                  <Text style={styles.tagline}>FROM TIKTOK TO YOUR KITCHEN</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.formWrap}>
            <View style={styles.formShadow} />
            <View style={styles.formCard}>
            <View style={styles.formHead}>
              <Text style={styles.formTitle}>■  SIGN IN</Text>
            </View>

            <View style={styles.fieldHead}>
              <View style={styles.fieldLabelRow}>
                <View style={styles.accentSqSm} />
                <Text style={styles.fieldLabel}>■  EMAIL ADDRESS</Text>
              </View>
            </View>
            <View style={styles.inputRow}>
              <View style={styles.inputIcon}>
                <Text style={styles.at}>@</Text>
              </View>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="DAPHNE@GMAIL.COM"
                placeholderTextColor="rgba(74,78,105,0.4)"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={[styles.fieldHead, styles.fieldSpaced]}>
              <View style={styles.fieldLabelRow}>
                <View style={[styles.accentSqSm, styles.inkSq]} />
                <Text style={styles.fieldLabel}>■  PASSWORD</Text>
              </View>
            </View>
            <View style={styles.inputRow}>
              <View style={styles.inputIcon}>
                <Ionicons name="lock-closed-outline" size={16} color={COLORS.ink} />
              </View>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••••"
                placeholderTextColor="rgba(74,78,105,0.4)"
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((v) => !v)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={18}
                  color={COLORS.ink}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.loginWrap}>
              <View style={styles.loginShadow} />
              <Pressable onPress={continueToApp} onPressIn={pressIn} onPressOut={pressOut}>
                <Animated.View
                  style={[
                    styles.loginBtn,
                    { transform: [{ translateX: sink }, { translateY: sink }] },
                  ]}
                >
                  <Text style={styles.loginText}>LOGIN TO WORKSPACE</Text>
                  <View style={styles.loginArrow}>
                    <Ionicons name="arrow-forward" size={16} color={COLORS.card} />
                  </View>
                </Animated.View>
              </Pressable>
            </View>

            <View style={styles.orRow}>
              <View style={styles.dash} />
              <Text style={styles.orText}>OR CONNECT WITH</Text>
              <View style={styles.dash} />
            </View>

            <View style={styles.socialRow}>
              <TouchableOpacity style={styles.socialBtn} onPress={continueToApp} activeOpacity={0.85}>
                <Text style={styles.gMark}>G</Text>
                <Text style={styles.socialText}>GOOGLE</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialBtn} onPress={continueToApp} activeOpacity={0.85}>
                <Ionicons name="logo-apple" size={16} color={COLORS.ink} />
                <Text style={styles.socialText}>APPLE ID</Text>
              </TouchableOpacity>
            </View>
          </View>
          </View>

          <View style={styles.guestCard}>
            <View style={styles.guestLeft}>
              <Ionicons name="compass-outline" size={22} color={COLORS.ink} />
              <View style={styles.guestCopy}>
                <Text style={styles.guestTitle}>JUST BROWSING RECIPES?</Text>
                <Text style={styles.guestSub}>Extract 3 TikToks without sign-in</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.guestBtn} onPress={continueToApp} activeOpacity={0.85}>
              <Text style={styles.guestBtnText}>GUEST COOK →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scroll: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 6,
    marginBottom: 18,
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
  navTitle: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 11,
    color: COLORS.ink,
    letterSpacing: 0.6,
  },
  navSpacer: {
    width: 36,
    height: 36,
  },
  brandWrap: {
    marginBottom: 18,
  },
  brandShadow: {
    position: "absolute",
    left: 5,
    right: -5,
    top: 9,
    bottom: -5,
    backgroundColor: COLORS.ink,
  },
  brandCard: {
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 14,
  },
  brandRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  logoBox: {
    width: 62,
    height: 62,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoDino: {
    width: 54,
    height: 54,
    backgroundColor: "transparent",
  },
  brandCopy: {
    flex: 1,
  },
  brand: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 26,
    color: COLORS.ink,
    letterSpacing: 0.4,
  },
  tagline: {
    marginTop: 4,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
  formWrap: {
    marginBottom: 12,
    paddingBottom: 8,
  },
  formShadow: {
    position: "absolute",
    left: 5,
    right: -5,
    top: 9,
    bottom: -5,
    backgroundColor: COLORS.ink,
  },
  formCard: {
    backgroundColor: COLORS.card,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    padding: 14,
  },
  formHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  formTitle: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  fieldHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  fieldSpaced: {
    marginTop: 14,
  },
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  accentSqSm: {
    width: 8,
    height: 8,
    backgroundColor: COLORS.accent,
  },
  inkSq: {
    backgroundColor: COLORS.ink,
  },
  fieldLabel: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  inputRow: {
    flexDirection: "row",
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    minHeight: 48,
  },
  inputIcon: {
    width: 42,
    borderRightWidth: BORDER,
    borderRightColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  at: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 16,
    color: COLORS.ink,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 13,
    color: COLORS.ink,
  },
  eyeBtn: {
    width: 42,
    borderLeftWidth: BORDER,
    borderLeftColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  loginWrap: {
    marginTop: 16,
    height: LOGIN_H + LOGIN_SHIFT,
  },
  loginShadow: {
    position: "absolute",
    top: LOGIN_SHIFT,
    left: LOGIN_SHIFT,
    right: 0,
    height: LOGIN_H,
    backgroundColor: COLORS.ink,
  },
  loginBtn: {
    position: "absolute",
    top: 0,
    left: 0,
    right: LOGIN_SHIFT,
    height: LOGIN_H,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.accent,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
  },
  loginText: {
    flex: 1,
    textAlign: "center",
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 13,
    color: COLORS.ink,
    letterSpacing: 0.4,
  },
  loginArrow: {
    width: LOGIN_H,
    height: LOGIN_H - BORDER * 2,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 14,
  },
  dash: {
    flex: 1,
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.ink,
  },
  orText: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 9,
    color: COLORS.ink,
  },
  socialRow: {
    flexDirection: "row",
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gMark: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 14,
    color: COLORS.ink,
  },
  socialText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 11,
    color: COLORS.ink,
  },
  guestCard: {
    marginTop: 14,
    borderWidth: BORDER,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.card,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  guestLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  guestCopy: {
    flex: 1,
  },
  guestTitle: {
    fontFamily: "SpaceMono_700Bold",
    fontSize: 10,
    color: COLORS.ink,
  },
  guestSub: {
    marginTop: 3,
    fontFamily: "SpaceMono_400Regular",
    fontSize: 9,
    color: COLORS.ink,
  },
  guestBtn: {
    borderWidth: 2,
    borderColor: COLORS.ink,
    backgroundColor: COLORS.base,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  guestBtnText: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 10,
    color: COLORS.ink,
  },
});
