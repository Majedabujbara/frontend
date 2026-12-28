import { useEffect, useMemo, useState } from "react";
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
import { useCurrentUser } from "@/auth/AuthContext";
import { CartButton } from "@/components/cart/CartButton";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useCart } from "@/features/cart/CartContext";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPrice } from "@/lib/format";
import { parseRouteId } from "@/lib/parseRouteId";

interface MenuResponseShape {
    cafeteriaId?: number;
    cafeteriaName?: string;
    items?: CafeteriaMenuItem[];
}

type EnrichedMenuItem = CafeteriaMenuItem & {
    imageUrl?: string | null;
    description?: string | null;
};

function normalizeMenuItems(raw: unknown): EnrichedMenuItem[] {
    if (Array.isArray(raw)) return raw as EnrichedMenuItem[];
    if (raw && typeof raw === "object") {
        const obj = raw as MenuResponseShape;
        if (Array.isArray(obj.items)) return obj.items as EnrichedMenuItem[];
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

    const cart = useCart(cafeteriaId ?? 0);
    const isCustomer = user.role === "CUSTOMER";

    const [cafeteria, setCafeteria] = useState<Cafeteria | CafeteriaDetail | null>(null);
    const [menuItems, setMenuItems] = useState<EnrichedMenuItem[]>([]);
    const [catalog, setCatalog] = useState<Item[]>([]);
    const [employeeStock, setEmployeeStock] = useState<StockRecord[]>([]);
    const [togglingStockId, setTogglingStockId] = useState<number | null>(null);
    const [visibilityError, setVisibilityError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<unknown>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [cartOpen, setCartOpen] = useState(false);
    const [previewItem, setPreviewItem] = useState<{
        id: number;
        item: EnrichedMenuItem;
        imageUrl: string | null;
        description: string | null;
        recipeText: string;
        isAvailable: boolean;
    } | null>(null);

    const [removedIngredientsByItem, setRemovedIngredientsByItem] = useState<Record<number, number[]>>({});
    const [pendingCardRemove, setPendingCardRemove] = useState<{
        itemId: number;
        removedIngredientIds: number[];
        lineName: string;
    } | null>(null);
    const [submittingOrder, setSubmittingOrder] = useState(false);
    const isPaused = cafeteria?.pausedAt != null;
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
                            imageUrl: item.imageUrl,
                            description: item.description,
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

    useEffect(() => {
        setRemovedIngredientsByItem({});
        setOrderError(null);
        setPreviewItem(null);
        setVisibilityError(null);
    }, [cafeteriaId]);

    const catalogById = useMemo(() => {
        const map = new Map<number, Item>();
        for (const item of catalog) map.set(item.itemId, item);
        return map;
    }, [catalog]);

    const displayedMenuItems = useMemo<EnrichedMenuItem[]>(() => {
        if (user.role === "EMPLOYEE") {
            return employeeStock.map((s) => {
                const fromCatalog = catalogById.get(s.itemId);
                return {
                    itemId: s.itemId,
                    name: s.itemName,
                    price: s.itemPrice,
                    available: true,
                    imageUrl: fromCatalog?.imageUrl ?? null,
                    description: fromCatalog?.description ?? null,
                };
            });
        }
        return menuItems.map((m, idx) => {
            const id = m.itemId ?? m.id ?? idx;
            const fromCatalog = catalogById.get(id);
            return {
                ...m,
                imageUrl: m.imageUrl ?? fromCatalog?.imageUrl ?? null,
                description: m.description ?? fromCatalog?.description ?? null,
            };
        });
    }, [user.role, employeeStock, menuItems, catalogById]);

    const { reconcile } = cart;
    useEffect(() => {
        if (!isCustomer || loading || displayedMenuItems.length === 0) return;
        const products = displayedMenuItems.map((m, idx) => ({
            itemId: m.itemId ?? m.id ?? idx,
            name: m.name,
            price: m.price,
            imageUrl: m.imageUrl ?? null,
            available: resolveMenuAvailability(m, true),
            maxQuantity: typeof m.quantity === "number" ? m.quantity : undefined,
        }));
        reconcile(products);
    }, [isCustomer, loading, displayedMenuItems, reconcile]);

    function addToCart(item: EnrichedMenuItem, id: number, quantity = 1) {
        const maxQty = typeof item.quantity === "number" ? item.quantity : undefined;
        const pendingRemovals = [...(removedIngredientsByItem[id] ?? [])].sort((a, b) => a - b);
        const menuItem = displayedMenuItems.find(
            (m, idx) => (m.itemId ?? m.id ?? idx) === id,
        );
        const removedNames =
            menuItem?.ingredients
                ?.filter(
                    (ing, i) =>
                        isIngredientRemovable(ing) && pendingRemovals.includes(getIngredientId(ing, i)),
                )
                .map((ing) => ing.name) ?? [];
        const added = cart.add(
            {
                itemId: id,
                name: item.name,
                price: item.price,
                imageUrl: item.imageUrl ?? null,
                maxQuantity: maxQty,
                removedIngredientIds: pendingRemovals,
                removedIngredientNames: removedNames,
            },
            quantity,
        );
        if (added > 0) {
            toast.success(`Added ${added} × ${item.name} to cart.`);
        } else {
            toast.error(`No more ${item.name} available.`);
        }
    }

    function getItemRecipe(id: number): RecipeIngredientResponse[] | undefined {
        return catalogById.get(id)?.ingredients;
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
                cafeteriaId,
                cafeteriaName,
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

    function recipeTextFor(item: EnrichedMenuItem, id: number): string {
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

    function toggleRemoveIngredient(itemId: number, ingredientId: number, removable: boolean) {
        if (!removable) return;
        setOrderError(null);
        setRemovedIngredientsByItem((prev) => {
            const current = prev[itemId] ?? [];
            const exists = current.includes(ingredientId);
            const nextList = (
                exists
                    ? current.filter((id) => id !== ingredientId)
                    : [...current, ingredientId]
            ).sort((a, b) => a - b);
            return { ...prev, [itemId]: nextList };
        });
    }

    function formatCartLinesSummary(): string {
        return cart.items
            .map((line) => {
                const withoutText =
                    line.removedIngredientNames && line.removedIngredientNames.length > 0
                        ? ` (without ${line.removedIngredientNames.join(", ")})`
                        : "";
                return `${line.name} ×${line.quantity}${withoutText}`;
            })
            .join(", ");
    }

    async function handleQuickOrderWithRemovals() {
        if (cafeteriaId == null || cart.items.length === 0) return;
        if (isPaused) {
            toast.error("This cafeteria is currently paused and is not accepting new orders.");
            return;
        }
        setSubmittingOrder(true);
        setOrderError(null);
        const itemsSummary = formatCartLinesSummary();
        try {
            const created = await ordersApi.create({
                cafeteriaId,
                items: cart.items.map((line) => {
                    const hasRemoved =
                        line.removedIngredientIds != null && line.removedIngredientIds.length > 0;
                    return {
                        itemId: line.itemId,
                        quantity: line.quantity,
                        ...(hasRemoved ? { removedIngredientIds: line.removedIngredientIds } : {}),
                    };
                }),
            });
            historyStore.recordCustomerAction({
                customerEmail: user.email,
                actionType: "ORDER",
                order: `#${created.orderId}`,
                orderStatus: created.status ?? "PENDING",
                cafeteriaName: cafeteria?.name ?? `Cafeteria #${cafeteriaId}`,
                details: `Placed Order #${created.orderId}${itemsSummary ? `: ${itemsSummary}` : ""} — Total: ${formatPrice(created.totalAmount)}.`,
            });
            cart.clear();
            setRemovedIngredientsByItem({});
            setCartOpen(false);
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
                <PageHeader title="Cafeteria Menu" />
                <EmptyState title="Invalid cafeteria">No valid cafeteria ID was provided.</EmptyState>
            </>
        );
    }

    const removedSummary = cart.items
        .map((line) => {
            const hasRemoved = line.removedIngredientIds != null && line.removedIngredientIds.length > 0;
            if (!hasRemoved) return null;
            const menuItem = displayedMenuItems.find(
                (m, idx) => (m.itemId ?? m.id ?? idx) === line.itemId,
            );
            const names = (menuItem?.ingredients ?? [])
                .filter(
                    (ing, i) =>
                        isIngredientRemovable(ing) &&
                        line.removedIngredientIds!.includes(getIngredientId(ing, i)),
                )
                .map((ing) => ing.name);
            if (names.length === 0) return null;
            return { itemId: line.itemId, name: line.name, removed: names };
        })
        .filter((x): x is { itemId: number; name: string; removed: string[] } => x != null);

    return (
        <>
            <PageHeader
                title={cafeteria ? `${cafeteria.name} — Details & Menu` : "Cafeteria Details & Menu"}
                description={
                    user.role === "EMPLOYEE"
                        ? "Cafeteria information and inventory products. Tick a product to show it on the customer menu, or untick it to hide it."
                        : "Cafeteria information and menu items."
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="ghost" onClick={() => navigate(paths.cafeterias)}>
                            ← Cafeterias
                        </Button>
                        {isCustomer && (
                            <>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => navigate(paths.customerOrders)}
                                >
                                    My Orders
                                </Button>
                                <CartButton count={cart.totalCount} onClick={() => setCartOpen(true)} />
                            </>
                        )}
                    </div>
                }
            />

            {isCustomer && isPaused && (
                <Alert>This cafeteria is currently paused and is not accepting new orders.</Alert>
            )}

            {loading ? (
                <div className="rounded-2xl border border-line bg-field p-6 text-sm text-muted">
                    Loading cafeteria menu…
                </div>
            ) : error ? (
                <div className="space-y-3">
                    <Alert>{errorMessage(error)}</Alert>
                    <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                        Retry
                    </Button>
                </div>
            ) : !cafeteria ? (
                <EmptyState title="Cafeteria not found">
                    This cafeteria is unavailable or no longer active.
                </EmptyState>
            ) : (
                <div className="space-y-6">
                    <section className="rounded-2xl border border-line bg-field p-5 shadow-xs">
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
                                <strong className="font-medium text-ink">
                                    {formatDate(cafeteria.createdAt)}
                                </strong>
                            </p>
                        </div>
                    </section>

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
                            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {displayedMenuItems.map((item, index) => {
                                    const id = item.itemId ?? item.id ?? index;
                                    const isAvailable = resolveMenuAvailability(item, isCustomer);
                                    const pendingRemovedIds = [
                                        ...(removedIngredientsByItem[id] ?? []),
                                    ].sort((a, b) => a - b);
                                    const qtyInCart = cart.quantityOf(id, pendingRemovedIds);
                                    const atStockLimit =
                                        typeof item.quantity === "number" && qtyInCart >= item.quantity;
                                    const ingredients = item.ingredients ?? [];

                                    const employeeRow =
                                        user.role === "EMPLOYEE"
                                            ? employeeStock.find((s) => s.itemId === id)
                                            : undefined;
                                    const recipeText = recipeTextFor(item, id);
                                    const imageUrl = item.imageUrl?.trim() || null;
                                    const description = item.description?.trim() || null;

                                    return (
                                        <article
                                            key={id}
                                            className="flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-line bg-field shadow-xs"
                                        >
                                            <div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPreviewItem({
                                                            id,
                                                            item,
                                                            imageUrl,
                                                            description,
                                                            recipeText,
                                                            isAvailable,
                                                        })
                                                    }
                                                    className="group relative block aspect-[4/3] w-full overflow-hidden border-b border-line bg-sand text-left"
                                                >
                                                    {imageUrl ? (
                                                        <img
                                                            src={imageUrl}
                                                            alt={item.name}
                                                            loading="lazy"
                                                            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center text-sm font-medium text-muted">
                                                            No photo
                                                        </div>
                                                    )}
                                                </button>

                                                <div className="p-4">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <h4 className="line-clamp-1 text-base font-semibold text-ink">
                                                            {item.name}
                                                        </h4>
                                                        {user.role === "EMPLOYEE" ? (
                                                            <span
                                                                className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                                    employeeRow?.visibleOnMenu
                                                                        ? "border-emerald-300 bg-success-bg text-success-text"
                                                                        : "border-amber-300 bg-warn-bg text-warn-text"
                                                                }`}
                                                            >
                                                                {employeeRow?.visibleOnMenu
                                                                    ? "Shown to customers"
                                                                    : "Hidden from customers"}
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                                                                    isAvailable
                                                                        ? "border-emerald-300 bg-success-bg text-success-text"
                                                                        : "border-rose-300 bg-danger-bg text-danger-text"
                                                                }`}
                                                            >
                                                                {isAvailable ? "Available" : "Unavailable"}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <p className="mt-1.5 text-sm font-semibold tabular-nums text-ink">
                                                        {formatPrice(item.price)}
                                                    </p>

                                                    {description && (
                                                        <p className="mt-1.5 line-clamp-2 text-xs text-muted">
                                                            {description}
                                                        </p>
                                                    )}

                                                    {recipeText && (
                                                        <p className="mt-1.5 line-clamp-2 border-b border-line pb-2.5 text-xs text-muted">
                                                            Recipe: {recipeText}
                                                        </p>
                                                    )}

                                                    {user.role === "EMPLOYEE" && employeeRow && (
                                                        <div className="mt-2.5 space-y-1">
                                                            <p className="text-xs text-muted">
                                                                In stock: {employeeRow.quantity}
                                                                {!employeeRow.itemActiveInCatalog &&
                                                                    " · Removed from catalog"}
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

                                                    {isCustomer && isAvailable && ingredients.length > 0 && (
                                                        <div className="mt-3 space-y-1.5">
                                                            <p className="text-xs font-medium text-muted">
                                                                Ingredients:
                                                            </p>
                                                            <div className="flex flex-wrap gap-1.5">
                                                                {ingredients.map((ing, ingIdx) => {
                                                                    const ingId = getIngredientId(ing, ingIdx);
                                                                    const removable = isIngredientRemovable(ing);
                                                                    const isRemoved =
                                                                        removable && pendingRemovedIds.includes(ingId);

                                                                    return (
                                                                        <button
                                                                            key={`${ingId}-${ingIdx}`}
                                                                            type="button"
                                                                            disabled={!removable}
                                                                            onClick={() =>
                                                                                toggleRemoveIngredient(id, ingId, removable)
                                                                            }
                                                                            title={
                                                                                removable
                                                                                    ? isRemoved
                                                                                        ? "Click to keep ingredient"
                                                                                        : "Click to remove ingredient"
                                                                                    : "Required ingredient"
                                                                            }
                                                                            className={`rounded-lg border px-2 py-0.5 text-xs transition-colors ${
                                                                                !removable
                                                                                    ? "cursor-not-allowed border-line bg-sand text-muted"
                                                                                    : isRemoved
                                                                                        ? "border-rose-300 bg-danger-bg text-danger-text line-through"
                                                                                        : "border-line bg-field text-ink hover:bg-sand"
                                                                            }`}
                                                                        >
                                                                            {ing.name}
                                                                            {!removable
                                                                                ? " (fixed)"
                                                                                : isRemoved
                                                                                    ? " (removed)"
                                                                                    : ""}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {isCustomer && isAvailable && !isPaused && (
                                                <div className="px-4 pb-4 pt-2">
                                                    {qtyInCart === 0 ? (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            className="w-full justify-center"
                                                            onClick={() => addToCart(item, id, 1)}
                                                        >
                                                            + Add to Order
                                                        </Button>
                                                    ) : (
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2">
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    onClick={() => {
                                                                        if (qtyInCart === 1) {
                                                                            setPendingCardRemove({
                                                                                itemId: id,
                                                                                removedIngredientIds: pendingRemovedIds,
                                                                                lineName: item.name,
                                                                            });
                                                                        } else {
                                                                            cart.setQty(id, qtyInCart - 1, pendingRemovedIds);
                                                                        }
                                                                    }}
                                                                >
                                                                    -
                                                                </Button>
                                                                <span className="min-w-6 text-center text-sm font-semibold tabular-nums text-ink">
                                                                    {qtyInCart}
                                                                </span>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    onClick={() => addToCart(item, id, 1)}
                                                                    disabled={atStockLimit}
                                                                >
                                                                    +
                                                                </Button>
                                                            </div>
                                                            <div className="text-right text-xs font-medium">
                                                                <p className="tabular-nums text-muted">
                                                                    Subtotal: {formatPrice(item.price * qtyInCart)}
                                                                </p>
                                                                {atStockLimit && (
                                                                    <p role="status" className="text-warn-text">
                                                                        Max quantity reached
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>
            )}

            {isCustomer && cart.totalCount > 0 && !cartOpen && (
                <div className="fixed inset-x-4 bottom-4 z-40 sm:hidden">
                    <Button type="button" className="w-full shadow-lg" onClick={() => setCartOpen(true)}>
                        View cart · {cart.totalCount} · {formatPrice(cart.totalPrice)}
                    </Button>
                </div>
            )}

            {isCustomer && cartOpen && (
                <CartDrawer
                    cafeteriaId={cafeteriaId}
                    cafeteriaName={cafeteria?.name}
                    cart={cart}
                    onClose={() => setCartOpen(false)}
                    onOrdered={(order) => {
                        const itemsSummary = formatCartLinesSummary();
                        historyStore.recordCustomerAction({
                            customerEmail: user.email,
                            actionType: "ORDER",
                            order: `#${order.orderId}`,
                            orderStatus: order.status ?? "PENDING",
                            cafeteriaName: cafeteria?.name ?? `Cafeteria #${cafeteriaId}`,
                            details: `Placed Order #${order.orderId}${itemsSummary ? `: ${itemsSummary}` : ""} — Total: ${formatPrice(order.totalAmount)}.`,
                        });
                        setCartOpen(false);
                        setRemovedIngredientsByItem({});
                        toast.success(
                            `Order #${order.orderId} placed! Total: ${formatPrice(order.totalAmount)}`,
                        );
                        navigate(paths.customerOrders);
                    }}
                />
            )}

            {pendingCardRemove && (
                <ConfirmDialog
                    title="Remove this item?"
                    confirmLabel="Remove"
                    confirmVariant="danger"
                    onConfirm={async () => {
                        cart.setQty(
                            pendingCardRemove.itemId,
                            0,
                            pendingCardRemove.removedIngredientIds,
                        );
                        setPendingCardRemove(null);
                    }}
                    onClose={() => setPendingCardRemove(null)}
                >
                    <p>
                        This is the last unit of <strong>{pendingCardRemove.lineName}</strong> in
                        your order. Remove it from your cart?
                    </p>
                </ConfirmDialog>
            )}

            {isCustomer && removedSummary.length > 0 && (
                <div className="mt-4 rounded-2xl border border-line bg-field p-4 text-xs text-muted">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                            Customized removals selected:{" "}
                            <strong className="text-ink">
                                {removedSummary
                                    .map((r) => `${r.name} (no ${r.removed.join(", ")})`)
                                    .join(" · ")}
                            </strong>
                        </span>
                        {orderError && <span className="text-danger-text">{orderError}</span>}
                        {cart.items.length > 0 && (
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={submittingOrder}
                                onClick={() => void handleQuickOrderWithRemovals()}
                            >
                                {submittingOrder ? "Ordering…" : "Place order with removals"}
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {previewItem && (
                <Dialog
                    title={previewItem.item.name}
                    onClose={() => setPreviewItem(null)}
                    footer={
                        <>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setPreviewItem(null)}
                            >
                                Close
                            </Button>
                            {isCustomer && previewItem.isAvailable && !isPaused && (
                                <Button
                                    type="button"
                                    onClick={() => {
                                        addToCart(previewItem.item, previewItem.id, 1);
                                        setPreviewItem(null);
                                    }}
                                >
                                    + Add to Order
                                </Button>
                            )}
                        </>
                    }
                >
                    <div className="space-y-3 text-sm">
                        {previewItem.imageUrl && (
                            <img
                                src={previewItem.imageUrl}
                                alt={previewItem.item.name}
                                className="aspect-[4/3] w-full rounded-xl object-cover"
                            />
                        )}
                        <p className="font-semibold text-ink">{formatPrice(previewItem.item.price)}</p>
                        {previewItem.description && (
                            <p className="text-muted">{previewItem.description}</p>
                        )}
                        {previewItem.recipeText && (
                            <p className="text-xs text-muted">Recipe: {previewItem.recipeText}</p>
                        )}
                    </div>
                </Dialog>
            )}
        </>
    );
}