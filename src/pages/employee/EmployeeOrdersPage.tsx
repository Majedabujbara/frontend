import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    isConflict,
    ordersApi,
    type ConfirmPaymentResponse,
    type OrderResponse,
    type OrderStatus,
} from "@/api/orders";
import { paths } from "@/app/paths";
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
import type { PaymentMethod } from "@/api/orders";

type StatusFilter = "ALL" | OrderStatus;

/** An order action waiting for the employee's confirmation. */
type PendingAction = { kind: "accept" | "cancel" | "pay"; order: OrderResponse };

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
    { value: "CASH", label: "Cash" },
    { value: "VISA", label: "Visa" },
];

const STATUS_FILTERS: StatusFilter[] = ["ALL", "PENDING", "ACCEPTED", "COMPLETED", "CANCELLED"];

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

export function EmployeeOrdersPage() {
    const toast = useToast();
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [orders, setOrders] = useState<OrderResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
    /** The method chosen in the payment dialog; reset to Cash each time the dialog opens. */
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");

    const [selectedOrder, setSelectedOrder] = useState<OrderResponse | null>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState<string | null>(null);

    const [issuedPayment, setIssuedPayment] = useState<ConfirmPaymentResponse | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);

        ordersApi
            .employeeOrders(statusFilter, controller.signal)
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
    }, [statusFilter, reloadKey]);

    /**
     * Runs the confirmed action. Other errors stay inside the dialog; a 409 means the
     * order changed meanwhile (e.g. the customer cancelled it), so the dialog closes and
     * the list reloads to show its real status.
     */
    async function runPendingAction(): Promise<void> {
        if (!pendingAction) return;
        const { kind, order } = pendingAction;
        setBusyOrderId(order.orderId);
        try {
            if (kind === "accept") {
                await ordersApi.acceptOrder(order.orderId);
                toast.success(`Order #${order.orderId} accepted.`);
            } else if (kind === "cancel") {
                await ordersApi.cancelEmployeeOrder(order.orderId);
                toast.success(`Order #${order.orderId} cancelled.`);
            } else {
                const result = await ordersApi.confirmPayment(order.orderId, paymentMethod);
                const methodLabel = paymentMethod === "VISA" ? "Visa" : "Cash";
                toast.success(`${methodLabel} payment confirmed for Order #${order.orderId}.`);
                setIssuedPayment(result);
            }
            setPendingAction(null);
            setReloadKey((k) => k + 1);
        } catch (err) {
            if (isConflict(err)) {
                toast.error(errorMessage(err));
                setPendingAction(null);
                setReloadKey((k) => k + 1);
                return;
            }
            throw err;
        } finally {
            setBusyOrderId(null);
        }
    }

    async function runOpenDetails(order: OrderResponse) {
        setSelectedOrder(order);
        setDetailsError(null);
        setDetailsLoading(true);
        try {
            const fresh = await ordersApi.employeeOrderById(order.orderId);
            setSelectedOrder(fresh);
        } catch (err) {
            setDetailsError(errorMessage(err));
        } finally {
            setDetailsLoading(false);
        }
    }

    return (
        <>
            <PageHeader
                title="Cafeteria Orders"
                description="Manage incoming orders for your assigned cafeteria: accept, cancel pending orders, or confirm payment."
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
                            to={paths.employeeReceipts}
                            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                        >
                            Receipts
                        </Link>
                    </div>
                }
            />

            <div className="mb-5 flex flex-wrap gap-2">
                {STATUS_FILTERS.map((st) => {
                    const active = statusFilter === st;
                    return (
                        <button
                            key={st}
                            type="button"
                            onClick={() => setStatusFilter(st)}
                            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                active
                                    ? "border-brand bg-brand text-white"
                                    : "border-(--line) bg-white text-ink hover:bg-field"
                            }`}
                        >
                            {st}
                        </button>
                    );
                })}
            </div>

            {loading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-muted">
                    <Spinner />
                    <span>Loading cafeteria orders…</span>
                </div>
            ) : error != null ? (
                <div className="space-y-4">
                    <Alert>{errorMessage(error)}</Alert>
                    <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                        Try again
                    </Button>
                </div>
            ) : orders.length === 0 ? (
                <EmptyState title="No orders found">
                    {statusFilter === "ALL"
                        ? "There are no orders for your cafeteria yet."
                        : `There are no orders with status ${statusFilter}.`}
                </EmptyState>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {orders.map((order) => {
                        const isBusy = busyOrderId === order.orderId;

                        return (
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
                                                <span className="text-muted">Created: </span>
                                                <span className="text-ink">{formatDateTime(order.createdAt)}</span>
                                            </p>
                                        )}
                                    </div>

                                    {order.items && order.items.length > 0 && (
                                        <ul className="mt-3 space-y-1 border-t border-(--line) pt-3 text-xs text-muted">
                                            {order.items.map((item, idx) => (
                                                <li key={item.itemId ?? idx} className="flex justify-between">
                          <span>
                            {item.itemName} × {item.quantity}
                          </span>
                                                    <span className="font-medium text-ink">
                            {formatPrice(item.subtotal)}
                          </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-(--line) pt-3">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => {
                                            void runOpenDetails(order);
                                        }}
                                        disabled={isBusy}
                                    >
                                        Details
                                    </Button>

                                    {order.status === "PENDING" && (
                                        <>
                                            <Button
                                                type="button"
                                                onClick={() => setPendingAction({ kind: "accept", order })}
                                                disabled={isBusy}
                                            >
                                                {isBusy ? "Processing…" : "Accept"}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="danger"
                                                onClick={() => setPendingAction({ kind: "cancel", order })}
                                                disabled={isBusy}
                                            >
                                                Cancel
                                            </Button>
                                        </>
                                    )}

                                    {order.status === "ACCEPTED" && (
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                setPaymentMethod("CASH");
                                                setPendingAction({ kind: "pay", order });
                                            }}
                                            disabled={isBusy}
                                        >
                                            {isBusy ? "Confirming…" : "Confirm Payment"}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {pendingAction?.kind === "accept" && (
                <ConfirmDialog
                    title={`Accept Order #${pendingAction.order.orderId}?`}
                    confirmLabel="Accept Order"
                    confirmVariant="primary"
                    onConfirm={runPendingAction}
                    onClose={() => {
                        if (busyOrderId == null) setPendingAction(null);
                    }}
                >
                    <p>
                        Once accepted, the order can no longer be cancelled; the next step is confirming the
                        customer&apos;s payment.
                    </p>
                </ConfirmDialog>
            )}

            {pendingAction?.kind === "pay" && (
                <ConfirmDialog
                    title={`Confirm payment for Order #${pendingAction.order.orderId}?`}
                    confirmLabel="Confirm Payment"
                    confirmVariant="primary"
                    onConfirm={runPendingAction}
                    onClose={() => {
                        if (busyOrderId == null) setPendingAction(null);
                    }}
                >
                    <fieldset className="mb-3">
                        <legend className="mb-2 font-medium text-ink">Payment method</legend>
                        <div className="flex gap-4">
                            {PAYMENT_METHODS.map((m) => (
                                <label key={m.value} className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value={m.value}
                                        checked={paymentMethod === m.value}
                                        onChange={() => setPaymentMethod(m.value)}
                                        disabled={busyOrderId != null}
                                    />
                                    {m.label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <p>
                        Confirm that the customer paid{" "}
                        <strong>{formatPrice(pendingAction.order.totalAmount)}</strong> by{" "}
                        {paymentMethod === "VISA" ? "Visa" : "cash"}. The order will be completed and a receipt
                        issued. This cannot be undone.
                    </p>
                </ConfirmDialog>
            )}

            {pendingAction?.kind === "cancel" && (
                <ConfirmDialog
                    title="Cancel Pending Order"
                    confirmLabel="Confirm Cancel"
                    onConfirm={runPendingAction}
                    onClose={() => {
                        if (busyOrderId == null) setPendingAction(null);
                    }}
                >
                    <p>
                        Cancel Order #{pendingAction.order.orderId}? Stock quantities will be restored.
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
                            <span>Loading details…</span>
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
                                <div className="rounded-xl border border-(--line)">
                                    {selectedOrder.items.map((item, idx) => (
                                        <div
                                            key={item.itemId ?? idx}
                                            className={`flex items-center justify-between px-3 py-2 ${
                                                idx > 0 ? "border-t border-(--line)" : ""
                                            }`}
                                        >
                                            <div>
                                                <p className="font-medium text-ink">{item.itemName}</p>
                                                <p className="text-xs text-muted">
                                                    {item.quantity} × {formatPrice(item.unitPrice)}
                                                </p>
                                            </div>
                                            <span className="font-semibold text-ink">
                        {formatPrice(item.subtotal)}
                      </span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex justify-end pt-2">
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

            {issuedPayment != null && (
                <Dialog
                    title="Payment Confirmed & Receipt Issued"
                    onClose={() => setIssuedPayment(null)}
                >
                    <div className="space-y-3 text-sm">
                        <div className="space-y-2 rounded-xl border border-(--line) bg-field p-4">
                            <div className="flex justify-between">
                                <span className="text-muted">Order ID:</span>
                                <strong className="font-semibold text-ink">#{issuedPayment.orderId}</strong>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted">Order Status:</span>
                                <span className="font-semibold text-emerald-700">
                  {issuedPayment.orderStatus}
                </span>
                            </div>
                            {issuedPayment.receipt && (
                                <>
                                    <div className="flex justify-between">
                                        <span className="text-muted">Receipt Number:</span>
                                        <strong className="font-semibold text-ink">
                                            {issuedPayment.receipt.receiptNumber}
                                        </strong>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted">Cafeteria:</span>
                                        <span className="font-medium text-ink">
                      {issuedPayment.receipt.cafeteriaName}
                    </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted">Total Paid:</span>
                                        <strong className="font-bold text-ink">
                                            {formatPrice(issuedPayment.receipt.totalAmount)}
                                        </strong>
                                    </div>
                                </>
                            )}
                            {issuedPayment.payment && (
                                <div className="flex justify-between">
                                    <span className="text-muted">Payment Method:</span>
                                    <span className="font-medium text-ink">
                    {issuedPayment.payment.paymentMethod}
                  </span>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Link
                                to={paths.employeeReceipts}
                                onClick={() => setIssuedPayment(null)}
                                className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                            >
                                All Receipts
                            </Link>
                            <Button type="button" onClick={() => setIssuedPayment(null)}>
                                Done
                            </Button>
                        </div>
                    </div>
                </Dialog>
            )}
        </>
    );
}