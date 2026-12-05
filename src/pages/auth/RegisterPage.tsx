import { useState, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi, type RegisterRequest } from "@/api/auth";
import { paths } from "@/app/paths";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { errorMessage, fieldErrors } from "@/lib/errors";

/**
 * Customer self-registration. Field rules (name format, 07[789] phone,
 * allowed email domains, password strength) are enforced by the backend and
 * its messages are shown per field.
 */
export function RegisterPage() {
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<unknown>(null);

    async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const body: RegisterRequest = {
            fullName: String(form.get("fullName") ?? "").trim(),
            phone: String(form.get("phone") ?? "").trim(),
            email: String(form.get("email") ?? "").trim(),
            password: String(form.get("password") ?? ""),
        };
        setSubmitting(true);
        setError(null);
        try {
            await authApi.register(body);
            navigate(paths.login, {
                replace: true,
                state: { notice: "Account created. Please sign in." },
            });
        } catch (err) {
            setError(err);
            setSubmitting(false);
        }
    }

    const errors = fieldErrors(error);

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <div>
                <h1 className="text-xl font-semibold">Create an account</h1>
                <p className="mt-1 text-sm text-muted">Order from campus cafeterias.</p>
            </div>

            {error != null && <Alert>{errorMessage(error)}</Alert>}

            <TextField
                label="Full name"
                name="fullName"
                autoComplete="name"
                required
                error={errors.fullName}
            />
            <TextField
                label="Phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="07XXXXXXXX"
                required
                error={errors.phone}
            />
            <TextField
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                error={errors.email}
            />
            <TextField
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                error={errors.password}
            />

            <Button type="submit" disabled={submitting}>
                {submitting ? "Creating account…" : "Create account"}
            </Button>

            <p className="text-center text-sm text-muted">
                Already registered?{" "}
                <Link to={paths.login} className="font-medium text-brand hover:underline">
                    Sign in
                </Link>
            </p>
        </form>
    );
}