/**
 * Types mirroring the backend's (Spring Boot / Kotlin) API contract.
 * Source of truth: /backend/src/main/kotlin/com/university/backend/**
 */

export type Role = "ADMIN" | "EMPLOYEE" | "CUSTOMER";

/** `GlobalExceptionHandler.ApiErrorResponse` */
export interface ApiErrorResponse {
    message: string;
    errors?: Record<string, string> | null;
}

/** `POST /api/auth/login` request — `LoginRequest` */
export interface LoginRequest {
    email: string;
    password: string;
}

/** `POST /api/auth/login` response — `LoginResponse` (refresh token is set as an httpOnly cookie) */
export interface LoginResponse {
    accessToken: string;
    tokenType: string;
    personId: number;
    fullName: string;
    email: string;
    roleName: string;
}

/** `GET /api/auth/me` response — map built in `AuthController.getCurrentUser` */
export interface CurrentUserResponse {
    userId: number;
    email: string;
    role: string;
    cafeteriaId: number | null;
}

/** `POST /api/auth/refresh` response */
export interface RefreshResponse {
    accessToken: string;
    tokenType: string;
}

/** `POST /api/auth/register` request — `RegisterRequest` */
export interface RegisterRequest {
    fullName: string;
    phone: string;
    email: string;
    password: string;
}

/** `POST /api/auth/register` response (201) — `RegisterResponse`. No token is issued. */
export interface RegisterResponse {
    personId: number;
    fullName: string;
    email: string;
    roleName: string;
}

/** `Cafeteria` entity, serialized directly by `CafeteriaController` */
export interface Cafeteria {
    cafeteriaId: number;
    name: string;
    phone: string;
    /** `LocalDateTime` serialized without a zone, e.g. "2026-12-01T14:14:06.953362" */
    createdAt: string;
}

/** `POST /api/cafeterias` and `PUT /api/cafeterias/{id}` body — `Create/UpdateCafeteriaRequest` */
export interface CafeteriaPayload {
    name: string;
    phone: string;
}

/** `CafeteriaSummaryResponse` */
export interface CafeteriaSummary {
    cafeteriaId: number;
    name: string;
    phone: string;
}

/** `GET /api/employees` item and `PUT /api/employees/{id}/cafeteria` response — `EmployeeAssignmentResponse` */
export interface EmployeeAssignment {
    id: number;
    name: string;
    email: string;
    role: string;
    cafeteriaId: number;
    cafeteria: CafeteriaSummary;
}

/** `PUT /api/employees/{id}/cafeteria` body — `ReassignEmployeeRequest` */
export interface ReassignEmployeeRequest {
    cafeteriaId: number;
}
