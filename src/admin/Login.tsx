import { useState, type FormEvent } from "react";

export default function Login({ notice }: { notice: string }) {
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
      });
      const result = await response.json();
      if (response.ok && result.owner === true) {
        location.replace("/admin");
        return;
      }
      setError(result.error || "Sign-in failed.");
    } catch {
      setError("Sign-in unavailable. Check the server and try again.");
    }
    setBusy(false);
  }
  return (
    <main className="gate">
      <form onSubmit={submit}>
        <small>DEVDESK / OWNER ACCESS</small>
        <h1>Workbench studio</h1>
        <label>
          Username or email
          <input
            autoComplete="username"
            name="identifier"
            required
            maxLength={254}
          />
        </label>
        <label>
          Password
          <input
            autoComplete="current-password"
            name="password"
            type="password"
            required
            maxLength={256}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <a href="/">View portfolio</a>
      </form>
    </main>
  );
}
