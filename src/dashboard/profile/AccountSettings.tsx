import { useEffect, useState, type SyntheticEvent } from "react";
import { type ApiError } from "../../api/apiClient.ts";
import {
    changeMyPassword,
    getMyProfile,
    NAME_PATTERN,
    PASSWORD_HINT,
    PASSWORD_PATTERN,
    PHONE_PATTERN,
    updateMyProfile,
    type MyProfile,
} from "../../api/userService.ts";
import "../dashboard.css";

interface AccountSettingsProps {
    /** Called after the profile loads or is saved, so the page can show the new values. */
    onProfileChange?: (profile: MyProfile) => void;
}

/**
 * Lets any signed-in user (admin, employee or customer) see and edit
 * their own name and phone, and change their password.
 * Backend: GET/PUT /api/users/me and PUT /api/users/change-password.
 */
export default function AccountSettings({ onProfileChange }: AccountSettingsProps) {
    const [profile, setProfile] = useState<MyProfile | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    const [editing, setEditing] = useState<boolean>(false);
    const [fullName, setFullName] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [savingProfile, setSavingProfile] = useState<boolean>(false);
    const [profileError, setProfileError] = useState<string>("");
    const [profileSuccess, setProfileSuccess] = useState<string>("");

    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [currentPassword, setCurrentPassword] = useState<string>("");
    const [newPassword, setNewPassword] = useState<string>("");
    const [confirmPassword, setConfirmPassword] = useState<string>("");
    const [savingPassword, setSavingPassword] = useState<boolean>(false);
    const [passwordError, setPasswordError] = useState<string>("");
    const [passwordSuccess, setPasswordSuccess] = useState<string>("");

    useEffect(() => {
        let active = true;
        getMyProfile()
            .then((data) => {
                if (!active) return;
                setProfile(data);
                onProfileChange?.(data);
            })
            .catch((err: ApiError) => {
                if (active) setProfileError(err?.message || "Could not load your profile.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
        // Load once when the page opens.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function startEditing(): void {
        setFullName(profile?.fullName ?? "");
        setPhone(profile?.phone ?? "");
        setProfileError("");
        setProfileSuccess("");
        setEditing(true);
    }

    async function handleSaveProfile(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        const cleanName = fullName.trim();
        const cleanPhone = phone.trim();

        if (!cleanName || !NAME_PATTERN.test(cleanName) || cleanName.length > 75) {
            setProfileError("Full name must contain letters only (max 75 characters).");
            return;
        }
        if (!PHONE_PATTERN.test(cleanPhone)) {
            setProfileError(
                "Phone must be a 10-digit Jordanian number starting with 077, 078, or 079."
            );
            return;
        }

        setSavingProfile(true);
        setProfileError("");
        setProfileSuccess("");
        try {
            const updated = await updateMyProfile({ fullName: cleanName, phone: cleanPhone });
            setProfile(updated);
            onProfileChange?.(updated);
            setEditing(false);
            setProfileSuccess("Profile updated successfully.");
        } catch (err) {
            setProfileError((err as ApiError)?.message || "Failed to update your profile.");
        } finally {
            setSavingProfile(false);
        }
    }

    function resetPasswordForm(): void {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowPassword(false);
    }

    async function handleChangePassword(
        event: SyntheticEvent<HTMLFormElement>
    ): Promise<void> {
        event.preventDefault();
        setPasswordError("");
        setPasswordSuccess("");

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordError("Please fill in all password fields.");
            return;
        }
        if (!PASSWORD_PATTERN.test(newPassword)) {
            setPasswordError(`New password: ${PASSWORD_HINT}`);
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError("New password and confirmation do not match.");
            return;
        }
        if (newPassword === currentPassword) {
            setPasswordError("New password must be different from the current one.");
            return;
        }

        setSavingPassword(true);
        try {
            const message = await changeMyPassword({
                currentPassword,
                newPassword,
                confirmPassword,
            });
            resetPasswordForm();
            setPasswordSuccess(message);
        } catch (err) {
            setPasswordError((err as ApiError)?.message || "Failed to change your password.");
        } finally {
            setSavingPassword(false);
        }
    }

    return (
        <section className="dashboard-home-card">
            <span className="dashboard-eyebrow">ACCOUNT SETTINGS</span>
            <h2 className="dashboard-title" style={{ fontSize: "1.35rem" }}>
                My Account
            </h2>
            <p className="dashboard-subtitle">
                Update your name and phone number, or change your password.
            </p>

            {profileError && (
                <div role="alert" className="dashboard-alert dashboard-alert-error">
                    {profileError}
                </div>
            )}
            {profileSuccess && (
                <div role="status" className="dashboard-alert dashboard-alert-success">
                    {profileSuccess}
                </div>
            )}

            <div className="dashboard-info-card">
                {loading ? (
                    <p className="dashboard-muted">Loading your profile...</p>
                ) : editing ? (
                    <form onSubmit={handleSaveProfile} className="dashboard-form-grid">
                        <div className="dashboard-field">
                            <label htmlFor="acc-name">Full Name</label>
                            <input
                                id="acc-name"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                maxLength={75}
                                required
                            />
                        </div>
                        <div className="dashboard-field">
                            <label htmlFor="acc-phone">Phone Number</label>
                            <input
                                id="acc-phone"
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0790000000"
                                required
                            />
                        </div>
                        <div className="dashboard-field">
                            <label htmlFor="acc-email">Email (can't be changed)</label>
                            <input
                                id="acc-email"
                                type="email"
                                value={profile?.email ?? ""}
                                readOnly
                                disabled
                            />
                        </div>
                        <div className="dashboard-form-actions">
                            <button
                                type="submit"
                                className="dashboard-primary"
                                disabled={savingProfile}
                            >
                                {savingProfile ? "Saving..." : "Save Changes"}
                            </button>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={() => setEditing(false)}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                ) : (
                    <>
                        <p>
                            <strong>Full Name:</strong> {profile?.fullName || "—"}
                        </p>
                        <p>
                            <strong>Email:</strong> {profile?.email || "—"}
                        </p>
                        <p>
                            <strong>Phone:</strong> {profile?.phone || "—"}
                        </p>
                        <div className="dashboard-form-actions" style={{ marginTop: "12px" }}>
                            <button
                                type="button"
                                className="dashboard-primary"
                                onClick={startEditing}
                                disabled={!profile}
                            >
                                Edit Profile
                            </button>
                            {!showPassword && (
                                <button
                                    type="button"
                                    className="dashboard-secondary"
                                    onClick={() => {
                                        setPasswordError("");
                                        setPasswordSuccess("");
                                        setShowPassword(true);
                                    }}
                                >
                                    Change Password
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>

            {passwordError && (
                <div role="alert" className="dashboard-alert dashboard-alert-error">
                    {passwordError}
                </div>
            )}
            {passwordSuccess && (
                <div role="status" className="dashboard-alert dashboard-alert-success">
                    {passwordSuccess}
                </div>
            )}

            {showPassword && (
                <div className="dashboard-info-card" style={{ marginTop: "14px" }}>
                    <h3>Change Password</h3>
                    <form onSubmit={handleChangePassword} className="dashboard-form-grid">
                        <div className="dashboard-field">
                            <label htmlFor="acc-current-pass">Current Password</label>
                            <input
                                id="acc-current-pass"
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                            />
                        </div>
                        <div className="dashboard-field">
                            <label htmlFor="acc-new-pass">New Password</label>
                            <input
                                id="acc-new-pass"
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                            <small className="dashboard-muted">{PASSWORD_HINT}</small>
                        </div>
                        <div className="dashboard-field">
                            <label htmlFor="acc-confirm-pass">Confirm New Password</label>
                            <input
                                id="acc-confirm-pass"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                        </div>
                        <div className="dashboard-form-actions">
                            <button
                                type="submit"
                                className="dashboard-primary"
                                disabled={savingPassword}
                            >
                                {savingPassword ? "Saving..." : "Update Password"}
                            </button>
                            <button
                                type="button"
                                className="dashboard-secondary"
                                onClick={resetPasswordForm}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    );
}
