import { itemsApi, type Item } from "@/api/items";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

const columns: Column<Item>[] = [
  { header: "Item", cell: (i) => i.name, className: "font-medium" },
  { header: "Price", cell: (i) => formatPrice(i.price), className: "text-right tabular-nums" },
];

/** GET /api/items: active catalog items, readable by every signed-in role. */
export function ItemsPage() {
  const items = useAsync((signal) => itemsApi.list(signal), []);

  return (
    <>
      <PageHeader title="Menu" description="Items currently available on campus." />
      <AsyncView state={items} onRetry={items.reload}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState title="No items on the menu yet" />
          ) : (
            <div className="max-w-xl">
              <DataTable rows={rows} columns={columns} rowKey={(i) => i.itemId} />
            </div>
          )
        }
      </AsyncView>
    </>
  );
}
