import { useEffect, useMemo, useState } from "react";
import { cafeteriaService } from "../../api/cafeteriaService.js";

function getCafId(caf) {
    return caf?.cafeteriaId ?? caf?.id;
}

function formatDate(value) {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
        ? String(value)
        : parsed.toLocaleDateString();
}

function normalizeText(value) {
    return String(value ?? "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

export default function CustomerDashboard() {
    const [cafeterias, setCafeterias] = useState([]);
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(true);
    const [selectedCafeteria, setSelectedCafeteria] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        cafeteriaService
            .getAllCafeterias()
            .then((data) => setCafeterias(Array.isArray(data) ? data : []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, []);

    const filtered = useMemo(() => {
        const normalizedQuery = normalizeText(query);
        if (!normalizedQuery) return cafeterias;

        const terms = normalizedQuery.split(" ");

        return cafeterias.filter((c) => {
            const name = normalizeText(c.name);
            const phone = normalizeText(c.phone);
            const id = normalizeText(getCafId(c));
            const combined = `${name} ${phone} ${id}`.trim();

            const matchesFullOrSubstring =
                name.includes(normalizedQuery) ||
                phone.includes(normalizedQuery) ||
                id.includes(normalizedQuery) ||
                combined.includes(normalizedQuery);

            const matchesAllWords = terms.every((term) => combined.includes(term));

            return matchesFullOrSubstring || matchesAllWords;
        });
    }, [cafeterias, query]);

    async function handleViewDetails(caf) {
        const id = getCafId(caf);
        setSelectedCafeteria(caf);
        try {
            const fresh = await cafeteriaService.getCafeteriaById(id);
            if (fresh) {
                setSelectedCafeteria(fresh);
            }
        } catch {
            // Keep current item if detail fetch fails
        }
    }

    return (
        <>
            <div className="dashboard-heading customer-heading">
                <div>
                    <span className="dashboard-eyebrow">LUQMATNA CAMPUS</span>
                    <h1>University Cafeterias</h1>
                    <p>Browse available cafeterias across campus.</p>
                </div>

                <label className="dashboard-search customer-search">
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search full cafeteria name or phone..."
                        aria-label="Search cafeterias"
                    />
                    {query && (
                        <button
                            type="button"
                            className="customer-search-clear"
                            onClick={() => setQuery("")}
                            aria-label="Clear search"
                        >
                            ×
                        </button>
                    )}
                </label>
            </div>

            {error && (
                <p
                    role="alert"
                    style={{
                        marginBottom: 14,
                        padding: "10px 14px",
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

            {loading ? (
                <section className="dashboard-home-card">
                    <p>Loading cafeterias...</p>
                </section>
            ) : filtered.length ? (
                <div className="customer-cafeteria-grid">
                    {filtered.map((caf) => {
                        const id = getCafId(caf);
                        return (
                            <article key={id} className="customer-cafeteria-card">
                                <div className="customer-cafeteria-top">
                                    <span className="dashboard-status">Cafeteria #{id}</span>
                                    <h2>{caf.name}</h2>
                                </div>

                                <div className="customer-cafeteria-meta">
                                    <div className="dashboard-detail-row">
                                        <span>Phone</span>
                                        <strong>{caf.phone || "—"}</strong>
                                    </div>
                                    <div className="dashboard-detail-row">
                                        <span>Since</span>
                                        <strong>{formatDate(caf.createdAt)}</strong>
                                    </div>
                                </div>

                                <div className="customer-cafeteria-actions">
                                    <button
                                        type="button"
                                        className="dashboard-secondary customer-details-btn"
                                        onClick={() => handleViewDetails(caf)}
                                    >
                                        View Details
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <section className="dashboard-home-card">
                    <h2>No Cafeterias Found</h2>
                    <p>No cafeterias match &ldquo;{query.trim()}&rdquo;.</p>
                </section>
            )}

            {selectedCafeteria && (
                <div
                    className="dashboard-overlay"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setSelectedCafeteria(null);
                    }}
                >
                    <section className="dashboard-modal" role="dialog" aria-modal="true">
                        <header className="dashboard-modal-header">
                            <div>
                                <h2>{selectedCafeteria.name}</h2>
                                <p>Campus cafeteria details</p>
                            </div>
                            <button
                                className="dashboard-close"
                                aria-label="Close"
                                onClick={() => setSelectedCafeteria(null)}
                            >
                                ×
                            </button>
                        </header>

                        <div className="dashboard-modal-body">
                            <div className="dashboard-detail-row">
                                <span>Cafeteria ID</span>
                                <strong>#{getCafId(selectedCafeteria)}</strong>
                            </div>
                            <div className="dashboard-detail-row">
                                <span>Name</span>
                                <strong>{selectedCafeteria.name}</strong>
                            </div>
                            <div className="dashboard-detail-row">
                                <span>Phone Number</span>
                                <strong>{selectedCafeteria.phone || "—"}</strong>
                            </div>
                            <div className="dashboard-detail-row">
                                <span>Created At</span>
                                <strong>{formatDate(selectedCafeteria.createdAt)}</strong>
                            </div>
                        </div>

                        <div className="dashboard-modal-footer">
                            <button
                                className="dashboard-primary"
                                onClick={() => setSelectedCafeteria(null)}
                            >
                                Close
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </>
    );
}