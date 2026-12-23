import { useCallback, useEffect, useState, type SyntheticEvent } from "react";
import { historyStore } from "@/app/history";
import {
    ingredientsApi,
    type Ingredient,
    type IngredientBaseUnit,
} from "@/api/ingredients";
import {
    itemsApi,
    type Item,
    type RecipeIngredientInput,
    type RecipeUnit,
} from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceFormDialog } from "@/components/layout/ResourceFormDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column, FormField } from "@/components/layout/resource";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

interface ItemFormValues {
    name: string;
    price: string;
}

type DialogState =
    | { kind: "create" }
    | { kind: "view"; item: Item }
    | { kind: "edit"; item: Item }
    | { kind: "delete"; item: Item }
    | { kind: "recipe"; item: Item };

/** Units a recipe can use for each base unit; the first one is the default. */
const RECIPE_UNITS: Record<IngredientBaseUnit, RecipeUnit[]> = {
    KG: ["G", "KG"],
    L: ["ML", "L"],
    PCS: ["PCS"],
};
const BASE_UNITS: IngredientBaseUnit[] = ["KG", "L", "PCS"];

const fields: FormField<ItemFormValues>[] = [
    {
        name: "name",
        label: "Name",
        required: true,
        minLength: 2,
        maxLength: 120,
        pattern: "[A-Za-z\\u0600-\\u06FF]{2,}(?: [A-Za-z\\u0600-\\u06FF]+)*",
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
        hint: "Between 0.01 and 999.99.",
        "data-price": "true",
    },
];

