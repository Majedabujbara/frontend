import type { ReactNode } from "react";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

/**
 * Plain table. Every table starts with a "#ID" column showing `rowId`, the
 * record's identifier from the backend, which also serves as the React key.
 * Empty-state handling is left to the caller (it differs for "no data" vs "no matches").
 */
export function DataTable<T>({
  rows,
  columns,
  rowId,
}: {
  rows: readonly T[];
  columns: readonly Column<T>[];
  /** The backend identifier of the record (never an array index). */
  rowId: (row: T) => number;
}) {
  const allColumns: readonly Column<T>[] = [
    { header: "#ID", cell: (row) => rowId(row), className: "w-16 text-muted tabular-nums" },
    ...columns,
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-field text-xs uppercase tracking-wide text-muted">
          <tr>
            {allColumns.map((column) => (
              <th key={column.header} scope="col" className={`px-4 py-3 font-medium ${column.className ?? ""}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={rowId(row)} className="hover:bg-field/60">
              {allColumns.map((column) => (
                <td key={column.header} className={`px-4 py-3 ${column.className ?? ""}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
