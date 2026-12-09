import { createPortal } from "react-dom";
import { useState, type ReactNode, type SubmitEvent } from "react";
import { historyStore } from "@/app/history";
import { roleLabels } from "@/app/navigation";
import { usersApi } from "@/api/users";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";
import { useBackdropClose } from "@/lib/useBackdropClose";

/** Self-service for every role: PUT /api/users/me and PUT /api/users/change-password. */
export function ProfilePage() {
  const user = useCurrentUser();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const closePasswordOnBackdrop = useBackdropClose(() => setPasswordOpen(false));

  return (
      <>
        <PageHeader title="Profile" description="Manage your account details and security settings." />

        <section className="mb-6 max-w-3xl rounded-2xl border border-(--line) bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-brand-dark">Account summary</p>
              <h2 className="mt-1 text-lg font-semibold text-ink">Welcome, {user.fullName}</h2>
              <p className="mt-0.5 text-sm text-muted">
                {roleLabels[user.role]} · {user.email}
              </p>
            </div>
            <div className="rounded-xl border border-(--line) bg-field px-3.5 py-2 text-xs text-muted">
              <span>Phone: </span>
              <strong className="font-medium text-ink">{user.phone}</strong>
              {user.cafeteriaId != null && (
                  <span className="ml-3">
                Cafeteria ID: <strong className="font-medium text-ink">#{user.cafeteriaId}</strong>
              </span>
              )}
            </div>
          </div>
        </section>

        <div className="max-w-3xl">
          <ProfileForm onOpenPassword={() => setPasswordOpen(true)} />
        </div>

        {passwordOpen && createPortal(
            <div
                {...closePasswordOnBackdrop}
                role="dialog"
                aria-modal="true"
                aria-label="Change password"
                className="fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200"
            >
              <div className="w-full max-w-lg rounded-2xl border-2 border-sky-200 bg-sky-50/95 p-6 shadow-xl transition-all duration-200">
                <PasswordForm onClose={() => setPasswordOpen(false)} />
              </div>
            </div>,
            document.body,
        )}
      </>
  );
}

function Card({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
      <section className="flex flex-col rounded-2xl border border-(--line) bg-white p-6 shadow-xs">
        <h2 className="font-semibold text-ink">{title}</h2>
        <p className="mt-1 mb-5 text-sm text-muted">{description}</p>
        {children}
      </section>
  );
}

function ProfileForm({ onOpenPassword }: { onOpenPassword: () => void }) {
  const user = useCurrentUser();
  const { reloadUser } = useAuth();
  const toast = useToast();
  const { values, bind } = useFormValues({ fullName: user.fullName, phone: user.phone });
  const save = useMutation(async () => {
    const nextName = values.fullName.trim();
    const nextPhone = values.phone.trim();
    await usersApi.updateMe({ fullName: nextName, phone: nextPhone });
    await reloadUser();

    historyStore.updateActorNameInAdminHistory(user.email, nextName);
    if (user.role === "EMPLOYEE") {
      historyStore.updateEmployeeNameInHistory(user.id, user.email, nextName);
      historyStore.recordEmployeeAction({
        employeeId: user.id,
        employeeName: nextName,
        employeeEmail: user.email,
        employeeOutOfWork: false,
        cafeteriaId: user.cafeteriaId ?? 0,
        cafeteriaName: `Cafeteria #${user.cafeteriaId ?? ""}`,
        action: "VIEW_PROFILE",
        details: `Updated profile details for ${nextName}.`,
      });
    } else if (user.role === "CUSTOMER") {
      historyStore.recordCustomerAction({
        customerEmail: user.email,
        actionType: "PROFILE",
        details: `Updated profile details (${nextName}).`,
      });
    } else if (user.role === "ADMIN") {
      historyStore.recordAdminAction({
        actorName: nextName,
        actorEmail: user.email,
        action: "UPDATE",
        entity: "CUSTOMER",
        targetLabel: user.email,
        status: "AVAILABLE",
        details: `Updated profile name to "${nextName}".`,
      });
    }
  });
  const errors = fieldErrors(save.error);
  const unchanged = values.fullName.trim() === user.fullName && values.phone.trim() === user.phone;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    save.run().then(() => toast.success("Profile updated."), () => undefined);
  }

  return (
      <Card title="Personal details" description="Your email identifies your account and cannot be changed here.">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {save.error != null && <Alert>{errorMessage(save.error)}</Alert>}
          <TextField
              label="Full name"
              {...bind("fullName")}
              required
              maxLength={75}
              hint="Letters and single spaces only."
              error={errors.fullName}
          />
          <TextField
              label="Phone"
              type="tel"
              {...bind("phone")}
              required
              hint="10 digits starting with 077, 078 or 079."
              error={errors.phone}
          />
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={save.pending || unchanged}>
              {save.pending ? "Saving…" : "Save changes"}
            </Button>
            <button
                type="button"
                onClick={onOpenPassword}
                className="cursor-pointer rounded-xl border border-sky-300 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-800 transition-colors hover:bg-sky-100"
            >
              Change password
            </button>
          </div>
        </form>
      </Card>
  );
}

const emptyPasswords = { currentPassword: "", newPassword: "", confirmPassword: "" };

function PasswordForm({ onClose }: { onClose: () => void }) {
  const user = useCurrentUser();
  const toast = useToast();
  const { values, bind, setValues } = useFormValues(emptyPasswords);
  const save = useMutation(() => usersApi.changePassword(values));
  const errors = fieldErrors(save.error);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    save.run().then(
        () => {
          setValues(emptyPasswords);
          if (user.role === "CUSTOMER") {
            historyStore.recordCustomerAction({
              customerEmail: user.email,
              actionType: "PROFILE",
              details: "Changed account password.",
            });
          } else if (user.role === "ADMIN") {
            historyStore.recordAdminAction({
              actorName: user.fullName,
              actorEmail: user.email,
              action: "PASSWORD",
              entity: "AUTH",
              targetLabel: user.email,
              status: "AVAILABLE",
              details: "Changed account password.",
            });
          }
          toast.success("Password changed.");
          onClose();
        },
        () => undefined,
    );
  }

  return (
      <div>
        <div className="flex items-start justify-between gap-4 border-b border-sky-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-sky-950">Change password</h2>
            <p className="mt-1 text-sm text-sky-800/80">The new password must differ from the current one.</p>
          </div>
          <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-base font-bold text-sky-900 transition-colors hover:bg-sky-100"
              aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          {save.error != null && <Alert>{errorMessage(save.error)}</Alert>}
          <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              {...bind("currentPassword")}
              required
              error={errors.currentPassword}
          />
          <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              {...bind("newPassword")}
              required
              minLength={8}
              hint="At least 8 characters."
              error={errors.newPassword}
          />
          <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              {...bind("confirmPassword")}
              required
              error={errors.confirmPassword}
          />
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-sky-200 pt-4">
            <button
                type="button"
                onClick={onClose}
                disabled={save.pending}
                className="cursor-pointer rounded-xl border border-sky-300 bg-white px-4 py-2 text-sm font-semibold text-sky-900 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
                type="submit"
                disabled={save.pending}
                className="cursor-pointer rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {save.pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
  );
}