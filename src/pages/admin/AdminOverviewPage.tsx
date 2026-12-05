import { Link } from "react-router-dom";
import { historyStore } from "@/app/history";
import { paths } from "@/app/paths";
import { cafeteriasApi, type Cafeteria } from "@/api/cafeterias";
import { itemsApi, type Item } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import { AsyncView } from "@/components/ui/AsyncView";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

interface OverviewSummary {
  cafeteriasCount: number;
  employeesCount: number;
  activeItemsCount: number;
}

export function AdminOverviewPage() {
  const user = useCurrentUser();
  const isAdmin = user.role === "ADMIN";
  const recentAdminActions = historyStore.getAdminEntries().slice(0, 5);
  const historyPath = "history" in paths && typeof paths.history === "string" ? paths.history : "/history";

  const summaryState = useAsync<OverviewSummary>(async (signal) => {
    const [cafeterias, items]: [Cafeteria[], Item[]] = await Promise.all([
      cafeteriasApi.list(signal),
      itemsApi.list(signal),
    ]);

    const uniqueEmployeeIds = new Set<number>();
    for (const caf of cafeterias) {
      try {
        const detail = await cafeteriasApi.get(caf.cafeteriaId, signal);
        for (const emp of detail.employees) {
          uniqueEmployeeIds.add(emp.id);
        }
      } catch {
        // Ignore individual cafeteria detail errors
      }
    }

    return {
      cafeteriasCount: cafeterias.length,
      employeesCount: uniqueEmployeeIds.size,
      activeItemsCount: items.filter((item: Item) => item.active).length,
    };
  }, [isAdmin]);

  return (
      <>
        <PageHeader
            title="Overview"
            description={`Welcome back, ${user.fullName}! Here is a live snapshot of campus dining and daily operations.`}
        />

        <section className="mb-6 rounded-2xl border border-(--line) bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
            <span className="inline-block rounded-full bg-sand px-3 py-1 text-xs font-semibold text-brand-dark">
              {/* spell-checker:disable-next-line */}
              Welcome to Luqmatna
            </span>
              <h2 className="mt-2 text-lg font-semibold text-ink">
                Campus dining hub for cafeterias, menus, staff, and orders
              </h2>
              <p className="mt-1 text-sm text-muted">
                Track active cafeterias, monitor catalog availability, review recent changes, and jump directly to any
                management workspace.
              </p>
            </div>

            {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                      to={paths.cafeterias}
                      className="rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                  >
                    Manage Cafeterias
                  </Link>
                  <Link
                      to={paths.items}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                  >
                    Manage Items
                  </Link>
                  <Link
                      to={historyPath}
                      className="rounded-xl border border-(--line) bg-field px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-sand/60"
                  >
                    View History
                  </Link>
                </div>
            )}
          </div>
        </section>

        <AsyncView state={summaryState} onRetry={summaryState.reload}>
          {(data) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                    <p className="text-xs font-medium tracking-wider text-muted uppercase">Cafeterias</p>
                    <p className="mt-2 text-3xl font-bold text-ink tabular-nums">{data.cafeteriasCount}</p>
                    <p className="mt-1 text-xs text-muted">Active campus dining locations</p>
                  </div>

                  <div className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                    <p className="text-xs font-medium tracking-wider text-muted uppercase">Employees</p>
                    <p className="mt-2 text-3xl font-bold text-ink tabular-nums">{data.employeesCount}</p>
                    <p className="mt-1 text-xs text-muted">Assigned cafeteria staff members</p>
                  </div>

                  <div className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                    <p className="text-xs font-medium tracking-wider text-muted uppercase">Active items</p>
                    <p className="mt-2 text-3xl font-bold text-ink tabular-nums">{data.activeItemsCount}</p>
                    <p className="mt-1 text-xs text-muted">Available items across menus</p>
                  </div>
                </div>

                {isAdmin && (
                    <section className="mt-6 rounded-2xl border border-(--line) bg-white p-6 shadow-xs">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <h3 className="text-base font-semibold text-ink">Recent activity</h3>
                          <p className="text-xs text-muted">Latest administrative updates and availability status.</p>
                        </div>
                        <Link to={historyPath} className="text-xs font-semibold text-brand-dark hover:underline">
                          See all in History →
                        </Link>
                      </div>

                      {recentAdminActions.length === 0 ? (
                          <p className="text-sm text-muted">No recent administrative changes recorded yet.</p>
                      ) : (
                          <div className="divide-y divide-(--line) text-sm">
                            {recentAdminActions.map((entry) => {
                              const available = entry.status === "AVAILABLE" && entry.action !== "DELETE";
                              return (
                                  <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                                    <div>
                                      <span className="font-semibold text-ink">{entry.action}</span>{" "}
                                      <span className="text-muted">· {entry.targetLabel}</span>
                                      <p className="text-xs text-muted">{entry.details}</p>
                                    </div>
                                    <span
                                        className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                                            available
                                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                : "border-rose-300 bg-rose-50 text-rose-700"
                                        }`}
                                    >
                            {available ? "Available" : "Not available"}
                          </span>
                                  </div>
                              );
                            })}
                          </div>
                      )}
                    </section>
                )}
              </>
          )}
        </AsyncView>
      </>
  );
}