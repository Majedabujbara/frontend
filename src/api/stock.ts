import { request } from "./http";

export interface AddStockRequest {
    itemId: number;
    initialQuantity: number;
}

export interface StockResponse {
    stockId: number;
    cafeteriaId: number;
    itemId: number;
    itemName: string;
    itemPrice: number;
    itemActiveInCatalog: boolean;
    quantity: number;
    stockActive: boolean;
}

export interface StockHistoryRecord {
    id: string;
    stockId: number;
    itemId: number;
    itemName: string;
    quantityAdded: number;
    resultingQuantity: number;
    timestamp: string;
}

export const stockApi = {
    listMyInventory: (signal?: AbortSignal) =>
        request<StockResponse[]>("/api/employee/inventory", { signal }),

    addToMyInventory: (body: AddStockRequest) =>
        request<StockResponse>("/api/employee/inventory", {
            method: "POST",
            body,
        }),
};