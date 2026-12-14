import { useState } from "react";
import { receiptsApi, type Receipt } from "@/api/orders";
import { useCurrentUser } from "@/auth/AuthContext";
import { ReceiptDetailsDialog } from "@/components/orders/OrderParts";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDateTime, formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

/** EMPLOYEE: receipts issued at the employee's own cafeteria. */
export function EmployeeReceiptsPage() {
  const user = useCurrentUser();
  const state = useAsync((signal) => receiptsApi.cafeteria(signal), [user.cafeteriaId]);
  const [viewing, setViewing] = useState<Receipt | null>(null);

  const columns: TableColumn<Receipt>[] = [
    { header: "Receipt", cell: (r) => <span className="font-medium">{r.receiptNumber}</span> },
    { header: "Order", cell: (r) => `#${r.orderId}` },
    { header: "Total", cell: (r) => formatPrice(r.totalAmount) },
    { header: "Payment", cell: (r) => (r.paymentMethod === "CASH" ? "Cash" : r.paymentMethod) },
    { header: "Paid at", cell: (r) => formatDateTime(r.paymentDateTime) },
  ];

  if (user.cafeteriaId == null) {
    return (
      <>
        <PageHeader title="Receipts" />
        <EmptyState title="No cafeteria assigned">
          Ask an administrator to assign you to a cafeteria to see its receipts.
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Receipts" description="Receipts issued when your cafeteria confirmed a payment." />

      <AsyncView state={state} onRetry={state.reload}>
        {(receipts) => (
          <DataTable
            rows={receipts}
            columns={columns}
            rowId={(r) => r.receiptId}
            rowActions={[{ label: "View", onClick: setViewing }]}
            empty={<EmptyState title="No receipts yet">Receipts appear here after you confirm a payment.</EmptyState>}
          />
        )}
      </AsyncView>

      {viewing && <ReceiptDetailsDialog receipt={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
