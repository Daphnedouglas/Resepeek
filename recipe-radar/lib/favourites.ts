import * as FileSystem from "expo-file-system/legacy";

function filePath() {
  return `${FileSystem.documentDirectory ?? ""}resepeek-favourites.json`;
}

export async function loadFavourites(): Promise<string[]> {
  try {
    const path = filePath();
    if (!path) return [];
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return [];
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(path));
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export async function saveFavourites(ids: string[]): Promise<void> {
  try {
    const path = filePath();
    if (!path) return;
    await FileSystem.writeAsStringAsync(path, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
