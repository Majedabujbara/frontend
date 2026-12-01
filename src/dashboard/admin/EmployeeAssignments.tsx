import { useEffect, useState } from "react";
import {
    assignEmployeeToCafeteria,
    getAllCafeterias,
    getEmployees,
    type Cafeteria,
    type EmployeeUser,
} from "../../api/cafeteriaService.ts";
import { type ApiError } from "../../api/apiClient.ts";
import "../dashboard.css";

export default function EmployeeAssignments() {
    const [employees, setEmployees] = useState<EmployeeUser[]>([]);
    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [selections, setSelections] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState<boolean>(true);
    const [savingId, setSavingId] = useState<string | null>(null);
    const [error, setError] = useState<string>("");
    const [success, setSuccess] = useState<string>("");

    async function loadData(): Promise<void> {
        setLoading(true);
        setError("");
        try {
            const [emps, cafs] = await Promise.all([
                getEmployees(),
                getAllCafeterias(),
            ]);
            setEmployees(emps);
            setCafeterias(cafs);

            const initialSelections: Record<string, string> = {};
            emps.forEach((emp) => {
                initialSelections[String(emp.id)] =
                    emp.cafeteriaId != null ? String(emp.cafeteriaId) : "";
            });
            setSelections(initialSelections);
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to load employees and cafeterias.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadData();
    }, []);

    async function handleSaveAssignment(
        employeeId: number | string
    ): Promise<void> {
        const key = String(employeeId);
        const chosen = selections[key] ?? "";
        const cafeteriaId = Number(chosen);

        if (!chosen || Number.isNaN(cafeteriaId) || cafeteriaId <= 0) {
            setError("Please select a valid cafeteria for the employee.");
            return;
        }

        setSavingId(key);
        setError("");
        setSuccess("");

        try {
            await assignEmployeeToCafeteria(employeeId, cafeteriaId);
            setSuccess("Employee assignment updated.");
            await loadData();
        } catch (err) {
            const apiErr = err as ApiError;
            setError(apiErr?.message || "Failed to update employee assignment.");
        } finally {
            setSavingId(null);
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <span className="dashboard-eyebrow">STAFF ASSIGNMENTS</span>
                <h2 className="dashboard-title">Employee Assignments</h2>
                <p className="dashboard-subtitle">
                    Reassign cafeteria employees between campus locations.
                </p>

                {error && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        {error}
                    </div>
                )}
                {success && (
                    <div role="status" className="dashboard-alert dashboard-alert-success">
                        {success}
                    </div>
                )}

                <div className="dashboard-table-wrap">
                    {loading ? (
                        <p className="dashboard-muted">Loading staff assignments...</p>
                    ) : employees.length === 0 ? (
                        <p className="dashboard-muted">No employees found.</p>
                    ) : (
                        <table className="dashboard-table">
                            <thead>
                            <tr>
                                <th>Employee</th>
                                <th>Email</th>
                                <th>Current Cafeteria</th>
                                <th>Assign Cafeteria</th>
                                <th>Action</th>
                            </tr>
                            </thead>
                            <tbody>
                            {employees.map((emp) => {
                                const key = String(emp.id);
                                const currentCafName =
                                    emp.cafeteriaName ||
                                    cafeterias.find(
                                        (c) => String(c.id) === String(emp.cafeteriaId ?? "")
                                    )?.name ||
                                    "Unassigned";

                                return (
                                    <tr key={key}>
                                        <td>
                                            {emp.fullName || emp.name || `Employee #${emp.id}`}
                                        </td>
                                        <td>{emp.email || "—"}</td>
                                        <td>{currentCafName}</td>
                                        <td>
                                            <select
                                                aria-label={`Select cafeteria for ${
                                                    emp.fullName || emp.name || key
                                                }`}
                                                value={selections[key] ?? ""}
                                                onChange={(e) =>
                                                    setSelections((prev) => ({
                                                        ...prev,
                                                        [key]: e.target.value,
                                                    }))
                                                }
                                            >
                                                <option value="" disabled>
                                                    Select cafeteria...
                                                </option>
                                                {cafeterias.map((caf) => (
                                                    <option
                                                        key={String(caf.id)}
                                                        value={String(caf.id)}
                                                    >
                                                        {caf.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className="dashboard-primary"
                                                disabled={savingId === key}
                                                onClick={() => void handleSaveAssignment(emp.id)}
                                            >
                                                {savingId === key ? "Saving..." : "Save"}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>
        </div>
    );
}