/**
 * Backend: stock/StockController — /api/employee/inventory (EMPLOYEE only)
 *          stockupdate/StockUpdateController — /api/employee/inventory/history (EMPLOYEE only)
 *
 * Every call works on the signed-in employee's own cafeteria: the backend takes the
 * cafeteria from the access token, so it is never sent from here.
 * Quantities can only grow (initial quantity, then replenishment); there is no
 * decrease or delete endpoint, and prices always come from the shared catalog.
 */
import { request } from "./http";
import type { Item } from "./items";

export interface StockRecord {
  stockId: number;
  cafeteriaId: number;
  itemId: number;
  itemName: string;
  /** Shared catalog price (BigDecimal, scale 2). */
  itemPrice: number;
  /** False once the admin removed the item from the shared catalog; the stock stays until it runs out. */
  itemActiveInCatalog: boolean;
  quantity: number;
  /** Always true in the list: inactive stock is never returned. */
  stockActive: boolean;
  /** Whether the employee chose to show this product on the customer menu. */
  visibleOnMenu: boolean;
}

export interface AddStockRequest {
  /** An active catalog item this cafeteria does not stock yet (else 400 / 409). */
  catalogItemId: number;
  /** Whole number ≥ 1 and ≤ 10000 (matches backend AddStockRequest validation). */
  initialQuantity: number;
}

export interface ReplenishStockRequest {
  /** Whole number ≥ 1 and ≤ 10000, added to the current quantity. */
  quantity: number;
}

export interface SetMenuVisibilityRequest {
  visibleOnMenu: boolean;
}

export interface StockUpdateHistoryItem {
  stockUpdateId: number;
  stockId: number;
  itemId: number;
  itemName: string;
  employeeId: number;
  employeeName: string;
  previousQuantity: number;
  newQuantity: number;
  addedQuantity: number;
  updatedAt: string;
}

export const inventoryApi = {
  /** The cafeteria's active stock. */
  list: (signal?: AbortSignal) => request<StockRecord[]>("/api/employee/inventory", { signal }),

  /** Active catalog items not yet in this cafeteria's stock. */
  availableItems: (signal?: AbortSignal) =>
      request<Item[]>("/api/employee/inventory/available-items", { signal }),

  /** 201 with the new record; 409 if the item is already stocked. */
  add: (body: AddStockRequest) =>
      request<StockRecord>("/api/employee/inventory", { method: "POST", body }),

  /** Returns the record with the new total; 400 if the item was removed from the catalog. */
  replenish: (stockId: number, body: ReplenishStockRequest) =>
      request<StockRecord>(`/api/employee/inventory/${stockId}/replenish`, { method: "POST", body }),

  /** Show or hide a stocked product on the customer menu. */
  setMenuVisibility: (stockId: number, body: SetMenuVisibilityRequest) =>
      request<StockRecord>(`/api/employee/inventory/${stockId}/visibility`, {
        method: "PATCH",
        body,
      }),

  /** Persisted stock replenishment history for the employee's cafeteria. */
  history: (signal?: AbortSignal) =>
      request<StockUpdateHistoryItem[]>("/api/employee/inventory/history", { signal }),
};