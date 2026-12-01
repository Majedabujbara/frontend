/** Formats a backend date-time string for display, falling back to the raw value or "—". */
export function formatDate(value: string | null | undefined): string {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleDateString();
}
