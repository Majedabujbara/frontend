import { apiRequest } from "./apiClient.ts";

export interface Cafeteria {
    id: number;
    cafeteriaId: number;
    name: string;
    phone: string;
    createdAt?: string;
    deleted?: boolean;
    active?: boolean;
}

export interface CafeteriaPayload {
    name: string;
    phone: string;
}

export interface EmployeeUser {
    id: number;
    employeeId?: number;
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    cafeteriaId: number | null;
    cafeteriaName?: string | null;
    deleted?: boolean;
    active?: boolean;
}

export interface CustomerUser {
    id: number;
    userId?: number;
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    deleted?: boolean;
    active?: boolean;
}

interface RawCafeteria {
    id?: number;
    cafeteriaId?: number;
    name?: string;
    phone?: string;
    createdAt?: string;
    deleted?: boolean;
    active?: boolean;
}

interface RawUser {
    id?: number;
    employeeId?: number;
    userId?: number;
    personId?: number;
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
    role?: string;
    deleted?: boolean;
    active?: boolean;
    cafeteriaId?: number | null;
    cafeteriaName?: string | null;
    cafeteria?: {
        id?: number;
        cafeteriaId?: number;
        name?: string;
    } | null;
}

function normalizeCafeteria(raw: RawCafeteria): Cafeteria {
    const resolvedId = Number(raw.cafeteriaId ?? raw.id ?? 0);
    return {
        id: resolvedId,
        cafeteriaId: resolvedId,
        name: raw.name ?? "",
        phone: raw.phone ?? "",
        createdAt: raw.createdAt,
        deleted: raw.deleted,
        active: raw.active,
    };
}

function normalizeEmployee(raw: RawUser): EmployeeUser {
    const resolvedId = Number(
        raw.employeeId ?? raw.id ?? raw.userId ?? raw.personId ?? 0
    );
    const resolvedCafId =
        raw.cafeteriaId ??
        raw.cafeteria?.cafeteriaId ??
        raw.cafeteria?.id ??
        null;

    return {
        id: resolvedId,
        employeeId: resolvedId,
        fullName: raw.fullName ?? raw.name ?? "",
        name: raw.name ?? raw.fullName ?? "",
        email: raw.email ?? "",
        phone: raw.phone ?? "",
        role: raw.role ?? "EMPLOYEE",
        cafeteriaId: resolvedCafId !== null ? Number(resolvedCafId) : null,
        cafeteriaName: raw.cafeteriaName ?? raw.cafeteria?.name ?? null,
        deleted: raw.deleted,
        active: raw.active,
    };
}

function normalizeCustomer(raw: RawUser): CustomerUser {
    const resolvedId = Number(raw.userId ?? raw.id ?? raw.personId ?? 0);
    return {
        id: resolvedId,
        userId: resolvedId,
        fullName: raw.fullName ?? raw.name ?? "",
        name: raw.name ?? raw.fullName ?? "",
        email: raw.email ?? "",
        phone: raw.phone ?? "",
        role: raw.role ?? "CUSTOMER",
        deleted: raw.deleted,
        active: raw.active,
    };
}

async function requestWithUserFallback<T>(
    primaryEndpoint: string,
    fallbackEndpoint: string,
    options?: RequestInit
): Promise<T> {
    try {
        return await apiRequest<T>(primaryEndpoint, options);
    } catch {
        return await apiRequest<T>(fallbackEndpoint, options);
    }
}

export async function getAllCafeterias(): Promise<Cafeteria[]> {
    const data = await apiRequest<RawCafeteria[] | null>("/api/cafeterias");
    if (!Array.isArray(data)) return [];
    return data
        .map(normalizeCafeteria)
        .filter((c) => !c.deleted && c.active !== false);
}

export async function getCafeteriaById(id: number | string): Promise<Cafeteria> {
    const data = await apiRequest<RawCafeteria>(`/api/cafeterias/${id}`);
    return normalizeCafeteria(data ?? {});
}

export async function createCafeteria(
    payload: CafeteriaPayload
): Promise<Cafeteria> {
    const data = await apiRequest<RawCafeteria>("/api/cafeterias", {
        method: "POST",
        body: JSON.stringify({
            name: payload.name.trim(),
            phone: payload.phone.trim(),
        }),
    });
    return normalizeCafeteria(data ?? {});
}

export async function updateCafeteria(
    id: number | string,
    payload: CafeteriaPayload
): Promise<Cafeteria> {
    const data = await apiRequest<RawCafeteria>(`/api/cafeterias/${id}`, {
        method: "PUT",
        body: JSON.stringify({
            name: payload.name.trim(),
            phone: payload.phone.trim(),
        }),
    });
    return normalizeCafeteria(data ?? {});
}

