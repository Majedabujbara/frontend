import { EmptyState } from "@/components/ui/EmptyState";
import type { MenuProduct } from "./menuProduct";
import { ProductCard } from "./ProductCard";

/** Responsive menu grid: 1 column on phones, up to 4 on wide screens. */
export function ProductGrid({
  products,
  canOrder,
  quantityOf,
  onAdd,
  onOpen,
}: {
  products: readonly MenuProduct[];
  canOrder: boolean;
  quantityOf: (itemId: number) => number;
  onAdd: (product: MenuProduct) => void;
  onOpen: (product: MenuProduct) => void;
}) {
  if (products.length === 0) {
    return (
      <EmptyState title="No menu items">There are no menu items listed for this cafeteria right now.</EmptyState>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {products.map((product) => (
        <li key={product.itemId} className="flex">
          <ProductCard
            product={product}
            inCart={quantityOf(product.itemId)}
            canOrder={canOrder}
            onAdd={() => onAdd(product)}
            onOpen={() => onOpen(product)}
          />
        </li>
      ))}
    </ul>
  );
}
