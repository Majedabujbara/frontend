import type { OrderResponse } from "@/api/orders";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Cart } from "@/features/cart/CartContext";
import { CartItemRow } from "./CartItemRow";
import { CartSummary } from "./CartSummary";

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
  return (
    <Drawer
      title={cafeteriaName ? `Your cart · ${cafeteriaName}` : "Your cart"}
      onClose={onClose}
      footer={
        cart.items.length > 0 && <CartSummary cafeteriaId={cafeteriaId} cart={cart} onOrdered={onOrdered} />
      }
    >
      {cart.items.length === 0 ? (
        <EmptyState title="Your cart is empty">Add something tasty from the menu.</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {cart.items.map((line) => (
            <CartItemRow
              key={line.itemId}
              line={line}
              onQuantityChange={(quantity) => cart.setQty(line.itemId, quantity)}
              onRemove={() => cart.remove(line.itemId)}
            />
          ))}
        </ul>
      )}
    </Drawer>
  );
}
