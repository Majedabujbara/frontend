/**
 * Backend: item/ItemController — /api/admin/items (ADMIN only)
 */
import { request } from "./http";

export type RecipeUnit = "G" | "KG" | "ML" | "L" | "PCS";

export interface RecipeIngredientInput {
  ingredientId: number;
  quantity: number;
  unit: RecipeUnit;
  isRemovable: boolean;
}

export interface RecipeIngredientResponse extends RecipeIngredientInput {
  name?: string;
}

export interface UpdateItemRecipeRequest {
  ingredients: RecipeIngredientInput[];
}

export interface Item {
  itemId: number;
  name: string;
  /** BigDecimal on the backend (scale 2), serialized as a JSON number. */
  price: number;
  /** Always true: inactive items are never returned. */
  active: boolean;
  /** Short menu description (max 500 chars). */
  description?: string | null;
  /** Absolute image URL (max 500 chars), or null when the item has no picture. */
  imageUrl?: string | null;
  /** Recipe ingredients (for FE #27/#29 customization). */
  ingredients?: RecipeIngredientResponse[];
}

/** Same shape for create and update. */
export interface ItemRequest {
  /** 2–120 characters; trimmed and unique (case-insensitive) among active items. */
  name: string;
  /** ≥ 0.01, at most 8 integer digits and 2 decimals. */
  price: number;
  /** Optional, ≤ 500 characters; blank is stored as null. */
  imageUrl?: string | null;
  /** Optional, ≤ 500 characters; blank is stored as null. */
  description?: string | null;
}

export const itemsApi = {
  list: (signal?: AbortSignal) =>
      request<Item[]>("/api/admin/items", { signal }),

  /** EMPLOYEE read-only catalog of active items (with recipes). */
  employeeCatalog: (signal?: AbortSignal) =>
      request<Item[]>("/api/employee/catalog-items", { signal }),

  get: (id: number, signal?: AbortSignal) =>
      request<Item>(`/api/admin/items/${id}`, { signal }),

  create: (body: ItemRequest) =>
      request<Item>("/api/admin/items", { method: "POST", body }),

  update: (id: number, body: ItemRequest) =>
      request<Item>(`/api/admin/items/${id}`, { method: "PUT", body }),

  /** Set or replace an item's recipe; pass { ingredients: [] } for items without a recipe. */
  updateRecipe: (itemId: number, body: UpdateItemRecipeRequest) =>
      request<Item>(`/api/admin/items/${itemId}/recipe`, { method: "PUT", body }),

  /** Soft delete (sets active = false). */
  remove: (id: number) =>
      request<void>(`/api/admin/items/${id}`, { method: "DELETE" }),
};