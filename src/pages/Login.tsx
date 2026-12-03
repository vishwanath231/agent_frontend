import { useState } from "react";
import { errorText } from "../api";
import { useAuth } from "../auth";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="min-h-screen flex items-center justify-center">
      <form
        className="bg-white border border-slate-200 rounded p-6 w-80"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await login(email.trim(), password);
          } catch (err) {
            setError(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="mb-1">Sign in</h1>
        <p className="text-xs text-slate-500 mb-4">Sales &amp; Procurement agent console</p>
        <label htmlFor="email">Email</label>
        <input id="email" className="w-full mb-3" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="pw">Password</label>
        <input id="pw" type="password" className="w-full mb-3" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <div className="text-red-800 text-xs mb-2">{error}</div>}
        <button disabled={busy || !email || !password} className="w-full bg-blue-700 text-white rounded py-1.5 disabled:opacity-50">
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-[11px] text-slate-400 mt-3">Demo accounts and password: see backend/data/demo-credentials.txt (development only).</p>
      </form>
    </div>
  );
}
