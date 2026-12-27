import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useCurrentUser } from "@/auth/AuthContext";
import { cartKey, cartLineKey, cartLineKeyOf, loadCart, normalizeRemovedIngredientIds, saveCart, type CartLine } from "./cartStorage";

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

  /** Quantity of the exact (itemId + removedIngredientIds) combo. */
  const quantityOf = useCallback(
    (itemId: number, removedIngredientIds: number[] = []): number => {
      const targetKey = cartLineKey(itemId, removedIngredientIds);
      const line = items.find((l) => cartLineKeyOf(l) === targetKey);
      return line?.quantity ?? 0;
    },
    [items],
  );

  /** Adds up to `quantity`, never past the stock. Returns how many were actually added. */
  const add = useCallback(
    (product: CartProduct, quantity = 1): number => {
      const inCart = quantityOf(product.itemId, product.removedIngredientIds ?? []);
      // stock cap only if maxQuantity is defined; undefined = no front-end cap
      const max = product.maxQuantity;
      const target = max != null ? Math.min(inCart + quantity, max) : inCart + quantity;
      if (target <= inCart) return 0;
      update(key, (lines) => {
        // If an exact (itemId + removedIngredientIds) combo already exists, update its qty;
        // otherwise append a new line.
        const existingLineIndex = lines.findIndex(
          (l) => l.itemId === product.itemId && areRemovedIngredientIdsEqual(l, product),
        );
        if (existingLineIndex >= 0) {
          const existingLine = lines[existingLineIndex] as CartLine;
          const newQuantity = max != null ? Math.min(existingLine.quantity + quantity, max) : existingLine.quantity + quantity;
          return lines.map((l, idx) =>
            idx === existingLineIndex ? { ...l, quantity: newQuantity } : l,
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
    (itemId: number, quantity: number, removedIngredientIds: number[] = []): void => {
      const targetKey = cartLineKey(itemId, removedIngredientIds);
      const matches = (line: CartLine) => cartLineKeyOf(line) === targetKey;
      return update(key, (lines) => {
        if (quantity <= 0) {
          return lines.filter((line) => !matches(line));
        }
        return lines.map((line) => {
          if (matches(line)) {
            const max = line.maxQuantity;
            return {
              ...line,
              quantity: max != null ? Math.min(quantity, max) : quantity,
            };
          }
          return line;
        });
      });
    },
    [key, update],
  );

  const remove = useCallback((itemId: number, removedIngredientIds: number[] = []) => setQty(itemId, 0, removedIngredientIds), [setQty]);
  const clear = useCallback(() => update(key, () => []), [key, update]);

  /** Brings a stored cart up to date with a freshly loaded menu: drops items that
   * are gone or unavailable, refreshes name/price/image, and clamps to the stock.
   * Crucially preserves each line's own removedIngredientIds/Names.
   */
  const reconcile = useCallback(
    (menu: readonly (CartProduct & { available: boolean })[]) =>
      update(key, (lines) =>
        lines.flatMap((line) => {
          // Find the matching product by itemId only; keep the line's own removals.
          const product = menu.find((p) => p.itemId === line.itemId && p.available);
          if (!product) return [];
          // Refresh quantity clamped to product's maxQuantity; preserve this line's removals.
          const newQty = product.maxQuantity != null ? Math.min(line.quantity, product.maxQuantity) : line.quantity;
          return [
            {
              ...line,
              name: product.name,
              price: product.price,
              imageUrl: product.imageUrl ?? line.imageUrl,
              maxQuantity: product.maxQuantity,
              removedIngredientIds: normalizeRemovedIngredientIds(line.removedIngredientIds ?? []),
              removedIngredientNames: line.removedIngredientNames,
              quantity: newQty,
            },
          ];
        }),
      ),
    [key, update],
  );

  const totalCount = items.reduce((sum, line) => sum + line.quantity, 0);
  const totalPrice = items.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return { items, add, remove, setQty, clear, reconcile, quantityOf, totalCount, totalPrice };
}

export type Cart = ReturnType<typeof useCart>;

/** Equal removedIngredientIds across a CartLine and a CartProduct. */
function areRemovedIngredientIdsEqual(
  a: CartLine,
  b: CartProduct): boolean {
  return cartLineKeyOf(a) === cartLineKey(b.itemId, b.removedIngredientIds ?? []);
}

function toLine(product: CartProduct): Omit<CartLine, "quantity"> {
  const removedIds = normalizeRemovedIngredientIds(product.removedIngredientIds ?? []);
  return {
    itemId: product.itemId,
    name: product.name,
    price: product.price,
    imageUrl: product.imageUrl ?? null,
    maxQuantity: product.maxQuantity,
    removedIngredientIds: removedIds.length > 0 ? removedIds : undefined,
    removedIngredientNames: product.removedIngredientNames ?? undefined,
  };
}

function sameLines(a: readonly CartLine[], b: readonly CartLine[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}