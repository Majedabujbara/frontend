import { ApiError, request } from "./http";

/** Payment methods the backend accepts when confirming a payment. */
export type PaymentMethod = "CASH" | "VISA";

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
    paymentMethod: PaymentMethod | string;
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

/**
 * True when the backend refused an action because the order changed meanwhile (409),
 * e.g. it was accepted or cancelled by someone else. The caller should reload its list.
 */
export function isConflict(err: unknown): boolean {
    return err instanceof ApiError && err.status === 409;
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
        paymentMethod: PaymentMethod = "CASH",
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