import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

/** Opens the cart; shows how many items are in it. */
export function CartButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={onClick}
      aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden className="size-5">
        <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="10" cy="20" r="1.3" />
        <circle cx="17" cy="20" r="1.3" />
      </svg>
      <span>Cart</span>
      {count > 0 && <Badge tone="brand">{count}</Badge>}
    </Button>
  );
}
