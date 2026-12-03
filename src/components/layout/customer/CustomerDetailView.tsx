import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminApi } from "@/api/admin";
import { paths } from "@/app/paths";
import { AsyncView } from "@/components/ui/AsyncView";
import { BackLink } from "@/components/ui/BackLink";
import { Button } from "@/components/ui/Button";
import { DetailList } from "@/components/ui/DetailList";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/lib/useAsync";
import { CustomerDialogs, type CustomerDialogState } from "./CustomerDialogs";

/** The backend stores no customer data beyond the account itself (no orders or history). */
export function CustomerDetailView() {
  const customerId = Number(useParams().customerId);
  const toast = useToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<CustomerDialogState | null>(null);
  const customer = useAsync((signal) => adminApi.customers.get(customerId, signal), [customerId]);

  return (
    <>
      <BackLink to={paths.customers}>All customers</BackLink>
      <AsyncView state={customer} onRetry={customer.reload}>
        {(c) => (
          <>
            <PageHeader
              title={c.fullName}
              actions={
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setDialog({ kind: "edit", customer: c })}>
                    Edit
                  </Button>
                  <Button variant="danger" onClick={() => setDialog({ kind: "delete", customer: c })}>
                    Delete
                  </Button>
                </div>
              }
            />
            <div className="max-w-2xl">
              <DetailList
                items={[
                  { label: "Email", value: c.email },
                  { label: "Phone", value: c.phone },
                  { label: "Customer ID", value: c.personId },
                ]}
              />
            </div>
          </>
        )}
      </AsyncView>
      <CustomerDialogs
        state={dialog}
        onClose={() => setDialog(null)}
        onSaved={(message) => {
          toast.success(message);
          setDialog(null);
          customer.reload();
        }}
        onDeleted={(message) => {
          toast.success(message);
          navigate(paths.customers, { replace: true });
        }}
      />
    </>
  );
}
