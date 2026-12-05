import { Button } from "@/components/ui/Button";
import { AsyncView } from "@/components/ui/AsyncView";
import type { AsyncState } from "@/lib/useAsync";

export interface DetailItem {
  label: string;
  value: string | number;
}

export interface DetailAction {
  label: string;
  onClick: () => void;
  tone?: "default" | "danger";
}

export function ResourceDetailsDialog<T>({
                                           title,
                                           record,
                                           onRetry,
                                           onClose,
                                           items,
                                           actions,
                                         }: {
  title: string;
  record: AsyncState<T>;
  recordId?: (row: T) => string | number;
  onRetry: () => void;
  onClose: () => void;
  items: (row: T) => DetailItem[];
  actions?: (row: T) => DetailAction[];
}) {
  return (
      <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
      >
        <div className="w-full max-w-lg rounded-2xl border border-(--line) bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4 border-b border-(--line) pb-4">
            <h2 className="text-lg font-semibold text-ink">{title}</h2>
            <button
                type="button"
                onClick={onClose}
                aria-label="Close details"
                className="cursor-pointer rounded-lg px-2 py-1 text-base font-medium text-muted transition-colors hover:bg-field hover:text-ink"
            >
              ✕
            </button>
          </div>

          <div className="mt-4">
            <AsyncView state={record} onRetry={onRetry}>
              {(row) => (
                  <>
                    <dl className="overflow-hidden rounded-xl border border-(--line) bg-white text-sm">
                      {items(row).map((item, idx) => (
                          <div
                              key={idx}
                              className={`grid grid-cols-3 gap-4 px-4 py-3 ${idx > 0 ? "border-t border-(--line)" : ""}`}
                          >
                            <dt className="font-medium text-muted">{item.label}</dt>
                            <dd className="col-span-2 font-medium text-ink">{item.value}</dd>
                          </div>
                      ))}
                    </dl>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-(--line) pt-4">
                      <Button type="button" variant="secondary" onClick={onClose}>
                        Rollback
                      </Button>

                      {actions && (
                          <div className="flex flex-wrap items-center gap-2">
                            {actions(row).map((act, idx) => (
                                <Button
                                    key={idx}
                                    type="button"
                                    variant={act.tone === "danger" ? "primary" : "secondary"}
                                    onClick={act.onClick}
                                    className={
                                      act.tone === "danger"
                                          ? "border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200"
                                          : "border-orange-300 bg-orange-100 text-orange-800 hover:bg-orange-200"
                                    }
                                >
                                  {act.label}
                                </Button>
                            ))}
                          </div>
                      )}
                    </div>
                  </>
              )}
            </AsyncView>
          </div>
        </div>
      </div>
  );
}