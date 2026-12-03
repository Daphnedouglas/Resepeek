import * as FileSystem from "expo-file-system/legacy";

export type GroceryCart = Record<string, number[]>;

function filePath() {
  return `${FileSystem.documentDirectory ?? ""}resepeek-grocery-cart.json`;
}

function removedPath() {
  return `${FileSystem.documentDirectory ?? ""}resepeek-grocery-removed.json`;
}

export function mergeGroceryCarts(base: GroceryCart, overlay: GroceryCart): GroceryCart {
  const out: GroceryCart = { ...base };
  for (const [id, indices] of Object.entries(overlay)) {
    const prev = out[id] ?? [];
    out[id] = [...new Set([...prev, ...indices])];
  }
  return out;
}

export function mergeCartIndices(cart: GroceryCart, recipeId: string, indices: number[]): GroceryCart {
  if (!recipeId || !indices.length) return cart;
  const prev = cart[recipeId] ?? [];
  const next = [...new Set([...prev, ...indices])];
  if (next.length === prev.length && prev.every((value, index) => value === next[index])) return cart;
  return { ...cart, [recipeId]: next };
}

export function removeCartIndices(cart: GroceryCart, recipeId: string, indices: number[]): GroceryCart {
  if (!recipeId || !indices.length) return cart;
  const drop = new Set(indices);
  const prev = cart[recipeId] ?? [];
  const next = prev.filter((value) => !drop.has(value));
  if (next.length === prev.length) return cart;
  if (!next.length) {
    const { [recipeId]: _removed, ...rest } = cart;
    return rest;
  }
  return { ...cart, [recipeId]: next };
}

async function loadMap(path: string): Promise<GroceryCart> {
  try {
    if (!path) return {};
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return {};
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(path)) as GroceryCart;
    if (!parsed || typeof parsed !== "object") return {};
    const out: GroceryCart = {};
    for (const [id, indices] of Object.entries(parsed)) {
      if (Array.isArray(indices)) {
        out[id] = indices.filter((value) => Number.isInteger(value));
      }
    }
    return out;
  } catch {
    return {};
  }
}

async function saveMap(path: string, cart: GroceryCart): Promise<void> {
  try {
    if (!path) return;
    await FileSystem.writeAsStringAsync(path, JSON.stringify(cart));
  } catch {
    // ignore
  }
}

export async function loadGroceryCart(): Promise<GroceryCart> {
  return loadMap(filePath());
}

export async function saveGroceryCart(cart: GroceryCart): Promise<void> {
  return saveMap(filePath(), cart);
}

export async function loadGroceryRemoved(): Promise<GroceryCart> {
  return loadMap(removedPath());
}

export async function saveGroceryRemoved(removed: GroceryCart): Promise<void> {
  return saveMap(removedPath(), removed);
}
