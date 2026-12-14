import type { ReactNode } from "react";
import type { Order, OrderStatus, Receipt, ReceiptItem } from "@/api/orders";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { DetailList } from "@/components/ui/DetailList";
import { Dialog } from "@/components/ui/Dialog";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatPrice } from "@/lib/format";
import { useMutation } from "@/lib/useMutation";

const statusStyles: Record<OrderStatus, string> = {
  PENDING: "border-amber-300 bg-amber-50 text-amber-800",
  ACCEPTED: "border-sky-300 bg-sky-50 text-sky-800",
  COMPLETED: "border-emerald-300 bg-emerald-50 text-emerald-700",
  CANCELLED: "border-rose-300 bg-rose-100 text-rose-800",
};

const statusLabels: Record<OrderStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${statusStyles[status]}`}>
      {statusLabels[status]}
    </span>
  );
}

export function orderStatusLabel(status: OrderStatus): string {
  return statusLabels[status];
}

/** Item lines with quantity, unit price, subtotal and the total underneath. */
export function ItemLinesTable({ items, total }: { items: ReceiptItem[]; total: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-field text-xs font-semibold tracking-wider text-muted uppercase">
            <th className="px-3 py-2">Item</th>
            <th className="px-3 py-2 text-right">Qty</th>
            <th className="px-3 py-2 text-right">Unit price</th>
            <th className="px-3 py-2 text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item, index) => (
            <tr key={`${item.itemName}-${index}`}>
              <td className="px-3 py-2">{item.itemName}</td>
              <td className="px-3 py-2 text-right">{item.quantity}</td>
              <td className="px-3 py-2 text-right">{formatPrice(item.unitPrice)}</td>
              <td className="px-3 py-2 text-right">{formatPrice(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line bg-field font-semibold">
            <td className="px-3 py-2" colSpan={3}>
              Total
            </td>
            <td className="px-3 py-2 text-right">{formatPrice(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function OrderDetailsDialog({
  order,
  onClose,
  footer,
}: {
  order: Order;
  onClose: () => void;
  footer?: ReactNode;
}) {
  return (
    <Dialog
      title={`Order #${order.orderId}`}
      onClose={onClose}
      footer={
        footer ?? (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <DetailList
          items={[
            { label: "Cafeteria", value: order.cafeteriaName },
            { label: "Status", value: <OrderStatusBadge status={order.status} /> },
            { label: "Placed", value: formatDateTime(order.createdAt) },
          ]}
        />
        <ItemLinesTable items={order.items} total={order.totalAmount} />
      </div>
    </Dialog>
  );
}

/**
 * Confirmation for a non-destructive order action (accept, confirm payment).
 * Stays open and shows the backend error (e.g. 409) if the action fails.
 */
export function ActionDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}) {
  const action = useMutation(onConfirm);

  return (
    <Dialog
      title={title}
      onClose={onClose}
      dismissible={!action.pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={action.pending}>
            Back
          </Button>
          <Button onClick={() => action.run().catch(() => undefined)} disabled={action.pending}>
            {action.pending ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        {action.error != null && <Alert>{errorMessage(action.error)}</Alert>}
        {children}
      </div>
    </Dialog>
  );
}

/** Every field Task 04 requires on a receipt. */
export function ReceiptDetailsDialog({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  return (
    <Dialog
      title={`Receipt ${receipt.receiptNumber}`}
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <DetailList
          items={[
            { label: "Receipt number", value: receipt.receiptNumber },
            { label: "Order", value: `#${receipt.orderId}` },
            { label: "Cafeteria", value: receipt.cafeteriaName },
            { label: "Payment method", value: receipt.paymentMethod === "CASH" ? "Cash" : receipt.paymentMethod },
            { label: "Paid at", value: formatDateTime(receipt.paymentDateTime) },
          ]}
        />
        <ItemLinesTable items={receipt.items} total={receipt.totalAmount} />
      </div>
    </Dialog>
  );
}
