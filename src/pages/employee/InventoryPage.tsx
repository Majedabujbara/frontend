import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from "react";
import { historyStore } from "@/app/history";
import { cafeteriasApi } from "@/api/cafeterias";
import {
    ingredientsApi,
    type CafeteriaIngredientStock,
    type CentralIngredient,
    type IngredientBaseUnit,
} from "@/api/ingredients";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import { itemsApi, type Item, type RecipeIngredientResponse, type RecipeUnit } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";
import {
    formatPrice,
    isPartialDecimal,
    normalizeDecimalInput,
} from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { AddStockDialog } from "./AddStockDialog";
import { ReplenishDialog } from "./ReplenishDialog";

interface InventoryData {
    stock: StockRecord[];
    available: Item[];
    catalogItems: Item[];
    cafeteriaName: string | null;
}

function sortStock(stock: StockRecord[]): StockRecord[] {
    return [...stock].sort(
        (a, b) =>
            Number(b.itemActiveInCatalog) - Number(a.itemActiveInCatalog) ||
            a.itemName.localeCompare(b.itemName),
    );
}

/**
 * Converts a quantity from cafeteria ingredient baseUnit to recipe unit safely.
 * Mirrors backend IngredientUnit.convertTo: same-category conversions via base-unit
 * factors (KG=1000, G=1, L=1000, ML=1, PCS=1) in both directions; cross-category
 * conversions (e.g., ML vs KG or PCS vs G) return null.
 */
function convertStockToRecipeUnit(
    quantity: number,
    fromUnit: IngredientBaseUnit,
    toUnit: RecipeUnit,
): number | null {
    if (!Number.isFinite(quantity) || quantity < 0) return null;
    if ((fromUnit as string) === (toUnit as string)) return quantity;

    const factors: Record<string, number> = { KG: 1000, G: 1, L: 1000, ML: 1, PCS: 1 };
    const categories: Record<string, string> = {
        KG: "MASS",
        G: "MASS",
        L: "VOLUME",
        ML: "VOLUME",
        PCS: "COUNT",
    };
    const fromFactor = factors[fromUnit];
    const toFactor = factors[toUnit];
    if (fromFactor == null || toFactor == null || categories[fromUnit] !== categories[toUnit]) return null;
    return (quantity * fromFactor) / toFactor;
}

function computeMaxCraftableQuantity(
    recipeIngredients: RecipeIngredientResponse[],
    cafeteriaIngredients: CafeteriaIngredientStock[],
): number {
    if (recipeIngredients.length === 0) return 0;

    const activeStockByIngredientId = new Map<number, CafeteriaIngredientStock>();
    for (const row of cafeteriaIngredients) {
        const isActive = row.active ?? row.deletedAt == null;
        if (!isActive) continue;
        const existing = activeStockByIngredientId.get(row.ingredientId);
        if (!existing) {
            activeStockByIngredientId.set(row.ingredientId, { ...row });
        } else if (existing.baseUnit === row.baseUnit) {
            existing.quantity += row.quantity;
        }
    }

    let minUnits = Infinity;

    for (const req of recipeIngredients) {
        if (!Number.isFinite(req.quantity) || req.quantity <= 0) return 0;
        const stockRow = activeStockByIngredientId.get(req.ingredientId);
        if (!stockRow) return 0;

        const convertedStock = convertStockToRecipeUnit(stockRow.quantity, stockRow.baseUnit, req.unit);
        if (convertedStock == null) return 0;

        const possibleForThisIngredient = Math.floor(convertedStock / req.quantity + 1e-9);
        if (possibleForThisIngredient < minUnits) {
            minUnits = possibleForThisIngredient;
        }
    }

    return Number.isFinite(minUnits) ? Math.max(0, minUnits) : 0;
}

