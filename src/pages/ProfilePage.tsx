import { usersApi } from "@/api/users";
import { roleLabels } from "@/app/navigation";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { useFormValues } from "@/lib/useFormValues";
import { useMutation } from "@/lib/useMutation";
import type { FormEvent, ReactNode } from "react";

/** Self-service for every role: PUT /api/users/me and PUT /api/users/change-password. */
export function ProfilePage() {
  const user = useCurrentUser();
  return (
    <>
      <PageHeader title="Profile" description={`${roleLabels[user.role]} · ${user.email}`} />
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <ProfileForm />
        <PasswordForm />
      </div>
    </>
  );
}

function Card({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 mb-5 text-sm text-muted">{description}</p>
      {children}
    </section>
  );
}

function ProfileForm() {
  const user = useCurrentUser();
  const { reloadUser } = useAuth();
  const toast = useToast();
  const { values, bind } = useFormValues({ fullName: user.fullName, phone: user.phone });
  const save = useMutation(async () => {
    await usersApi.updateMe({ fullName: values.fullName.trim(), phone: values.phone.trim() });
    await reloadUser();
  });
  const errors = fieldErrors(save.error);
  const unchanged = values.fullName.trim() === user.fullName && values.phone.trim() === user.phone;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.run().then(() => toast.success("Profile updated."), () => undefined);
  }

  return (
    <Card title="Personal details" description="Your email identifies your account and cannot be changed here.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {save.error != null && <Alert>{errorMessage(save.error)}</Alert>}
        <TextField label="Full name" {...bind("fullName")} required maxLength={75} hint="Letters and single spaces only." error={errors.fullName} />
        <TextField
          label="Phone"
          type="tel"
          {...bind("phone")}
          required
          hint="10 digits starting with 077, 078 or 079."
          error={errors.phone}
        />
        <Button type="submit" disabled={save.pending || unchanged} className="self-start">
          {save.pending ? "Saving…" : "Save changes"}
        </Button>
      </form>
    </Card>
  );
}

const emptyPasswords = { currentPassword: "", newPassword: "", confirmPassword: "" };

function PasswordForm() {
  const toast = useToast();
  const { values, bind, setValues } = useFormValues(emptyPasswords);
  const save = useMutation(() => usersApi.changePassword(values));
  const errors = fieldErrors(save.error);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.run().then(
      () => {
        setValues(emptyPasswords);
        toast.success("Password changed.");
      },
      () => undefined,
    );
  }

  return (
    <Card title="Password" description="The new password must differ from the current one.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
        <Button type="submit" disabled={save.pending} className="self-start">
          {save.pending ? "Changing…" : "Change password"}
        </Button>
      </form>
    </Card>
  );
}
