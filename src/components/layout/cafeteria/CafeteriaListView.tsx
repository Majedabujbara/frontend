import { useState } from "react";
import { Link } from "react-router-dom";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { paths } from "@/app/paths";
import { useCurrentUser } from "@/auth/AuthContext";
import { permissions } from "@/auth/permissions";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListToolbar } from "@/components/ui/ListToolbar";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";
import { useListQuery } from "@/lib/useListQuery";
import { CafeteriaFormDialog } from "./CafeteriaFormDialog";
import { DeleteCafeteriaDialog } from "./DeleteCafeteriaDialog";

type DialogState = { kind: "create" } | { kind: "edit"; cafeteria: Cafeteria } | { kind: "delete"; cafeteria: Cafeteria };

/**
 * All active cafeterias. Admins and customers get the full list; for an
 * employee the backend returns only their own cafeteria.
 */
export function CafeteriaListView() {
  const user = useCurrentUser();
  const canManage = permissions.manageCafeterias(user.role);
  const toast = useToast();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);

  function done(message: string) {
    toast.success(message);
    setDialog(null);
    cafeterias.reload();
  }

  return (
    <>
      <PageHeader
        title="Cafeterias"
        description={canManage ? "Create and manage campus cafeterias." : "Campus cafeterias and how to reach them."}
        actions={canManage && <Button onClick={() => setDialog({ kind: "create" })}>New cafeteria</Button>}
      />

      <AsyncView state={cafeterias} onRetry={cafeterias.reload}>
        {(rows) => (
          <CafeteriaTable
            rows={rows}
            canManage={canManage}
            onEdit={(cafeteria) => setDialog({ kind: "edit", cafeteria })}
            onDelete={(cafeteria) => setDialog({ kind: "delete", cafeteria })}
          />
        )}
      </AsyncView>

      {dialog?.kind === "create" && (
        <CafeteriaFormDialog onClose={() => setDialog(null)} onSaved={(c) => done(`Created ${c.name}.`)} />
      )}
      {dialog?.kind === "edit" && (
        <CafeteriaFormDialog
          cafeteria={dialog.cafeteria}
          onClose={() => setDialog(null)}
          onSaved={(c) => done(`Saved ${c.name}.`)}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteCafeteriaDialog
          cafeteria={dialog.cafeteria}
          onClose={() => setDialog(null)}
          onDeleted={() => done(`Deleted ${dialog.cafeteria.name}.`)}
        />
      )}
    </>
  );
}

function CafeteriaTable({
  rows,
  canManage,
  onEdit,
  onDelete,
}: {
  rows: Cafeteria[];
  canManage: boolean;
  onEdit: (cafeteria: Cafeteria) => void;
  onDelete: (cafeteria: Cafeteria) => void;
}) {
  const query = useListQuery(rows, { searchFields: (c) => [c.name, c.phone] });

  if (rows.length === 0) {
    return (
      <EmptyState title="No cafeterias yet">
        {canManage ? "Create the first cafeteria to start assigning employees." : "Check back later."}
      </EmptyState>
    );
  }

  const columns: Column<Cafeteria>[] = [
    {
      header: "Name",
      cell: (c) => (
        <Link to={paths.cafeteria(c.cafeteriaId)} className="font-medium text-brand-dark hover:underline">
          {c.name}
        </Link>
      ),
    },
    { header: "Phone", cell: (c) => c.phone },
    { header: "Created", cell: (c) => formatDate(c.createdAt) },
  ];
  if (canManage) {
    columns.push({
      header: "Actions",
      className: "text-right",
      cell: (c) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => onEdit(c)}>
            Edit
          </Button>
          <Button variant="ghost" size="sm" className="text-danger" onClick={() => onDelete(c)}>
            Delete
          </Button>
        </div>
      ),
    });
  }

  return (
    <>
      <ListToolbar search={query.search} onSearch={query.setSearch} placeholder="Search by name or phone" />
      {query.total === 0 ? (
        <EmptyState title="No matching cafeterias">
          <Button variant="secondary" size="sm" onClick={query.clear}>
            Clear search
          </Button>
        </EmptyState>
      ) : (
        <>
          <DataTable rows={query.rows} columns={columns} rowKey={(c) => c.cafeteriaId} />
          <Pagination page={query.page} pageCount={query.pageCount} total={query.total} onPage={query.setPage} />
        </>
      )}
    </>
  );
}
