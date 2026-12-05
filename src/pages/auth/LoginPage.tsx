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
            <div>
                <h1 className="text-xl font-semibold">Sign in</h1>
                <p className="mt-1 text-sm text-muted">Welcome back to campus dining.</p>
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
                error={errors.password}
            />

            <Button type="submit" disabled={submitting}>
                {submitting ? "Signing in…" : "Sign in"}
            </Button>

            <p className="text-center text-sm text-muted">
                New here?{" "}
                <Link to={paths.register} className="font-medium text-brand hover:underline">
                    Create an account
                </Link>
            </p>
        </form>
    );
}