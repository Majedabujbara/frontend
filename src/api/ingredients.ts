import { request } from "./http";
import type { RecipeUnit } from "./items";

export type IngredientBaseUnit = "KG" | "L" | "PCS";

export type IngredientStockActionType =
    | "ADMIN_PULL"
    | "ORDER_DEDUCTION"
    | "ORDER_CANCEL_RESTORE"
    | "MANUAL_ADJUSTMENT"
    | "SOFT_DELETE"
    | "RESTORE";

export interface Ingredient {
    ingredientId: number;
    name: string;
    baseUnit: IngredientBaseUnit;
    unitPrice: number;
    stockQuantity: number;
    active?: boolean;
    deletedAt?: string | null;
}

export interface CreateIngredientRequest {
    name: string;
    baseUnit: IngredientBaseUnit;
    unitPrice: number;
    stockQuantity: number;
}

export interface UpdateIngredientRequest {
    name: string;
    baseUnit: IngredientBaseUnit;
    unitPrice: number;
    stockQuantity: number;
}

export interface CafeteriaIngredientStock {
    cafeteriaIngredientId?: number;
    cafeteriaId: number;
    ingredientId: number;
    ingredientName: string;
    baseUnit: IngredientBaseUnit;
    quantity: number;
    active?: boolean;
    deletedAt?: string | null;
}

export interface PullCafeteriaIngredientRequest {
    ingredientId: number;
    quantity: number;
}

export interface IngredientStockUpdateLog {
    id: number;
    ingredientId: number;
    ingredientName: string;
    cafeteriaId: number | null;
    actionType: IngredientStockActionType | string;
    quantityBefore: number;
    quantityAfter: number;
    unit: IngredientBaseUnit | RecipeUnit | string;
    performedByUserId?: number;
    createdAt: string;
}

export interface IngredientAuditFilters {
    cafeteriaId?: number;
    ingredientId?: number;
    actionType?: IngredientStockActionType | string;
    from?: string;
    to?: string;
}

function buildAuditQuery(filters?: IngredientAuditFilters): string {
    if (!filters) return "";
    const params = new URLSearchParams();
    if (filters.cafeteriaId != null) params.set("cafeteriaId", String(filters.cafeteriaId));
    if (filters.ingredientId != null) params.set("ingredientId", String(filters.ingredientId));
    if (filters.actionType) params.set("actionType", filters.actionType);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
}

export const ingredientsApi = {
    // --- Admin Catalog (Task 01 / Task 08) ---
    adminList(includeDeleted = false, signal?: AbortSignal): Promise<Ingredient[]> {
        const query = includeDeleted ? "?includeDeleted=true" : "?includeDeleted=false";
        return request<Ingredient[]>(`/api/admin/ingredients${query}`, { signal });
    },

    adminCreate(body: CreateIngredientRequest): Promise<Ingredient> {
        return request<Ingredient>("/api/admin/ingredients", { method: "POST", body });
    },

    adminUpdate(ingredientId: number, body: UpdateIngredientRequest): Promise<Ingredient> {
        return request<Ingredient>(`/api/admin/ingredients/${ingredientId}`, {
            method: "PUT",
            body,
        });
    },

    adminSoftDelete(ingredientId: number): Promise<void> {
        return request<void>(`/api/admin/ingredients/${ingredientId}`, { method: "DELETE" });
    },

    adminRestore(ingredientId: number): Promise<Ingredient> {
        return request<Ingredient>(`/api/admin/ingredients/${ingredientId}`, { method: "POST" });
    },

    // --- Employee Cafeteria Stock (Task 02 / Task 07) ---
    cafeteriaList(cafeteriaId: number, signal?: AbortSignal): Promise<CafeteriaIngredientStock[]> {
        return request<CafeteriaIngredientStock[]>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredients`,
            { signal },
        );
    },

    pullToCafeteria(
        cafeteriaId: number,
        body: PullCafeteriaIngredientRequest,
    ): Promise<CafeteriaIngredientStock> {
        return request<CafeteriaIngredientStock>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredients`,
            { method: "POST", body },
        );
    },

    softDeleteInCafeteria(cafeteriaId: number, ingredientId: number): Promise<void> {
        return request<void>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredients/${ingredientId}`,
            { method: "DELETE" },
        );
    },

    restoreInCafeteria(
        cafeteriaId: number,
        ingredientId: number,
    ): Promise<CafeteriaIngredientStock> {
        return request<CafeteriaIngredientStock>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredients/${ingredientId}`,
            { method: "POST" },
        );
    },

    // --- Read-Only Audit Logs (Task 04 / Task 07 / Task 08) ---
    adminAuditLogs(
        filters?: IngredientAuditFilters,
        signal?: AbortSignal,
    ): Promise<IngredientStockUpdateLog[]> {
        return request<IngredientStockUpdateLog[]>(
            `/api/admin/ingredient-stock-updates${buildAuditQuery(filters)}`,
            { signal },
        );
    },

    cafeteriaAuditLogs(
        cafeteriaId: number,
        filters?: Omit<IngredientAuditFilters, "cafeteriaId">,
        signal?: AbortSignal,
    ): Promise<IngredientStockUpdateLog[]> {
        return request<IngredientStockUpdateLog[]>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredient-stock-updates${buildAuditQuery(filters)}`,
            { signal },
        );
    },
};