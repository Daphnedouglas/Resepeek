import { usePathname, useRouter } from "expo-router";
import { useShareIntentContext } from "expo-share-intent";
import { useEffect, useRef } from "react";
import { Alert } from "react-native";

import { useRecipe } from "@/context/recipe-context";
import { extractTikTokUrl } from "@/lib/tiktok-url";

export function ShareIntentBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const { startExtract, extractStatus, url: currentUrl } = useRecipe();
  const lastHandled = useRef({ url: "", at: 0 });

  useEffect(() => {
    if (!hasShareIntent) return;

    const raw = `${shareIntent?.webUrl || ""}\n${shareIntent?.text || ""}`;
    const url = extractTikTokUrl(raw);
    resetShareIntent();

    if (!url) {
      Alert.alert("TikTok only", "Resepeek currently extracts recipes from TikTok videos.");
      return;
    }

    const now = Date.now();
    const sameShare =
      lastHandled.current.url === url && now - lastHandled.current.at < 1500;
    const alreadyRunning = extractStatus === "running" && currentUrl === url;

    lastHandled.current = { url, at: now };

    if (!alreadyRunning && !sameShare) {
      startExtract(url);
    }

    if (pathname !== "/extract-review") {
      router.replace("/extract-review");
    }
  }, [
    hasShareIntent,
    shareIntent,
    pathname,
    resetShareIntent,
    router,
    startExtract,
    extractStatus,
    currentUrl,
  ]);

  return null;
}
