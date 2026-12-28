import { request } from "./http";

export type IngredientBaseUnit = "KG" | "L" | "PCS";

export type IngredientMovementType =
    | "CENTRAL_ADJUSTMENT"
    | "TRANSFER_OUT"
    | "TRANSFER_IN"
    | "ORDER_DEDUCTION"
    | "ORDER_CANCEL_RESTORE";

export interface Ingredient {
    ingredientId: number;
    name: string;
    baseUnit: IngredientBaseUnit;
    buyPrice: number;
    stockQuantity: number;
    active?: boolean;
    deletedAt?: string | null;
}

export interface CreateIngredientRequest {
    name: string;
    baseUnit: IngredientBaseUnit;
    buyPrice: number;
    stockQuantity: number;
}

export interface UpdateIngredientRequest {
    name: string;
    baseUnit: IngredientBaseUnit;
    buyPrice: number;
    /** Added to the central stock; 0 leaves it unchanged. */
    quantityToAdd: number;
}

/** What an employee sees of the central stock when pulling ingredients. */
export interface CentralIngredient {
    ingredientId: number;
    name: string;
    baseUnit: IngredientBaseUnit;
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
    movementId: number;
    movementType: IngredientMovementType;
    ingredientId: number;
    ingredientName: string;
    /** null = the central stock. */
    cafeteriaId: number | null;
    cafeteriaName: string | null;
    previousQuantity: number;
    newQuantity: number;
    changedQuantity: number;
    unit: IngredientBaseUnit;
    performedByUserId: number;
    performedByName: string;
    orderId: number | null;
    updatedAt: string;
    discardedQuantity: number;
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
    /** Active central ingredients an employee can pull from. */
    centralList(signal?: AbortSignal): Promise<CentralIngredient[]> {
        return request<CentralIngredient[]>("/api/employee/ingredients", { signal });
    },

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
    adminAuditLogs(signal?: AbortSignal): Promise<IngredientStockUpdateLog[]> {
        return request<IngredientStockUpdateLog[]>("/api/admin/ingredients/history", { signal });
    },

    cafeteriaAuditLogs(
        cafeteriaId: number,
        signal?: AbortSignal,
    ): Promise<IngredientStockUpdateLog[]> {
        return request<IngredientStockUpdateLog[]>(
            `/api/employee/cafeterias/${cafeteriaId}/ingredients/history`,
            { signal },
        );
    },
};