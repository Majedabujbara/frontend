import { useEffect, useMemo, useState } from "react";
import { cafeteriaService } from "../../api/cafeteriaService.js";

/**
 * @typedef {Object} CafeteriaRef
 * @property {number=} cafeteriaId
 * @property {number=} id
 * @property {string=} name
 * @property {string=} phone
 */

/**
 * @typedef {Object} EmployeeItem
 * @property {number=} employeeId
 * @property {number=} personId
 * @property {number=} userId
 * @property {number=} id
 * @property {string=} fullName
 * @property {string=} name
 * @property {string} email
 * @property {CafeteriaRef=} cafeteria
 * @property {string=} cafeteriaName
 * @property {number=} cafeteriaId
 */

function getEmpId(emp) {
    return emp?.employeeId ?? emp?.personId ?? emp?.userId ?? emp?.id;
}

function getCafId(caf) {
    return caf?.cafeteriaId ?? caf?.id;
}

export default function EmployeeAssignments() {
    /** @type {[EmployeeItem[], Function]} */
    const [employees, setEmployees] = useState([]);
    /** @type {[CafeteriaRef[], Function]} */
    const [cafeterias, setCafeterias] = useState([]);
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    /** @type {[EmployeeItem | null, Function]} */
    const [assignModal, setAssignModal] = useState(null);
    const [selectedCafeteriaId, setSelectedCafeteriaId] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");

    function toast(text) {
        setNotice(text);
        window.setTimeout(() => setNotice(""), 2400);
    }

    async function reloadData() {
        setLoading(true);
        try {
            const [empList, cafList] = await Promise.all([
                cafeteriaService.getEmployees(),
                cafeteriaService.getAllCafeterias(),
            ]);
            setEmployees(Array.isArray(empList) ? empList : []);
            setCafeterias(Array.isArray(cafList) ? cafList : []);
            setError("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        let active = true;

        Promise.all([
            cafeteriaService.getEmployees(),
            cafeteriaService.getAllCafeterias(),
        ])
            .then(([empList, cafList]) => {
                if (!active) return;
                setEmployees(Array.isArray(empList) ? empList : []);
                setCafeterias(Array.isArray(cafList) ? cafList : []);
                setError("");
            })
            .catch((err) => {
                if (!active) return;
                setError(err.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return employees.filter((emp) =>
            `${emp.fullName ?? emp.name ?? ""} ${emp.email ?? ""} ${
                emp.cafeteria?.name ?? emp.cafeteriaName ?? ""
            }`
                .toLowerCase()
                .includes(q)
        );
    }, [employees, query]);

    function openAssignModal(emp) {
        setError("");
        setAssignModal(emp);
        const currentCafId =
            emp.cafeteria?.cafeteriaId ?? emp.cafeteria?.id ?? emp.cafeteriaId ?? "";
        setSelectedCafeteriaId(String(currentCafId));
    }

    async function handleAssignSubmit(event) {
        event.preventDefault();
        if (!assignModal || submitting) return;

        if (!selectedCafeteriaId) {
            setError("Each employee must be assigned to a valid cafeteria.");
            return;
        }

        setSubmitting(true);
        setError("");

        try {
            await cafeteriaService.assignEmployee(
                selectedCafeteriaId,
                getEmpId(assignModal)
            );
            toast("Employee reassigned successfully");
            setAssignModal(null);
            await reloadData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <>
            <div className="dashboard-heading">
                <div>
                    <span className="dashboard-eyebrow">LUQMATNA ADMIN</span>
                    <h1>Employee Assignments</h1>
                    <p>View employees and reassign staff members between cafeterias.</p>
                </div>
            </div>

            {error && (
                <p
                    role="alert"
                    style={{
                        marginBottom: 16,
                        padding: "11px 14px",
                        borderRadius: 10,
                        background: "#fff3f1",
                        border: "1px solid #edc8c2",
                        color: "#bb4c3b",
                        fontSize: 13,
                    }}
                >
                    {error}
                </p>
            )}

            <section className="dashboard-table-card">
                <div className="dashboard-table-header">
                    <div>
                        <h2>Staff Directory</h2>
                        <p>Each employee is assigned to one campus cafeteria</p>
                    </div>

                    <label className="dashboard-search">
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search employees..."
                            aria-label="Search employees"
                        />
                    </label>
                </div>

                <div className="dashboard-table-scroll">
                    <table className="dashboard-table">
                        <thead>
                        <tr>
                            <th>Employee</th>
                            <th>Email</th>
                            <th>Assigned Cafeteria</th>
                            <th>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {loading ? (
                            <tr>
                                <td className="dashboard-empty" colSpan="4">
                                    Loading employees...
                                </td>
                            </tr>
                        ) : filtered.length ? (
                            filtered.map((emp) => {
                                const id = getEmpId(emp);
                                const name = emp.fullName || emp.name || "Employee";
                                const assignedName =
                                    emp.cafeteria?.name ||
                                    emp.cafeteriaName ||
                                    (emp.cafeteriaId != null
                                        ? `Cafeteria #${emp.cafeteriaId}`
                                        : null);

                                return (
                                    <tr key={id}>
                                        <td>
                        <span className="dashboard-user">
                          <span className="dashboard-avatar">
                            {name.slice(0, 1).toUpperCase()}
                          </span>
                          <strong>{name}</strong>
                        </span>
                                        </td>
                                        <td>{emp.email}</td>
                                        <td>
                                            {assignedName ? (
                                                <span className="dashboard-status">{assignedName}</span>
                                            ) : (
                                                <span style={{ color: "#81796f" }}>Unassigned</span>
                                            )}
                                        </td>
                                        <td>
                                            <button
                                                className="dashboard-secondary"
                                                onClick={() => openAssignModal(emp)}
                                            >
                                                Reassign Cafeteria
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td className="dashboard-empty" colSpan="4">
                                    No employees found.
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>

                <div className="dashboard-table-footer">
                    Showing {filtered.length} of {employees.length} employees
                </div>
            </section>

            {assignModal && (
                <div
                    className="dashboard-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setAssignModal(null);
                    }}
                >
                    <section className="dashboard-modal" role="dialog" aria-modal="true">
                        <header className="dashboard-modal-header">
                            <div>
                                <h2>Reassign Cafeteria</h2>
                                <p>
                                    Select a cafeteria for{" "}
                                    <strong>{assignModal.fullName || assignModal.name}</strong>
                                </p>
                            </div>
                            <button
                                className="dashboard-close"
                                aria-label="Close"
                                onClick={() => setAssignModal(null)}
                            >
                                ×
                            </button>
                        </header>

                        <form className="dashboard-modal-body" onSubmit={handleAssignSubmit}>
                            <label className="dashboard-field">
                                Target Cafeteria
                                <select
                                    value={selectedCafeteriaId}
                                    onChange={(e) => setSelectedCafeteriaId(e.target.value)}
                                    required
                                    style={{
                                        display: "block",
                                        width: "100%",
                                        height: 42,
                                        marginTop: 7,
                                        padding: "0 11px",
                                        border: "1px solid #eee7dc",
                                        borderRadius: 8,
                                        background: "#fffdfa",
                                        font: "12px Tahoma, Arial, sans-serif",
                                    }}
                                >
                                    <option value="" disabled>
                                        -- Select Cafeteria --
                                    </option>
                                    {cafeterias.map((caf) => {
                                        const cId = getCafId(caf);
                                        return (
                                            <option key={cId} value={cId}>
                                                {caf.name} {caf.phone ? `(${caf.phone})` : ""}
                                            </option>
                                        );
                                    })}
                                </select>
                            </label>

                            <div className="dashboard-modal-footer">
                                <button
                                    type="button"
                                    className="dashboard-secondary"
                                    onClick={() => setAssignModal(null)}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="dashboard-primary"
                                    disabled={submitting}
                                >
                                    {submitting ? "Saving..." : "Save Assignment"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {notice && (
                <div className="dashboard-toast" role="status">
                    {notice}
                </div>
            )}
        </>
    );
}