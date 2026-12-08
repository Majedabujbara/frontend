import { useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCrudActionButtonClass } from "@/components/ui/DataTable";
import type { Column, RowAction } from "@/components/layout/resource";

export interface ResourceTableEmpty {
    title: string;
    hint?: string;
}

export interface ResourceTableProps<T extends object> {
    rows: T[];
    rowId: (row: T) => string | number;
    columns: Column<T>[];
    rowActions?: RowAction<T>[];
    searchFields?: (row: T) => Array<string | number | boolean | null | undefined>;
    searchPlaceholder?: string;
    empty: ResourceTableEmpty;
    /** Shown when the list has rows but none match the search. Defaults to a generic message. */
    noMatch?: ResourceTableEmpty;
}

export function ResourceTable<T extends object>({
                                                    rows,
                                                    rowId,
                                                    columns,
                                                    rowActions,
                                                    searchFields,
                                                    searchPlaceholder = "Search…",
                                                    empty,
                                                    noMatch,
                                                }: ResourceTableProps<T>) {
    const [query, setQuery] = useState("");
    const trimmed = query.trim().toLowerCase();

    const filtered =
        trimmed && searchFields
            ? rows.filter((row) =>
                searchFields(row).some((v: unknown) => String(v ?? "").toLowerCase().includes(trimmed)),
            )
            : rows;

    return (
        <div className="flex flex-col gap-4">
            {searchFields && (
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full max-w-sm rounded-xl border border-(--line) bg-white px-3.5 py-2 text-sm text-ink transition-colors focus:outline-2 focus:outline-offset-1 focus:outline-sky-500"
                />
            )}

            {filtered.length === 0 ? (
                rows.length > 0 && trimmed ? (
                    <EmptyState title={noMatch?.title ?? `No results match "${query.trim()}"`}>
                        {noMatch?.hint ?? "Try a different search."}
                    </EmptyState>
                ) : (
                    <EmptyState title={empty.title}>{empty.hint}</EmptyState>
                )
            ) : (
                <div className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-xs">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                            <tr className="border-b border-(--line) bg-field text-xs font-semibold tracking-wider text-muted uppercase">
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
                            <tbody>
                            {filtered.map((row, rowIdx) => (
                                <tr
                                    key={rowId(row)}
                                    className={`transition-colors hover:bg-field/60 ${
                                        rowIdx > 0 ? "border-t border-(--line)" : ""
                                    }`}
                                >
                                    {columns.map((col, idx) => (
                                        <td key={idx} className={`px-4 py-3 text-ink ${col.className ?? ""}`}>
                                            {col.cell(row)}
                                        </td>
                                    ))}
                                    {rowActions && rowActions.length > 0 && (
                                        <td className="px-4 py-3 text-center">
                                            <div className="inline-flex items-center justify-center gap-2">
                                                {rowActions.map((act, idx) => (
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
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {searchFields && (
                <p className="text-xs text-muted">
                    {filtered.length} {filtered.length === 1 ? "result" : "results"}
                </p>
            )}
        </div>
    );
}