export function InventoryPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [adding, setAdding] = useState(false);
    const [replenishing, setReplenishing] = useState<StockRecord | null>(null);

    // Sprint 6 Task 07: Cafeteria ingredient stock & pull from admin catalog
    const [cafeteriaIngredients, setCafeteriaIngredients] = useState<CafeteriaIngredientStock[]>([]);
    const [adminIngredients, setAdminIngredients] = useState<CentralIngredient[]>([]);
    const [selectedIngredientId, setSelectedIngredientId] = useState<string>("");
    const [pullQuantity, setPullQuantity] = useState<string>("");
    const [pulling, setPulling] = useState(false);
    const [busyIngredientId, setBusyIngredientId] = useState<number | null>(null);
    const [ingredientActionError, setIngredientActionError] = useState<string | null>(null);

    const state = useAsync<InventoryData>(
        async (signal) => {
            const [stock, available, catalogItems, cafeteria] = await Promise.all([
                inventoryApi.list(signal),
                inventoryApi.availableItems(signal),
                itemsApi.employeeCatalog(signal).catch(() => [] as Item[]),
                user.cafeteriaId != null
                    ? cafeteriasApi.myCafeteria(signal).catch(() => null)
                    : null,
            ]);
            return {
                stock: sortStock(stock),
                available,
                catalogItems: Array.isArray(catalogItems) ? catalogItems : [],
                cafeteriaName: cafeteria?.name ?? null,
            };
        },
        [user.cafeteriaId],
    );

    const recipeMap = useMemo(() => {
        const map = new Map<number, RecipeIngredientResponse[]>();
        const items = state.status === "success" ? state.data.catalogItems : [];
        for (const item of items) {
            if (Array.isArray(item.ingredients) && item.ingredients.length > 0) {
                map.set(item.itemId, item.ingredients);
            }
        }
        return map;
    }, [state]);

    const cafeteriaDisplayName =
        state.status === "success"
            ? (state.data.cafeteriaName ?? `Cafeteria #${user.cafeteriaId ?? ""}`)
            : `Cafeteria #${user.cafeteriaId ?? ""}`;

    const loadCafeteriaIngredients = useCallback(
        async (signal?: AbortSignal) => {
            const cafeteriaId = user.cafeteriaId;
            if (cafeteriaId == null) return;
            setIngredientActionError(null);
            try {
                const [cafList, catalogList] = await Promise.all([
                    ingredientsApi.cafeteriaList(cafeteriaId, signal),
                    ingredientsApi.centralList(signal),
                ]);
                if (signal?.aborted) return;
                setCafeteriaIngredients(Array.isArray(cafList) ? cafList : []);
                const safeCatalog = Array.isArray(catalogList) ? catalogList : [];
                setAdminIngredients(safeCatalog);
                const firstIngredient = safeCatalog[0];
                if (firstIngredient != null) {
                    setSelectedIngredientId((prev) => prev || String(firstIngredient.ingredientId));
                }
            } catch (err) {
                if ((err as { name?: string })?.name === "AbortError") return;
                setIngredientActionError(errorMessage(err));
            }
        },
        [user.cafeteriaId],
    );

    useEffect(() => {
        const controller = new AbortController();
        void loadCafeteriaIngredients(controller.signal);
        return () => controller.abort();
    }, [loadCafeteriaIngredients]);

    async function handlePullIngredient(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (user.cafeteriaId == null) return;
        const ingredientId = Number(selectedIngredientId);
        const quantityText = pullQuantity.trim();
        const quantity = Number(quantityText);
        if (!Number.isFinite(ingredientId) || ingredientId <= 0 || !/^\d{1,11}(\.\d{1,3})?$/.test(quantityText) || quantity <= 0) {
            setIngredientActionError("Quantity must be positive with up to 11 integer digits and 3 decimal places.");
            return;
        }
        const selectedIngredient = adminIngredients.find((ing) => ing.ingredientId === ingredientId);
        if (selectedIngredient && quantity > selectedIngredient.stockQuantity) {
            setIngredientActionError(
                `Only ${selectedIngredient.stockQuantity} ${selectedIngredient.baseUnit} available in the central stock.`,
            );
            return;
        }

        setPulling(true);
        setIngredientActionError(null);
        try {
            await ingredientsApi.pullToCafeteria(user.cafeteriaId, { ingredientId, quantity });
            const ingredientName = selectedIngredient?.name ?? `#${ingredientId}`;
            const ingredientUnit = selectedIngredient?.baseUnit ?? "";
            historyStore.recordEmployeeAction({
                employeeId: user.id,
                employeeName: user.fullName,
                employeeEmail: user.email,
                employeeOutOfWork: false,
                cafeteriaId: user.cafeteriaId,
                cafeteriaName: cafeteriaDisplayName,
                action: "INGREDIENT_PULLED",
                details: `Pulled ${quantity} ${ingredientUnit} of "${ingredientName}" from central stock.`,
            });
            setPullQuantity("");
            toast.success("Ingredient pulled into cafeteria stock.");
            await loadCafeteriaIngredients();
            state.reload();
        } catch (err) {
            setIngredientActionError(errorMessage(err));
        } finally {
            setPulling(false);
        }
    }

    async function handleToggleCafeteriaIngredient(row: CafeteriaIngredientStock) {
        if (user.cafeteriaId == null) return;
        const isActive = row.active ?? row.deletedAt == null;
        setBusyIngredientId(row.ingredientId);
        setIngredientActionError(null);
        try {
            if (isActive) {
                await ingredientsApi.softDeleteInCafeteria(user.cafeteriaId, row.ingredientId);
                historyStore.recordEmployeeAction({
                    employeeId: user.id,
                    employeeName: user.fullName,
                    employeeEmail: user.email,
                    employeeOutOfWork: false,
                    cafeteriaId: user.cafeteriaId,
                    cafeteriaName: cafeteriaDisplayName,
                    action: "INGREDIENT_DISABLED",
                    details: `Disabled ingredient "${row.ingredientName}" in this cafeteria.`,
                });
                toast.success(`${row.ingredientName} disabled in this cafeteria.`);
            } else {
                await ingredientsApi.restoreInCafeteria(user.cafeteriaId, row.ingredientId);
                historyStore.recordEmployeeAction({
                    employeeId: user.id,
                    employeeName: user.fullName,
                    employeeEmail: user.email,
                    employeeOutOfWork: false,
                    cafeteriaId: user.cafeteriaId,
                    cafeteriaName: cafeteriaDisplayName,
                    action: "INGREDIENT_RESTORED",
                    details: `Restored ingredient "${row.ingredientName}" in this cafeteria.`,
                });
                toast.success(`${row.ingredientName} restored in this cafeteria.`);
            }
            await loadCafeteriaIngredients();
            state.reload();
        } catch (err) {
            setIngredientActionError(errorMessage(err));
        } finally {
            setBusyIngredientId(null);
        }
    }

    const columns: TableColumn<StockRecord>[] = [
        {
            header: "Product",
            cell: (s) => (
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-medium ${s.itemActiveInCatalog ? "" : "text-amber-900"}`}>
                        {s.itemName}
                    </span>
                    {!s.itemActiveInCatalog && (
                        <span className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            Removed from catalog
                        </span>
                    )}
                </div>
            ),
        },
        { header: "Price", cell: (s) => formatPrice(s.itemPrice) },
        {
            header: "Quantity",
            cell: (s) => {
                const recipe = recipeMap.get(s.itemId);
                const hasRecipe = Boolean(recipe && recipe.length > 0);
                const displayQuantity = hasRecipe
                    ? computeMaxCraftableQuantity(recipe!, cafeteriaIngredients)
                    : s.quantity;

                return displayQuantity === 0 ? (
                    <span className="rounded-lg border border-rose-300 bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                        Out of stock
                    </span>
                ) : (
                    <span className="font-semibold">{displayQuantity}</span>
                );
            },
        },
        {
            header: "Actions",
            headerClassName: "text-center",
            className: "text-center",
            cell: (s) => {
                const recipe = recipeMap.get(s.itemId);
                const hasRecipe = Boolean(recipe && recipe.length > 0);

                if (hasRecipe) {
                    return <span className="text-xs text-muted">From recipe</span>;
                }

                return s.itemActiveInCatalog ? (
                    <button
                        type="button"
                        onClick={() => setReplenishing(s)}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-sky-300 bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-200"
                    >
                        Replenish
                    </button>
                ) : (
                    <span className="text-xs text-muted">Sell remaining only</span>
                );
            },
        },
    ];

    if (user.cafeteriaId == null) {
        return (
            <>
                <PageHeader title="Inventory" />
                <EmptyState title="You're not assigned to a cafeteria">
                    Ask an administrator to assign you to a cafeteria to manage its inventory.
                </EmptyState>
            </>
        );
    }

    return (
        <AsyncView state={state} onRetry={state.reload}>
            {({ stock, available, cafeteriaName }) => {
                const removedCount = stock.filter((s) => !s.itemActiveInCatalog).length;
                const nothingToAdd = available.length === 0;
                const resolvedCafeteriaId = user.cafeteriaId ?? 0;
                const resolvedCafeteriaName = cafeteriaName ?? `Cafeteria #${resolvedCafeteriaId}`;

                return (
                    <>
                        <PageHeader
                            title="Inventory"
                            description={`${resolvedCafeteriaName} · stock for your cafeteria only`}
                            actions={
                                <div className="flex flex-col items-end gap-1">
                                    <Button onClick={() => setAdding(true)} disabled={nothingToAdd}>
                                        Add product
                                    </Button>
                                    {nothingToAdd && (
                                        <p className="text-xs text-muted">
                                            Every active product is already in your inventory.
                                        </p>
                                    )}
                                </div>
                            }
                        />

                        <div className="mb-6 grid gap-4 sm:grid-cols-2">
                            <SummaryCard label="Products in stock" value={stock.length} />
                            <SummaryCard
                                label="Removed from catalog"
                                value={removedCount}
                                warn={removedCount > 0}
                            />
                        </div>

                        <DataTable
                            rows={stock}
                            columns={columns}
                            rowId={(s) => s.stockId}
                            empty={
                                <EmptyState title="Add your first product">
                                    Choose a product from the shared catalog and set its initial quantity.
                                </EmptyState>
                            }
                        />

                        <p className="mt-3 text-xs text-muted">
                            Prices come from the shared catalog. Standalone item quantities can only be added here,
                            never lowered; recipe items reflect available ingredient stock. New products are hidden
                            from the customer menu until you enable them on the Menu page.
                        </p>

                        <section className="mt-8 space-y-4 rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-semibold text-ink">
                                        Cafeteria Ingredients Stock
                                    </h2>
                                    <p className="text-xs text-muted">
                                        Pull ingredients from admin stock or disable/restore local cafeteria stock.
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => void loadCafeteriaIngredients()}
                                >
                                    Refresh Ingredients
                                </Button>
                            </div>

                            {ingredientActionError && <Alert>{ingredientActionError}</Alert>}

                            {adminIngredients.length > 0 && (
                                <form onSubmit={handlePullIngredient} noValidate className="flex flex-wrap items-end gap-3">
                                    <div className="min-w-48 flex-1">
                                        <label className="mb-1 block text-xs font-medium text-muted">
                                            Admin Ingredient
                                        </label>
                                        <select
                                            value={selectedIngredientId}
                                            onChange={(e) => setSelectedIngredientId(e.target.value)}
                                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                                        >
                                            {adminIngredients.map((ing) => (
                                                <option key={ing.ingredientId} value={ing.ingredientId}>
                                                    {ing.name} ({ing.stockQuantity} {ing.baseUnit} available)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="w-36">
                                        <label className="mb-1 block text-xs font-medium text-muted">
                                            Quantity
                                        </label>
                                        <input
                                            type="number"
                                            step="1"
                                            min="0.01"
                                            max={
                                                adminIngredients.find(
                                                    (ing) => String(ing.ingredientId) === selectedIngredientId,
                                                )?.stockQuantity
                                            }
                                            value={pullQuantity}
                                            onChange={(e) => {
                                                if (isPartialDecimal(e.target.value, 3)) {
                                                    setPullQuantity(e.target.value);
                                                }
                                            }}
                                            onBlur={(e) => setPullQuantity(normalizeDecimalInput(e.target.value, 3))}
                                            placeholder="0.0"
                                            className="w-full rounded-xl border border-(--line) bg-white px-3 py-2 text-sm text-ink"
                                        />
                                    </div>
                                    <Button type="submit" disabled={pulling}>
                                        {pulling ? "Pulling…" : "Pull to Cafeteria"}
                                    </Button>
                                </form>
                            )}

                            {cafeteriaIngredients.length === 0 ? (
                                <EmptyState title="No cafeteria ingredients">
                                    Pull ingredients from admin stock to populate this cafeteria's ingredients.
                                </EmptyState>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="min-w-full divide-y divide-(--line) text-left text-sm">
                                        <thead className="text-xs font-semibold uppercase text-muted">
                                        <tr>
                                            <th className="px-3 py-2">Ingredient</th>
                                            <th className="px-3 py-2">Quantity</th>
                                            <th className="px-3 py-2">Unit</th>
                                            <th className="px-3 py-2">Status</th>
                                            <th className="px-3 py-2 text-right">Action</th>
                                        </tr>
                                        </thead>
                                        <tbody className="divide-y divide-(--line)">
                                        {cafeteriaIngredients.map((row, idx) => {
                                            const isActive = row.active ?? row.deletedAt == null;
                                            const isBusy = busyIngredientId === row.ingredientId;
                                            return (
                                                <tr key={`${row.cafeteriaIngredientId ?? row.ingredientId ?? idx}-${idx}`}>
                                                    <td className="px-3 py-2 font-medium text-ink">
                                                        {row.ingredientName}
                                                    </td>
                                                    <td className="px-3 py-2 font-semibold text-ink">
                                                        {row.quantity}
                                                    </td>
                                                    <td className="px-3 py-2 text-muted">{row.baseUnit}</td>
                                                    <td className="px-3 py-2">
                                                        <span
                                                            className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                                isActive
                                                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                    : "border-rose-300 bg-rose-100 text-rose-800"
                                                            }`}
                                                        >
                                                            {isActive ? "Active" : "Inactive"}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-right">
                                                        <Button
                                                            type="button"
                                                            variant={isActive ? "danger" : "secondary"}
                                                            disabled={isBusy}
                                                            onClick={() => void handleToggleCafeteriaIngredient(row)}
                                                        >
                                                            {isBusy
                                                                ? "Saving…"
                                                                : isActive
                                                                    ? "Disable"
                                                                    : "Restore"}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>

                        {adding && (
                            <AddStockDialog
                                items={available}
                                onClose={() => setAdding(false)}
                                onAdded={(record) => {
                                    setAdding(false);
                                    historyStore.recordEmployeeAction({
                                        employeeId: user.id,
                                        employeeName: user.fullName,
                                        employeeEmail: user.email,
                                        employeeOutOfWork: false,
                                        cafeteriaId: resolvedCafeteriaId,
                                        cafeteriaName: resolvedCafeteriaName,
                                        action: "PRODUCT_ADDED",
                                        details: `Added "${record.itemName}" with initial quantity ${record.quantity} to ${resolvedCafeteriaName} inventory (hidden from customer menu until enabled).`,
                                    });
                                    toast.success(`${record.itemName} added with ${record.quantity} in stock.`);
                                    state.reload();
                                }}
                                onStale={state.reload}
                            />
                        )}

                        {replenishing && (
                            <ReplenishDialog
                                stock={replenishing}
                                onClose={() => setReplenishing(null)}
                                onReplenished={(record) => {
                                    const previousQuantity = replenishing.quantity;
                                    const addedQuantity = Math.max(0, record.quantity - previousQuantity);
                                    setReplenishing(null);
                                    historyStore.recordEmployeeAction({
                                        employeeId: user.id,
                                        employeeName: user.fullName,
                                        employeeEmail: user.email,
                                        employeeOutOfWork: false,
                                        cafeteriaId: resolvedCafeteriaId,
                                        cafeteriaName: resolvedCafeteriaName,
                                        action: "STOCK_UPDATED",
                                        details: `Replenished "${record.itemName}" (+${addedQuantity}: ${previousQuantity} -> ${record.quantity}) in ${resolvedCafeteriaName}.`,
                                    });
                                    toast.success(`${record.itemName} replenished: ${record.quantity} in stock.`);
                                    state.reload();
                                }}
                                onStale={state.reload}
                            />
                        )}
                    </>
                );
            }}
        </AsyncView>
    );
}

function SummaryCard({
                         label,
                         value,
                         warn = false,
                     }: {
    label: string;
    value: number;
    warn?: boolean;
}) {
    return (
        <div className="rounded-2xl border border-line bg-white px-5 py-4 shadow-xs">
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</p>
            <p className={`mt-1 text-2xl font-semibold ${warn ? "text-amber-700" : "text-ink"}`}>
                {value}
            </p>
        </div>
    );
}