export async function deleteCafeteria(id: number | string): Promise<void> {
    await apiRequest<void>(`/api/cafeterias/${id}`, {
        method: "DELETE",
    });
}

export async function getEmployees(): Promise<EmployeeUser[]> {
    const data = await apiRequest<RawUser[] | null>("/api/employees");
    if (!Array.isArray(data)) return [];
    return data
        .map(normalizeEmployee)
        .filter((e) => !e.deleted && e.active !== false);
}

export async function createEmployeeAccount(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    cafeteriaId?: number | null;
}): Promise<EmployeeUser> {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim();
    const cleanPhone = payload.phone?.trim() || undefined;

    const created = await apiRequest<RawUser>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
            name: cleanName,
            fullName: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: payload.password,
            role: "EMPLOYEE",
        }),
    });

    const normalized = normalizeEmployee(created ?? {});
    let targetId = normalized.id;

    if (!targetId) {
        const list = await getEmployees();
        const found = list.find(
            (e) => e.email?.toLowerCase() === cleanEmail.toLowerCase()
        );
        if (found) targetId = found.id;
    }

    if (payload.cafeteriaId != null && targetId) {
        return assignEmployeeToCafeteria(targetId, Number(payload.cafeteriaId));
    }

    return normalized;
}

export async function updateEmployee(
    employeeId: number | string,
    payload: {
        name: string;
        email: string;
        phone?: string;
        cafeteriaId?: number | null;
    }
): Promise<EmployeeUser> {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim();
    const cleanPhone = payload.phone?.trim() || undefined;

    const updatedRaw = await requestWithUserFallback<RawUser>(
        `/api/employees/${employeeId}`,
        `/api/users/${employeeId}`,
        {
            method: "PUT",
            body: JSON.stringify({
                name: cleanName,
                fullName: cleanName,
                email: cleanEmail,
                phone: cleanPhone,
                cafeteriaId: payload.cafeteriaId ?? null,
            }),
        }
    );

    if (payload.cafeteriaId != null) {
        return assignEmployeeToCafeteria(employeeId, Number(payload.cafeteriaId));
    }

    return normalizeEmployee(updatedRaw ?? {});
}

export async function assignEmployeeToCafeteria(
    employeeId: number | string,
    cafeteriaId: number
): Promise<EmployeeUser> {
    const data = await apiRequest<RawUser>(
        `/api/employees/${employeeId}/cafeteria`,
        {
            method: "PUT",
            body: JSON.stringify({ cafeteriaId: Number(cafeteriaId) }),
        }
    );
    return normalizeEmployee(data ?? {});
}

export async function deleteEmployee(employeeId: number | string): Promise<void> {
    await requestWithUserFallback<void>(
        `/api/employees/${employeeId}`,
        `/api/users/${employeeId}`,
        { method: "DELETE" }
    );
}

export async function getCustomers(): Promise<CustomerUser[]> {
    try {
        const data = await apiRequest<RawUser[] | null>("/api/customers");
        if (Array.isArray(data)) {
            return data
                .map(normalizeCustomer)
                .filter((c) => !c.deleted && c.active !== false);
        }
    } catch {
        // Fallback to /api/users
    }

    const users = await apiRequest<RawUser[] | null>("/api/users");
    if (!Array.isArray(users)) return [];
    return users
        .filter((u) => String(u.role || "").toUpperCase() === "CUSTOMER")
        .map(normalizeCustomer)
        .filter((c) => !c.deleted && c.active !== false);
}

export async function updateCustomer(
    customerId: number | string,
    payload: {
        name: string;
        email: string;
        phone?: string;
    }
): Promise<CustomerUser> {
    const data = await requestWithUserFallback<RawUser>(
        `/api/customers/${customerId}`,
        `/api/users/${customerId}`,
        {
            method: "PUT",
            body: JSON.stringify({
                name: payload.name.trim(),
                fullName: payload.name.trim(),
                email: payload.email.trim(),
                phone: payload.phone?.trim() || undefined,
            }),
        }
    );
    return normalizeCustomer(data ?? {});
}

export async function deleteCustomer(customerId: number | string): Promise<void> {
    await requestWithUserFallback<void>(
        `/api/customers/${customerId}`,
        `/api/users/${customerId}`,
        { method: "DELETE" }
    );
}

export async function getFreshCurrentUser(): Promise<EmployeeUser> {
    const data = await apiRequest<RawUser>("/api/auth/me");
    return normalizeEmployee(data ?? {});
}