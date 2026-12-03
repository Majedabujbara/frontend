import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Search, filter and pagination for lists the backend returns in full
 * (no backend endpoint accepts paging or search parameters).
 * State lives in the URL (?q=&page=&<filter>=) so views are linkable and
 * survive navigating to a detail page and back.
 */
export interface ListQueryOptions<T> {
  /** Text fields matched (case-insensitively) against the search box. */
  searchFields: (row: T) => readonly (string | null | undefined)[];
  /** Named filters: URL param -> predicate on the selected value. */
  filters?: Record<string, (row: T, value: string) => boolean>;
  pageSize?: number;
}

export interface ListQuery<T> {
  search: string;
  setSearch(value: string): void;
  filterValue(name: string): string;
  setFilter(name: string, value: string): void;
  page: number;
  pageCount: number;
  setPage(page: number): void;
  /** Rows on the current page. */
  rows: T[];
  /** Matching rows across all pages. */
  total: number;
  isFiltered: boolean;
  clear(): void;
}

export function useListQuery<T>(source: readonly T[], options: ListQueryOptions<T>): ListQuery<T> {
  const { searchFields, filters = {}, pageSize = 10 } = options;
  const [params, setParams] = useSearchParams();

  const search = params.get("q") ?? "";
  const filterNames = Object.keys(filters);
  const activeFilters = filterNames
    .map((name) => [name, params.get(name) ?? ""] as const)
    .filter(([, value]) => value !== "");

  const matched = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return source.filter((row) => {
      if (needle && !searchFields(row).some((field) => field?.toLowerCase().includes(needle))) return false;
      return activeFilters.every(([name, value]) => filters[name]?.(row, value) ?? true);
    });
    // Recompute when data or the URL query changes; option callbacks are static per view.
  }, [source, params]);

  const pageCount = Math.max(1, Math.ceil(matched.length / pageSize));
  const requestedPage = Number(params.get("page") ?? "1");
  const page = Number.isInteger(requestedPage) ? Math.min(Math.max(requestedPage, 1), pageCount) : 1;

  function update(changes: Record<string, string>, resetPage = true) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        if (resetPage) next.delete("page");
        return next;
      },
      { replace: true },
    );
  }

  return {
    search,
    setSearch: (value) => update({ q: value }),
    filterValue: (name) => params.get(name) ?? "",
    setFilter: (name, value) => update({ [name]: value }),
    page,
    pageCount,
    setPage: (next) => update({ page: next > 1 ? String(next) : "" }, false),
    rows: matched.slice((page - 1) * pageSize, page * pageSize),
    total: matched.length,
    isFiltered: search !== "" || activeFilters.length > 0,
    clear: () => update(Object.fromEntries(["q", ...filterNames].map((key) => [key, ""]))),
  };
}
