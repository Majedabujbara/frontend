import { apiRequest, type ApiError } from "./apiClient.ts";

export interface CatalogItem {
    id: number;
    name: string;
    price: number;
    active: boolean;
}

export interface ItemPayload {
    name: string;
    price: number;
}

function normalizeItem(raw: Record<string, unknown>): CatalogItem {
    const id = Number(raw.item_id ?? raw.itemId ?? raw.id ?? 0);
    return {
        id,
        name: String(raw.name ?? ""),
        price: Number(raw.price ?? 0),
        active: raw.active !== false,
    };
}

export async function getAllActiveItems(): Promise<CatalogItem[]> {
    const data = await apiRequest<unknown>("/api/items", { method: "GET" });
    const list = Array.isArray(data)
        ? data
        : Array.isArray((data as { items?: unknown[] })?.items)
            ? (data as { items: unknown[] }).items
            : [];

    return list
        .map((entry) => normalizeItem(entry as Record<string, unknown>))
        .filter((item) => item.active !== false);
}

export async function getItemById(id: number): Promise<CatalogItem> {
    const data = await apiRequest<Record<string, unknown>>(`/api/items/${id}`, {
        method: "GET",
    });
    return normalizeItem(data);
}

export async function createItem(payload: ItemPayload): Promise<CatalogItem> {
    const body = {
        name: payload.name.trim(),
        price: Number(payload.price),
    };
    const data = await apiRequest<Record<string, unknown>>("/api/items", {
        method: "POST",
        body: JSON.stringify(body),
    });
    return normalizeItem(data);
}

export async function updateItem(
    id: number,
    payload: ItemPayload
): Promise<CatalogItem> {
    const body = {
        name: payload.name.trim(),
        price: Number(payload.price),
    };
    const data = await apiRequest<Record<string, unknown>>(`/api/items/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
    });
    return normalizeItem(data);
}

export async function deleteItem(id: number): Promise<void> {
    await apiRequest<void>(`/api/items/${id}`, {
        method: "DELETE",
    });
}

export function formatItemApiError(err: unknown, fallback: string): string {
    const apiErr = err as ApiError & {
        errors?: Record<string, string> | string[];
    };
    if (apiErr?.status === 409) {
        return apiErr.message || "An active item with this name already exists.";
    }
    if (apiErr?.status === 404) {
        return apiErr.message || "Item not found or has already been deleted.";
    }
    if (apiErr?.status === 403) {
        return "Access denied: Admin privileges are required.";
    }
    if (apiErr?.status === 400) {
        if (Array.isArray(apiErr.errors)) {
            return `${apiErr.message || "Validation failed"}: ${apiErr.errors.join(", ")}`;
        }
        if (apiErr.errors && typeof apiErr.errors === "object") {
            const details = Object.entries(apiErr.errors)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" | ");
            return details
                ? `${apiErr.message || "Validation failed"}: ${details}`
                : apiErr.message;
        }
    }
    return apiErr?.message || fallback;
}