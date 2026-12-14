import { useState } from "react";
import { employeeOrdersApi, type Order, type OrderStatus } from "@/api/orders";
import { useCurrentUser } from "@/auth/AuthContext";
import { ActionDialog, OrderDetailsDialog, OrderStatusBadge } from "@/components/orders/OrderParts";
import { AsyncView } from "@/components/ui/AsyncView";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime, formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

type Filter = OrderStatus | "ALL";

const filters: { value: Filter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

type PendingAction = { kind: "accept" | "cancel" | "pay"; order: Order };

/** EMPLOYEE: orders placed at the employee's own cafeteria. */
export function EmployeeOrdersPage() {
  const user = useCurrentUser();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [viewing, setViewing] = useState<Order | null>(null);
  const [action, setAction] = useState<PendingAction | null>(null);

  const state = useAsync(
    (signal) => employeeOrdersApi.list(filter === "ALL" ? undefined : filter, signal),
    [filter],
  );

  function finish(message: string) {
    toast.success(message);
    setAction(null);
    state.reload();
  }

  const columns: TableColumn<Order>[] = [
    { header: "Order", cell: (o) => <span className="font-medium">#{o.orderId}</span> },
    {
      header: "Items",
      cell: (o) => (
        <span className="text-sm">
          {o.items.map((i) => `${i.quantity} × ${i.itemName}`).join(", ")}
        </span>
      ),
    },
    { header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
    { header: "Total", cell: (o) => formatPrice(o.totalAmount) },
    { header: "Placed", cell: (o) => formatDateTime(o.createdAt) },
  ];

  if (user.cafeteriaId == null) {
    return (
      <>
        <PageHeader title="Orders" />
        <EmptyState title="No cafeteria assigned">
          Ask an administrator to assign you to a cafeteria to see its orders.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Orders"
        description="Accept new orders, then confirm the cash payment when the customer collects them."
        actions={
          <button
            type="button"
            onClick={state.reload}
            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
          >
            Refresh
          </button>
        }
      />

      <div role="tablist" aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === f.value
                ? "border-slate-400 bg-slate-800 text-white"
                : "border-(--line) bg-white text-ink hover:bg-field"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <AsyncView state={state} onRetry={state.reload}>
        {(orders) => (
          <DataTable
            rows={orders}
            columns={columns}
            rowId={(o) => o.orderId}
            rowActions={[
              { label: "View", onClick: setViewing },
              {
                label: "Accept",
                onClick: (order) => setAction({ kind: "accept", order }),
                hidden: (o) => o.status !== "PENDING",
              },
              {
                label: "Confirm payment",
                onClick: (order) => setAction({ kind: "pay", order }),
                hidden: (o) => o.status !== "ACCEPTED",
              },
              {
                label: "Cancel",
                tone: "danger",
                onClick: (order) => setAction({ kind: "cancel", order }),
                hidden: (o) => o.status !== "PENDING",
              },
            ]}
            empty={
              <EmptyState title="No orders">
                {filter === "ALL"
                  ? "No orders have been placed at your cafeteria yet."
                  : `There are no ${filters.find((f) => f.value === filter)?.label.toLowerCase()} orders.`}
              </EmptyState>
            }
          />
        )}
      </AsyncView>

      {viewing && <OrderDetailsDialog order={viewing} onClose={() => setViewing(null)} />}

      {action?.kind === "accept" && (
        <ActionDialog
          title={`Accept order #${action.order.orderId}?`}
          confirmLabel="Accept order"
          onClose={() => setAction(null)}
          onConfirm={async () => {
            await employeeOrdersApi.accept(action.order.orderId);
            finish(`Order #${action.order.orderId} was accepted.`);
          }}
        >
          <p>The customer will see that the order is being prepared.</p>
        </ActionDialog>
      )}

      {action?.kind === "pay" && (
        <ActionDialog
          title={`Confirm payment for order #${action.order.orderId}?`}
          confirmLabel="Confirm cash payment"
          onClose={() => setAction(null)}
          onConfirm={async () => {
            const result = await employeeOrdersApi.confirmPayment(action.order.orderId);
            finish(
              `Payment confirmed. Receipt ${result.receipt.receiptNumber} was issued for order #${result.orderId}.`,
            );
          }}
        >
          <p>
            Confirm that the customer paid <strong>{formatPrice(action.order.totalAmount)}</strong> in cash. The order
            will be completed and a receipt issued. This cannot be undone.
          </p>
        </ActionDialog>
      )}

      {action?.kind === "cancel" && (
        <ConfirmDialog
          title={`Cancel order #${action.order.orderId}?`}
          confirmLabel="Cancel order"
          onClose={() => setAction(null)}
          onConfirm={async () => {
            await employeeOrdersApi.cancel(action.order.orderId);
            finish(`Order #${action.order.orderId} was cancelled.`);
          }}
        >
          <p>The order will be cancelled and its items returned to stock. This cannot be undone.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
