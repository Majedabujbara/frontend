export function parseRouteId(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}