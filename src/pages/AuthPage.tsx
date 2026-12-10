import { useState } from "react";
import { api, apiEnabled, type AuthResult } from "../lib/api";

type Mode = "login" | "register" | "reset";

export default function AuthPage({
  onAuth,
  onDemo,
}: {
  onAuth: (result: AuthResult) => void;
  onDemo: () => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setSent("");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSent("");
    if (!apiEnabled) {
      setError("No backend URL is set. Use demo mode below.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(email.trim())) {
      setError("Add a valid email address.");
      return;
    }
    if (mode === "reset") {
      setBusy(true);
      try {
        const result = await api.forgotPassword(email.trim());
        setSent(result.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not send the link. Try again.");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (mode === "register" && name.trim().length < 2) {
      setError("Add your name.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === "login"
          ? await api.login(email.trim(), password)
          : await api.register(name.trim(), email.trim(), password, inviteCode.trim());
      onAuth(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1.5 w-full rounded-xl border border-[#DCEEFF] bg-[#F0F7FF] px-3 py-2.5 text-sm text-[#0F172A] outline-none placeholder:text-slate-400";

  return (
    <div className="flex min-h-screen flex-col bg-[#F0F7FF] text-[#0F172A]">
      <div className="mx-auto grid w-full max-w-[1000px] flex-1 items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_440px]">
        <section className="hidden lg:block">
          <p className="text-[22px] font-black tracking-tight">STEMLAB<span className="text-[#0EA5E9]">.</span></p>
          <p className="mt-8 text-xs font-extrabold tracking-[0.18em] text-[#0EA5E9]">STEM FOR ALL • JOI – STEM TEAM</p>
          <h1 className="font-serif-premium mt-4 max-w-[420px] text-[clamp(2.2rem,5vw,44px)] font-bold leading-[1.05]">Learn tech skills. Build real things.</h1>
          <p className="mt-5 max-w-[380px] leading-relaxed text-[#475569]">Short lessons and real labs. Technical mentors publish courses and open their Google Meet room here.</p>
          <div className="relative mt-8 h-[190px] max-w-[360px] overflow-hidden rounded-2xl bg-[#E0F2FE]" aria-hidden="true">
            <div className="absolute left-1/2 top-1/2 h-[240px] w-[240px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[20px] border-white/70" />
            <div className="absolute left-1/2 top-1/2 h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[16px] border-[#38BDF8]/50" />
            <div className="absolute left-1/2 top-1/2 h-[84px] w-[84px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0EA5E9]" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-serif-premium text-3xl font-bold text-white">S</div>
          </div>
        </section>

        <section className="rounded-[24px] border border-[#DCEEFF] bg-white p-5 shadow-sm sm:p-7">
          <p className="text-[20px] font-black tracking-tight lg:hidden">STEMLAB<span className="text-[#0EA5E9]">.</span></p>
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-[#DCEEFF] bg-[#F0F7FF] p-1 lg:mt-0" role="group" aria-label="Log in or create an account">
            {(["login", "register"] as Mode[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => switchMode(option)}
                aria-pressed={mode === option}
                className={`rounded-full px-3 py-2 text-sm font-extrabold ${mode === option ? "bg-white text-[#0369A1] shadow-sm" : "text-[#475569]"}`}
              >
                {option === "login" ? "Log in" : "Create account"}
              </button>
            ))}
          </div>

          <h2 className="font-serif-premium mt-5 text-2xl font-bold">
            {mode === "login" ? "Welcome back" : mode === "register" ? "Join STEMLAB" : "Reset your password"}
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            {mode === "login"
              ? "Use your account to keep your progress."
              : mode === "register"
                ? "Learners join free. Technical mentors use the JOI code."
                : "We send a link to your email. The link works once and ends in 30 minutes."}
          </p>

          <form onSubmit={submit} noValidate className="mt-4">
            {mode === "register" && (
              <label className="block text-sm font-bold">
                Your name
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Alex M." className={field} />
              </label>
            )}
            <label className="mt-3 block text-sm font-bold">
              Email
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="you@example.com" className={field} />
            </label>
            {mode !== "reset" && (
              <label className="mt-3 block text-sm font-bold">
                Password
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="At least 8 characters" className={field} />
              </label>
            )}
            {mode === "login" && (
              <button type="button" onClick={() => switchMode("reset")} className="mt-2 text-xs font-bold text-[#0369A1] underline underline-offset-4">
                Forgot your password?
              </button>
            )}
            {mode === "register" && (
              <label className="mt-3 block text-sm font-bold">
                Technical mentor code
                <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Ask the JOI team" className={field} />
                <span className="mt-1 block text-xs font-semibold text-[#475569]">Leave empty to join as a learner.</span>
              </label>
            )}

            {error && <p className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-sm font-bold text-[#B91C1C]" role="alert">{error}</p>}
            {sent && <p className="mt-3 rounded-xl bg-[#F0FDF4] px-3 py-2 text-sm font-bold text-[#15803D]" role="status">{sent} Check your inbox and your spam folder.</p>}

            <button type="submit" disabled={busy} className="mt-4 w-full rounded-full bg-black px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Please wait…" : mode === "login" ? "Log in →" : mode === "register" ? "Create account →" : "Send reset link →"}
            </button>

            {mode === "reset" && (
              <button type="button" onClick={() => switchMode("login")} className="mt-3 w-full rounded-full border border-[#DCEEFF] px-5 py-3 text-sm font-bold text-[#0369A1]">
                Back to log in
              </button>
            )}
          </form>

          <p className="mt-3 text-center text-xs font-semibold text-[#475569]">Your password is checked by the STEMLAB API, not in the browser.</p>

          {!apiEnabled && (
            <button onClick={onDemo} className="mt-4 w-full rounded-full border border-[#DCEEFF] px-5 py-3 text-sm font-bold text-[#0369A1]">
              Continue in demo mode — browser only
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
