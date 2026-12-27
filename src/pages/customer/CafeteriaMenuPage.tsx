import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    cafeteriasApi,
    type Cafeteria,
    type CafeteriaDetail,
    type CafeteriaMenuItem,
    type MenuIngredient,
} from "@/api/cafeterias";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import { itemsApi, type Item, type RecipeIngredientResponse } from "@/api/items";
import { ordersApi } from "@/api/orders";
import { historyStore } from "@/app/history";
import { paths } from "@/app/paths";
import { useCurrentUser, type CurrentUser } from "@/auth/AuthContext";
import { CartButton } from "@/components/cart/CartButton";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { toMenuProduct, type MenuProduct } from "@/components/product/menuProduct";
import { ProductDetailsDialog } from "@/components/product/ProductDetailsDialog";
import { ProductGrid } from "@/components/product/ProductGrid";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useCart } from "@/features/cart/CartContext";
import { formatDate, formatPrice } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";
<<<<<<< HEAD
import { useAsync } from "@/lib/useAsync";

=======
>>>>>>> origin/master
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

<<<<<<< HEAD
=======
    const [cafeteria, setCafeteria] = useState<Cafeteria | CafeteriaDetail | null>(null);
    const [menuItems, setMenuItems] = useState<CafeteriaMenuItem[]>([]);
    const [catalog, setCatalog] = useState<Item[]>([]);
    const [employeeStock, setEmployeeStock] = useState<StockRecord[]>([]);
    const [togglingStockId, setTogglingStockId] = useState<number | null>(null);
    const [visibilityError, setVisibilityError] = useState<string | null>(null);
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
                    const catalogItems = await itemsApi.list(controller.signal).catch(() => []);
                    if (controller.signal.aborted) return;
                    setCatalog(catalogItems);
                    setEmployeeStock([]);
                    const detail = await cafeteriasApi.get(cafeteriaId!, controller.signal);
                    if (controller.signal.aborted) return;
                    setCafeteria(detail);
                    setMenuItems(
                        catalogItems.map((item) => ({
                            itemId: item.itemId,
                            name: item.name,
                            price: item.price,
                            available: item.active,
                        })),
                    );
                } else if (user.role === "EMPLOYEE") {
                    const [myCaf, catalogItems, stockList] = await Promise.all([
                        cafeteriasApi.myCafeteria(controller.signal),
                        itemsApi.employeeCatalog(controller.signal).catch(() => []),
                        inventoryApi.list(controller.signal).catch(() => []),
                    ]);
                    if (controller.signal.aborted) return;
                    setCafeteria(myCaf);
                    setCatalog(Array.isArray(catalogItems) ? catalogItems : []);
                    setEmployeeStock(Array.isArray(stockList) ? stockList : []);
                    setMenuItems([]);
                } else {
                    setCatalog([]);
                    setEmployeeStock([]);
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

    // Reset cart, selection and removed ingredients when switching cafeterias
    useEffect(() => {
        setCart({});
        setRemovedIngredientsByItem({});
        setOrderError(null);
        setVisibilityError(null);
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

    const displayedMenuItems = useMemo<CafeteriaMenuItem[]>(
        () =>
            user.role === "EMPLOYEE"
                ? employeeStock.map((s) => ({
                    itemId: s.itemId,
                    name: s.itemName,
                    price: s.itemPrice,
                    available: true,
                }))
                : menuItems,
        [user.role, employeeStock, menuItems],
    );

    function getItemRecipe(id: number): RecipeIngredientResponse[] | undefined {
        const item = catalog.find((i) => i.itemId === id);
        return item?.ingredients;
    }

    async function handleToggleMenuVisibility(stock: StockRecord) {
        if (cafeteriaId == null) return;
        const nextVisible = !stock.visibleOnMenu;
        const cafeteriaName = cafeteria?.name ?? `Cafeteria #${cafeteriaId}`;
        setTogglingStockId(stock.stockId);
        setVisibilityError(null);
        try {
            const updated = await inventoryApi.setMenuVisibility(stock.stockId, {
                visibleOnMenu: nextVisible,
            });
            setEmployeeStock((prev) =>
                prev.map((row) => (row.stockId === updated.stockId ? updated : row)),
            );
            historyStore.recordEmployeeAction({
                employeeId: user.id,
                employeeName: user.fullName,
                employeeEmail: user.email,
                employeeOutOfWork: false,
                cafeteriaId: cafeteriaId,
                cafeteriaName: cafeteriaName,
                action: nextVisible ? "MENU_ITEM_ADDED" : "MENU_ITEM_REMOVED",
                details: nextVisible
                    ? `Shown "${updated.itemName}" on the customer menu of ${cafeteriaName}.`
                    : `Hidden "${updated.itemName}" from the customer menu of ${cafeteriaName}.`,
            });
            toast.success(
                nextVisible
                    ? `${updated.itemName} is now shown to customers.`
                    : `${updated.itemName} is now hidden from customers.`,
            );
        } catch (err) {
            setVisibilityError(errorMessage(err));
        } finally {
            setTogglingStockId(null);
        }
    }

    function recipeTextFor(item: CafeteriaMenuItem, id: number): string {
        const recipe = getItemRecipe(id);
        if (recipe && recipe.length > 0) {
            return recipe
                .map((r) => `${r.name ?? `#${r.ingredientId}`} ×${r.quantity} ${r.unit}`)
                .join(", ");
        }
        const menuIngredients = item.ingredients ?? [];
        if (menuIngredients.length > 0) {
            return menuIngredients
                .map((ing) => `${ing.name}${isIngredientRemovable(ing) ? " (optional)" : ""}`)
                .join(", ");
        }
        return "";
    }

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
            const totalItems = cartEntries.reduce((sum, entry) => sum + entry.quantity, 0);
            historyStore.recordCustomerAction({
                customerEmail: user.email,
                actionType: "ORDER",
                order: `#${created.orderId}`,
                orderStatus: created.status ?? "PENDING",
                cafeteriaName: created.cafeteriaName ?? cafeteria?.name,
                details: `Placed order #${created.orderId} (${totalItems} item(s), total ${formatPrice(created.totalAmount)}).`,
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

>>>>>>> origin/master
    if (cafeteriaId == null) {
        return (
            <>
                <PageHeader title="Cafeteria Menu" />
                <EmptyState title="Invalid cafeteria">No valid cafeteria ID was provided.</EmptyState>
            </>
        );
    }
    return <CafeteriaMenu key={cafeteriaId} cafeteriaId={cafeteriaId} />;
}

function CafeteriaMenu({ cafeteriaId }: { cafeteriaId: number }) {
    const user = useCurrentUser();
    const navigate = useNavigate();
    const toast = useToast();
    const cart = useCart(cafeteriaId);
    const isCustomer = user.role === "CUSTOMER";

    const [cartOpen, setCartOpen] = useState(false);
    const [selected, setSelected] = useState<MenuProduct | null>(null);

    const menu = useAsync((signal) => loadMenu(user, cafeteriaId, signal), [cafeteriaId, user.role]);

    // A cart restored from storage may be stale: refresh it against the live menu.
    const { reconcile } = cart;
    const loadedProducts = menu.status === "success" ? menu.data.products : null;
    useEffect(() => {
        if (isCustomer && loadedProducts) reconcile(loadedProducts);
    }, [isCustomer, loadedProducts, reconcile]);

    function addToCart(product: MenuProduct, quantity = 1) {
        const added = cart.add(product, quantity);
        if (added > 0) toast.success(`Added ${added} × ${product.name} to cart.`);
        else toast.error(`No more ${product.name} available.`);
    }

    const cafeteria = menu.status === "success" ? menu.data.cafeteria : null;

    return (
        <>
            <PageHeader
<<<<<<< HEAD
                title={cafeteria?.name ?? "Cafeteria Menu"}
                description={
                    cafeteria
                        ? `Phone ${cafeteria.phone} · Serving since ${formatDate(cafeteria.createdAt)}`
                        : "Browse the menu and order ahead."
=======
                title={cafeteria ? `${cafeteria.name} — Details & Menu` : "Cafeteria Details & Menu"}
                description={
                    user.role === "EMPLOYEE"
                        ? "Cafeteria information and inventory products. Tick a product to show it on the customer menu, or untick it to hide it."
                        : "Cafeteria information and menu items."
>>>>>>> origin/master
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="ghost" onClick={() => navigate(paths.cafeterias)}>
                            ← Cafeterias
                        </Button>
                        {isCustomer && (
                            <>
                                <Button type="button" variant="secondary" onClick={() => navigate(paths.customerOrders)}>
                                    My Orders
                                </Button>
                                <CartButton count={cart.totalCount} onClick={() => setCartOpen(true)} />
                            </>
                        )}
                    </div>
                }
            />

            <AsyncView state={menu} onRetry={menu.reload}>
                {({ cafeteria: found, products }) =>
                    !found ? (
                        <EmptyState title="Cafeteria not found">This cafeteria is unavailable or no longer active.</EmptyState>
                    ) : (
                        <ProductGrid
                            products={products}
                            canOrder={isCustomer}
                            quantityOf={cart.quantityOf}
                            onAdd={(product) => addToCart(product)}
                            onOpen={setSelected}
                        />
                    )
                }
            </AsyncView>

            {isCustomer && cart.totalCount > 0 && !cartOpen && (
                <div className="fixed inset-x-4 bottom-4 z-40 sm:hidden">
                    <Button type="button" className="w-full shadow-lg" onClick={() => setCartOpen(true)}>
                        View cart · {cart.totalCount} · {formatPrice(cart.totalPrice)}
                    </Button>
                </div>
            )}

<<<<<<< HEAD
            {selected && (
                <ProductDetailsDialog
                    product={selected}
                    inCart={cart.quantityOf(selected.itemId)}
                    canOrder={isCustomer}
                    onClose={() => setSelected(null)}
                    onAdd={(quantity) => {
                        addToCart(selected, quantity);
                        setSelected(null);
                    }}
                />
            )}

            {cartOpen && (
                <CartDrawer
                    cafeteriaId={cafeteriaId}
                    cafeteriaName={cafeteria?.name}
                    cart={cart}
                    onClose={() => setCartOpen(false)}
                    onOrdered={(order) => {
                        setCartOpen(false);
                        toast.success(`Order #${order.orderId} placed! Total: ${formatPrice(order.totalAmount)}`);
                        navigate(paths.customerOrders);
                    }}
                />
=======
                    <section className="space-y-3">
                        <h3 className="text-base font-semibold text-ink">
                            {user.role === "EMPLOYEE" ? "Customer menu visibility" : "Menu"}
                        </h3>
                        {user.role === "EMPLOYEE" && visibilityError && <Alert>{visibilityError}</Alert>}
                        {displayedMenuItems.length === 0 ? (
                            user.role === "EMPLOYEE" ? (
                                <EmptyState title="No products in inventory">
                                    Add products from the Inventory page first, then choose which ones appear on the
                                    customer menu.
                                </EmptyState>
                            ) : (
                                <EmptyState title="No menu items">
                                    There are no menu items listed for this cafeteria right now.
                                </EmptyState>
                            )
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {displayedMenuItems.map((item, index) => {
                                    const id = item.itemId ?? item.id ?? index;
                                    const isAvailable = resolveMenuAvailability(item, user.role === "CUSTOMER");
                                    const qtyInCart = cart[id] ?? 0;
                                    const atStockLimit =
                                        user.role !== "CUSTOMER" &&
                                        typeof item.quantity === "number" &&
                                        qtyInCart >= item.quantity;
                                    const ingredients = item.ingredients ?? [];
                                    const removedForItem = removedIngredientsByItem[id] ?? [];
                                    const employeeRow =
                                        user.role === "EMPLOYEE"
                                            ? employeeStock.find((s) => s.itemId === id)
                                            : undefined;
                                    const recipeText = recipeTextFor(item, id);

                                    return (
                                        <div
                                            key={id}
                                            className="flex flex-col justify-between rounded-2xl border border-(--line) bg-white p-4 shadow-xs"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <h4 className="font-semibold text-ink">{item.name}</h4>
                                                    {user.role === "EMPLOYEE" ? (
                                                        <span
                                                            className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                                employeeRow?.visibleOnMenu
                                                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                    : "border-amber-300 bg-amber-50 text-amber-800"
                                                            }`}
                                                        >
                                                            {employeeRow?.visibleOnMenu
                                                                ? "Shown to customers"
                                                                : "Hidden from customers"}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                                isAvailable
                                                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                                                    : "border-rose-300 bg-rose-100 text-rose-800"
                                                            }`}
                                                        >
                                                            {isAvailable ? "Available" : "Unavailable"}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-2 text-sm font-medium text-ink">{formatPrice(item.price)}</p>

                                                {recipeText && (
                                                    <p className="mt-1 text-xs text-muted">
                                                        Recipe: {recipeText}
                                                    </p>
                                                )}
                                                {user.role === "EMPLOYEE" && employeeRow && (
                                                    <div className="mt-2 space-y-1">
                                                        <p className="text-xs text-muted">
                                                            In stock: {employeeRow.quantity}
                                                            {!employeeRow.itemActiveInCatalog && " · Removed from catalog"}
                                                        </p>
                                                        <label className="flex items-center gap-2 text-sm text-ink">
                                                            <input
                                                                type="checkbox"
                                                                checked={employeeRow.visibleOnMenu}
                                                                disabled={togglingStockId === employeeRow.stockId}
                                                                onChange={() =>
                                                                    void handleToggleMenuVisibility(employeeRow)
                                                                }
                                                            />
                                                            <span>
                                                                {togglingStockId === employeeRow.stockId
                                                                    ? "Saving…"
                                                                    : "Show on customer menu"}
                                                            </span>
                                                        </label>
                                                    </div>
                                                )}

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
>>>>>>> origin/master
            )}
        </>
    );
}

/** Staff see the menu from their own sources; customers see the cafeteria's live menu. */
async function loadMenu(user: CurrentUser, cafeteriaId: number, signal: AbortSignal) {
    if (user.role === "ADMIN") {
        const [cafeteria, items] = await Promise.all([
            cafeteriasApi.get(cafeteriaId, signal),
            itemsApi.list(signal).catch(() => []),
        ]);
        return {
            cafeteria,
            products: items.map((item, i) =>
                toMenuProduct({ ...item, available: item.active } as CafeteriaMenuItem, i),
            ),
        };
    }

    if (user.role === "EMPLOYEE") {
        const [cafeteria, stock] = await Promise.all([
            cafeteriasApi.myCafeteria(signal),
            inventoryApi.list(signal).catch(() => []),
        ]);
        return {
            cafeteria,
            products: stock
                .filter((s) => s.stockActive && s.quantity > 0)
                .map((s, i) => toMenuProduct({ itemId: s.itemId, name: s.itemName, price: s.itemPrice, available: true } as CafeteriaMenuItem, i)),
        };
    }

    const [list, items] = await Promise.all([
        cafeteriasApi.customerList(signal),
        cafeteriasApi.customerMenu(cafeteriaId, signal),
    ]);
    return {
        cafeteria: list.find((c) => c.cafeteriaId === cafeteriaId) ?? null,
        products: items.map(toMenuProduct),
    };
}