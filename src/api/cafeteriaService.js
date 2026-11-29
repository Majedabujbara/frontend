import { apiRequest } from "./apiClient.js";
import { getCurrentUser } from "../auth/auth.js";

const MOCK_CAFETERIAS_KEY = "luqmatna_mock_cafeterias";
const MOCK_EMPLOYEES_KEY = "luqmatna_mock_employees";

const DEFAULT_MOCK_CAFETERIAS = [
    {
        cafeteriaId: 1,
        id: 1,
        name: "Main Campus Cafeteria",
        phone: "065000001",
        createdAt: "2026-09-01T08:00:00Z",
    },
    {
        cafeteriaId: 2,
        id: 2,
        name: "Engineering Cafeteria",
        phone: "065000002",
        createdAt: "2026-09-05T09:30:00Z",
    },
    {
        cafeteriaId: 3,
        id: 3,
        name: "IT & Science Cafeteria",
        phone: "065000003",
        createdAt: "2026-09-10T10:15:00Z",
    },
];

const DEFAULT_MOCK_EMPLOYEES = [
    {
        employeeId: 2,
        id: 2,
        fullName: "Employee One Main",
        email: "emp1.main@emp.com",
        cafeteriaId: 1,
        cafeteriaName: "Main Campus Cafeteria",
    },
    {
        employeeId: 3,
        id: 3,
        fullName: "Employee Two Engineering",
        email: "emp2.eng@emp.com",
        cafeteriaId: 2,
        cafeteriaName: "Engineering Cafeteria",
    },
];

function readMockCafeterias() {
    try {
        const raw = localStorage.getItem(MOCK_CAFETERIAS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {
        // Ignore storage errors
    }
    writeMockCafeterias(DEFAULT_MOCK_CAFETERIAS);
    return [...DEFAULT_MOCK_CAFETERIAS];
}

function writeMockCafeterias(list) {
    try {
        localStorage.setItem(MOCK_CAFETERIAS_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }
}

function readMockEmployees() {
    try {
        const raw = localStorage.getItem(MOCK_EMPLOYEES_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {
        // Ignore storage errors
    }
    writeMockEmployees(DEFAULT_MOCK_EMPLOYEES);
    return [...DEFAULT_MOCK_EMPLOYEES];
}

function writeMockEmployees(list) {
    try {
        localStorage.setItem(MOCK_EMPLOYEES_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }
}

function updateMockEmployeeAssignment(employeeId, cafeteriaId) {
    const cafs = readMockCafeterias();
    const targetCaf = cafs.find(
        (c) => Number(c.cafeteriaId ?? c.id) === Number(cafeteriaId)
    );
    const emps = readMockEmployees();
    const next = emps.map((emp) => {
        const id = emp.employeeId ?? emp.personId ?? emp.userId ?? emp.id;
        if (Number(id) === Number(employeeId)) {
            return {
                ...emp,
                cafeteriaId: Number(cafeteriaId),
                cafeteriaName: targetCaf?.name ?? `Cafeteria #${cafeteriaId}`,
            };
        }
        return emp;
    });
    writeMockEmployees(next);
}

export const cafeteriaService = {
    async getAllCafeterias() {
        try {
            return await apiRequest("/api/cafeterias");
        } catch (err) {
            if (err?.status === 404) {
                return readMockCafeterias();
            }
            throw err;
        }
    },

    async getCafeteriaById(id) {
        try {
            return await apiRequest(`/api/cafeterias/${id}`);
        } catch (err) {
            if (err?.status === 404) {
                const list = await this.getAllCafeterias();
                if (Array.isArray(list)) {
                    return (
                        list.find((c) => Number(c?.cafeteriaId ?? c?.id) === Number(id)) ??
                        null
                    );
                }
                return null;
            }
            throw err;
        }
    },

    async createCafeteria(payload) {
        try {
            return await apiRequest("/api/cafeterias", {
                method: "POST",
                body: JSON.stringify({
                    name: payload.name,
                    phone: payload.phone,
                }),
            });
        } catch (err) {
            if (err?.status === 404) {
                const list = readMockCafeterias();
                const nextId =
                    list.reduce(
                        (max, c) => Math.max(max, Number(c.cafeteriaId ?? c.id ?? 0)),
                        0
                    ) + 1;
                const created = {
                    cafeteriaId: nextId,
                    id: nextId,
                    name: payload.name,
                    phone: payload.phone,
                    createdAt: new Date().toISOString(),
                };
                writeMockCafeterias([...list, created]);
                return created;
            }
            throw err;
        }
    },

    async updateCafeteria(id, payload) {
        try {
            return await apiRequest(`/api/cafeterias/${id}`, {
                method: "PUT",
                body: JSON.stringify({
                    name: payload.name,
                    phone: payload.phone,
                }),
            });
        } catch (err) {
            if (err?.status === 404) {
                const list = readMockCafeterias();
                let updatedItem = null;
                const next = list.map((c) => {
                    if (Number(c.cafeteriaId ?? c.id) === Number(id)) {
                        updatedItem = { ...c, name: payload.name, phone: payload.phone };
                        return updatedItem;
                    }
                    return c;
                });
                writeMockCafeterias(next);
                return updatedItem;
            }
            throw err;
        }
    },

    async deleteCafeteria(id) {
        try {
            return await apiRequest(`/api/cafeterias/${id}`, {
                method: "DELETE",
            });
        } catch (err) {
            if (err?.status === 404) {
                const list = readMockCafeterias();
                writeMockCafeterias(
                    list.filter((c) => Number(c.cafeteriaId ?? c.id) !== Number(id))
                );
                return null;
            }
            throw err;
        }
    },

    async getEmployees() {
        try {
            return await apiRequest("/api/employees");
        } catch (err) {
            if (err?.status === 404) {
                const cafs = await this.getAllCafeterias();
                return readMockEmployees().map((emp) => {
                    const caf = cafs.find(
                        (c) => Number(c.cafeteriaId ?? c.id) === Number(emp.cafeteriaId)
                    );
                    return {
                        ...emp,
                        cafeteriaName: caf?.name ?? emp.cafeteriaName ?? null,
                        cafeteria: caf
                            ? { cafeteriaId: caf.cafeteriaId ?? caf.id, name: caf.name }
                            : null,
                    };
                });
            }
            throw err;
        }
    },

    async assignEmployee(cafeteriaId, employeeId) {
        try {
            const res = await apiRequest(`/api/employees/${employeeId}/cafeteria`, {
                method: "PUT",
                body: JSON.stringify({
                    cafeteriaId: Number(cafeteriaId),
                }),
            });
            updateMockEmployeeAssignment(employeeId, cafeteriaId);
            return res;
        } catch (err) {
            if (err?.status === 404) {
                updateMockEmployeeAssignment(employeeId, cafeteriaId);
                return null;
            }
            throw err;
        }
    },

    async getMyCafeteria() {
        const user = getCurrentUser();
        const cafeteriaId = user?.cafeteriaId;
        if (cafeteriaId == null) {
            return null;
        }
        return this.getCafeteriaById(cafeteriaId);
    },
};