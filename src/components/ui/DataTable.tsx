import type { ReactNode } from "react";

export interface TableColumn<T> {
    header: string;
    cell: (row: T) => ReactNode;
    className?: string;
    headerClassName?: string;
}

export interface TableRowAction<T> {
    label: string;
    onClick: (row: T) => void;
    tone?: "default" | "danger";
    hidden?: (row: T) => boolean;
}

export type Column<T> = TableColumn<T>;

export function getCrudActionButtonClass(label: string, tone?: TableRowAction<unknown>["tone"]): string {
    const normalized = label.trim().toLowerCase();
    if (normalized.includes("delete") || normalized.includes("remove") || tone === "danger") {
        return "inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-300 bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-200";
    }
    if (normalized.includes("edit") || normalized.includes("update")) {
        return "inline-flex cursor-pointer items-center justify-center rounded-lg border border-(--border) bg-(--surface-subtle) px-3 py-1 text-xs font-semibold text-(--primary-hover) transition-colors hover:bg-(--border)";
    }
    if (normalized.includes("history")) {
        return "inline-flex cursor-pointer items-center justify-center rounded-lg border border-sky-300 bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-200";
    }
    return "inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200";
}

export function DataTable<T>({
                                 rows,
                                 columns,
                                 rowId,
                                 rowActions,
                                 empty,
                             }: {
    rows: T[];
    columns: TableColumn<T>[];
    rowId: (row: T) => string | number;
    rowActions?: TableRowAction<T>[];
    empty?: ReactNode;
}) {
    if (rows.length === 0 && empty) {
        return <>{empty}</>;
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                    <thead>
                    <tr className="border-b border-line bg-field text-xs font-semibold tracking-wider text-muted uppercase">
                        {columns.map((col, idx) => (
                            <th key={idx} className={`px-4 py-3 ${col.headerClassName ?? ""}`}>
                                {col.header}
                            </th>
                        ))}
                        {rowActions && rowActions.length > 0 && (
                            <th className="px-4 py-3 text-center">ACTIONS</th>
                        )}
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                    {rows.map((row) => {
                        const visibleActions = rowActions?.filter((act) => (act.hidden ? !act.hidden(row) : true)) ?? [];
                        return (
                            <tr key={rowId(row)} className="transition-colors hover:bg-field/60">
                                {columns.map((col, idx) => (
                                    <td key={idx} className={`px-4 py-3 text-ink ${col.className ?? ""}`}>
                                        {col.cell(row)}
                                    </td>
                                ))}
                                {rowActions && rowActions.length > 0 && (
                                    <td className="px-4 py-3 text-center">
                                        <div className="inline-flex items-center justify-center gap-2">
                                            {visibleActions.map((act, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => act.onClick(row)}
                                                    className={getCrudActionButtonClass(act.label, act.tone)}
                                                >
                                                    {act.label}
                                                </button>
                                            ))}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}