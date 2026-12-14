import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    cafeteriasApi,
    type Cafeteria,
    type CafeteriaDetail,
    type CafeteriaMenuItem,
} from "@/api/cafeterias";
import { inventoryApi } from "@/api/inventory";
import { itemsApi } from "@/api/items";
import { useCurrentUser } from "@/auth/AuthContext";
import {
    MAX_ORDER_QUANTITY,
    OrderCartPanel,
    validateOrderQuantity,
    type CartLine,
} from "@/components/orders/OrderCartPanel";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPrice } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";

export function CafeteriaMenuPage() {
    const params = useParams<{ id?: string; cafeteriaId?: string }>();
    const navigate = useNavigate();
    const user = useCurrentUser();
    const cafeteriaId = parseRouteId(params.id ?? params.cafeteriaId);

    const [cafeteria, setCafeteria] = useState<Cafeteria | CafeteriaDetail | null>(null);
    const [menuItems, setMenuItems] = useState<CafeteriaMenuItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    // CUSTOMER only: the order being built and the quantity typed on each menu card.
    const isCustomer = user.role === "CUSTOMER";
    const [cart, setCart] = useState<CartLine[]>([]);
    const [quantityInputs, setQuantityInputs] = useState<Record<number, string>>({});
    const [quantityErrors, setQuantityErrors] = useState<Record<number, string>>({});

    // Start a fresh order when moving to another cafeteria's menu.
    useEffect(() => {
        setCart([]);
        setQuantityInputs({});
        setQuantityErrors({});
    }, [cafeteriaId]);

    function addToCart(item: CafeteriaMenuItem, itemId: number) {
        const raw = quantityInputs[itemId] ?? "1";
        const problem = validateOrderQuantity(raw);
        if (problem) {
            setQuantityErrors((current) => ({ ...current, [itemId]: problem }));
            return;
        }
        const quantity = Number(raw.trim());
        const existing = cart.find((line) => line.itemId === itemId);
        if (existing && existing.quantity + quantity > MAX_ORDER_QUANTITY) {
            setQuantityErrors((current) => ({
                ...current,
                [itemId]: `You can order at most ${MAX_ORDER_QUANTITY} of one item.`,
            }));
            return;
        }
        setQuantityErrors((current) => ({ ...current, [itemId]: "" }));
        setQuantityInputs((current) => ({ ...current, [itemId]: "1" }));
        setCart((current) =>
            existing
                ? current.map((line) =>
                      line.itemId === itemId ? { ...line, quantity: line.quantity + quantity } : line,
                  )
                : [...current, { itemId, name: item.name, price: item.price, quantity }],
        );
    }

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

                    const items = await cafeteriasApi.customerMenu(cafeteriaId!, controller.signal);
                    if (!controller.signal.aborted) {
                        setMenuItems(Array.isArray(items) ? items : []);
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
                            to="/cafeterias"
                            className="inline-flex items-center justify-center rounded-xl border border-(--line) bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-field"
                        >
                            Cafeterias
                        </Link>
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

                    {isCustomer && (
                        <OrderCartPanel
                            cafeteriaId={cafeteriaId}
                            lines={cart}
                            onChangeQuantity={(itemId, quantity) =>
                                setCart((current) =>
                                    current.map((line) => (line.itemId === itemId ? { ...line, quantity } : line)),
                                )
                            }
                            onRemove={(itemId) =>
                                setCart((current) => current.filter((line) => line.itemId !== itemId))
                            }
                            onPlaced={() => setCart([])}
                        />
                    )}

                    <section className="space-y-3">
                        <h3 className="text-base font-semibold text-ink">Menu</h3>
                        {menuItems.length === 0 ? (
                            <EmptyState title="No menu items">
                                There are no menu items listed for this cafeteria right now.
                            </EmptyState>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {menuItems.map((item, index) => {
                                    const key = item.itemId ?? item.id ?? index;
                                    const isAvailable =
                                        item.available ?? (typeof item.quantity === "number" ? item.quantity > 0 : true);

                                    return (
                                        <div
                                            key={key}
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
                                            </div>
                                            {isCustomer && isAvailable && item.itemId != null && (
                                                <div className="mt-3">
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="text"
                                                            inputMode="numeric"
                                                            maxLength={5}
                                                            aria-label={`Quantity of ${item.name}`}
                                                            aria-invalid={quantityErrors[item.itemId] ? true : undefined}
                                                            value={quantityInputs[item.itemId] ?? "1"}
                                                            onChange={(event) => {
                                                                const itemId = item.itemId!;
                                                                setQuantityInputs((current) => ({
                                                                    ...current,
                                                                    [itemId]: event.target.value,
                                                                }));
                                                                setQuantityErrors((current) => ({
                                                                    ...current,
                                                                    [itemId]: validateOrderQuantity(event.target.value) ?? "",
                                                                }));
                                                            }}
                                                            className="w-20 rounded-xl border border-(--line) bg-white px-3 py-1.5 text-sm text-ink"
                                                        />
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            onClick={() => addToCart(item, item.itemId!)}
                                                        >
                                                            Add to order
                                                        </Button>
                                                    </div>
                                                    {quantityErrors[item.itemId] && (
                                                        <p className="mt-1 text-xs text-rose-700">
                                                            {quantityErrors[item.itemId]}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </>
    );
}