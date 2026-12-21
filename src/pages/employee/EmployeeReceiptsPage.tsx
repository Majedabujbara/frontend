import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ordersApi, type ReceiptResponse, type RemovedIngredient } from "@/api/orders";
import { paths } from "@/app/paths";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/format";

function RemovedIngredientsNote({ ingredients }: { ingredients?: RemovedIngredient[] }) {
    if (!ingredients || ingredients.length === 0) return null;
    return (
        <p className="mt-0.5 text-xs text-rose-700">
            Without: {ingredients.map((ing) => ing.name).join(", ")}
        </p>
    );
}

export function EmployeeReceiptsPage() {
    const [receipts, setReceipts] = useState<ReceiptResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [selectedReceipt, setSelectedReceipt] = useState<ReceiptResponse | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        ordersApi
            .employeeReceipts(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setReceipts(Array.isArray(data) ? data : []);
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    setError(err);
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [reloadKey]);

    return (
        <>
            <PageHeader
                title="Cafeteria Receipts"
                description="View issued payment receipts for your assigned cafeteria."
                actions={
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setReloadKey((k) => k + 1)}
                            disabled={loading}
                        >
                            Refresh
                        </Button>
                        <Link
                            to={paths.employeeOrders}
                            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                        >
                            Orders
                        </Link>
                    </div>
                }
            />

            {loading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-muted">
                    <Spinner />
                    <span>Loading receipts…</span>
                </div>
            ) : error != null ? (
                <div className="space-y-4">
                    <Alert>{errorMessage(error)}</Alert>
                    <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                        Try again
                    </Button>
                </div>
            ) : receipts.length === 0 ? (
                <EmptyState title="No receipts yet">
                    No payment receipts have been issued for your cafeteria yet.
                </EmptyState>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {receipts.map((rcp, idx) => {
                        const paidAt = rcp.paymentDateTime ?? rcp.issuedAt;
                        return (
                            <div
                                key={rcp.receiptId ?? rcp.orderId ?? idx}
                                className="flex flex-col justify-between rounded-2xl border border-(--line) bg-white p-5 shadow-xs"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-base font-semibold text-ink">{rcp.receiptNumber}</h3>
                                            <p className="text-sm text-muted">
                                                Order #{rcp.orderId} · {rcp.cafeteriaName}
                                            </p>
                                        </div>
                                        <span className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                            {rcp.paymentMethod}
                                        </span>
                                    </div>

                                    <div className="mt-3 space-y-1 text-sm">
                                        <p>
                                            <span className="text-muted">Total Paid: </span>
                                            <strong className="font-semibold text-ink">
                                                {formatPrice(rcp.totalAmount)}
                                            </strong>
                                        </p>
                                        {paidAt && (
                                            <p>
                                                <span className="text-muted">Date: </span>
                                                <span className="text-ink">{formatDateTime(paidAt)}</span>
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-4 flex justify-end border-t border-(--line) pt-3">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => setSelectedReceipt(rcp)}
                                    >
                                        View Details
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {selectedReceipt != null && (
                <Dialog
                    title={`Receipt ${selectedReceipt.receiptNumber}`}
                    onClose={() => setSelectedReceipt(null)}
                >
                    <div className="space-y-4 text-sm">
                        <div className="space-y-2 rounded-xl border border-(--line) bg-field p-4">
                            <div className="flex justify-between">
                                <span className="text-muted">Receipt Number:</span>
                                <strong className="font-semibold text-ink">
                                    {selectedReceipt.receiptNumber}
                                </strong>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted">Order ID:</span>
                                <span className="font-medium text-ink">#{selectedReceipt.orderId}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted">Cafeteria:</span>
                                <span className="font-medium text-ink">{selectedReceipt.cafeteriaName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted">Payment Method:</span>
                                <span className="font-medium text-ink">{selectedReceipt.paymentMethod}</span>
                            </div>
                            {(selectedReceipt.paymentDateTime ?? selectedReceipt.issuedAt) && (
                                <div className="flex justify-between">
                                    <span className="text-muted">Paid At:</span>
                                    <span className="font-medium text-ink">
                                        {formatDateTime((selectedReceipt.paymentDateTime ?? selectedReceipt.issuedAt)!)}
                                    </span>
                                </div>
                            )}
                        </div>

                        {selectedReceipt.items && selectedReceipt.items.length > 0 && (
                            <div className="rounded-xl border border-(--line)">
                                {selectedReceipt.items.map((item, idx) => (
                                    <div
                                        key={item.itemId ?? idx}
                                        className={`flex items-start justify-between px-3 py-2 ${
                                            idx > 0 ? "border-t border-(--line)" : ""
                                        }`}
                                    >
                                        <div>
                                            <p className="font-medium text-ink">{item.itemName}</p>
                                            <p className="text-xs text-muted">
                                                {item.quantity} × {formatPrice(item.unitPrice)}
                                            </p>
                                            <RemovedIngredientsNote ingredients={item.removedIngredients} />
                                        </div>
                                        <span className="font-semibold text-ink">
                                            {formatPrice(item.subtotal)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between border-t border-(--line) pt-3 text-base">
                            <span className="font-semibold text-ink">Total Paid</span>
                            <strong className="font-bold text-ink">
                                {formatPrice(selectedReceipt.totalAmount)}
                            </strong>
                        </div>

                        <div className="flex justify-end pt-2">
                            <Button type="button" variant="secondary" onClick={() => setSelectedReceipt(null)}>
                                Close
                            </Button>
                        </div>
                    </div>
                </Dialog>
            )}
        </>
    );
}