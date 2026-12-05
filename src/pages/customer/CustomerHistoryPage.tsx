import { historyStore, type CustomerHistoryEntry } from "@/app/history";
import { useCurrentUser } from "@/auth/AuthContext";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/format";

export function CustomerHistoryPage() {
    const user = useCurrentUser();
    const entries = historyStore.getCustomerEntries(user.email);

    const columns: Column<CustomerHistoryEntry>[] = [
        {
            header: "Date",
            cell: (r) => formatDate(r.timestamp),
        },
        {
            header: "Type",
            cell: (r) => r.actionType,
            className: "font-medium",
        },
        {
            header: "Cafeteria",
            cell: (r) => r.cafeteriaName ?? "—",
        },
        {
            header: "Status",
            cell: (r) => r.orderStatus ?? "—",
        },
        {
            header: "Details",
            cell: (r) => r.details,
        },
    ];

    return (
        <>
            <PageHeader
                title="History"
                description="Your recent account activity, menu views, and profile updates."
            />

            <DataTable
                rows={entries}
                columns={columns}
                rowId={(r) => r.id}
                empty={
                    <EmptyState title="No activity yet">
                        Your menu views and profile updates will appear here.
                    </EmptyState>
                }
            />
        </>
    );
}