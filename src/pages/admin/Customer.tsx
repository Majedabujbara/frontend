import { useState } from "react";
import { historyStore } from "@/app/history";
import { usersApi, type User } from "@/api/users";
import { useCurrentUser } from "@/auth/AuthContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ResourceDetailsDialog } from "@/components/layout/ResourceDetailsDialog";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column } from "@/components/layout/resource";
import { parseRouteId } from "@/lib/parseRouteId";
import { useAsync } from "@/lib/useAsync";
import { useViewParam } from "@/lib/useViewParam";

export function CustomerPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const view = useViewParam();
    const [deleting, setDeleting] = useState<User | null>(null);

    const list = useAsync<User[]>(async (signal) => {
        const allUsers = await usersApi.list(signal);
        return allUsers.filter((u) => u.roleName === "CUSTOMER");
    }, []);

    const focused = useAsync<User>(
        async (signal) => {
            if (!view.viewId) {
                throw new Error("No customer selected.");
            }
            return usersApi.get(parseRouteId(view.viewId), signal);
        },
        [view.viewId],
    );

    function done(message: string) {
        toast.success(message);
        setDeleting(null);
        list.reload();
    }

    const columns: Column<User>[] = [
        { header: "Name", cell: (c: User) => c.fullName, className: "font-medium" },
        { header: "Email", cell: (c: User) => c.email },
        { header: "Phone", cell: (c: User) => c.phone },
    ];

    return (
        <ResourcePage
            title="Customers"
            description="Registered customer accounts."
            list={list}
            onRetry={list.reload}
            table={{
                columns,
                rowId: (c: User) => c.personId,
                searchFields: (c: User) => [c.fullName, c.email, c.phone],
                searchPlaceholder: "Search by name, email or phone",
                empty: { title: "No customers yet", hint: "Customer accounts will appear once registered." },
                rowActions: [
                    { label: "View", onClick: (c: User) => view.open(c.personId) },
                    { label: "Delete", tone: "danger", onClick: (c: User) => setDeleting(c) },
                ],
            }}
        >
            {view.viewId && (
                <ResourceDetailsDialog
                    title="Customer"
                    record={focused}
                    recordId={(c: User) => c.personId}
                    onRetry={focused.reload}
                    onClose={view.close}
                    items={(c: User) => [
                        { label: "#ID", value: c.personId },
                        { label: "Name", value: c.fullName },
                        { label: "Email", value: c.email },
                        { label: "Phone", value: c.phone },
                    ]}
                    actions={(c: User) => [
                        {
                            label: "Delete",
                            tone: "danger",
                            onClick: () => {
                                view.close();
                                setDeleting(c);
                            },
                        },
                    ]}
                />
            )}

            {deleting && (
                <ConfirmDialog
                    title="Delete customer"
                    confirmLabel="Delete customer"
                    onClose={() => setDeleting(null)}
                    onConfirm={async () => {
                        await usersApi.remove(deleting.personId);
                        if (user.role === "ADMIN") {
                            historyStore.markAdminTargetUnavailable(deleting.fullName, "CUSTOMER");
                            historyStore.recordAdminAction({
                                actorName: user.fullName,
                                actorEmail: user.email,
                                action: "DELETE",
                                entity: "CUSTOMER",
                                targetLabel: deleting.fullName,
                                status: "NOT_AVAILABLE",
                                details: `Deleted customer "${deleting.fullName}" (#${deleting.personId}).`,
                            });
                        }
                        done(`Deleted ${deleting.fullName}.`);
                    }}
                >
                    <p>
                        Delete <strong>{deleting.fullName}</strong>? Their account will be removed.
                    </p>
                </ConfirmDialog>
            )}
        </ResourcePage>
    );
}