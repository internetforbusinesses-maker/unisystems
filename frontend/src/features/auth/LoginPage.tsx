import { useState, type FormEvent } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { ApiClientError, login, type LoginResponse } from "../../services/retailApi";

type LoginPageProps = {
  onAuthenticated: (session: LoginResponse) => void;
  onOpenPreview: () => void;
};

export function LoginPage({ onAuthenticated, onOpenPreview }: LoginPageProps) {
  const [tenantSlug, setTenantSlug] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const session = await login(email.trim(), password, tenantSlug.trim());
      onAuthenticated(session);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Sign-in failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="live-auth-page">
      <section className="live-auth-card" aria-labelledby="live-auth-title">
        <div className="live-auth-brand"><BrandLogo /></div>
        <p className="live-eyebrow">RETAIL OPERATIONS</p>
        <h1 id="live-auth-title">Sign in to your business</h1>
        <p className="live-muted">Use the business slug and staff account provided by your administrator.</p>
        <form className="live-form" onSubmit={submit}>
          <label>
            Business slug
            <input autoComplete="organization" required value={tenantSlug} onChange={(event) => setTenantSlug(event.target.value)} />
          </label>
          <label>
            Email
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <p className="live-error" role="alert">{error}</p>}
          <button className="live-primary-button" type="submit" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <button className="live-link-button" type="button" onClick={onOpenPreview}>Open non-persistent demo preview</button>
        <p className="live-small-note">The authenticated session is held in memory and ends when this page is refreshed or signed out.</p>
      </section>
    </main>
  );
}
