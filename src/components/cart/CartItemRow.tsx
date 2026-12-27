import { ProductImage } from "@/components/product/ProductImage";
import { Button } from "@/components/ui/Button";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import type { CartLine } from "@/features/cart/CartContext";
import { formatPrice } from "@/lib/format";

export function CartItemRow({
  line,
  onQuantityChange,
  onRemove,
  disabled = false,
  min = 1,
}: {
  line: CartLine;
  onQuantityChange: (quantity: number) => void;
  onRemove: () => void;
  disabled?: boolean;
  min?: number;
}) {
  const atStockLimit = line.maxQuantity != null && line.quantity >= line.maxQuantity;
  const removedNames = line.removedIngredientNames;
  const hasRemovedIngredients = removedNames != null && removedNames.length > 0;

  return (
    <li className="flex gap-3 py-4">
      <ProductImage src={line.imageUrl} alt={line.name} className="size-16 shrink-0 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold">{line.name}</p>
            {hasRemovedIngredients && (
              <p className="text-xs text-muted">
                Without: {removedNames.join(", ")}
              </p>
            )}
            <p className="text-xs text-muted">{formatPrice(line.price)} each</p>
          </div>
          <span className="font-semibold tabular-nums">{formatPrice(line.price * line.quantity)}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <QuantityStepper
            value={line.quantity}
            onChange={onQuantityChange}
            min={min}
            max={line.maxQuantity}
            label={`${line.name} quantity`}
            disabled={disabled}
          />
          <Button type="button" variant="danger" size="sm" onClick={onRemove} disabled={disabled}>
            Remove
          </Button>
        </div>
        {atStockLimit && (
          <p role="status" className="text-xs font-medium text-warn-text">
            Max quantity reached
          </p>
        )}
      </div>
    </li>
  );
}