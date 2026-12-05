import { useNavigate, useParams } from "react-router-dom";
import { paths } from "@/app/paths";
import { cafeteriasApi, type CafeteriaDetail } from "@/api/cafeterias";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDate } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";
import { useAsync } from "@/lib/useAsync";

interface MenuItemRecord {
    id?: number | string;
    name?: string;
    description?: string;
    price?: number | string;
    available?: boolean;
    isAvailable?: boolean;
}

function getCafeteriasIndexPath(): string {
    const candidate = paths as Record<string, unknown>;
    return typeof candidate.cafeterias === "string" ? candidate.cafeterias : "/cafeterias";
}

function extractMenuItems(detail: CafeteriaDetail): MenuItemRecord[] {
    const raw = detail as unknown as Record<string, unknown>;
    const list = raw.menuItems ?? raw.items;
    return Array.isArray(list) ? (list as MenuItemRecord[]) : [];
}

export function CafeteriaMenuPage() {
    const navigate = useNavigate();
    const { id, cafeteriaId } = useParams<{ id?: string; cafeteriaId?: string }>();
    const rawId = id ?? cafeteriaId;

    const detailState = useAsync<CafeteriaDetail>(
        async (signal) => {
            const parsedId = parseRouteId(rawId);
            return cafeteriasApi.get(parsedId, signal);
        },
        [rawId],
    );

    const backPath = getCafeteriasIndexPath();

    return (
        <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <PageHeader
                    title="Cafeteria Details & Menu"
                    description="Cafeteria information and available menu items."
                />

                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => navigate(backPath)}
                >
                    Rollback
                </Button>
            </div>

            <AsyncView state={detailState} onRetry={detailState.reload}>
                {(cafeteria) => {
                    const menuItems = extractMenuItems(cafeteria);

                    return (
                        <div className="space-y-6">
                            <section className="rounded-2xl border border-(--line) bg-white p-6 shadow-xs">
                <span className="inline-flex items-center rounded-lg border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                  Cafeteria #{cafeteria.cafeteriaId}
                </span>

                                <h2 className="mt-3 text-xl font-semibold text-ink">{cafeteria.name}</h2>

                                <div className="mt-5 grid gap-4 border-t border-(--line) pt-4 sm:grid-cols-3">
                                    <div>
                                        <p className="text-xs font-semibold tracking-wider text-muted uppercase">Phone</p>
                                        <p className="mt-1 text-sm font-semibold text-ink">{cafeteria.phone}</p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold tracking-wider text-muted uppercase">Created</p>
                                        <p className="mt-1 text-sm font-semibold text-ink">{formatDate(cafeteria.createdAt)}</p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold tracking-wider text-muted uppercase">Menu Items</p>
                                        <p className="mt-1 text-sm font-semibold text-ink">{menuItems.length}</p>
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-2xl border border-(--line) bg-white p-6 shadow-xs">
                                <h3 className="text-base font-semibold text-ink">Cafeteria Menu</h3>
                                <p className="mt-1 text-sm text-muted">
                                    Items assigned to this cafeteria menu and their current availability.
                                </p>

                                <div className="mt-5">
                                    {menuItems.length === 0 ? (
                                        <EmptyState title="No items in this menu yet">
                                            Menu items for this cafeteria will appear here once configured.
                                        </EmptyState>
                                    ) : (
                                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                            {menuItems.map((item, idx) => {
                                                const isAvailable =
                                                    typeof item.available === "boolean"
                                                        ? item.available
                                                        : typeof item.isAvailable === "boolean"
                                                            ? item.isAvailable
                                                            : true;

                                                return (
                                                    <div
                                                        key={item.id ?? idx}
                                                        className="flex flex-col justify-between rounded-xl border border-(--line) bg-white p-4"
                                                    >
                                                        <div>
                                                            <div className="flex items-start justify-between gap-2">
                                                                <h4 className="font-semibold text-ink">{item.name ?? `Item #${idx + 1}`}</h4>
                                                                <span
                                                                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                                                                        isAvailable
                                                                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                            : "border-rose-300 bg-rose-100 text-rose-800"
                                                                    }`}
                                                                >
                                  {isAvailable ? "Available" : "Unavailable"}
                                </span>
                                                            </div>

                                                            {item.description && (
                                                                <p className="mt-1.5 text-xs text-muted">{item.description}</p>
                                                            )}
                                                        </div>

                                                        {item.price !== undefined && (
                                                            <p className="mt-4 border-t border-(--line) pt-2.5 text-sm font-semibold text-ink">
                                                                {item.price}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </section>
                        </div>
                    );
                }}
            </AsyncView>
        </>
    );
}