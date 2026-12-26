/**
 * Backend: item/ItemController — /api/admin/items (ADMIN only)
 */
import { request } from "./http";

export type RecipeUnit = "G" | "ML" | "PCS";

export interface RecipeIngredientInput {
  ingredientId: number;
  quantityRequired: number;
  unit: RecipeUnit;
  isRemovable: boolean;
}

export interface RecipeIngredientResponse extends RecipeIngredientInput {
  ingredientName?: string;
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
  ingredients?: RecipeIngredientResponse[];
}

/** Same shape for create and update. */
export interface ItemRequest {
  /** 2–120 characters; trimmed and unique (case-insensitive) among active items. */
  name: string;
  /** ≥ 0.01, at most 8 integer digits and 2 decimals. */
  price: number;
}

export const itemsApi = {
  list: (signal?: AbortSignal) =>
      request<Item[]>("/api/admin/items", { signal }),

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