/**
 * Backend: assignment/controller/EmployeeAssignmentController — /api/employees (ADMIN only)
 *
 * An alternative employee view focused on cafeteria assignment. Note the field
 * names differ from admin.ts `Employee` (name/role vs fullName/roleName).
 */
import { request } from "./http";

export interface EmployeeAssignment {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  cafeteriaId: number | null;
  cafeteria: { cafeteriaId: number; name: string; phone: string } | null;
}

export const assignmentsApi = {
  list: (signal?: AbortSignal) => request<EmployeeAssignment[]>("/api/employees", { signal }),
  reassign: (employeeId: number, cafeteriaId: number) =>
    request<EmployeeAssignment>(`/api/employees/${employeeId}/cafeteria`, {
      method: "PUT",
      body: { cafeteriaId },
    }),
};
