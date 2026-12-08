import { useState } from "react";
import { historyStore } from "@/app/history";
import { usersApi, type User } from "@/api/users";
import { useCurrentUser } from "@/auth/AuthContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ResourcePage } from "@/components/layout/ResourcePage";
import type { Column } from "@/components/layout/resource";
import { useAsync } from "@/lib/useAsync";

export function CustomerPage() {
    const user = useCurrentUser();
    const toast = useToast();
    const [viewing, setViewing] = useState<User | null>(null);
    const [deleting, setDeleting] = useState<User | null>(null);

    const list = useAsync<User[]>(async (signal) => {
        const allUsers = await usersApi.list(signal);
        return allUsers.filter((u) => u.roleName === "CUSTOMER");
    }, []);

    function doneDelete(message: string) {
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
                    { label: "View", onClick: (c: User) => setViewing(c) },
                    { label: "Delete", tone: "danger", onClick: (c: User) => setDeleting(c) },
                ],
            }}
        >
            {viewing && (
                <Dialog
                    title="Customer details"
                    onClose={() => setViewing(null)}
                    footer={
                        <Button type="button" variant="secondary" onClick={() => setViewing(null)}>
                            Close
                        </Button>
                    }
                >
                    <dl className="space-y-3 text-sm">
                        <div className="flex justify-between gap-4 border-b border-(--line) pb-2">
                            <dt className="text-muted">ID</dt>
                            <dd className="font-medium text-ink">#{viewing.personId}</dd>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-(--line) pb-2">
                            <dt className="text-muted">Full name</dt>
                            <dd className="font-medium text-ink">{viewing.fullName}</dd>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-(--line) pb-2">
                            <dt className="text-muted">Email</dt>
                            <dd className="font-medium text-ink">{viewing.email}</dd>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-(--line) pb-2">
                            <dt className="text-muted">Phone</dt>
                            <dd className="font-medium text-ink">{viewing.phone}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                            <dt className="text-muted">Role</dt>
                            <dd className="font-medium text-ink">{viewing.roleName}</dd>
                        </div>
                    </dl>
                </Dialog>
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
                        doneDelete(`Deleted ${deleting.fullName}.`);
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