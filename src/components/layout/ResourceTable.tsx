import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterSelect, ListToolbar } from "@/components/ui/ListToolbar";
import { Pagination } from "@/components/ui/Pagination";
import { useListQuery } from "@/lib/useListQuery";
import type { FilterConfig, RowAction } from "./resource";

export interface ResourceTableProps<T> {
  rows: readonly T[];
  columns: readonly Column<T>[];
  /** The backend identifier of the record; shown as the "#ID" column. */
  rowId: (row: T) => number;
  /** Fields matched by the search box. */
  searchFields: (row: T) => readonly (string | null | undefined)[];
  searchPlaceholder: string;
  filters?: readonly FilterConfig<T>[];
  rowActions?: readonly RowAction<T>[];
  /** Shown when the backend returned no records at all. */
  empty: { title: string; hint?: string };
  pageSize?: number;
}

/** Search, filters, table, row actions and pagination over a fully loaded list. */
export function ResourceTable<T>({
  rows,
  columns,
  rowId,
  searchFields,
  searchPlaceholder,
  filters = [],
  rowActions = [],
  empty,
  pageSize,
}: ResourceTableProps<T>) {
  const query = useListQuery(rows, {
    searchFields,
    filters: Object.fromEntries(filters.map((f) => [f.name, f.matches])),
    pageSize,
  });

  if (rows.length === 0) return <EmptyState title={empty.title}>{empty.hint}</EmptyState>;

  const allColumns: readonly Column<T>[] =
    rowActions.length === 0
      ? columns
      : [
          ...columns,
          {
            header: "Actions",
            className: "text-right",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                {rowActions.map((action) => (
                  <Button
                    key={action.label}
                    variant="ghost"
                    size="sm"
                    className={action.tone === "danger" ? "text-danger" : ""}
                    onClick={() => action.onClick(row)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            ),
          },
        ];

  return (
    <>
      <ListToolbar search={query.search} onSearch={query.setSearch} placeholder={searchPlaceholder}>
        {filters.map((filter) => (
          <FilterSelect
            key={filter.name}
            label={filter.label}
            value={query.filterValue(filter.name)}
            onChange={(value) => query.setFilter(filter.name, value)}
          >
            <option value="">{filter.allLabel}</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </FilterSelect>
        ))}
      </ListToolbar>

      {query.total === 0 ? (
        <EmptyState title="No matching results">
          <Button variant="secondary" size="sm" onClick={query.clear}>
            Clear search and filters
          </Button>
        </EmptyState>
      ) : (
        <>
          <DataTable rows={query.rows} columns={allColumns} rowId={rowId} />
          <Pagination page={query.page} pageCount={query.pageCount} total={query.total} onPage={query.setPage} />
        </>
      )}
    </>
  );
}
