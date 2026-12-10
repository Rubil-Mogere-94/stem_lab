import { useState } from "react";
import { api, apiEnabled } from "../lib/api";

/**
 * Opened from the reset link in the email: /reset?token=...
 * The token is used once, so the page asks for a new password straight away.
 */
export default function ResetPasswordPage({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!apiEnabled) {
      setError("No backend URL is set, so the password cannot be changed here.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the password. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const field =
    "mt-1.5 w-full rounded-xl border border-[#DCEEFF] bg-[#F0F7FF] px-3 py-2.5 text-sm text-[#0F172A] outline-none placeholder:text-slate-400";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F0F7FF] px-4 py-8 text-[#0F172A]">
      <section className="w-full max-w-[440px] rounded-[24px] border border-[#DCEEFF] bg-white p-5 shadow-sm sm:p-7">
        <p className="text-[20px] font-black tracking-tight">
          STEMLAB<span className="text-[#0EA5E9]">.</span>
        </p>

        {done ? (
          <>
            <h1 className="font-serif-premium mt-4 text-2xl font-bold">Your password changed</h1>
            <p className="mt-2 text-sm text-[#475569]">Log in with the new password. The link is now used up.</p>
            <button
              onClick={() => {
                window.location.href = "/";
              }}
              className="mt-5 w-full rounded-full bg-black px-5 py-3 text-sm font-bold text-white"
            >
              Go to log in →
            </button>
          </>
        ) : (
          <>
            <h1 className="font-serif-premium mt-4 text-2xl font-bold">Set a new password</h1>
            <p className="mt-2 text-sm text-[#475569]">Use at least 8 characters. The link works once.</p>

            <form onSubmit={submit} noValidate className="mt-4">
              <label className="block text-sm font-bold">
                New password
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className={field}
                />
              </label>
              <label className="mt-3 block text-sm font-bold">
                Repeat the password
                <input
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  type="password"
                  autoComplete="new-password"
                  placeholder="Type it again"
                  className={field}
                />
              </label>

              {error && (
                <p className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-sm font-bold text-[#B91C1C]" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-4 w-full rounded-full bg-black px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
              >
                {busy ? "Please wait…" : "Change password →"}
              </button>
            </form>

            <button
              onClick={() => {
                window.location.href = "/";
              }}
              className="mt-3 w-full rounded-full border border-[#DCEEFF] px-5 py-3 text-sm font-bold text-[#0369A1]"
            >
              Back to log in
            </button>
          </>
        )}
      </section>
    </div>
  );
}
