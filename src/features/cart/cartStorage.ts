/**
 * Persists carts in localStorage, one entry per (customer, cafeteria), so a
 * reload keeps the cart and two customers on one browser never share one.
 */

export function normalizeRemovedIngredientIds(ids: number[]): number[] {
  return [...new Set(ids)].sort((a, b) => a - b);
}

export function cartLineKey(itemId: number, removedIngredientIds: number[]): string {
  const ids = normalizeRemovedIngredientIds(removedIngredientIds);
  return `${itemId}:${ids.length === 0 ? "" : ids.join(",")}`;
}

export interface CartLine {
  itemId: number;
  name: string;
  /** Unit price as shown on the menu; the server computes the real total. */
  price: number;
  imageUrl?: string | null;
  quantity: number;
  /** Available stock when last seen on the menu; undefined means unknown. */
  maxQuantity?: number;
  /** Ingredient IDs removed from this line item. */
  removedIngredientIds?: number[];
  /** Ingredient names removed from this line item. */
  removedIngredientNames?: string[];
}

const PREFIX = "luqmatna.cart";

export function cartKey(userId: number, cafeteriaId: number): string {
  return `${PREFIX}.${userId}.${cafeteriaId}`;
}

export function cartLineKeyOf(line: CartLine): string {
  return cartLineKey(line.itemId, line.removedIngredientIds ?? []);
}

export function loadCart(key: string): CartLine[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Normalize every stored line so legacy entries line up with new keys.
    const normalized = parsed.map((line) => ({
      ...line,
      removedIngredientIds: normalizeRemovedIngredientIds(
        line.removedIngredientIds ?? [],
      ),
    }));
    return normalized.filter(isCartLine);
  } catch {
    return [];
  }
}

export function saveCart(key: string, lines: readonly CartLine[]): void {
  try {
    // Drop lines with qty <= 0 before persisting.
    const valid = lines.filter((l) => l.quantity > 0);
    if (valid.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(valid));
  } catch {
    // Storage full or disabled: the cart still works for this page view.
  }
}

function isCartLine(value: unknown): value is CartLine {
  if (value == null || typeof value !== "object") return false;
  const line = value as Partial<CartLine>;
  return (
    typeof line.itemId === "number" &&
    typeof line.name === "string" &&
    typeof line.price === "number" &&
    typeof line.quantity === "number" &&
    line.quantity > 0
  );
}