import { Button } from "./Button";

export function Pagination({
                             page,
                             pageCount,
                             total,
                             onPage,
                           }: {
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
      <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-muted">
      <span>
        {total} {total === 1 ? "result" : "results"}
      </span>
        {pageCount > 1 && (
            <div className="flex items-center gap-3">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
                Previous
              </Button>
              <span>
            Page {page} of {pageCount}
          </span>
              <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
                Next
              </Button>
            </div>
        )}
      </nav>
  );
}