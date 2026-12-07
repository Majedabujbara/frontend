import { useState } from "react";
import { historyStore } from "@/app/history";
import { cafeteriasApi } from "@/api/cafeterias";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import type { Item } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { AddStockDialog } from "./AddStockDialog";
import { ReplenishDialog } from "./ReplenishDialog";

interface InventoryData {
    stock: StockRecord[];
    available: Item[];
    cafeteriaName: string | null;
}

function sortStock(stock: StockRecord[]): StockRecord[] {
    return [...stock].sort(
        (a, b) =>
            Number(b.itemActiveInCatalog) - Number(a.itemActiveInCatalog) ||
            a.itemName.localeCompare(b.itemName),
    );
}

export function InventoryPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [adding, setAdding] = useState(false);
    const [replenishing, setReplenishing] = useState<StockRecord | null>(null);

    const state = useAsync<InventoryData>(
        async (signal) => {
            const [stock, available, cafeteria] = await Promise.all([
                inventoryApi.list(signal),
                inventoryApi.availableItems(signal),
                user.cafeteriaId != null
                    ? cafeteriasApi.myCafeteria(signal).catch(() => null)
                    : null,
            ]);
            return {
                stock: sortStock(stock),
                available,
                cafeteriaName: cafeteria?.name ?? null,
            };
        },
        [user.cafeteriaId],
    );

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
            cell: (s) =>
                s.quantity === 0 ? (
                    <span className="rounded-lg border border-rose-300 bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                        Out of stock
                    </span>
                ) : (
                    <span className="font-semibold">{s.quantity}</span>
                ),
        },
        {
            header: "Actions",
            headerClassName: "text-center",
            className: "text-center",
            cell: (s) =>
                s.itemActiveInCatalog ? (
                    <button
                        type="button"
                        onClick={() => setReplenishing(s)}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-sky-300 bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-200"
                    >
                        Replenish
                    </button>
                ) : (
                    <span className="text-xs text-muted">Sell remaining only</span>
                ),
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
                const totalUnits = stock.reduce((sum, s) => sum + s.quantity, 0);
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

                        <div className="mb-6 grid gap-4 sm:grid-cols-3">
                            <SummaryCard label="Products in stock" value={stock.length} />
                            <SummaryCard label="Total units" value={totalUnits} />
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
                            Prices come from the shared catalog. Quantities can only be added here, never lowered.
                        </p>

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
                                        action: "MENU_ITEM_ADDED",
                                        details: `Added "${record.itemName}" with initial quantity ${record.quantity} to ${resolvedCafeteriaName}.`,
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