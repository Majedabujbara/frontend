import { itemsApi, type Item } from "@/api/items";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

const columns: Column<Item>[] = [
  { header: "Name", cell: (i) => i.name, className: "font-medium" },
  { header: "Price", cell: (i) => formatPrice(i.price), className: "text-right tabular-nums" },
];

// Next: itemsApi.update / remove. The backend has no create endpoint yet.
export function ItemsPage() {
  const items = useAsync((signal) => itemsApi.list(signal), []);

  return (
    <>
      <PageHeader title="Items" description="Active items in the catalog." />
      <AsyncView state={items} onRetry={items.reload}>
        {(rows) => <DataTable rows={rows} columns={columns} rowKey={(i) => i.itemId} emptyMessage="No items yet." />}
      </AsyncView>
    </>
  );
}
