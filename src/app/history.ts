export type OrderStatus = "PENDING" | "ACCEPTED" | "COMPLETED" | "CANCELLED";

export type RecordAvailability = "AVAILABLE" | "NOT_AVAILABLE";

export interface AdminHistoryEntry {
    id: string;
    timestamp: string;
    actorName: string;
    actorEmail: string;
    action: "CREATE" | "UPDATE" | "ASSIGN" | "DELETE" | "LOGIN" | "PASSWORD";
    entity: "CAFETERIA" | "EMPLOYEE" | "CUSTOMER" | "ITEM" | "INGREDIENT" | "AUTH";
    targetLabel: string;
    status: RecordAvailability;
    details: string;
}

export interface EmployeeCafeteriaHistoryEntry {
    id: string;
    timestamp: string;
    employeeId: number;
    employeeName: string;
    employeeEmail: string;
    employeeOutOfWork: boolean;
    cafeteriaId: number;
    cafeteriaName: string;
    action: string;
    details: string;
}

export interface CustomerHistoryEntry {
    id: string;
    timestamp: string;
    customerEmail: string;
    actionType: "ORDER" | "MENU_VIEW" | "PROFILE";
    order?: string;
    orderStatus?: OrderStatus;
    cafeteriaName?: string;
    details: string;
}

const STORAGE_KEYS = {
    admin: "luqmatna.history.admin.v1",
    employee: "luqmatna.history.employee.v1",
    customer: "luqmatna.history.customer.v1",
} as const;

function readList<T>(key: string): T[] {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
        return [];
    }
}

function writeList<T>(key: string, list: T[]): void {
    try {
        localStorage.setItem(key, JSON.stringify(list.slice(0, 300)));
    } catch {
        // Ignore storage quota issues
    }
}

function makeId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeEmployeeEntries(list: EmployeeCafeteriaHistoryEntry[]): EmployeeCafeteriaHistoryEntry[] {
    return list
        .filter((item) => item.action !== "VIEW_CAFETERIA_MENU")
        .map((item) =>
            item.action === "VIEW_CAFETERIA_MENU"
                ? { ...item, action: "VIEW_PROFILE", details: `Viewed profile details for ${item.employeeName}.` }
                : item,
        );
}

