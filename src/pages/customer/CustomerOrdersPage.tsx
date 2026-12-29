import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    isConflict,
    ordersApi,
    type OrderResponse,
    type OrderStatus,
    type ReceiptResponse,
} from "@/api/orders";
import { historyStore } from "@/app/history";
import { paths } from "@/app/paths";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/format";

function statusBadgeClass(status: OrderStatus): string {
    switch (status) {
        case "PENDING":
            return "border-amber-300 bg-amber-50 text-amber-800";
        case "ACCEPTED":
            return "border-sky-300 bg-sky-50 text-sky-800";
        case "COMPLETED":
            return "border-emerald-300 bg-emerald-50 text-emerald-700";
        case "CANCELLED":
            return "border-rose-300 bg-rose-100 text-rose-800";
    }
}

function RemovedIngredientsNote({ ingredients }: { ingredients?: string[] }) {
    if (!ingredients || ingredients.length === 0) return null;
    return (
        <p className="mt-0.5 text-xs text-rose-700">
            Without: {ingredients.join(", ")}
        </p>
    );
}

export function CustomerOrdersPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [orders, setOrders] = useState<OrderResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [cancelTarget, setCancelTarget] = useState<OrderResponse | null>(null);

    const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState<string | null>(null);

    const [receipt, setReceipt] = useState<ReceiptResponse | null>(null);
    const [receiptOpen, setReceiptOpen] = useState(false);
    const [receiptLoading, setReceiptLoading] = useState(false);
    const [receiptError, setReceiptError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        ordersApi
            .myOrders(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setOrders(Array.isArray(data) ? data : []);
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

    async function runConfirmCancel(): Promise<void> {
        if (!cancelTarget) return;
        try {
            await ordersApi.cancelMyOrder(cancelTarget.orderId);
            const itemsText =
                cancelTarget.items && cancelTarget.items.length > 0
                    ? ` (${cancelTarget.items.map((i) => `${i.itemName} ×${i.quantity}`).join(", ")})`
                    : "";

            historyStore.recordCustomerAction({
                customerEmail: user.email,
                actionType: "ORDER",
                order: `#${cancelTarget.orderId}`,
                orderStatus: "CANCELLED",
                cafeteriaName: cancelTarget.cafeteriaName,
                details: `Cancelled Order #${cancelTarget.orderId}${itemsText} — Total: ${formatPrice(cancelTarget.totalAmount)}.`,
            });
            toast.success(`Order #${cancelTarget.orderId} cancelled successfully.`);
            setCancelTarget(null);
            setReloadKey((k) => k + 1);
        } catch (err) {
            if (isConflict(err)) {
                toast.error(errorMessage(err));
                setCancelTarget(null);
                setReloadKey((k) => k + 1);
                return;
            }
            throw err;
        }
    }

    async function handleOpenDetails(order: OrderResponse) {
        setSelectedOrder(order);
        setDetailsError(null);
        setDetailsLoading(true);
        try {
            const fresh = await ordersApi.getById(order.orderId);
            setSelectedOrder(fresh);
        } catch (err) {
            setDetailsError(errorMessage(err));
        } finally {
            setDetailsLoading(false);
        }
    }

    async function handleOpenReceipt(orderId: number) {
        setReceipt(null);
        setReceiptError(null);
        setReceiptOpen(true);
        setReceiptLoading(true);
        try {
            const data = await ordersApi.getReceipt(orderId);
            setReceipt(data);
        } catch (err) {
            setReceiptError(errorMessage(err));
        } finally {
            setReceiptLoading(false);
        }
    }

    return (
        <>
            <PageHeader
                title="My Orders"
                description="Track your cafeteria orders, cancel pending orders, and view completed receipts."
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
                            to={paths.cafeterias}
                            className="inline-flex items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:opacity-95"
                        >
                            Browse Cafeterias
                        </Link>
                    </div>
                }
            />

            {loading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-muted">
                    <Spinner />
                    <span>Loading your orders…</span>
                </div>
            ) : error != null ? (
                <div className="space-y-4">
                    <Alert>{errorMessage(error)}</Alert>
                    <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                        Try again
                    </Button>
                </div>
            ) : orders.length === 0 ? (
                <EmptyState title="No orders yet">
                    You have not placed any cafeteria orders yet. Browse cafeterias to start an order.
                </EmptyState>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {orders.map((order) => (
                        <div
                            key={order.orderId}
                            className="flex flex-col justify-between rounded-2xl border border-(--line) bg-white p-5 shadow-xs"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-semibold text-ink">
                                            Order #{order.orderId}
                                        </h3>
                                        <p className="text-sm text-muted">{order.cafeteriaName}</p>
                                    </div>
                                    <span
                                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                                            order.status,
                                        )}`}
                                    >
                                        {order.status}
                                    </span>
                                </div>

                                <div className="mt-3 space-y-1 text-sm">
                                    <p>
                                        <span className="text-muted">Total: </span>
                                        <strong className="font-semibold text-ink">
                                            {formatPrice(order.totalAmount)}
                                        </strong>
                                    </p>
                                    {order.createdAt && (
                                        <p>
                                            <span className="text-muted">Placed on: </span>
                                            <span className="text-ink">{formatDateTime(order.createdAt)}</span>
                                        </p>
                                    )}
                                </div>

                                {order.items && order.items.length > 0 && (
                                    <ul className="mt-3 space-y-1.5 border-t border-(--line) pt-3 text-xs text-muted">
                                        {order.items.map((item, idx) => (
                                            <li key={`${item.itemId ?? idx}-${idx}`} className="py-0.5">
                                                <div className="flex justify-between">
                                                    <span>
                                                        {item.itemName} × {item.quantity}
                                                    </span>
                                                    <span className="font-medium text-ink">
                                                        {formatPrice(item.subtotal)}
                                                    </span>
                                                </div>
                                                <RemovedIngredientsNote ingredients={item.removedIngredients} />
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-(--line) pt-3">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => void handleOpenDetails(order)}
                                >
                                    Details
                                </Button>

                                {order.status === "PENDING" && (
                                    <Button
                                        type="button"
                                        variant="danger"
                                        onClick={() => setCancelTarget(order)}
                                    >
                                        Cancel Order
                                    </Button>
                                )}

                                {order.status === "COMPLETED" && (
                                    <Button
                                        type="button"
                                        variant="primary"
                                        onClick={() => void handleOpenReceipt(order.orderId)}
                                    >
                                        View Receipt
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {cancelTarget != null && (
                <ConfirmDialog
                    title="Cancel Order"
                    confirmLabel="Yes, Cancel Order"
                    onConfirm={runConfirmCancel}
                    onClose={() => setCancelTarget(null)}
                >
                    <p>
                        Are you sure you want to cancel Order #{cancelTarget.orderId}? Items will be returned to stock.
                    </p>
                </ConfirmDialog>
            )}

            {selectedOrder != null && (
                <Dialog
                    title={`Order #${selectedOrder.orderId} Details`}
                    onClose={() => setSelectedOrder(null)}
                >
                    {detailsLoading ? (
                        <div className="flex items-center gap-2 py-4 text-sm text-muted">
                            <Spinner />
                            <span>Loading order details…</span>
                        </div>
                    ) : detailsError ? (
                        <Alert>{detailsError}</Alert>
                    ) : (
                        <div className="space-y-4 text-sm">
                            <div className="grid grid-cols-2 gap-2 rounded-xl bg-field p-3">
                                <div>
                                    <span className="text-xs text-muted">Cafeteria</span>
                                    <p className="font-medium text-ink">{selectedOrder.cafeteriaName}</p>
                                </div>
                                <div>
                                    <span className="text-xs text-muted">Status</span>
                                    <p className="font-semibold text-ink">{selectedOrder.status}</p>
                                </div>
                                {selectedOrder.createdAt && (
                                    <div>
                                        <span className="text-xs text-muted">Created At</span>
                                        <p className="font-medium text-ink">{formatDateTime(selectedOrder.createdAt)}</p>
                                    </div>
                                )}
                                <div>
                                    <span className="text-xs text-muted">Total Amount</span>
                                    <p className="font-semibold text-ink">
                                        {formatPrice(selectedOrder.totalAmount)}
                                    </p>
                                </div>
                            </div>

                            {selectedOrder.items && selectedOrder.items.length > 0 && (
                                <div>
                                    <h4 className="mb-2 font-semibold text-ink">Items</h4>
                                    <div className="rounded-xl border border-(--line)">
                                        {selectedOrder.items.map((item, idx) => (
                                            <div
                                                key={`${item.itemId ?? idx}-${idx}`}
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
                                </div>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                {selectedOrder.status === "COMPLETED" && (
                                    <Button
                                        type="button"
                                        onClick={() => {
                                            const id = selectedOrder.orderId;
                                            setSelectedOrder(null);
                                            void handleOpenReceipt(id);
                                        }}
                                    >
                                        View Receipt
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setSelectedOrder(null)}
                                >
                                    Close
                                </Button>
                            </div>
                        </div>
                    )}
                </Dialog>
            )}

            {receiptOpen && (
                <Dialog
                    title={receipt ? `Receipt ${receipt.receiptNumber}` : "Order Receipt"}
                    onClose={() => setReceiptOpen(false)}
                >
                    {receiptLoading ? (
                        <div className="flex items-center gap-2 py-4 text-sm text-muted">
                            <Spinner />
                            <span>Loading receipt…</span>
                        </div>
                    ) : receiptError ? (
                        <Alert>{receiptError}</Alert>
                    ) : receipt ? (
                        <div className="space-y-4 text-sm">
                            <div className="space-y-2 rounded-xl border border-(--line) bg-field p-4">
                                <div className="flex justify-between">
                                    <span className="text-muted">Receipt Number:</span>
                                    <strong className="font-semibold text-ink">{receipt.receiptNumber}</strong>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted">Order ID:</span>
                                    <span className="font-medium text-ink">#{receipt.orderId}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted">Cafeteria:</span>
                                    <span className="font-medium text-ink">{receipt.cafeteriaName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted">Payment Method:</span>
                                    <span className="font-medium text-ink">{receipt.paymentMethod}</span>
                                </div>
                                {(receipt.paymentDateTime ?? receipt.issuedAt) && (
                                    <div className="flex justify-between">
                                        <span className="text-muted">Paid At:</span>
                                        <span className="font-medium text-ink">
                                            {formatDateTime((receipt.paymentDateTime ?? receipt.issuedAt)!)}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {receipt.items && receipt.items.length > 0 && (
                                <div>
                                    <h4 className="mb-2 font-semibold text-ink">Purchased Items</h4>
                                    <div className="rounded-xl border border-(--line)">
                                        {receipt.items.map((item, idx) => (
                                            <div
                                                key={idx}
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
                                </div>
                            )}

                            <div className="flex items-center justify-between border-t border-(--line) pt-3 text-base">
                                <span className="font-semibold text-ink">Total Paid</span>
                                <strong className="font-bold text-ink">
                                    {formatPrice(receipt.totalAmount)}
                                </strong>
                            </div>

                            <div className="flex justify-end pt-2">
                                <Button type="button" variant="secondary" onClick={() => setReceiptOpen(false)}>
                                    Close
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </Dialog>
            )}
        </>
    );
}