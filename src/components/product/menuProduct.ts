import type { CafeteriaMenuItem } from "@/api/cafeterias";
import type { CartProduct } from "@/features/cart/CartContext";

/** A menu entry as the product components show it. */
export interface MenuProduct extends CartProduct {
  description?: string | null;
  available: boolean;
}

/** Normalizes the loosely typed menu payload (same rules the menu page always used). */
export function toMenuProduct(item: CafeteriaMenuItem, index: number): MenuProduct {
  const stock = typeof item.quantity === "number" ? item.quantity : undefined;
  return {
    itemId: item.itemId ?? item.id ?? index,
    name: item.name,
    price: item.price,
    imageUrl: item.imageUrl ?? null,
    description: item.description ?? null,
    available: item.available ?? (stock != null ? stock > 0 : true),
    maxQuantity: stock,
  };
}
