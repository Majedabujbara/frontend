/**
 * Persists carts in localStorage, one entry per (customer, cafeteria), so a
 * reload keeps the cart and two customers on one browser never share one.
 */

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

export function loadCart(key: string): CartLine[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isCartLine) : [];
  } catch {
    return [];
  }
}

export function saveCart(key: string, lines: readonly CartLine[]): void {
  try {
    if (lines.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(lines));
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