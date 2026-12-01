import { apiRequest } from "./apiClient.ts";
import { getCurrentUser } from "../auth/auth.ts";
import type {
    Cafeteria,
    CafeteriaPayload,
    EmployeeAssignment,
    ReassignEmployeeRequest,
} from "../types/api.ts";

export const cafeteriaService = {
    /** All cafeterias. For EMPLOYEE users the backend returns only their assigned one. */
    getAllCafeterias(): Promise<Cafeteria[]> {
        return apiRequest<Cafeteria[]>("/api/cafeterias");
    },

    getCafeteriaById(id: number): Promise<Cafeteria> {
        return apiRequest<Cafeteria>(`/api/cafeterias/${id}`);
    },

    /** ADMIN only. */
    createCafeteria(payload: CafeteriaPayload): Promise<Cafeteria> {
        const body: CafeteriaPayload = { name: payload.name, phone: payload.phone };
        return apiRequest<Cafeteria>("/api/cafeterias", {
            method: "POST",
            body: JSON.stringify(body),
        });
    },

    /** ADMIN only. */
    updateCafeteria(id: number, payload: CafeteriaPayload): Promise<Cafeteria> {
        const body: CafeteriaPayload = { name: payload.name, phone: payload.phone };
        return apiRequest<Cafeteria>(`/api/cafeterias/${id}`, {
            method: "PUT",
            body: JSON.stringify(body),
        });
    },

    /** ADMIN only. Fails with 409 if employees are still assigned to it. */
    async deleteCafeteria(id: number): Promise<void> {
        await apiRequest<null>(`/api/cafeterias/${id}`, { method: "DELETE" });
    },

    /** ADMIN only. */
    getEmployees(): Promise<EmployeeAssignment[]> {
        return apiRequest<EmployeeAssignment[]>("/api/employees");
    },

    /** ADMIN only. */
    assignEmployee(
        cafeteriaId: number | string,
        employeeId: number
    ): Promise<EmployeeAssignment> {
        const body: ReassignEmployeeRequest = { cafeteriaId: Number(cafeteriaId) };
        return apiRequest<EmployeeAssignment>(`/api/employees/${employeeId}/cafeteria`, {
            method: "PUT",
            body: JSON.stringify(body),
        });
    },

    /** The signed-in employee's assigned cafeteria, or null if none is recorded in the session. */
    async getMyCafeteria(): Promise<Cafeteria | null> {
        const cafeteriaId = getCurrentUser()?.cafeteriaId;
        if (cafeteriaId == null) {
            return null;
        }
        return this.getCafeteriaById(cafeteriaId);
    },
};
