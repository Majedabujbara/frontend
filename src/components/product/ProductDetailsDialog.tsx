import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { formatPrice } from "@/lib/format";
import type { MenuProduct } from "./menuProduct";
import { ProductImage } from "./ProductImage";

/** Full view of one menu item, with a quantity picker that respects the stock left. */
export function ProductDetailsDialog({
  product,
  inCart,
  canOrder,
  onAdd,
  onClose,
}: {
  product: MenuProduct;
  inCart: number;
  canOrder: boolean;
  onAdd: (quantity: number) => void;
  onClose: () => void;
}) {
  const remaining = product.maxQuantity == null ? undefined : Math.max(0, product.maxQuantity - inCart);
  const canAdd = canOrder && product.available && remaining !== 0;
  const [quantity, setQuantity] = useState(1);

  return (
    <Dialog
      title={product.name}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canOrder && (
            <Button type="button" disabled={!canAdd} onClick={() => onAdd(quantity)}>
              <span aria-hidden>+</span> Add · {formatPrice(product.price * quantity)}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ProductImage src={product.imageUrl} alt={product.name} className="-mx-6 -mt-5 aspect-video" />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xl font-semibold tabular-nums">{formatPrice(product.price)}</span>
          {!product.available ? (
            <Badge tone="danger">Unavailable</Badge>
          ) : (
            inCart > 0 && <Badge tone="brand">{inCart} in cart</Badge>
          )}
        </div>
        <p className="text-sm whitespace-pre-line text-muted">
          {product.description || "No description for this item yet."}
        </p>
        {canAdd && (
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <span className="text-sm font-medium">Quantity</span>
            <QuantityStepper value={quantity} onChange={setQuantity} max={remaining} label="Quantity" />
          </div>
        )}
        {canOrder && product.available && remaining === 0 && (
          <p role="status" className="text-sm font-medium text-warn-text">
            You already have the maximum quantity of this item in your cart.
          </p>
        )}
      </div>
    </Dialog>
  );
}
