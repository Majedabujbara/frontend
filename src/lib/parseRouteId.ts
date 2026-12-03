import { ApiError } from "@/api/http";

/**
 * Parses a numeric route parameter. An invalid id is reported the same way the
 * backend reports a missing record, so detail views need only one error path.
 */
export function parseRouteId(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, "This record does not exist.");
  return id;
}
