import { cafeteriasApi, type CafeteriaEmployee } from "@/api/cafeterias";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

const columns: Column<CafeteriaEmployee>[] = [
  { header: "Name", cell: (e) => e.fullName, className: "font-medium" },
  { header: "Email", cell: (e) => e.email },
  { header: "Phone", cell: (e) => e.phone },
];

export function MyCafeteriaPage() {
  const { cafeteriaId } = useCurrentUser();

  if (cafeteriaId == null) {
    return (
      <>
        <PageHeader title="My cafeteria" />
        <Alert tone="info">You are not assigned to a cafeteria yet. Contact an administrator.</Alert>
      </>
    );
  }

  return <AssignedCafeteria cafeteriaId={cafeteriaId} />;
}

function AssignedCafeteria({ cafeteriaId }: { cafeteriaId: number }) {
  const cafeteria = useAsync((signal) => cafeteriasApi.get(cafeteriaId, signal), [cafeteriaId]);

  return (
    <AsyncView state={cafeteria} onRetry={cafeteria.reload}>
      {(detail) => (
        <>
          <PageHeader title={detail.name} description={`Phone: ${detail.phone}`} />
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Staff</h2>
          <DataTable rows={detail.employees} columns={columns} rowKey={(e) => e.id} />
        </>
      )}
    </AsyncView>
  );
}