export function ItemPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [dialog, setDialog] = useState<DialogState | null>(null);

    const list = useAsync<Item[]>((signal) => itemsApi.list(signal), []);

    // Task 08: Central Ingredients Catalog state
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [includeDeleted, setIncludeDeleted] = useState(false);
    const [ingLoading, setIngLoading] = useState(false);
    const [ingError, setIngError] = useState<string | null>(null);
    const [ingFormError, setIngFormError] = useState<string | null>(null);
    const [editingIngredientId, setEditingIngredientId] = useState<number | null>(null);
    const [ingName, setIngName] = useState("");
    const [ingBaseUnit, setIngBaseUnit] = useState<IngredientBaseUnit>("KG");
    const [ingUnitPrice, setIngUnitPrice] = useState("");
    const [ingStockQty, setIngStockQty] = useState("");
    const [savingIngredient, setSavingIngredient] = useState(false);
    const [busyIngredientId, setBusyIngredientId] = useState<number | null>(null);

    // Task 08: Item Recipe editor state
    const [recipeRows, setRecipeRows] = useState<RecipeIngredientInput[]>([]);
    const [recipeError, setRecipeError] = useState<string | null>(null);
    const [savingRecipe, setSavingRecipe] = useState(false);

    const loadIngredients = useCallback(async (showDeleted: boolean, signal?: AbortSignal) => {
        setIngLoading(true);
        setIngError(null);
        try {
            const rows = await ingredientsApi.adminList(showDeleted, signal);
            if (signal?.aborted) return;
            const listRows = Array.isArray(rows) ? rows : [];
            setIngredients(listRows);
            setRecipeRows((prev) => {
                if (prev.length === 0) return prev;
                const validIds = new Set(listRows.map((x) => x.ingredientId));
                return prev.filter((r) => validIds.has(r.ingredientId));
            });
        } catch (err) {
            if ((err as { name?: string })?.name === "AbortError") return;
            setIngError(errorMessage(err));
        } finally {
            setIngLoading(false);
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        void loadIngredients(includeDeleted, controller.signal);
        return () => controller.abort();
    }, [includeDeleted, loadIngredients]);

    function done(message: string) {
        toast.success(message);
        setDialog(null);
        list.reload();
    }

    function resetIngredientForm() {
        setEditingIngredientId(null);
        setIngName("");
        setIngBaseUnit("KG");
        setIngUnitPrice("");
        setIngStockQty("");
        setIngFormError(null);
    }

    function startEditIngredient(ing: Ingredient) {
        setEditingIngredientId(ing.ingredientId);
        setIngName(ing.name);
        setIngBaseUnit(ing.baseUnit);
        setIngUnitPrice(String(ing.unitPrice));
        setIngStockQty("0"); // when editing, this box holds the quantity to add
        setIngFormError(null);
    }

    async function handleSaveIngredient(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        const trimmedName = ingName.trim();
        const unitPrice = Number(ingUnitPrice);
        const stockQuantity = Number(ingStockQty);

        if (trimmedName.length < 2) {
            setIngFormError("Ingredient name must be at least 2 characters.");
            return;
        }
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
            setIngFormError("Unit price must be a valid non-negative number.");
            return;
        }
        if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
            setIngFormError("Quantity must be a valid non-negative number.");
            return;
        }

        setSavingIngredient(true);
        setIngFormError(null);
        try {
            if (editingIngredientId != null) {
                await ingredientsApi.adminUpdate(editingIngredientId, {
                    name: trimmedName,
                    baseUnit: ingBaseUnit,
                    unitPrice,
                    quantityToAdd: stockQuantity,
                });
                toast.success(`Updated ingredient "${trimmedName}".`);
            } else {
                await ingredientsApi.adminCreate({
                    name: trimmedName,
                    baseUnit: ingBaseUnit,
                    unitPrice,
                    stockQuantity,
                });
                toast.success(`Created ingredient "${trimmedName}".`);
            }
            resetIngredientForm();
            await loadIngredients(includeDeleted);
        } catch (err) {
            setIngFormError(errorMessage(err));
        } finally {
            setSavingIngredient(false);
        }
    }

    async function handleToggleIngredientSoftDelete(ing: Ingredient) {
        const isDeleted = Boolean(ing.deletedAt) || ing.active === false;
        setBusyIngredientId(ing.ingredientId);
        setIngError(null);
        try {
            if (isDeleted) {
                await ingredientsApi.adminRestore(ing.ingredientId);
                toast.success(`Restored ingredient "${ing.name}".`);
            } else {
                await ingredientsApi.adminSoftDelete(ing.ingredientId);
                toast.success(`Disabled ingredient "${ing.name}".`);
            }
            await loadIngredients(includeDeleted);
        } catch (err) {
            setIngError(errorMessage(err));
        } finally {
            setBusyIngredientId(null);
        }
    }

    function unitsFor(ingredientId: number): RecipeUnit[] {
        const ingredient = ingredients.find((x) => x.ingredientId === ingredientId);
        return ingredient ? RECIPE_UNITS[ingredient.baseUnit] : ["G"];
    }

    function defaultUnit(ingredientId: number): RecipeUnit {
        return unitsFor(ingredientId)[0] ?? "G";
    }

    function openRecipeDialog(item: Item) {
        const firstActiveId = ingredients.find((x) => !x.deletedAt && x.active !== false)?.ingredientId ?? 0;
        const existing =
            item.ingredients && item.ingredients.length > 0
                ? item.ingredients.map((r) => ({
                    ingredientId: r.ingredientId,
                    quantity: r.quantity,
                    unit: r.unit,
                    isRemovable: Boolean(r.isRemovable),
                }))
                : firstActiveId > 0
                    ? [
                        {
                            ingredientId: firstActiveId,
                            quantity: 1,
                            unit: defaultUnit(firstActiveId),
                            isRemovable: false,
                        },
                    ]
                    : [];
        setRecipeRows(existing);
        setRecipeError(null);
        setDialog({ kind: "recipe", item });
    }

    function addRecipeRow() {
        const defaultId = ingredients.find((x) => !x.deletedAt && x.active !== false)?.ingredientId ?? 0;
        setRecipeRows((prev) => [
            ...prev,
            {
                ingredientId: defaultId,
                quantity: 1,
                unit: defaultUnit(defaultId),
                isRemovable: false,
            },
        ]);
    }

    function updateRecipeRow(index: number, patch: Partial<RecipeIngredientInput>) {
        setRecipeError(null);
        setRecipeRows((prev) =>
            prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
        );
    }

    function removeRecipeRow(index: number) {
        setRecipeError(null);
        setRecipeRows((prev) => prev.filter((_, idx) => idx !== index));
    }

    async function handleSaveRecipe(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (dialog?.kind !== "recipe") return;

        for (const row of recipeRows) {
            if (!row.ingredientId || row.ingredientId <= 0) {
                setRecipeError("Please select a valid ingredient for every recipe row.");
                return;
            }
            if (!Number.isFinite(row.quantity) || row.quantity <= 0) {
                setRecipeError("Quantity required must be greater than 0.");
                return;
            }
        }

        setSavingRecipe(true);
        setRecipeError(null);
        try {
            await itemsApi.updateRecipe(dialog.item.itemId, {
                ingredients: recipeRows.map((r) => ({
                    ingredientId: Number(r.ingredientId),
                    quantity: Number(r.quantity),
                    unit: r.unit,
                    isRemovable: Boolean(r.isRemovable),
                })),
            });
            done(`Saved recipe for ${dialog.item.name}.`);
        } catch (err) {
            setRecipeError(errorMessage(err));
        } finally {
            setSavingRecipe(false);
        }
    }

    const columns: Column<Item>[] = [
        { header: "Name", cell: (i: Item) => i.name, className: "font-medium" },
        { header: "Price", cell: (i: Item) => formatPrice(i.price) },
        {
            header: "Recipe",
            cell: (i: Item) => {
                const count = i.ingredients?.length ?? 0;
                return count > 0 ? `${count} ingredient(s)` : "No recipe";
            },
        },
    ];

    return (
        <div className="space-y-8">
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
                        { label: "Recipe", onClick: (i: Item) => openRecipeDialog(i) },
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
                                <Button type="button" variant="secondary" onClick={() => openRecipeDialog(dialog.item)}>
                                    Recipe
                                </Button>
                                <Button type="button" onClick={() => setDialog({ kind: "edit", item: dialog.item })}>
                                    Edit
                                </Button>
                            </>
                        }
                    >
                        <dl className="space-y-3 text-sm">
                            {[
                                ["ID", `#${dialog.item.itemId}`],
                                ["Name", dialog.item.name],
                                ["Price", formatPrice(dialog.item.price)],
                                ["Status", dialog.item.active ? "Available" : "Not available"],
                            ].map(([label, value]) => (
                                <div key={label} className="flex justify-between gap-4 border-b border-(--line) pb-2 last:border-b-0">
                                    <dt className="text-muted">{label}</dt>
                                    <dd className="font-medium text-ink">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </Dialog>
                )}

                {dialog?.kind === "recipe" && (
                    <Dialog
                        title={`Recipe — ${dialog.item.name}`}
                        onClose={() => setDialog(null)}
                        footer={
                            <>
                                <Button type="button" variant="secondary" onClick={() => setDialog(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" form="item-recipe-form" disabled={savingRecipe}>
                                    {savingRecipe ? "Saving…" : "Save Recipe"}
                                </Button>
                            </>
                        }
                    >
                        <form id="item-recipe-form" onSubmit={handleSaveRecipe} className="space-y-4 text-sm">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs text-muted">
                                    Leave empty for ready/packaged items without ingredients.
                                </p>
                                <Button type="button" variant="secondary" onClick={addRecipeRow}>
                                    + Add Ingredient
                                </Button>
                            </div>

                            {recipeError && <Alert>{recipeError}</Alert>}

                            {recipeRows.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-(--line) p-3 text-center text-xs text-muted">
                                    No recipe ingredients attached (ingredients: []).
                                </p>
                            ) : (
                                <div className="space-y-2.5">
                                    {recipeRows.map((row, idx) => (
                                        <div
                                            key={idx}
                                            className="grid gap-2 rounded-xl border border-(--line) bg-field p-3 sm:grid-cols-12 sm:items-center"
                                        >
                                            <div className="sm:col-span-4">
                                                <label className="mb-1 block text-xs text-muted">Ingredient</label>
                                                <select
                                                    value={row.ingredientId}
                                                    onChange={(e) => {
                                                        const ingredientId = Number(e.target.value);
                                                        updateRecipeRow(idx, {
                                                            ingredientId,
                                                            unit: unitsFor(ingredientId).includes(row.unit)
                                                                ? row.unit
                                                                : defaultUnit(ingredientId),
                                                        });
                                                    }}
                                                    className="w-full rounded-lg border border-(--line) bg-white px-2 py-1.5 text-xs text-ink"
                                                >
                                                    <option value={0}>Select ingredient</option>
                                                    {ingredients.map((ing) => (
                                                        <option key={ing.ingredientId} value={ing.ingredientId}>
                                                            {ing.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="sm:col-span-3">
                                                <label className="mb-1 block text-xs text-muted">Qty Required</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    min="0.001"
                                                    value={row.quantity}
                                                    onChange={(e) =>
                                                        updateRecipeRow(idx, {
                                                            quantity: Number(e.target.value),
                                                        })
                                                    }
                                                    className="w-full rounded-lg border border-(--line) bg-white px-2 py-1.5 text-xs text-ink"
                                                />
                                            </div>

                                            <div className="sm:col-span-2">
                                                <label className="mb-1 block text-xs text-muted">Unit</label>
                                                <select
                                                    value={row.unit}
                                                    onChange={(e) =>
                                                        updateRecipeRow(idx, { unit: e.target.value as RecipeUnit })
                                                    }
                                                    className="w-full rounded-lg border border-(--line) bg-white px-2 py-1.5 text-xs text-ink"
                                                >
                                                    {unitsFor(row.ingredientId).map((u) => (
                                                        <option key={u} value={u}>
                                                            {u}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:pt-4">
                                                <label className="flex items-center gap-1.5 text-xs text-ink">
                                                    <input
                                                        type="checkbox"
                                                        checked={row.isRemovable}
                                                        onChange={(e) =>
                                                            updateRecipeRow(idx, { isRemovable: e.target.checked })
                                                        }
                                                    />
                                                    <span>Optional</span>
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => removeRecipeRow(idx)}
                                                    className="text-xs font-medium text-rose-700 hover:underline"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </form>
                    </Dialog>
                )}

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

            <section className="space-y-4 rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-base font-semibold text-ink">
                            Central Ingredients Catalog
                        </h2>
                        <p className="text-xs text-muted">
                            Create, update, soft-delete, and restore system-wide ingredients.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-ink">
                            <input
                                type="checkbox"
                                checked={includeDeleted}
                                onChange={(e) => setIncludeDeleted(e.target.checked)}
                            />
                            <span>Include soft-deleted</span>
                        </label>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void loadIngredients(includeDeleted)}
                            disabled={ingLoading}
                        >
                            Refresh
                        </Button>
                    </div>
                </div>

                {ingError && <Alert>{ingError}</Alert>}
                {ingFormError && <Alert>{ingFormError}</Alert>}

                <form onSubmit={handleSaveIngredient} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Name</label>
                        <input
                            type="text"
                            value={ingName}
                            onChange={(e) => setIngName(e.target.value)}
                            placeholder="Mozzarella Cheese"
                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Base Unit</label>
                        <select
                            value={ingBaseUnit}
                            onChange={(e) => setIngBaseUnit(e.target.value as IngredientBaseUnit)}
                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                        >
                            {BASE_UNITS.map((u) => (
                                <option key={u} value={u}>
                                    {u}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted">Unit Price</label>
                        <input
                            type="number"
                            step="any"
                            min="0"
                            value={ingUnitPrice}
                            onChange={(e) => setIngUnitPrice(e.target.value)}
                            placeholder="12.5"
                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-medium text-muted">
                            {editingIngredientId != null ? "Add quantity" : "Stock Qty"}
                        </label>
                        <input
                            type="number"
                            step="any"
                            min="0"
                            value={ingStockQty}
                            onChange={(e) => setIngStockQty(e.target.value)}
                            placeholder="30.0"
                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="submit" disabled={savingIngredient}>
                            {savingIngredient
                                ? "Saving…"
                                : editingIngredientId != null
                                    ? "Update"
                                    : "Add Ingredient"}
                        </Button>
                        {editingIngredientId != null && (
                            <Button type="button" variant="secondary" onClick={resetIngredientForm}>
                                Cancel
                            </Button>
                        )}
                    </div>
                </form>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-(--line) text-left text-sm">
                        <thead className="text-xs font-semibold uppercase text-muted">
                        <tr>
                            <th className="px-3 py-2">Name</th>
                            <th className="px-3 py-2">Unit</th>
                            <th className="px-3 py-2">Price</th>
                            <th className="px-3 py-2">Stock</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2 text-right">Actions</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-(--line)">
                        {ingredients.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-3 py-5 text-center text-xs text-muted">
                                    {ingLoading ? "Loading ingredients…" : "No ingredients found."}
                                </td>
                            </tr>
                        ) : (
                            ingredients.map((ing) => {
                                const isDeleted = Boolean(ing.deletedAt) || ing.active === false;
                                const isBusy = busyIngredientId === ing.ingredientId;
                                return (
                                    <tr key={ing.ingredientId}>
                                        <td className="px-3 py-2 font-medium text-ink">{ing.name}</td>
                                        <td className="px-3 py-2 text-muted">{ing.baseUnit}</td>
                                        <td className="px-3 py-2 text-ink">{formatPrice(ing.unitPrice)}</td>
                                        <td className="px-3 py-2 font-semibold text-ink">{ing.stockQuantity}</td>
                                        <td className="px-3 py-2">
                                                <span
                                                    className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                        !isDeleted
                                                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                            : "border-rose-300 bg-rose-100 text-rose-800"
                                                    }`}
                                                >
                                                    {!isDeleted ? "Active" : "Soft-Deleted"}
                                                </span>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    onClick={() => startEditIngredient(ing)}
                                                >
                                                    Edit
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant={!isDeleted ? "danger" : "secondary"}
                                                    disabled={isBusy}
                                                    onClick={() => void handleToggleIngredientSoftDelete(ing)}
                                                >
                                                    {isBusy
                                                        ? "Saving…"
                                                        : !isDeleted
                                                            ? "Disable"
                                                            : "Restore"}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}