import Constants from "expo-constants";
import { Platform } from "react-native";

function configuredBaseUrl(): string {
  const base = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "");
  if (!base) {
    throw new Error(
      "EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env and set your tunnel or LAN URL."
    );
  }
  return base;
}

function metroLanHost(): string | null {
  const hostUri = Constants.expoConfig?.hostUri || "";
  const match = hostUri.match(/(\d{1,3}(?:\.\d{1,3}){3})/);
  return match?.[1] ?? null;
}

export function getApiBaseUrl(): string {
  const configured = configuredBaseUrl();
  if (Platform.OS === "web") return configured;

  try {
    const url = new URL(configured);
    // USB + `adb reverse tcp:3000 tcp:3000` makes localhost on the phone hit the PC.
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      url.hostname = "127.0.0.1";
      return url.origin;
    }
    if (url.hostname === "auto") {
      const lan = metroLanHost();
      if (lan) return `http://${lan}:3000`;
    }
    return configured;
  } catch {
    return configured;
  }
}

export function extractEndpoint(): string {
  return `${getApiBaseUrl()}/api/extract`;
}

export function askEndpoint(): string {
  return `${getApiBaseUrl()}/api/ask`;
}

export function translateEndpoint(): string {
  return `${getApiBaseUrl()}/api/translate`;
}

export function apiHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Bypass-Tunnel-Reminder": "true",
  };
}
