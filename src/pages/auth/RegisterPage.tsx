import { useState, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi, type RegisterRequest } from "@/api/auth";
import { paths } from "@/app/paths";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { errorMessage, fieldErrors } from "@/lib/errors";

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
            <div className="flex flex-col items-center text-center">
                <img
                    src="/logo.png"
                    alt="Campus Cafe logo"
                    className="mb-3 h-28 w-28 rounded-2xl object-contain drop-shadow-sm"
                />
                <span className="mb-2 inline-flex items-center rounded-full bg-sand px-3 py-1 text-xs font-semibold text-brand">
                    Student & Campus Registration
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-ink">Create an account</h1>
                <p className="mt-1 text-sm text-muted">
                    Order ahead and skip the line at campus cafeterias.
                </p>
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

            <Button
                type="submit"
                disabled={submitting}
                className="w-full !border-transparent !bg-(--primary) !text-white shadow-sm transition-all hover:!bg-(--primary-hover) active:scale-[0.99]"
            >
                {submitting ? "Creating account…" : "Create account"}
            </Button>

            <p className="text-center text-sm text-muted">
                Already registered?{" "}
                <Link to={paths.login} className="font-semibold text-brand hover:underline">
                    Sign in
                </Link>
            </p>
        </form>
    );
}