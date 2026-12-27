import { useState } from "react";
import type { OrderResponse } from "@/api/orders";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Cart, CartLine } from "@/features/cart/CartContext";
import { CartItemRow } from "./CartItemRow";
import { CartSummary } from "./CartSummary";

function normalizeIds(ids?: number[]): number[] {
  if (!ids || ids.length === 0) return [];
  return Array.from(new Set(ids)).sort((a, b) => a - b);
}

function cartLineKeyOf(line: Pick<CartLine, "itemId" | "removedIngredientIds">): string {
  return `${line.itemId}:${normalizeIds(line.removedIngredientIds).join(",")}`;
}

type PendingRemove = {
  itemId: number;
  removedIngredientIds: number[];
  lineName: string;
};

export function CartDrawer({
                             cafeteriaId,
                             cafeteriaName,
                             cart,
                             onClose,
                             onOrdered,
                           }: {
  cafeteriaId: number;
  cafeteriaName?: string;
  cart: Cart;
  onClose: () => void;
  onOrdered: (order: OrderResponse) => void;
}) {
  const [pendingRemove, setPendingRemove] = useState<PendingRemove | null>(null);

  const handleLastUnitRemove = async (): Promise<void> => {
    if (!pendingRemove) return;
    const target = pendingRemove;
    setPendingRemove(null);
    cart.setQty(target.itemId, 0, target.removedIngredientIds);
  };

  return (
      <Drawer
          title={cafeteriaName ? `Your cart · ${cafeteriaName}` : "Your cart"}
          onClose={onClose}
          footer={
              cart.items.length > 0 && (
                  <CartSummary cafeteriaId={cafeteriaId} cart={cart} onOrdered={onOrdered} />
              )
          }
      >
        {cart.items.length === 0 ? (
            <EmptyState title="Your cart is empty">
              Add something tasty from the menu.
            </EmptyState>
        ) : (
            <ul className="divide-y divide-line">
              {cart.items.map((line) => {
                const removedIds = normalizeIds(line.removedIngredientIds);
                return (
                    <CartItemRow
                        key={cartLineKeyOf(line)}
                        line={line}
                        min={0}
                        onQuantityChange={(quantity) => {
                          if (quantity === 0 && line.quantity === 1) {
                            setPendingRemove({
                              itemId: line.itemId,
                              removedIngredientIds: removedIds,
                              lineName: line.name,
                            });
                            return;
                          }
                          cart.setQty(line.itemId, quantity, removedIds);
                        }}
                        onRemove={() => cart.setQty(line.itemId, 0, removedIds)}
                    />
                );
              })}
            </ul>
        )}

        {pendingRemove && (
            <ConfirmDialog
                title="Remove this item?"
                confirmLabel="Remove"
                confirmVariant="danger"
                onConfirm={handleLastUnitRemove}
                onClose={() => setPendingRemove(null)}
            >
              <p>
                This is the last unit of <strong>{pendingRemove.lineName}</strong> in
                your order. Remove it from your cart?
              </p>
            </ConfirmDialog>
        )}
      </Drawer>
  );
}