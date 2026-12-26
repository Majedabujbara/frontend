import { useState, type SyntheticEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { homePathFor, paths } from "@/app/paths";
import { useAuth } from "@/auth/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { errorMessage, fieldErrors } from "@/lib/errors";

interface LocationState {
    from?: string;
    notice?: string;
}

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const state = (useLocation().state ?? {}) as LocationState;
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<unknown>(null);

    async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setSubmitting(true);
        setError(null);
        try {
            const user = await login(
                String(form.get("email") ?? "").trim(),
                String(form.get("password") ?? "")
            );
            navigate(state.from ?? homePathFor(user), { replace: true });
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
                    University Dining Portal
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-ink">Welcome back</h1>
                <p className="mt-1 text-sm text-muted">
                    Sign in to order ahead from your campus cafeteria.
                </p>
            </div>

            {state.notice && !error && <Alert tone="info">{state.notice}</Alert>}
            {error != null && <Alert>{errorMessage(error)}</Alert>}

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
                autoComplete="current-password"
                required
                passwordToggle
                error={errors.password}
            />

            <Button
                type="submit"
                disabled={submitting}
                className="w-full !border-transparent !bg-(--primary) !text-white shadow-sm transition-all hover:!bg-(--primary-hover) active:scale-[0.99]"
            >
                {submitting ? "Signing in…" : "Sign in"}
            </Button>

            <p className="text-center text-sm text-muted">
                New here?{" "}
                <Link to={paths.register} className="font-semibold text-brand hover:underline">
                    Create an account
                </Link>
            </p>
        </form>
    );
}