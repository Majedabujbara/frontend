import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/format";
import type { MenuProduct } from "./menuProduct";
import { ProductImage } from "./ProductImage";

export function ProductCard({
  product,
  inCart,
  canOrder,
  onAdd,
  onOpen,
}: {
  product: MenuProduct;
  /** Quantity of this item already in the cart. */
  inCart: number;
  /** False for staff viewing the menu: no cart controls. */
  canOrder: boolean;
  onAdd: () => void;
  onOpen: () => void;
}) {
  const atStockLimit = product.maxQuantity != null && inCart >= product.maxQuantity;

  return (
    <article className="group flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-xs transition-shadow hover:shadow-md">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`View ${product.name}`}
        className="relative block cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className={`aspect-4/3 w-full transition-transform duration-300 group-hover:scale-[1.02] ${
            product.available ? "" : "opacity-60 grayscale"
          }`}
        />
        <span className="absolute top-2 left-2 flex gap-1.5">
          {!product.available && <Badge tone="danger">Unavailable</Badge>}
          {inCart > 0 && <Badge tone="brand">{inCart} in cart</Badge>}
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="font-display text-base leading-snug font-semibold">
          <button type="button" onClick={onOpen} className="cursor-pointer text-left hover:text-brand">
            {product.name}
          </button>
        </h3>
        {product.description && <p className="line-clamp-2 text-sm text-muted">{product.description}</p>}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="text-lg font-semibold tabular-nums">{formatPrice(product.price)}</span>
          {canOrder && (
            <Button
              type="button"
              size="sm"
              onClick={onAdd}
              disabled={!product.available || atStockLimit}
              title={atStockLimit ? "Max quantity reached" : undefined}
              aria-label={`Add ${product.name} to cart`}
            >
              <span aria-hidden>+</span> Add
            </Button>
          )}
        </div>
        {canOrder && atStockLimit && product.available && (
          <p role="status" className="text-xs font-medium text-warn-text">
            Max quantity reached
          </p>
        )}
      </div>
    </article>
  );
}
