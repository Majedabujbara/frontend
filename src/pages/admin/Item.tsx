/**
 * Catalog items (ADMIN only — /api/admin/items).
 *
 * Backend rules reflected here:
 * - only active items are listed; deleting deactivates the item (soft delete),
 *   so it disappears from the list and its name becomes available again;
 * - names are trimmed and must be unique (case-insensitive) among active items;
 * - prices are rounded to 2 decimals and must be greater than zero.
 */
import { useState } from "react";
import { itemsApi, type Item } from "@/api/items";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import { pickFromList, type Column, type FormField } from "@/components/layout/resource";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

type ItemForm = { name: string; price: string };

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; item: Item }
  | { kind: "delete"; item: Item };

const columns: Column<Item>[] = [
  { header: "Name", cell: (i) => i.name, className: "font-medium" },
  { header: "Price", cell: (i) => formatPrice(i.price), className: "text-right tabular-nums" },
];

// CreateItemRequest / UpdateItemRequest
const fields: FormField<ItemForm>[] = [
  { name: "name", label: "Name", required: true, minLength: 2, maxLength: 120, hint: "Must be unique among active items." },
  {
    name: "price",
    label: "Price",
    type: "number",
    required: true,
    min: 0.01,
    max: 99999999.99,
    step: 0.01,
    placeholder: "0.00",
    hint: "Greater than zero, up to 2 decimal places.",
  },
];

const toRequest = ({ name, price }: ItemForm) => ({ name, price: Number(price) });

export function ItemPage() {
  const toast = useToast();
  const view = useViewParam();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const items = useAsync((signal) => itemsApi.list(signal), []);
  const viewed = view.viewId ? pickFromList(items, (i) => String(i.itemId) === view.viewId) : null;

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    items.reload();
  }

  const edit = (item: Item) => setDialog({ kind: "edit", item });
  const remove = (item: Item) => setDialog({ kind: "delete", item });

  return (
    <ResourcePage
      title="Items"
      description="Create and manage the items on the menu."
      primaryAction={{ label: "New item", onClick: () => setDialog({ kind: "create" }) }}
      list={items}
      onRetry={items.reload}
      table={{
        columns,
        rowId: (i) => i.itemId,
        searchFields: (i) => [i.name],
        searchPlaceholder: "Search by name",
        empty: { title: "No items yet", hint: "Create the first item for the menu." },
        rowActions: [
          { label: "View", onClick: (i) => view.open(i.itemId) },
          { label: "Edit", onClick: edit },
          { label: "Delete", onClick: remove, tone: "danger" },
        ],
      }}
    >
      {viewed && (
        <ResourceDetailsDialog
          title="Item"
          record={viewed}
          recordId={(i) => i.itemId}
          onClose={view.close}
          items={(i) => [
            { label: "Name", value: i.name },
            { label: "Price", value: formatPrice(i.price) },
          ]}
          actions={(i) => [
            { label: "Edit", onClick: () => edit(i) },
            { label: "Delete", onClick: () => remove(i), tone: "danger" },
          ]}
        />
      )}

      {dialog?.kind === "create" && (
        <ResourceFormDialog
          title="New item"
          submitLabel="Create item"
          fields={fields}
          initialValues={{ name: "", price: "" }}
          onSubmit={(values) => itemsApi.create(toRequest(values))}
          onSaved={(i) => done(`Created ${i.name}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "edit" && (
        <ResourceFormDialog
          title="Edit item"
          submitLabel="Save changes"
          fields={fields}
          initialValues={{ name: dialog.item.name, price: formatPrice(dialog.item.price) }}
          onSubmit={(values) => itemsApi.update(dialog.item.itemId, toRequest(values))}
          onSaved={(i) => done(`Saved ${i.name}.`)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmDialog
          title="Delete item"
          confirmLabel="Delete item"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await itemsApi.remove(dialog.item.itemId);
            view.close();
            done(`Deleted ${dialog.item.name}.`);
          }}
        >
          <p>
            Delete <strong>{dialog.item.name}</strong>? It will be removed from the menu.
          </p>
        </ConfirmDialog>
      )}
    </ResourcePage>
  );
}
