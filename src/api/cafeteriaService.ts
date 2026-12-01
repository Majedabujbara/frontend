import { apiRequest } from "./apiClient.ts";

export interface Cafeteria {
    id: number;
    cafeteriaId: number;
    name: string;
    phone: string;
    createdAt?: string;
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
    cafeteriaId: number | null;
    cafeteriaName?: string | null;
}

interface RawCafeteria {
    id?: number;
    cafeteriaId?: number;
    name?: string;
    phone?: string;
    createdAt?: string;
}

interface RawEmployee {
    id?: number;
    employeeId?: number;
    userId?: number;
    fullName?: string;
    name?: string;
    email?: string;
    phone?: string;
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
    };
}

function normalizeEmployee(raw: RawEmployee): EmployeeUser {
    const resolvedId = Number(raw.employeeId ?? raw.id ?? raw.userId ?? 0);
    const resolvedCafId =
        raw.cafeteriaId ??
        raw.cafeteria?.cafeteriaId ??
        raw.cafeteria?.id ??
        null;

    return {
        id: resolvedId,
        employeeId: resolvedId,
        fullName: raw.fullName ?? raw.name,
        name: raw.name ?? raw.fullName,
        email: raw.email,
        phone: raw.phone,
        cafeteriaId: resolvedCafId !== null ? Number(resolvedCafId) : null,
        cafeteriaName: raw.cafeteriaName ?? raw.cafeteria?.name ?? null,
    };
}

export async function getAllCafeterias(): Promise<Cafeteria[]> {
    const data = await apiRequest<RawCafeteria[] | null>("/api/cafeterias");
    if (!Array.isArray(data)) return [];
    return data.map(normalizeCafeteria);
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
    const data = await apiRequest<RawEmployee[] | null>("/api/employees");
    if (!Array.isArray(data)) return [];
    return data.map(normalizeEmployee);
}

export async function assignEmployeeToCafeteria(
    employeeId: number | string,
    cafeteriaId: number
): Promise<EmployeeUser> {
    const data = await apiRequest<RawEmployee>(
        `/api/employees/${employeeId}/cafeteria`,
        {
            method: "PUT",
            body: JSON.stringify({ cafeteriaId: Number(cafeteriaId) }),
        }
    );
    return normalizeEmployee(data ?? {});
}