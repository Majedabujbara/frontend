import { useState } from "react";
import { historyStore } from "@/app/history";
import { itemsApi, type Item } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField } from "@/components/layout/resource";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

interface ItemFormValues {
    name: string;
    price: string;
    imageUrl: string;
    description: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "view"; item: Item }
    | { kind: "edit"; item: Item }
    | { kind: "delete"; item: Item };

/*
 * Rules mirror backend item/dto/CreateItemRequest.kt and UpdateItemRequest.kt:
 *   name  — @NotBlank, @Size(min = 2, max = 120); letters only is a frontend rule.
 *   price — @NotNull, @DecimalMin(0.01), @DecimalMax(999.99), @Digits(integer = 3, fraction = 2).
 *   imageUrl, description — optional, @Size(max = 500); blank is stored as null.
 */
const fields: FormField<ItemFormValues>[] = [
    {
        name: "name",
        label: "Name",
        required: true,
        minLength: 2,
        maxLength: 120,
        pattern: "[A-Za-z\\u0600-\u06FF]{2,}(?: [A-Za-z\\u0600-\u06FF]+)*",
        title: "Name must contain letters only (no numbers or symbols), with a single space between words.",
        hint: "Letters only, e.g. Chicken Burger.",
    },
    {
        name: "price",
        label: "Price",
        type: "number",
        inputMode: "decimal",
        required: true,
        step: 0.01,
        min: 0.01,
        max: 999.99,
        pattern: "[0-9]{1,3}(?:\\.[0-9]{1,2})?",
        title: "Price must have up to 3 integer digits and 2 decimal places.",
        placeholder: "0.00",
        "data-price": "true",
    },
    {
        name: "imageUrl",
        label: "Image URL",
        maxLength: 500,
        pattern: "https?://\\S+",
        title: "Image URL must start with http:// or https:// and contain no spaces.",
        placeholder: "https://example.com/image.jpg",
        hint: "Optional. Paste a direct image link starting with http:// or https:// (from your browser or hosted storage).",
    },
    {
        name: "description",
        label: "Description",
        multiline: true,
        maxLength: 500,
        hint: "Optional. Up to 500 characters, shown on the menu.",
    },
];

function toRequest(values: ItemFormValues) {
    return {
        name: values.name.trim(),
        price: Number(values.price),
        imageUrl: values.imageUrl.trim() || null,
        description: values.description.trim() || null,
    };
}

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
        {
            header: "Image",
            cell: (i: Item) => {
                if (i.imageUrl) return <img src={i.imageUrl} alt={i.name} className="size-12 rounded-lg" />;
                return <div className="size-12 rounded-lg" />;
            },
            className: "w-20",
        },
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
                    { label: "View", onClick: (i: Item) => setDialog({ kind: "view", item: i }) },
                    { label: "Edit", onClick: (i: Item) => setDialog({ kind: "edit", item: i }) },
                    { label: "Delete", tone: "danger", onClick: (i: Item) => setDialog({ kind: "delete", item: i }) },
                ],
            }}
        >
            {dialog?.kind === "view" && (
                <Dialog
                    title="Item details"
                    onClose={() => setDialog(null)}
                    footer={
                        <>
                            <Button type="button" variant="secondary" onClick={() => setDialog(null)}>
                                Close
                            </Button>
                            <div className="flex gap-2">
                                <span onClick={() => setDialog({ kind: "edit", item: dialog.item })} className="cursor-pointer text-blue-600 hover:text-blue-800">
                                    Edit
                                </span>
                            </div>
                        </>
                    }
                >
                    <img
                        src={dialog.item.imageUrl || ""}
                        alt={dialog.item.name}
                        className="mb-4 aspect-video w-full rounded-xl"
                    />
                    <dl className="space-y-3 text-sm">
                        {[
                            ["ID", `#${dialog.item.itemId}`],
                            ["Name", dialog.item.name],
                            ["Price", formatPrice(dialog.item.price)],
                            ["Status", dialog.item.active ? "Available" : "Not available"],
                            ["Description", dialog.item.description || "—"],
                        ].map(([label, value]) => (
                            <div key={label} className="flex justify-between gap-4 border-b border-(--line) pb-2 last:border-b-0">
                                <dt className="text-muted">{label}</dt>
                                <dd className="text-right font-medium text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </Dialog>
            )}

            {dialog?.kind === "create" && (
                <ResourceFormDialog
                    title="New item"
                    submitLabel="Create item"
                    fields={fields}
                    initialValues={{ name: "", price: "", imageUrl: "", description: "" }}
                    onSubmit={async (values: ItemFormValues) => {
                        const created = await itemsApi.create(toRequest(values));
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
                    initialValues={{
                        name: dialog.item.name,
                        price: String(dialog.item.price),
                        imageUrl: dialog.item.imageUrl ?? "",
                        description: dialog.item.description ?? "",
                    }}
                    onSubmit={async (values: ItemFormValues) => {
                        const updated = await itemsApi.update(dialog.item.itemId, toRequest(values));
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
                    <p>Delete <strong>{dialog.item.name}</strong>? It will be removed from menus.</p>
                </ConfirmDialog>
            )}
        </ResourcePage>
    );
}