export const historyStore = {
    getAdminEntries(): AdminHistoryEntry[] {
        return readList<AdminHistoryEntry>(STORAGE_KEYS.admin);
    },

    recordAdminAction(
        entry: Omit<AdminHistoryEntry, "id" | "timestamp" | "status"> & { status?: RecordAvailability },
    ): void {
        const current = readList<AdminHistoryEntry>(STORAGE_KEYS.admin);
        const next: AdminHistoryEntry = {
            ...entry,
            id: makeId("adm"),
            timestamp: new Date().toISOString(),
            status: entry.status ?? (entry.action === "DELETE" ? "NOT_AVAILABLE" : "AVAILABLE"),
        };
        writeList(STORAGE_KEYS.admin, [next, ...current]);
    },

    updateActorNameInAdminHistory(actorEmail: string, newName: string): void {
        const normalized = actorEmail.trim().toLowerCase();
        const current = readList<AdminHistoryEntry>(STORAGE_KEYS.admin);
        const updated = current.map((item) =>
            item.actorEmail.trim().toLowerCase() === normalized ? { ...item, actorName: newName } : item,
        );
        writeList(STORAGE_KEYS.admin, updated);
    },

    markAdminTargetUnavailable(targetLabel: string, entity?: AdminHistoryEntry["entity"]): void {
        const normalized = targetLabel.trim().toLowerCase();
        const current = readList<AdminHistoryEntry>(STORAGE_KEYS.admin);
        const updated = current.map((item) => {
            const sameTarget = item.targetLabel.trim().toLowerCase() === normalized;
            const sameEntity = entity ? item.entity === entity : true;
            if (sameTarget && sameEntity) {
                return { ...item, status: "NOT_AVAILABLE" as const };
            }
            return item;
        });
        writeList(STORAGE_KEYS.admin, updated);
    },

    getEmployeeEntries(): EmployeeCafeteriaHistoryEntry[] {
        const cleaned = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        writeList(STORAGE_KEYS.employee, cleaned);
        return cleaned;
    },

    recordEmployeeAction(entry: Omit<EmployeeCafeteriaHistoryEntry, "id" | "timestamp">): void {
        if (entry.action === "VIEW_CAFETERIA_MENU") return;
        const current = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        const next: EmployeeCafeteriaHistoryEntry = {
            ...entry,
            id: makeId("emp"),
            timestamp: new Date().toISOString(),
        };
        writeList(STORAGE_KEYS.employee, [next, ...current]);
    },

    updateEmployeeNameInHistory(employeeId: number, employeeEmail: string, newName: string): void {
        const normalizedEmail = employeeEmail.trim().toLowerCase();
        const current = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        const updated = current.map((item) =>
            item.employeeId === employeeId ||
            (Boolean(item.employeeEmail) &&
                Boolean(normalizedEmail) &&
                item.employeeEmail.trim().toLowerCase() === normalizedEmail)
                ? { ...item, employeeName: newName }
                : item,
        );
        writeList(STORAGE_KEYS.employee, updated);
    },

    /** Reassigns employee cafeteria history without deleting records; updates cafeteria name. */
    reassignEmployeeHistoryCafeteria(
        employeeId: number,
        newCafeteriaId: number,
        newCafeteriaName: string,
        employeeName: string,
        employeeEmail?: string,
    ): void {
        const current = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        const existingEmail =
            employeeEmail ??
            current.find((i) => i.employeeId === employeeId)?.employeeEmail ??
            "";

        const updated = current.map((item) =>
            item.employeeId === employeeId
                ? {
                    ...item,
                    employeeName,
                    employeeEmail: item.employeeEmail || existingEmail,
                    cafeteriaId: newCafeteriaId,
                    cafeteriaName: newCafeteriaName,
                }
                : item,
        );

        const transferNote: EmployeeCafeteriaHistoryEntry = {
            id: makeId("emp"),
            timestamp: new Date().toISOString(),
            employeeId,
            employeeName,
            employeeEmail: existingEmail,
            employeeOutOfWork: false,
            cafeteriaId: newCafeteriaId,
            cafeteriaName: newCafeteriaName,
            action: "CAFETERIA_REASSIGNED",
            details: `Assigned to ${newCafeteriaName} (history preserved).`,
        };

        writeList(STORAGE_KEYS.employee, [transferNote, ...updated]);
    },

    /** Marks soft-deleted employee as out of work while keeping all their historical records intact. */
    markEmployeeOutOfWork(employeeId: number, employeeName?: string, employeeEmail?: string): void {
        const normalizedEmail = employeeEmail?.trim().toLowerCase() ?? "";
        const current = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        const updated = current.map((item) => {
            const sameEmployee =
                item.employeeId === employeeId ||
                (Boolean(normalizedEmail) &&
                    Boolean(item.employeeEmail) &&
                    item.employeeEmail.trim().toLowerCase() === normalizedEmail);
            if (!sameEmployee) return item;
            return {
                ...item,
                employeeName: employeeName ?? item.employeeName,
                employeeOutOfWork: true,
            };
        });
        writeList(STORAGE_KEYS.employee, updated);
    },

    /** Marks employees of a soft-deleted cafeteria as out of work while keeping cafeteria history intact. */
    markCafeteriaEmployeesOutOfWork(cafeteriaId: number): void {
        const current = sanitizeEmployeeEntries(readList<EmployeeCafeteriaHistoryEntry>(STORAGE_KEYS.employee));
        const updated = current.map((item) =>
            item.cafeteriaId === cafeteriaId ? { ...item, employeeOutOfWork: true } : item,
        );
        writeList(STORAGE_KEYS.employee, updated);
    },

    getCustomerEntries(customerEmail?: string): CustomerHistoryEntry[] {
        const all = readList<CustomerHistoryEntry>(STORAGE_KEYS.customer);
        if (!customerEmail) return all;
        return all.filter((entry) => entry.customerEmail.toLowerCase() === customerEmail.toLowerCase());
    },

    recordCustomerAction(entry: Omit<CustomerHistoryEntry, "id" | "timestamp">): void {
        const current = readList<CustomerHistoryEntry>(STORAGE_KEYS.customer);
        const next: CustomerHistoryEntry = {
            ...entry,
            id: makeId("cus"),
            timestamp: new Date().toISOString(),
        };
        writeList(STORAGE_KEYS.customer, [next, ...current]);
    },
};