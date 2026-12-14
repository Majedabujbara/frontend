import { useState } from "react";
import { receiptsApi, type Receipt } from "@/api/orders";
import { ReceiptDetailsDialog } from "@/components/orders/OrderParts";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDateTime, formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

/** CUSTOMER: receipts for the signed-in customer's paid orders. */
export function MyReceiptsPage() {
  const state = useAsync((signal) => receiptsApi.my(signal), []);
  const [viewing, setViewing] = useState<Receipt | null>(null);

  const columns: TableColumn<Receipt>[] = [
    { header: "Receipt", cell: (r) => <span className="font-medium">{r.receiptNumber}</span> },
    { header: "Order", cell: (r) => `#${r.orderId}` },
    { header: "Cafeteria", cell: (r) => r.cafeteriaName },
    { header: "Total", cell: (r) => formatPrice(r.totalAmount) },
    { header: "Paid at", cell: (r) => formatDateTime(r.paymentDateTime) },
  ];

  return (
    <>
      <PageHeader title="My receipts" description="A receipt is issued when the cafeteria confirms your payment." />

      <AsyncView state={state} onRetry={state.reload}>
        {(receipts) => (
          <DataTable
            rows={receipts}
            columns={columns}
            rowId={(r) => r.receiptId}
            rowActions={[{ label: "View", onClick: setViewing }]}
            empty={<EmptyState title="No receipts yet">Receipts appear here after you pay for an order.</EmptyState>}
          />
        )}
      </AsyncView>

      {viewing && <ReceiptDetailsDialog receipt={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
