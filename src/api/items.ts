/**
 * Backend: item/ItemController — /api/admin/items (ADMIN only)
 *
 * Only active items are ever returned. Deleting is a soft delete (active = false),
 * after which the item is no longer listed or retrievable and its name can be reused.
 * There is no endpoint for non-admin roles to read items.
 */
import { request } from "./http";

export interface Item {
  itemId: number;
  name: string;
  /** BigDecimal on the backend (scale 2), serialized as a JSON number. */
  price: number;
  /** Always true: inactive items are never returned. */
  active: boolean;
  /** Absolute image URL (max 500 chars), or null when the item has no picture. */
  imageUrl?: string | null;
  /** Short menu description (max 500 chars). */
  description?: string | null;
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
  list: (signal?: AbortSignal) => request<Item[]>("/api/admin/items", { signal }),
  get: (id: number, signal?: AbortSignal) => request<Item>(`/api/admin/items/${id}`, { signal }),
  create: (body: ItemRequest) => request<Item>("/api/admin/items", { method: "POST", body }),
  update: (id: number, body: ItemRequest) =>
      request<Item>(`/api/admin/items/${id}`, { method: "PUT", body }),
  /** Soft delete (sets active = false). */
  remove: (id: number) => request<void>(`/api/admin/items/${id}`, { method: "DELETE" }),
};