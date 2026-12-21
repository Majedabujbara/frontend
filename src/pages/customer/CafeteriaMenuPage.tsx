import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    cafeteriasApi,
    type Cafeteria,
    type CafeteriaDetail,
    type CafeteriaMenuItem,
    type MenuIngredient,
} from "@/api/cafeterias";
import { inventoryApi } from "@/api/inventory";
import { itemsApi } from "@/api/items";
import { ordersApi } from "@/api/orders";
import { paths } from "@/app/paths";
import { useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPrice } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";

interface MenuResponseShape {
    cafeteriaId?: number;
    cafeteriaName?: string;
    items?: CafeteriaMenuItem[];
}

function normalizeMenuItems(raw: unknown): CafeteriaMenuItem[] {
    if (Array.isArray(raw)) return raw as CafeteriaMenuItem[];
    if (raw && typeof raw === "object") {
        const obj = raw as MenuResponseShape;
        if (Array.isArray(obj.items)) return obj.items;
    }
    return [];
}

function getIngredientId(ing: MenuIngredient, index: number): number {
    return ing.ingredientId ?? ing.id ?? index;
}

function isIngredientRemovable(ing: MenuIngredient): boolean {
    return Boolean(ing.isRemovable ?? ing.removable ?? false);
}

function resolveMenuAvailability(item: CafeteriaMenuItem, isCustomer: boolean): boolean {
    if (typeof item.available === "boolean") return item.available;
    if (typeof item.isAvailable === "boolean") return item.isAvailable;
    if (!isCustomer && typeof item.quantity === "number") return item.quantity > 0;
    return true;
}

