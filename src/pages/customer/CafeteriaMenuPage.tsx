import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
import { useAsync } from "@/lib/useAsync";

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
                title={cafeteria?.name ?? "Cafeteria Menu"}
                description={
                    cafeteria
                        ? `Phone ${cafeteria.phone} · Serving since ${formatDate(cafeteria.createdAt)}`
                        : "Browse the menu and order ahead."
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