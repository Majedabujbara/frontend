import { useState } from "react";
import { Link } from "react-router-dom";
import { paths } from "@/app/paths";
import { ordersApi, type Order } from "@/api/orders";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useMutation } from "@/lib/useMutation";

export const MIN_ORDER_QUANTITY = 1;
export const MAX_ORDER_QUANTITY = 10000;

export interface CartLine {
  itemId: number;
  name: string;
  price: number;
  quantity: number;
}

/** Whole number between 1 and 10000, as the backend requires (no decimals, no text). */
export function validateOrderQuantity(raw: string): string | null {
  const value = raw.trim();
  if (value === "") return "Enter a quantity.";
  if (!/^\d+$/.test(value)) return "Quantity must be a whole number.";
  const quantity = Number(value);
  if (quantity < MIN_ORDER_QUANTITY) return `Quantity must be at least ${MIN_ORDER_QUANTITY}.`;
  if (quantity > MAX_ORDER_QUANTITY) return `Quantity must not exceed ${MAX_ORDER_QUANTITY}.`;
  return null;
}

/** The customer's order being built on a cafeteria's menu page. */
export function OrderCartPanel({
  cafeteriaId,
  lines,
  onChangeQuantity,
  onRemove,
  onPlaced,
}: {
  cafeteriaId: number;
  lines: CartLine[];
  onChangeQuantity: (itemId: number, quantity: number) => void;
  onRemove: (itemId: number) => void;
  onPlaced: (order: Order) => void;
}) {
  const toast = useToast();
  const [placed, setPlaced] = useState<Order | null>(null);
  const place = useMutation(() =>
    ordersApi.create({
      cafeteriaId,
      items: lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity })),
    }),
  );

  const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  async function handlePlace() {
    try {
      const order = await place.run();
      setPlaced(order);
      toast.success(`Order #${order.orderId} placed.`);
      onPlaced(order);
    } catch {
      // The error is shown in the panel.
    }
  }

  return (
    <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
      <h2 className="text-base font-semibold text-ink">Your order</h2>

      {place.error != null && (
        <div className="mt-3">
          <Alert>{errorMessage(place.error)}</Alert>
        </div>
      )}

      {placed != null && lines.length === 0 && (
        <div className="mt-3">
          <Alert tone="info">
            Order #{placed.orderId} was placed and is waiting for the cafeteria.{" "}
            <Link to={paths.myOrders} className="font-semibold underline">
              View my orders
            </Link>
          </Alert>
        </div>
      )}

      {lines.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Add items from the menu to start an order.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <ul className="divide-y divide-line rounded-xl border border-line">
            {lines.map((line) => (
              <li key={line.itemId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-ink">{line.name}</p>
                  <p className="text-muted">
                    {formatPrice(line.price)} × {line.quantity} = {formatPrice(line.price * line.quantity)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={`One less ${line.name}`}
                    disabled={place.pending || line.quantity <= MIN_ORDER_QUANTITY}
                    onClick={() => onChangeQuantity(line.itemId, line.quantity - 1)}
                  >
                    −
                  </Button>
                  <span className="w-10 text-center font-medium">{line.quantity}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    aria-label={`One more ${line.name}`}
                    disabled={place.pending || line.quantity >= MAX_ORDER_QUANTITY}
                    onClick={() => onChangeQuantity(line.itemId, line.quantity + 1)}
                  >
                    +
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={place.pending}
                    onClick={() => onRemove(line.itemId)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              <span className="text-muted">Total: </span>
              <strong className="text-base text-ink">{formatPrice(total)}</strong>
            </p>
            <Button type="button" onClick={handlePlace} disabled={place.pending}>
              {place.pending ? "Placing order…" : "Place order"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
