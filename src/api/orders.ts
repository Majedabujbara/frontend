import { ApiError, request } from "./http";

export type OrderStatus = "PENDING" | "ACCEPTED" | "COMPLETED" | "CANCELLED";

export interface OrderItemInput {
    itemId: number;
    quantity: number;
}

export interface CreateOrderRequest {
    cafeteriaId: number;
    items: OrderItemInput[];
}

export interface OrderItemResponse {
    itemId?: number;
    itemName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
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
    receiptId: number;
    receiptNumber: string;
    orderId: number;
    cafeteriaName: string;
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

/** Extract error `code` if returned by backend (e.g. INSUFFICIENT_STOCK, 409 conflict). */
export function getErrorCode(err: unknown): string | undefined {
    if (!err || typeof err !== "object") return undefined;
    const record = err as Record<string, unknown>;
    if (typeof record.code === "string") return record.code;
    if (err instanceof ApiError && record.details && typeof record.details === "object") {
        const details = record.details as Record<string, unknown>;
        if (typeof details.code === "string") return details.code;
    }
    return undefined;
}

export const ordersApi = {
    // --- Customer APIs ---
    create(payload: CreateOrderRequest, signal?: AbortSignal): Promise<OrderResponse> {
        return request<OrderResponse>("/api/orders", {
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
            method: "PATCH",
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
        const receipts = await request<ReceiptResponse[]>("/api/customer/receipts", { signal });
        const match = receipts.find((r) => r.orderId === orderId);
        if (!match) {
            throw new ApiError(404, `Receipt not found for order #${orderId}`);
        }
        return request<ReceiptResponse>(`/api/customer/receipts/${match.receiptId}`, { signal });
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
        return request<OrderResponse>(`/api/employee/orders/${orderId}/cancel`, {
            method: "PATCH",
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