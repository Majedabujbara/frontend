import { ApiError, request } from "./http";

export type OrderStatus = "PENDING" | "ACCEPTED" | "COMPLETED" | "CANCELLED";

export interface OrderItemInput {
    itemId: number;
    quantity: number;
    removedIngredientIds?: number[];
}

export interface CreateOrderRequest {
    cafeteriaId: number;
    items: OrderItemInput[];
}

export interface RemovedIngredient {
    ingredientId?: number;
    id?: number;
    name: string;
}

export interface OrderItemResponse {
    itemId?: number;
    itemName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    removedIngredients?: RemovedIngredient[];
}

export interface OrderResponse {
    orderId: number;
    cafeteriaId: number;
    cafeteriaName: string;
    status: OrderStatus;
    totalAmount: number;
    createdAt?: string;
    items?: OrderItemResponse[];
}

export interface ReceiptResponse {
    receiptId?: number;
    receiptNumber?: string;
    orderId: number;
    cafeteriaName?: string;
    status?: OrderStatus;
    items?: OrderItemResponse[];
    totalAmount: number;
    paymentMethod: "CASH" | string;
    paymentDateTime?: string;
    issuedAt?: string;
}

export interface ConfirmPaymentResponse {
    orderId: number;
    orderStatus: OrderStatus;
    payment?: {
        paymentId: number;
        receiptId: number;
        paymentMethod: string;
        amount: number;
        paidAt?: string;
    };
    receipt?: {
        receiptId: number;
        receiptNumber: string;
        orderId: number;
        cafeteriaName: string;
        totalAmount: number;
        issuedAt?: string;
    };
}

export function isConflict(err: unknown): boolean {
    return err instanceof ApiError && err.status === 409;
}

export const ordersApi = {
    // --- Customer APIs ---
    create(payload: CreateOrderRequest, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>("/api/customer/orders", {
            method: "POST",
            body: payload,
            signal,
        });
    },

    myOrders(signal?: AbortSignal): Promise<OrderResponse[]> {
        return request<OrderResponse[]>("/api/orders/my", { signal });
    },

    getById(orderId: number, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>(`/api/orders/${orderId}`, { signal });
    },

    cancelMyOrder(orderId: number, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>(`/api/orders/${orderId}/cancel`, {
            method: "POST",
            signal,
        });
    },

    myReceipts(signal?: AbortSignal): Promise<ReceiptResponse[]> {
        return request<ReceiptResponse[]>("/api/customer/receipts", { signal });
    },

    getReceiptById(receiptId: number, signal?: AbortSignal): Promise<ReceiptResponse> {
        return request<ReceiptResponse>(`/api/customer/receipts/${receiptId}`, { signal });
    },

    async getReceiptByOrderId(orderId: number, signal?: AbortSignal): Promise<ReceiptResponse> {
        try {
            return await request<ReceiptResponse>(`/api/orders/${orderId}/receipt`, { signal });
        } catch {
            const receipts = await request<ReceiptResponse[]>("/api/customer/receipts", { signal });
            const match = receipts.find((r) => r.orderId === orderId);
            if (!match) {
                throw new ApiError(404, `Receipt not found for order #${orderId}`);
            }
            if (!match.receiptId) {
                return match;
            }
            return request<ReceiptResponse>(`/api/customer/receipts/${match.receiptId}`, { signal });
        }
    },

    getReceipt(orderId: number, signal?: AbortSignal): Promise<ReceiptResponse> {
        return this.getReceiptByOrderId(orderId, signal);
    },

    // --- Employee APIs ---
    employeeOrders(status?: OrderStatus | "ALL", signal?: AbortSignal): Promise<OrderResponse[]> {
        const query = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
        return request<OrderResponse[]>(`/api/employee/orders${query}`, { signal });
    },

    employeeOrderById(orderId: number, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>(`/api/employee/orders/${orderId}`, { signal });
    },

    acceptOrder(orderId: number, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>(`/api/employee/orders/${orderId}/accept`, {
            method: "PATCH",
            signal,
        });
    },

    cancelEmployeeOrder(orderId: number, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>(`/api/orders/${orderId}/cancel`, {
            method: "POST",
            signal,
        });
    },

    confirmPayment(
        orderId: number,
        paymentMethod: "CASH" = "CASH",
        signal?: AbortSignal,
    ): Promise<ConfirmPaymentResponse> {
        return request<ConfirmPaymentResponse>(`/api/employee/orders/${orderId}/confirm-payment`, {
            method: "POST",
            body: { paymentMethod },
            signal,
        });
    },

    employeeReceipts(signal?: AbortSignal): Promise<ReceiptResponse[]> {
        return request<ReceiptResponse[]>("/api/employee/receipts", { signal });
    },
};