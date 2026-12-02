import { apiRequest } from "./apiClient.ts";
import { getSession, saveSession } from "../auth/auth.ts";

/** Matches UserResponse from the backend. */
export interface MyProfile {
    personId: number;
    fullName: string;
    email: string;
    phone: string;
    roleName: string;
}

export interface UpdateProfilePayload {
    fullName: string;
    phone: string;
}

export interface ChangePasswordPayload {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

/** Same rules the backend uses for registration. */
export const NAME_PATTERN = /^[A-Za-z؀-ۿ]+(?: [A-Za-z؀-ۿ]+)*$/;
export const PHONE_PATTERN = /^07[789]\d{7}$/;
export const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*_`?]).{8,}$/;

export const PASSWORD_HINT =
    "At least 8 characters, with an uppercase letter, a number and a symbol (!@#$%^&*_`?).";

/** GET /api/users/me: the signed-in user's own profile. */
export async function getMyProfile(): Promise<MyProfile> {
    return apiRequest<MyProfile>("/api/users/me");
}

/**
 * PUT /api/users/me: updates the signed-in user's name and phone.
 * The email can't be changed here. The stored session name is updated
 * so the header shows the new name straight away.
 */
export async function updateMyProfile(
    payload: UpdateProfilePayload
): Promise<MyProfile> {
    const data = await apiRequest<{ message?: string; user?: MyProfile }>(
        "/api/users/me",
        {
            method: "PUT",
            body: JSON.stringify({
                fullName: payload.fullName.trim(),
                phone: payload.phone.trim(),
            }),
        }
    );

    const updated = data?.user ?? (await getMyProfile());

    const session = getSession();
    if (session) {
        saveSession(
            {
                ...session,
                name: updated.fullName,
                fullName: updated.fullName,
                phone: updated.phone,
            },
            session.remember ?? true
        );
    }

    return updated;
}

/** PUT /api/users/change-password */
export async function changeMyPassword(
    payload: ChangePasswordPayload
): Promise<string> {
    const data = await apiRequest<{ message?: string }>(
        "/api/users/change-password",
        {
            method: "PUT",
            body: JSON.stringify(payload),
        }
    );
    return data?.message ?? "Password changed successfully";
}
