import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { AsyncView } from "@/components/ui/AsyncView";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

const columns: Column<Cafeteria>[] = [
  { header: "Name", cell: (c) => c.name, className: "font-medium" },
  { header: "Phone", cell: (c) => c.phone },
  { header: "Created", cell: (c) => formatDate(c.createdAt) },
];

// Next: create/update/delete via cafeteriasApi.create / update / remove (remove also soft-deletes its employees).
export function CafeteriasPage() {
  const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);

  return (
    <>
      <PageHeader title="Cafeterias" description="Campus cafeterias and their contact details." />
      <AsyncView state={cafeterias} onRetry={cafeterias.reload}>
        {(rows) => (
          <DataTable rows={rows} columns={columns} rowKey={(c) => c.cafeteriaId} emptyMessage="No cafeterias yet." />
        )}
      </AsyncView>
    </>
  );
}
