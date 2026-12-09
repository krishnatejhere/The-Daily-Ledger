import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { useAuth } from "./AuthContext";

const INITIAL_PREVIEW_TASKS = [
  { id: "p1", title: "File the quarterly report", done: true },
  { id: "p2", title: "Call the printer about invoices", done: false },
  { id: "p3", title: "Draft Friday’s editorial", done: false },
];

export function LandingPage() {
  const { signInWithGoogle, signIn, signUp, authError, clearAuthError } = useAuth();
  const [previewTasks, setPreviewTasks] = useState(INITIAL_PREVIEW_TASKS);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const openAuth = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setAuthMode("sign-in");
    setAuthModalOpen(true);
  };

  const togglePreview = (id: string) => {
    setPreviewTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Google sign-in failed");
      setAuthModalOpen(true);
      setSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await signUp(email.trim(), password);
      if (result.needsEmailConfirmation) {
        setSuccessMsg("Account created. Check your email to confirm it, then sign in.");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-up failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="landing-sheet">
      <div className="landing-meta">
        <span>Vol. I · No. 1</span>
        <span>{formattedDate}</span>
        <span>Price: Always Free</span>
      </div>

      <h1 className="pf landing-masthead">The Daily Ledger</h1>

      <nav className="landing-nav" aria-label="Primary">
        <a href="#features">Features</a>
        <a href="#sync">Sync</a>
        <a href="#pricing">Pricing</a>
        <button type="button" onClick={openAuth}>
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setSuccessMsg(null);
            setAuthMode("sign-up");
            setAuthModalOpen(true);
          }}
        >
          Sign up
        </button>
      </nav>

      <div className="landing-grid">
        <div className="landing-main-col">
          <h2 className="pf landing-hero-title">
            Your Day’s Work, Printed Fresh Every Morning
          </h2>
          <p className="landing-deck">
            A to-do list dressed as the evening edition. Write on your desk, read on the train.
          </p>
          <button
            type="button"
            className="btn-ledger"
            disabled={submitting}
            onClick={openAuth}
          >
            Sign in with email — It’s Free
          </button>
          {authError && !authModalOpen && (
            <div
              role="alert"
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                alignItems: "center",
                border: "1px solid var(--accent-color)",
                padding: "10px 12px",
                marginTop: 12,
                color: "var(--accent-color)",
              }}
            >
              <span>{authError}</span>
              <button type="button" className="btn-ledger btn-outline btn-sm" onClick={clearAuthError}>
                Dismiss
              </button>
            </div>
          )}

          <div className="landing-preview-box">
            <div className="section-heading">Today’s Front Page</div>
            {previewTasks.map((task) => (
              <div key={task.id} className="ledger-row">
                <button
                  type="button"
                  aria-label={`Toggle ${task.title}`}
                  className={`ledger-checkbox ${task.done ? "checked" : ""}`}
                  onClick={() => togglePreview(task.id)}
                >
                  {task.done && <Check size={14} strokeWidth={3} />}
                </button>
                <span style={{ textDecoration: task.done ? "line-through" : "none" }}>
                  {task.title}
                </span>
              </div>
            ))}
          </div>
        </div>

        <aside id="features">
          <div id="sync" className="section-heading">
            Wire Service
          </div>
          <p style={{ fontSize: 16, lineHeight: 1.6, marginTop: 0 }}>
            Add a task on the desktop dashboard and it reaches your phone in moments. Check it off
            on the bus and your desk knows by the time you sit down.
          </p>

          <div className="section-heading" style={{ marginTop: 26 }}>
            The Dashboard
          </div>
          <p style={{ fontSize: 16, lineHeight: 1.6, marginTop: 0 }}>
            Sections, weekly tallies, press dispatches, custom typography, and a front page of what
            matters today.
          </p>

          <div id="pricing" className="section-heading" style={{ marginTop: 26 }}>
            Classifieds
          </div>
          <p className="classified-box">
            WANTED: Fewer forgotten errands. Always free for personal editions. Apply within.
          </p>
        </aside>
      </div>

      <footer
        className="double-rule"
        style={{
          marginTop: 40,
          paddingTop: 12,
          textAlign: "center",
          fontSize: 13,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
        }}
      >
        All the tasks that are fit to print · © The Daily Ledger
      </footer>

      {authModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={() => setAuthModalOpen(false)}
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "2px solid var(--border-color)",
                paddingBottom: 10,
                marginBottom: 18,
              }}
            >
              <h3 id="auth-modal-title" className="pf" style={{ margin: 0, fontSize: 28 }}>
                  {authMode === "sign-in" ? "Enter the Newsroom" : "Create an Account"}
              </h3>
              <button
                type="button"
                className="btn-ledger btn-outline btn-sm"
                aria-label="Close"
                onClick={() => setAuthModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <button
              type="button"
              className="btn-ledger btn-accent"
              style={{ width: "100%" }}
              disabled={submitting}
              onClick={handleGoogleSignIn}
            >
              Continue with Google
            </button>

            <div
              style={{
                margin: "18px 0 14px",
                textAlign: "center",
                fontSize: 12,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--ink-muted)",
                borderBottom: "1px dotted var(--dotted-color)",
                paddingBottom: 8,
              }}
            >
              Or use email and password
            </div>

            <form
              onSubmit={authMode === "sign-in" ? handleEmailSignIn : handleEmailSignUp}
              style={{ display: "flex", flexDirection: "column", gap: 12 }}
            >
              <div>
                <label
                  htmlFor="auth-email"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  className="ledger-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  style={{ display: "block", fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  className="ledger-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              {(errorMsg || authError) && (
                <div
                  role="alert"
                  style={{
                    border: "1px solid var(--accent-color)",
                    padding: "10px 12px",
                    fontSize: 14,
                    color: "var(--accent-color)",
                  }}
                >
                  {errorMsg || authError}
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  style={{
                    border: "1px solid var(--dotted-color)",
                    padding: "10px 12px",
                    fontSize: 14,
                  }}
                >
                  {successMsg}
                </div>
              )}

              <button type="submit" className="btn-ledger" disabled={submitting}>
                {submitting
                  ? authMode === "sign-in"
                    ? "Signing in..."
                    : "Creating account..."
                  : authMode === "sign-in"
                    ? "Sign In"
                    : "Sign Up"}
              </button>
            </form>

            <div
              style={{
                marginTop: 18,
                paddingTop: 12,
                borderTop: "1px dotted var(--dotted-color)",
                textAlign: "center",
              }}
            >
              <button
                type="button"
                className="btn-ledger btn-outline btn-sm"
                disabled={submitting}
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setAuthMode(authMode === "sign-in" ? "sign-up" : "sign-in");
                }}
              >
                {authMode === "sign-in"
                  ? "New here? Create an account"
                  : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
