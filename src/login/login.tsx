import { useState, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getDashboardPathByRole,
  login,
  saveSession,
} from "../auth/auth.ts";
import "./login.css";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [remember, setRemember] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  async function handleSubmit(
      event: SyntheticEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const session = await login(email, password);
      saveSession(session, remember);
      navigate(getDashboardPathByRole(session.role), { replace: true });
    } catch (err) {
      setError(
          err instanceof Error ? err.message : "Failed to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <span className="auth-brand-icon">☕</span>
            <span className="auth-brand-text">Luqmatna</span>
          </div>

          <span className="auth-badge">WELCOME BACK</span>
          <h1 className="auth-title">Sign in</h1>
          <p className="auth-subtitle">
            Sign in to your account and order your favorite meal.
          </p>

          {error && (
              <div role="alert" className="auth-alert">
                {error}
              </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="login-email">Email</label>
              <input
                  id="login-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <div className="auth-input-wrap">
                <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    style={{ paddingRight: 64 }}
                    required
                />
                <button
                    type="button"
                    className="auth-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="auth-row">
              <label className="auth-remember">
                <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="auth-footer">
            <span>Don&apos;t have an account?</span>
            <Link to="/register" className="auth-link">
              Sign up
            </Link>
          </div>
        </div>
      </div>
  );
}