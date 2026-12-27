import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useCurrentUser } from "@/auth/AuthContext";
import { cartKey, loadCart, saveCart, type CartLine } from "./cartStorage";

export type { CartLine } from "./cartStorage";

/** What the cart needs to know about a menu item. */
export interface CartProduct {
  itemId: number;
  name: string;
  price: number;
  imageUrl?: string | null;
  /** Available stock; "+" stops here (the number is never shown to customers). */
  maxQuantity?: number;
  /** Ingredient IDs removed from this product. */
  removedIngredientIds?: number[];
  /** Ingredient names removed from this product. */
  removedIngredientNames?: string[];
}

type Update = (key: string, change: (lines: CartLine[]) => CartLine[]) => void;

interface CartStore {
  carts: Readonly<Record<string, CartLine[]>>;
  update: Update;
}

const CartContext = createContext<CartStore | null>(null);

/** Holds every cart loaded in this session; each one is saved to localStorage on change. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [carts, setCarts] = useState<Record<string, CartLine[]>>({});

  const update = useCallback<Update>((key, change) => {
    setCarts((current) => {
      const previous = current[key] ?? loadCart(key);
      const next = change(previous);
      if (sameLines(previous, next) && key in current) return current;
      // Idempotent, so it is safe if React runs this updater twice.
      saveCart(key, next);
      return { ...current, [key]: next };
    });
  }, []);

  const store = useMemo(() => ({ carts, update }), [carts, update]);
  return <CartContext.Provider value={store}>{children}</CartContext.Provider>;
}

/** The signed-in customer's cart for one cafeteria. */
export function useCart(cafeteriaId: number) {
  const store = useContext(CartContext);
  if (!store) throw new Error("useCart must be used inside <CartProvider>.");
  const user = useCurrentUser();
  const key = cartKey(user.id, cafeteriaId);
  const { update } = store;
  const loaded = store.carts[key];
  const items = useMemo(() => loaded ?? loadCart(key), [loaded, key]);

  const quantityOf = useCallback(
    (itemId: number) => items.find((line) => line.itemId === itemId)?.quantity ?? 0,
    [items],
  );

  /** Adds up to `quantity`, never past the stock. Returns how many were actually added. */
  const add = useCallback(
    (product: CartProduct, quantity = 1): number => {
      const inCart = quantityOf(product.itemId);
      const target = clamp(inCart + quantity, product.maxQuantity);
      if (target <= inCart) return 0;
      update(key, (lines) => {
        // If an item with same itemId and same removedIngredientIds exists, update it;
        // otherwise add as a new line.
        const existingLineIndex = lines.findIndex(
          (l) => l.itemId === product.itemId && areRemovedIngredientIdsEqual(l, product),
        );
        if (existingLineIndex >= 0) {
          const existingLine = lines[existingLineIndex];
          // TypeScript doesn't narrow after findIndex, so assert non-null
          const newQuantity = clamp(
            (existingLine as CartLine).quantity + quantity,
            product.maxQuantity,
          );
          return lines.map((l, idx) =>
            idx === existingLineIndex
              ? { ...l, quantity: newQuantity }
              : l
          );
        }
        const line = { ...toLine(product), quantity };
        return [...lines, line];
      });
      return target - inCart;
    },
    [key, quantityOf, update],
  );

  /** Sets a line's quantity (clamped to its stock); 0 or less removes it. */
  const setQty = useCallback(
    (itemId: number, quantity: number) =>
      update(key, (lines) =>
        quantity <= 0
          ? lines.filter((line) => line.itemId !== itemId)
          : lines.map((line) =>
              line.itemId === itemId
                ? { ...line, quantity: clamp(quantity, line.maxQuantity ?? 0) }
                : line,
            ),
      ),
    [key, update],
  );

  const remove = useCallback((itemId: number) => setQty(itemId, 0), [setQty]);
  const clear = useCallback(() => update(key, () => []), [key, update]);

  /** Brings a stored cart up to date with a freshly loaded menu: drops items that
   * are gone or unavailable, refreshes name/price/image, and clamps to the stock.
   */
  const reconcile = useCallback(
    (menu: readonly (CartProduct & { available: boolean })[]) =>
      update(key, (lines) =>
        lines.flatMap((line) => {
          const product = menu.find((p) => p.itemId === line.itemId && areRemovedIngredientIdsEqual(line, p));
          if (!product || !product.available) return [];
          return [{ ...toLine(product), quantity: clamp(line.quantity, product.maxQuantity ?? 0) }];
        }),
      ),
    [key, update],
  );

  const totalCount = items.reduce((sum, line) => sum + line.quantity, 0);
  const totalPrice = items.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return { items, add, remove, setQty, clear, reconcile, quantityOf, totalCount, totalPrice };
}

export type Cart = ReturnType<typeof useCart>;

function areRemovedIngredientIdsEqual(
  a: CartLine,
  b:
    | CartLine
    | CartProduct,
): boolean {
  const bIds = ("removedIngredientIds" in b ? b.removedIngredientIds : (b as CartLine).removedIngredientIds) ?? [];
  const aIds = a.removedIngredientIds ?? [];
  return (
    aIds.length === bIds.length && aIds.every((id, i) => id === bIds[i])
  );
}

function toLine(product: CartProduct): Omit<CartLine, "quantity"> {
  return {
    itemId: product.itemId,
    name: product.name,
    price: product.price,
    imageUrl: product.imageUrl ?? null,
    maxQuantity: product.maxQuantity,
    removedIngredientIds: product.removedIngredientIds ?? undefined,
    removedIngredientNames: product.removedIngredientNames ?? undefined,
  };
}

function clamp(quantity: number, max: number | undefined): number {
  return max == null ? quantity : Math.min(quantity, max);
}

function sameLines(a: readonly CartLine[], b: readonly CartLine[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}