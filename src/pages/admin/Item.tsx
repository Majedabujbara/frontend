import { useState } from "react";
import { historyStore } from "@/app/history";
import { itemsApi, type Item } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField } from "@/components/layout/resource";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

interface ItemFormValues {
    name: string;
    price: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "edit"; item: Item }
    | { kind: "delete"; item: Item };

const fields: FormField<ItemFormValues>[] = [
    { name: "name", label: "Name", required: true, minLength: 2, maxLength: 75 },
    {
        name: "price",
        label: "Price",
        type: "number",
        inputMode: "decimal",
        required: true,
        step: 0.01,
        min: 0.01,
        max: 999.99,
        placeholder: "0.00",
        "data-price": "true",
    },
];

export function ItemPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [dialog, setDialog] = useState<DialogState | null>(null);

    const list = useAsync<Item[]>((signal) => itemsApi.list(signal), []);

    function done(message: string) {
        toast.success(message);
        setDialog(null);
        list.reload();
    }

    const columns: Column<Item>[] = [
        { header: "Name", cell: (i: Item) => i.name, className: "font-medium" },
        { header: "Price", cell: (i: Item) => formatPrice(i.price) },
    ];

    return (
        <ResourcePage
            title="Items"
            description="Master catalog of cafeteria menu items."
            primaryAction={{ label: "New item", onClick: () => setDialog({ kind: "create" }) }}
            list={list}
            onRetry={list.reload}
            table={{
                columns,
                rowId: (i: Item) => i.itemId,
                searchFields: (i: Item) => [i.name],
                searchPlaceholder: "Search by name",
                empty: { title: "No items yet", hint: "Create menu items to build cafeteria menus." },
                rowActions: [
                    { label: "View", onClick: (i: Item) => setDialog({ kind: "edit", item: i }) },
                    { label: "Edit", onClick: (i: Item) => setDialog({ kind: "edit", item: i }) },
                    { label: "Delete", tone: "danger", onClick: (i: Item) => setDialog({ kind: "delete", item: i }) },
                ],
            }}
        >
            {dialog?.kind === "create" && (
                <ResourceFormDialog
                    title="New item"
                    submitLabel="Create item"
                    fields={fields}
                    initialValues={{ name: "", price: "" }}
                    onSubmit={async (values: ItemFormValues) => {
                        const numericPrice = Number(values.price);
                        const created = await itemsApi.create({ name: values.name.trim(), price: numericPrice });
                        if (user.role === "ADMIN") {
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "CREATE",
                                entity: "ITEM",
                                targetLabel: created.name,
                                status: "AVAILABLE",
                                details: `Created item "${created.name}" (${formatPrice(created.price)}).`,
                            });
                        }
                        return created;
                    }}
                    onSaved={(i: Item) => done(`Created ${i.name}.`)}
                    onClose={() => setDialog(null)}
                />
            )}

            {dialog?.kind === "edit" && (
                <ResourceFormDialog
                    title="Edit item"
                    submitLabel="Save changes"
                    fields={fields}
                    initialValues={{ name: dialog.item.name, price: String(dialog.item.price) }}
                    onSubmit={async (values: ItemFormValues) => {
                        const numericPrice = Number(values.price);
                        const updated = await itemsApi.update(dialog.item.itemId, {
                            name: values.name.trim(),
                            price: numericPrice,
                        });
                        if (user.role === "ADMIN") {
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "UPDATE",
                                entity: "ITEM",
                                targetLabel: updated.name,
                                status: "AVAILABLE",
                                details: `Updated item "${updated.name}" (${formatPrice(updated.price)}).`,
                            });
                        }
                        return updated;
                    }}
                    onSaved={(i: Item) => done(`Saved ${i.name}.`)}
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
                        if (user.role === "ADMIN") {
                            historyStore.markAdminTargetUnavailable(dialog.item.name, "ITEM");
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "DELETE",
                                entity: "ITEM",
                                targetLabel: dialog.item.name,
                                status: "NOT_AVAILABLE",
                                details: `Deleted item "${dialog.item.name}" (#${dialog.item.itemId}).`,
                            });
                        }
                        done(`Deleted ${dialog.item.name}.`);
                    }}
                >
                    <p>
                        Delete <strong>{dialog.item.name}</strong>? It will be removed from menus.
                    </p>
                </ConfirmDialog>
            )}
        </ResourcePage>
    );
}