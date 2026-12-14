import { useState } from "react";
import { Link } from "react-router-dom";
import { paths } from "@/app/paths";
import { ordersApi, receiptsApi, type Order, type Receipt } from "@/api/orders";
import { OrderDetailsDialog, OrderStatusBadge, ReceiptDetailsDialog } from "@/components/orders/OrderParts";
import { AsyncView } from "@/components/ui/AsyncView";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

/** CUSTOMER: the signed-in customer's own orders. */
export function MyOrdersPage() {
  const toast = useToast();
  const state = useAsync((signal) => ordersApi.my(signal), []);
  const [viewing, setViewing] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  /** A completed order's receipt, from the customer's own receipts. */
  async function openReceipt(order: Order) {
    try {
      const receipts = await receiptsApi.my();
      const found = receipts.find((r) => r.orderId === order.orderId);
      if (found) setReceipt(found);
      else toast.error(`No receipt was found for order #${order.orderId}.`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const columns: TableColumn<Order>[] = [
    { header: "Order", cell: (o) => <span className="font-medium">#{o.orderId}</span> },
    { header: "Cafeteria", cell: (o) => o.cafeteriaName },
    { header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
    { header: "Total", cell: (o) => formatPrice(o.totalAmount) },
    { header: "Placed", cell: (o) => formatDateTime(o.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="My orders"
        description="Orders you placed. You can cancel an order while it is still pending."
        actions={
          <Link
            to={paths.myReceipts}
            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
          >
            My receipts
          </Link>
        }
      />

      <AsyncView state={state} onRetry={state.reload}>
        {(orders) => (
          <DataTable
            rows={orders}
            columns={columns}
            rowId={(o) => o.orderId}
            rowActions={[
              { label: "View", onClick: setViewing },
              {
                label: "Receipt",
                onClick: (o) => void openReceipt(o),
                hidden: (o) => o.status !== "COMPLETED",
              },
              {
                label: "Cancel",
                tone: "danger",
                onClick: setCancelling,
                hidden: (o) => o.status !== "PENDING",
              },
            ]}
            empty={
              <EmptyState title="No orders yet">
                Open a cafeteria's menu from <Link to={paths.cafeterias} className="underline">Cafeterias</Link> to
                place your first order.
              </EmptyState>
            }
          />
        )}
      </AsyncView>

      {viewing && <OrderDetailsDialog order={viewing} onClose={() => setViewing(null)} />}
      {receipt && <ReceiptDetailsDialog receipt={receipt} onClose={() => setReceipt(null)} />}

      {cancelling && (
        <ConfirmDialog
          title={`Cancel order #${cancelling.orderId}?`}
          confirmLabel="Cancel order"
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            await ordersApi.cancel(cancelling.orderId);
            toast.success(`Order #${cancelling.orderId} was cancelled.`);
            setCancelling(null);
            state.reload();
          }}
        >
          <p>
            The order from <strong>{cancelling.cafeteriaName}</strong> (total{" "}
            {formatPrice(cancelling.totalAmount)}) will be cancelled. This cannot be undone.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
