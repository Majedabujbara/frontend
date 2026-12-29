import { useCallback, useState } from "react";
import { ordersApi, type OrderResponse } from "@/api/orders";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { Cart } from "@/features/cart/CartContext";
import { cartLineKeyOf } from "@/features/cart/cartStorage";
import { formatPrice } from "@/lib/format";
import { useMutation } from "@/lib/useMutation";

/** Subtotal, "Clear cart" and "Place order" (both confirmed first). */
export function CartSummary({
  cafeteriaId,
  cart,
  onOrdered,
}: {
  cafeteriaId: number;
  cart: Cart;
  onOrdered: (order: OrderResponse) => void;
}) {
  const [confirm, setConfirm] = useState<"order" | "clear" | null>(null);
  const { items, clear } = cart;

  const placeOrder = useMutation(
    useCallback(
      () =>
        ordersApi.create({
          cafeteriaId,
          items: items.map((line) => ({
            itemId: line.itemId,
            quantity: line.quantity,
            ...(line.removedIngredientIds != null && line.removedIngredientIds.length > 0
              ? { removedIngredientIds: line.removedIngredientIds }
              : {}),
          })),
        }),
      [cafeteriaId, items],
    ),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-muted">Subtotal ({cart.totalCount} {cart.totalCount === 1 ? "item" : "items"})</span>
        <strong className="text-xl tabular-nums">{formatPrice(cart.totalPrice)}</strong>
      </div>
      <p className="text-xs text-muted">Final totals and stock availability are verified by the server.</p>
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={() => setConfirm("clear")} disabled={placeOrder.pending}>
          Clear cart
        </Button>
        <Button
          type="button"
          className="flex-1"
          onClick={() => setConfirm("order")}
          disabled={placeOrder.pending || items.length === 0}
        >
          {placeOrder.pending ? "Placing order…" : "Place order"}
        </Button>
      </div>

      {confirm === "clear" && (
        <ConfirmDialog
          title="Clear cart?"
          confirmLabel="Clear cart"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            clear();
            setConfirm(null);
          }}
        >
          <p>All items will be removed from your cart.</p>
        </ConfirmDialog>
      )}

      {confirm === "order" && (
        <ConfirmDialog
          title="Place this order?"
          confirmLabel="Place order"
          confirmVariant="primary"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            const order = await placeOrder.run();
            clear();
            setConfirm(null);
            onOrdered(order);
          }}
        >
          <ul className="divide-y divide-line">
            {items.map((line) => (
              <li key={cartLineKeyOf(line)} className="flex justify-between gap-3 py-1.5">
                <span>
                  {line.name} × {line.quantity}
                </span>
                <span className="tabular-nums">{formatPrice(line.price * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between font-semibold">
            <span>Estimated total</span>
            <span className="tabular-nums">{formatPrice(cart.totalPrice)}</span>
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
