import { useState, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./registration.css";

export default function Registration() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>("");

  async function handleSubmit(
      event: SyntheticEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.message || "Registration failed.");
        return;
      }

      setSuccess("Account created successfully! Redirecting to sign in...");
      setTimeout(() => {
        navigate("/", { replace: true });
      }, 1000);
    } catch (err) {
      setError(
          err instanceof Error ? err.message : "Failed to register account."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
      <div className="auth-page">
        <div className="auth-card auth-card-wide">
          <div className="auth-brand">
            <span className="auth-brand-icon">☕</span>
            <span className="auth-brand-text">Luqmatna</span>
          </div>

          <span className="auth-badge">CREATE ACCOUNT</span>
          <h1 className="auth-title">Sign up</h1>
          <p className="auth-subtitle">
            Create your Luqmatna account to explore campus cafeterias.
          </p>

          {error && (
              <div role="alert" className="auth-alert">
                {error}
              </div>
          )}
          {success && (
              <div role="status" className="auth-success">
                {success}
              </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                  id="reg-name"
                  type="text"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-email">Email</label>
              <input
                  id="reg-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-phone">Phone (optional)</label>
              <input
                  id="reg-phone"
                  type="tel"
                  placeholder="0790000000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-password">Password</label>
              <input
                  id="reg-password"
                  type="password"
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <input
                  id="reg-confirm"
                  type="password"
                  placeholder="Repeat your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
              />
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <div className="auth-footer">
            <span>Already have an account?</span>
            <Link to="/" className="auth-link">
              Sign in
            </Link>
          </div>
        </div>
      </div>
  );
}