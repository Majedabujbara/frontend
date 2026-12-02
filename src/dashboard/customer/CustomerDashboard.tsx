import { useEffect, useMemo, useState } from "react";
import {
    getAllCafeterias,
    getCafeteriaById,
    type Cafeteria,
} from "../../api/cafeteriaService.ts";
import { type ApiError } from "../../api/apiClient.ts";
import "../dashboard.css";

function normalizeText(value: string): string {
    return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export default function CustomerDashboard() {
    const [cafeterias, setCafeterias] = useState<Cafeteria[]>([]);
    const [search, setSearch] = useState<string>("");
    const [selectedCafeteria, setSelectedCafeteria] = useState<Cafeteria | null>(
        null
    );
    const [loading, setLoading] = useState<boolean>(true);
    const [detailsLoading, setDetailsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>("");

    useEffect(() => {
        let active = true;

        async function loadCafeterias(): Promise<void> {
            setLoading(true);
            setError("");
            try {
                const list = await getAllCafeterias();
                if (!active) return;
                setCafeterias(list);
            } catch (err) {
                if (!active) return;
                const apiErr = err as ApiError;
                setError(apiErr?.message || "Failed to load campus cafeterias.");
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadCafeterias();
        return () => {
            active = false;
        };
    }, []);

    const filteredCafeterias = useMemo(() => {
        const query = normalizeText(search);
        if (!query) return cafeterias;

        return cafeterias.filter((caf) => {
            const fullName = normalizeText(caf.name);
            const phone = normalizeText(caf.phone);
            return fullName.includes(query) || phone.includes(query);
        });
    }, [cafeterias, search]);

    async function handleViewDetails(cafeteria: Cafeteria): Promise<void> {
        setDetailsLoading(true);
        setError("");
        try {
            const details = await getCafeteriaById(cafeteria.id);
            setSelectedCafeteria(details);
        } catch {
            setSelectedCafeteria(cafeteria);
        } finally {
            setDetailsLoading(false);
        }
    }

    return (
        <div className="dashboard-content">
            <section className="dashboard-home-card">
                <div className="dashboard-header-row">
                    <div>
                        <span className="dashboard-eyebrow">CAMPUS CAFETERIAS</span>
                        <h1 className="dashboard-title">Explore Cafeterias</h1>
                        <p className="dashboard-subtitle">
                            Browse available cafeterias across campus and check their contact details.
                        </p>
                    </div>

                    <div className="dashboard-search-row">
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by full cafeteria name or phone..."
                            aria-label="Search cafeterias"
                        />
                        {search && (
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSearch("")}
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {error && (
                    <div role="alert" className="dashboard-alert dashboard-alert-error">
                        {error}
                    </div>
                )}

                {selectedCafeteria && (
                    <div className="dashboard-info-card" style={{ marginBottom: "18px" }}>
                        <div className="dashboard-header-row">
                            <div>
                                <span className="dashboard-eyebrow">CAFETERIA DETAILS</span>
                                <h3>{selectedCafeteria.name}</h3>
                                <p>Phone: {selectedCafeteria.phone || "—"}</p>
                                {selectedCafeteria.createdAt && (
                                    <p>
                                        Created:{" "}
                                        {new Date(selectedCafeteria.createdAt).toLocaleDateString()}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setSelectedCafeteria(null)}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}

                {loading ? (
                    <p className="dashboard-muted">Loading cafeterias...</p>
                ) : filteredCafeterias.length === 0 ? (
                    <p className="dashboard-muted">No matching cafeterias found.</p>
                ) : (
                    <div className="dashboard-cards-grid">
                        {filteredCafeterias.map((caf) => (
                            <article key={String(caf.id)} className="dashboard-item-card">
                                <h3>{caf.name}</h3>
                                <p>Phone: {caf.phone || "—"}</p>
                                <div className="dashboard-actions-row">
                                    <span className="dashboard-badge">ID #{caf.id}</span>
                                    <button
                                        type="button"
                                        className="dashboard-secondary"
                                        disabled={detailsLoading}
                                        onClick={() => void handleViewDetails(caf)}
                                    >
                                        View Details
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}