export function CafeteriaMenuPage() {
    const params = useParams<{ id?: string; cafeteriaId?: string }>();
    const navigate = useNavigate();
    const user = useCurrentUser();
    const toast = useToast();
    const cafeteriaId = parseRouteId(params.id ?? params.cafeteriaId);

    const [cafeteria, setCafeteria] = useState<Cafeteria | CafeteriaDetail | null>(null);
    const [menuItems, setMenuItems] = useState<CafeteriaMenuItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    // Customer cart: itemId -> quantity
    const [cart, setCart] = useState<Record<number, number>>({});
    // Customer removed optional ingredient IDs per itemId
    const [removedIngredientsByItem, setRemovedIngredientsByItem] = useState<Record<number, number[]>>({});
    const [submittingOrder, setSubmittingOrder] = useState(false);
    const [orderError, setOrderError] = useState<string | null>(null);

    useEffect(() => {
        if (cafeteriaId == null) {
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setError(null);

        async function load() {
            try {
                if (user.role === "ADMIN") {
                    const detail = await cafeteriasApi.get(cafeteriaId!, controller.signal);
                    if (controller.signal.aborted) return;
                    setCafeteria(detail);

                    const catalogItems = await itemsApi.list(controller.signal).catch(() => []);
                    if (!controller.signal.aborted) {
                        setMenuItems(
                            catalogItems.map((item) => ({
                                itemId: item.itemId,
                                name: item.name,
                                price: item.price,
                                available: item.active,
                            })),
                        );
                    }
                } else if (user.role === "EMPLOYEE") {
                    const myCaf = await cafeteriasApi.myCafeteria(controller.signal);
                    if (controller.signal.aborted) return;
                    setCafeteria(myCaf);

                    const stockList = await inventoryApi.list(controller.signal).catch(() => []);
                    if (!controller.signal.aborted) {
                        setMenuItems(
                            stockList
                                .filter((s) => s.stockActive && s.quantity > 0)
                                .map((s) => ({
                                    itemId: s.itemId,
                                    name: s.itemName,
                                    price: s.itemPrice,
                                    available: true,
                                })),
                        );
                    }
                } else {
                    const list = await cafeteriasApi.customerList(controller.signal);
                    if (controller.signal.aborted) return;
                    const found = list.find((c) => c.cafeteriaId === cafeteriaId) ?? null;
                    setCafeteria(found);

                    const rawMenu = await cafeteriasApi.customerMenu(cafeteriaId!, controller.signal);
                    if (!controller.signal.aborted) {
                        setMenuItems(normalizeMenuItems(rawMenu));
                    }
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    setError(err);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void load();
        return () => controller.abort();
    }, [cafeteriaId, user.role, reloadKey]);

    // Reset cart and removed ingredients when switching cafeterias
    useEffect(() => {
        setCart({});
        setRemovedIngredientsByItem({});
        setOrderError(null);
    }, [cafeteriaId]);

    const cartEntries = useMemo(() => {
        return Object.entries(cart)
            .map(([idStr, qty]) => {
                const itemId = Number(idStr);
                const item = menuItems.find((m, idx) => (m.itemId ?? m.id ?? idx) === itemId);
                if (!item || qty <= 0) return null;

                const removableIds = new Set(
                    (item.ingredients ?? [])
                        .map((ing, i) => (isIngredientRemovable(ing) ? getIngredientId(ing, i) : null))
                        .filter((id): id is number => id != null),
                );

                const removedIds = (removedIngredientsByItem[itemId] ?? []).filter((id) =>
                    removableIds.has(id),
                );

                const removedNames = (item.ingredients ?? [])
                    .filter((ing, i) => isIngredientRemovable(ing) && removedIds.includes(getIngredientId(ing, i)))
                    .map((ing) => ing.name);

                return {
                    itemId,
                    name: item.name,
                    price: item.price,
                    quantity: qty,
                    subtotal: item.price * qty,
                    removedIngredientIds: removedIds,
                    removedIngredientNames: removedNames,
                };
            })
            .filter((x): x is NonNullable<typeof x> => x != null);
    }, [cart, menuItems, removedIngredientsByItem]);

    const estimatedTotal = useMemo(
        () => cartEntries.reduce((sum, entry) => sum + entry.subtotal, 0),
        [cartEntries],
    );

    function updateQuantity(itemId: number, delta: number) {
        setOrderError(null);
        setCart((prev) => {
            const nextQty = (prev[itemId] ?? 0) + delta;
            if (nextQty <= 0) {
                const copy = { ...prev };
                delete copy[itemId];
                setRemovedIngredientsByItem((prevRemoved) => {
                    const nextRemoved = { ...prevRemoved };
                    delete nextRemoved[itemId];
                    return nextRemoved;
                });
                return copy;
            }
            return { ...prev, [itemId]: nextQty };
        });
    }

    function toggleRemoveIngredient(itemId: number, ingredientId: number, removable: boolean) {
        if (!removable) return;
        setOrderError(null);
        setRemovedIngredientsByItem((prev) => {
            const current = prev[itemId] ?? [];
            const exists = current.includes(ingredientId);
            const nextList = exists
                ? current.filter((id) => id !== ingredientId)
                : [...current, ingredientId];
            return {
                ...prev,
                [itemId]: nextList,
            };
        });
    }

    async function handlePlaceOrder() {
        if (cafeteriaId == null || cartEntries.length === 0) return;
        setSubmittingOrder(true);
        setOrderError(null);
        try {
            const created = await ordersApi.create({
                cafeteriaId,
                items: cartEntries.map((entry) => ({
                    itemId: entry.itemId,
                    quantity: entry.quantity,
                    ...(entry.removedIngredientIds.length > 0
                        ? { removedIngredientIds: entry.removedIngredientIds }
                        : {}),
                })),
            });
            setCart({});
            setRemovedIngredientsByItem({});
            toast.success(`Order #${created.orderId} placed! Total: ${formatPrice(created.totalAmount)}`);
            navigate(paths.customerOrders);
        } catch (err) {
            setOrderError(errorMessage(err));
        } finally {
            setSubmittingOrder(false);
        }
    }

    if (cafeteriaId == null) {
        return (
            <>
                <PageHeader title="Cafeteria Details & Menu" />
                <EmptyState title="Invalid cafeteria">No valid cafeteria ID was provided.</EmptyState>
            </>
        );
    }

    return (
        <>
            <PageHeader
                title={cafeteria ? `${cafeteria.name} — Details & Menu` : "Cafeteria Details & Menu"}
                description="Cafeteria information and menu items."
                actions={
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                            Rollback
                        </Button>
                        <Link
                            to={paths.cafeterias}
                            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                        >
                            Cafeterias
                        </Link>
                        {user.role === "CUSTOMER" && (
                            <Link
                                to={paths.customerOrders}
                                className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                            >
                                My Orders
                            </Link>
                        )}
                    </div>
                }
            />

            {loading ? (
                <div className="flex items-center gap-2 py-8 text-sm text-muted">
                    <Spinner />
                    <span>Loading cafeteria details and menu…</span>
                </div>
            ) : error != null ? (
                <div className="space-y-4">
                    <Alert>{errorMessage(error)}</Alert>
                    <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                        Try again
                    </Button>
                </div>
            ) : !cafeteria ? (
                <EmptyState title="Cafeteria not found">
                    This cafeteria is unavailable or no longer active.
                </EmptyState>
            ) : (
                <div className="space-y-6">
                    <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                        <h2 className="text-base font-semibold text-ink">Cafeteria details</h2>
                        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                            <p>
                                <span className="text-muted">Name: </span>
                                <strong className="font-medium text-ink">{cafeteria.name}</strong>
                            </p>
                            <p>
                                <span className="text-muted">Phone: </span>
                                <strong className="font-medium text-ink">{cafeteria.phone}</strong>
                            </p>
                            <p>
                                <span className="text-muted">Since: </span>
                                <strong className="font-medium text-ink">{formatDate(cafeteria.createdAt)}</strong>
                            </p>
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h3 className="text-base font-semibold text-ink">Menu</h3>
                        {menuItems.length === 0 ? (
                            <EmptyState title="No menu items">
                                There are no menu items listed for this cafeteria right now.
                            </EmptyState>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {menuItems.map((item, index) => {
                                    const id = item.itemId ?? item.id ?? index;
                                    const isAvailable = resolveMenuAvailability(item, user.role === "CUSTOMER");
                                    const qtyInCart = cart[id] ?? 0;
                                    const atStockLimit =
                                        user.role !== "CUSTOMER" &&
                                        typeof item.quantity === "number" &&
                                        qtyInCart >= item.quantity;
                                    const ingredients = item.ingredients ?? [];
                                    const removedForItem = removedIngredientsByItem[id] ?? [];

                                    return (
                                        <div
                                            key={id}
                                            className="flex flex-col justify-between rounded-2xl border border-(--line) bg-white p-4 shadow-xs"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <h4 className="font-semibold text-ink">{item.name}</h4>
                                                    <span
                                                        className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                            isAvailable
                                                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                : "border-rose-300 bg-rose-100 text-rose-800"
                                                        }`}
                                                    >
                                                        {isAvailable ? "Available" : "Unavailable"}
                                                    </span>
                                                </div>
                                                <p className="mt-2 text-sm font-medium text-ink">{formatPrice(item.price)}</p>

                                                {user.role === "CUSTOMER" && isAvailable && ingredients.length > 0 && (
                                                    <div className="mt-3 space-y-1.5 border-t border-(--line) pt-2.5">
                                                        <p className="text-xs font-medium text-muted">Ingredients:</p>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {ingredients.map((ing, ingIdx) => {
                                                                const ingId = getIngredientId(ing, ingIdx);
                                                                const removable = isIngredientRemovable(ing);
                                                                const isRemoved = removable && removedForItem.includes(ingId);

                                                                return (
                                                                    <button
                                                                        key={ingId}
                                                                        type="button"
                                                                        disabled={!removable}
                                                                        onClick={() => toggleRemoveIngredient(id, ingId, removable)}
                                                                        title={
                                                                            removable
                                                                                ? isRemoved
                                                                                    ? "Click to keep ingredient"
                                                                                    : "Click to remove ingredient"
                                                                                : "Required ingredient"
                                                                        }
                                                                        className={`rounded-lg border px-2 py-0.5 text-xs transition-colors ${
                                                                            !removable
                                                                                ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-500"
                                                                                : isRemoved
                                                                                    ? "border-rose-300 bg-rose-50 text-rose-700 line-through"
                                                                                    : "border-(--line) bg-white text-ink hover:bg-field"
                                                                        }`}
                                                                    >
                                                                        {ing.name}
                                                                        {!removable ? " (fixed)" : isRemoved ? " (removed)" : ""}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {user.role === "CUSTOMER" && isAvailable && (
                                                <div className="mt-4 flex items-center justify-between gap-2 border-t border-(--line) pt-3">
                                                    {qtyInCart === 0 ? (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            onClick={() => updateQuantity(id, 1)}
                                                        >
                                                            + Add to Order
                                                        </Button>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => updateQuantity(id, -1)}
                                                            >
                                                                -
                                                            </Button>
                                                            <span className="min-w-6 text-center text-sm font-semibold text-ink">
                                                                {qtyInCart}
                                                            </span>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                onClick={() => updateQuantity(id, 1)}
                                                                disabled={atStockLimit}
                                                            >
                                                                +
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {qtyInCart > 0 && (
                                                        <div className="text-right text-xs font-medium">
                                                            <p className="text-muted">Subtotal: {formatPrice(item.price * qtyInCart)}</p>
                                                            {atStockLimit && (
                                                                <p role="status" className="text-amber-700">Max quantity reached</p>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {user.role === "CUSTOMER" && cartEntries.length > 0 && (
                        <section className="rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-semibold text-ink">Current Order Summary</h3>
                                    <p className="text-xs text-muted">
                                        Final totals and stock availability are verified by the server.
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => {
                                        setCart({});
                                        setRemovedIngredientsByItem({});
                                        setOrderError(null);
                                    }}
                                    disabled={submittingOrder}
                                >
                                    Clear Selection
                                </Button>
                            </div>

                            {orderError && (
                                <div className="mt-3">
                                    <Alert>{orderError}</Alert>
                                </div>
                            )}

                            <ul className="mt-3 divide-y divide-(--line) text-sm">
                                {cartEntries.map((entry) => (
                                    <li key={entry.itemId} className="py-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-ink">
                                                {entry.name} × {entry.quantity}
                                            </span>
                                            <span className="font-medium text-ink">{formatPrice(entry.subtotal)}</span>
                                        </div>
                                        {entry.removedIngredientNames.length > 0 && (
                                            <p className="mt-1 text-xs text-rose-700">
                                                Without: {entry.removedIngredientNames.join(", ")}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-(--line) pt-4">
                                <div className="text-base">
                                    <span className="text-muted">Estimated Total: </span>
                                    <strong className="font-bold text-ink">{formatPrice(estimatedTotal)}</strong>
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => void handlePlaceOrder()}
                                    disabled={submittingOrder}
                                >
                                    {submittingOrder ? "Placing Order…" : "Place Order"}
                                </Button>
                            </div>
                        </section>
                    )}
                </div>
            )}
        </>
    );
}