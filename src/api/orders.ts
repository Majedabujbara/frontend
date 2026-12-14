/**
 * Backend:
 *   order/OrderController           — /api/orders                    (CUSTOMER only)
 *   order/EmployeeOrderController   — /api/employee/orders           (EMPLOYEE only)
 *   payment/CustomerReceiptController — /api/customer/receipts       (CUSTOMER only)
 *   payment/EmployeeReceiptController — /api/employee/receipts       (EMPLOYEE only)
 *
 * The customer id and the employee's cafeteria always come from the access token,
 * so they are never sent from here.
 *
 * Order lifecycle: PENDING → ACCEPTED → COMPLETED, or PENDING → CANCELLED.
 * Accept and cancel are allowed only while PENDING; confirm-payment only while ACCEPTED.
 * Any other transition is answered with 409.
 */
import { request } from "./http";

export type OrderStatus = "PENDING" | "ACCEPTED" | "COMPLETED" | "CANCELLED";
export type PaymentMethod = "CASH";

export interface OrderItem {
  itemId: number | null;
  itemName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/** Same shape for the customer (OrderResponse) and employee (EmployeeOrderResponse) APIs. */
export interface Order {
  orderId: number;
  cafeteriaId: number;
  cafeteriaName: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  items: OrderItem[];
}

export interface CreateOrderRequest {
  cafeteriaId: number;
  /** Quantities must be whole JSON integers ≥ 1 (1.5 or "2" are rejected with 400). */
  items: { itemId: number; quantity: number }[];
}

export interface ReceiptItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

/** Same shape for the customer and employee receipt lists. */
export interface Receipt {
  receiptId: number;
  receiptNumber: string;
  orderId: number;
  cafeteriaName: string;
  items: ReceiptItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentDateTime: string;
}

export interface ConfirmPaymentResponse {
  orderId: number;
  orderStatus: OrderStatus;
  receipt: {
    receiptId: number;
    receiptNumber: string;
    orderId: number;
    cafeteriaName: string;
    totalAmount: number;
    issuedAt: string;
    items: ReceiptItem[];
  };
  payment: {
    paymentId: number;
    paymentMethod: PaymentMethod;
    amount: number;
    paidAt: string;
    confirmedByEmployeeId: number;
    confirmedByEmployeeName: string;
  };
}

/** CUSTOMER: place and follow their own orders. */
export const ordersApi = {
  /** 201 with the new PENDING order; 409 if there is not enough stock, 400 if an item is unavailable. */
  create: (body: CreateOrderRequest) => request<Order>("/api/orders", { method: "POST", body }),

  /** The customer's own orders, newest first. */
  my: (signal?: AbortSignal) => request<Order[]>("/api/orders/my", { signal }),

  /** One of the customer's own orders (404 for anyone else's). */
  get: (orderId: number, signal?: AbortSignal) => request<Order>(`/api/orders/${orderId}`, { signal }),

  /** PENDING only (409 otherwise); the stock is returned. */
  cancel: (orderId: number) => request<Order>(`/api/orders/${orderId}/cancel`, { method: "PATCH" }),
};

/** EMPLOYEE: manage the orders of the employee's own cafeteria. */
export const employeeOrdersApi = {
  list: (status?: OrderStatus, signal?: AbortSignal) =>
    request<Order[]>(`/api/employee/orders${status ? `?status=${status}` : ""}`, { signal }),

  get: (orderId: number, signal?: AbortSignal) =>
    request<Order>(`/api/employee/orders/${orderId}`, { signal }),

  /** PENDING → ACCEPTED. */
  accept: (orderId: number) =>
    request<Order>(`/api/employee/orders/${orderId}/accept`, { method: "PATCH" }),

  /** PENDING → CANCELLED; the stock is returned. */
  cancel: (orderId: number) =>
    request<Order>(`/api/employee/orders/${orderId}/cancel`, { method: "PATCH" }),

  /** ACCEPTED → COMPLETED: records the cash payment and issues the receipt (201). */
  confirmPayment: (orderId: number) =>
    request<ConfirmPaymentResponse>(`/api/employee/orders/${orderId}/confirm-payment`, {
      method: "POST",
    }),
};

export const receiptsApi = {
  /** CUSTOMER: their own receipts, newest first. */
  my: (signal?: AbortSignal) => request<Receipt[]>("/api/customer/receipts", { signal }),

  /** CUSTOMER: one of their own receipts (404 for anyone else's). */
  myOne: (receiptId: number, signal?: AbortSignal) =>
    request<Receipt>(`/api/customer/receipts/${receiptId}`, { signal }),

  /** EMPLOYEE: the receipts of the employee's cafeteria, newest first. */
  cafeteria: (signal?: AbortSignal) => request<Receipt[]>("/api/employee/receipts", { signal }),
};
