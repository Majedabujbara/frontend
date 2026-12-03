/**
 * Backend: item/ItemController — /api/items
 *
 * The backend currently exposes no create endpoint (no POST /api/items), and
 * only active items are returned. Update/delete are not role-restricted on the
 * backend; the UI limits them to admins.
 */
import { request } from "./http";

export interface Item {
  itemId: number;
  name: string;
  /** BigDecimal on the backend, serialised as a JSON number. */
  price: number;
  active: boolean;
}

export interface UpdateItemRequest {
  name: string;
  /** > 0, at most 8 integer digits and 2 decimals. */
  price: number;
}

export const itemsApi = {
  list: (signal?: AbortSignal) => request<Item[]>("/api/items", { signal }),
  get: (id: number, signal?: AbortSignal) => request<Item>(`/api/items/${id}`, { signal }),
  update: (id: number, body: UpdateItemRequest) =>
    request<Item>(`/api/items/${id}`, { method: "PUT", body }),
  /** Soft delete (sets active = false). */
  remove: (id: number) => request<void>(`/api/items/${id}`, { method: "DELETE" }),
};
