export type AdminActionCategory =
    | "EMPLOYEE_TRANSFER"
    | "EMPLOYEE_CREATE"
    | "EMPLOYEE_MANAGE"
    | "CAFETERIA"
    | "CUSTOMER";

export interface AdminHistoryItem {
    id: string;
    category: AdminActionCategory;
    action: string;
    targetName: string;
    details: string;
    performedBy: string;
    timestamp: string;
}

export interface EmployeeTransferItem {
    id: string;
    employeeId?: string | number;
    employeeEmail?: string;
    employeeName: string;
    fromCafeteria: string;
    toCafeteria: string;
    timestamp: string;
}

export interface EmployeeOperationItem {
    id: string;
    employeeId?: string | number;
    employeeEmail?: string;
    operationType: string;
    description: string;
    timestamp: string;
}

const ADMIN_HISTORY_KEY = "luqmatna_admin_history";
const EMPLOYEE_TRANSFERS_KEY = "luqmatna_employee_transfers";
const EMPLOYEE_OPERATIONS_KEY = "luqmatna_employee_operations";

function readList<T>(key: string): T[] {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
        return [];
    }
}

function writeList<T>(key: string, items: T[]): void {
    localStorage.setItem(key, JSON.stringify(items));
}

export function getAdminHistory(): AdminHistoryItem[] {
    return readList<AdminHistoryItem>(ADMIN_HISTORY_KEY);
}

export function logAdminAction(
    entry: Omit<AdminHistoryItem, "id" | "timestamp">
): void {
    const current = getAdminHistory();
    const newItem: AdminHistoryItem = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
    };
    writeList(ADMIN_HISTORY_KEY, [newItem, ...current]);
}

export function logEmployeeTransfer(
    entry: Omit<EmployeeTransferItem, "id" | "timestamp">
): void {
    const current = readList<EmployeeTransferItem>(EMPLOYEE_TRANSFERS_KEY);
    const newItem: EmployeeTransferItem = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
    };
    writeList(EMPLOYEE_TRANSFERS_KEY, [newItem, ...current]);
}

export function recordEmployeeCreation(params: {
    employeeName: string;
    employeeEmail: string;
    cafeteriaName?: string;
    performedBy: string;
}): void {
    logAdminAction({
        category: "EMPLOYEE_CREATE",
        action: "Create Employee",
        targetName: params.employeeName,
        details: params.cafeteriaName
            ? `Created employee (${params.employeeEmail}) and assigned to ${params.cafeteriaName}`
            : `Created employee account (${params.employeeEmail})`,
        performedBy: params.performedBy,
    });

    if (params.cafeteriaName) {
        logEmployeeTransfer({
            employeeEmail: params.employeeEmail,
            employeeName: params.employeeName,
            fromCafeteria: "Unassigned",
            toCafeteria: params.cafeteriaName,
        });
    }
}

export function getEmployeeTransfers(identity: {
    id?: string | number;
    email?: string;
}): EmployeeTransferItem[] {
    const all = readList<EmployeeTransferItem>(EMPLOYEE_TRANSFERS_KEY);
    return all.filter((item) => {
        if (identity.id != null && item.employeeId != null) {
            return String(item.employeeId) === String(identity.id);
        }
        if (identity.email && item.employeeEmail) {
            return item.employeeEmail.toLowerCase() === identity.email.toLowerCase();
        }
        return false;
    });
}

export function getEmployeeOperations(identity: {
    id?: string | number;
    email?: string;
}): EmployeeOperationItem[] {
    const all = readList<EmployeeOperationItem>(EMPLOYEE_OPERATIONS_KEY);
    return all.filter((item) => {
        if (identity.id != null && item.employeeId != null) {
            return String(item.employeeId) === String(identity.id);
        }
        if (identity.email && item.employeeEmail) {
            return item.employeeEmail.toLowerCase() === identity.email.toLowerCase();
        }
        return false;
    });
}