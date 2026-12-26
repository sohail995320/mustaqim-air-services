import { useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { LockKeyhole, ArrowRight } from "lucide-react";
import { useLanguage, LanguageSwitch } from "../lib/language";
import { configured, supabase } from "./api";
import { ErrorBox } from "./UI";
import { Brand, WhatsAppLink } from "../components/Shared";
export default function AuthPage() {
  const { t } = useLanguage();
  const location = useLocation(),
    navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = location.pathname.split("/").pop() || "login";
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const next = params.get("next") || "/portal";
  const safeNext =
    next.startsWith("/portal") && !next.includes("//") ? next : "/portal";
  return (
    <div className="portal p-auth">
      <header>
        <Brand />
        <LanguageSwitch />
      </header>
      <main>
        <section className="p-auth-story">
          <span className="p-eyebrow">{t("YOUR JOURNEY, CONNECTED")}</span>
          <h1>{t("Every detail. One place.")}</h1>
          <p>
            {t(
              "Your bookings, documents and payments, together in your Mustaqim travel account.",
            )}
          </p>
          <img
            src="/assets/doha-800.webp"
            alt={t("Doha skyline")}
            width="800"
            height="550"
          />
          <a href="/">{t("Back to website")}</a>
        </section>
        <section className="p-auth-form">
          <LockKeyhole size={28} />
          <h2>
            {t(
              (
                {
                  login: "Welcome back",
                  register: "Create your account",
                  forgot: "Reset your password",
                  reset: "Choose a new password",
                } as Record<string, string>
              )[mode] || "Welcome back",
            )}
          </h2>
          {!configured ? (
            <>
              <div className="p-callout">
                <h3>{t("Backend setup required")}</h3>
                <p>
                  {t(
                    "The customer portal needs the agency’s Supabase configuration before accounts can be used.",
                  )}
                </p>
              </div>
              <WhatsAppLink>{t("Contact the agency")}</WhatsAppLink>
            </>
          ) : (
            <form
              className="p-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || !supabase) return;
                setBusy(true);
                setError("");
                setMessage("");
                try {
                  let err;
                  if (mode === "register") {
                    const result = await supabase.auth.signUp({
                      email,
                      password,
                      options: {
                        data: { full_name: name },
                        emailRedirectTo: window.location.origin + "/auth/login",
                      },
                    });
                    err = result.error;
                    if (!err)
                      setMessage(
                        "Check your email to verify your account, then sign in.",
                      );
                  } else if (mode === "forgot") {
                    const result = await supabase.auth.resetPasswordForEmail(
                      email,
                      { redirectTo: window.location.origin + "/auth/reset" },
                    );
                    err = result.error;
                    if (!err)
                      setMessage(
                        "If the account exists, a password reset email has been requested.",
                      );
                  } else if (mode === "reset") {
                    const result = await supabase.auth.updateUser({ password });
                    err = result.error;
                    if (!err) {
                      setMessage("Password updated.");
                      navigate("/portal");
                    }
                  } else {
                    const result = await supabase.auth.signInWithPassword({
                      email,
                      password,
                    });
                    err = result.error;
                    if (!err) navigate(safeNext);
                  }
                  if (err) throw err;
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {mode === "register" && (
                <label className="p-field">
                  {t("Full name")}
                  <input
                    required
                    minLength={2}
                    maxLength={150}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              )}
              {mode !== "reset" && (
                <label className="p-field">
                  {t("Email")}
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              )}
              {mode !== "forgot" && (
                <label className="p-field">
                  {t("Password")}
                  <input
                    type="password"
                    minLength={mode === "login" ? 1 : 12}
                    required
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {mode !== "login" && (
                    <small>{t("Use at least 12 characters.")}</small>
                  )}
                </label>
              )}
              {mode === "register" && (
                <label className="p-consent">
                  <input type="checkbox" required />
                  {t("I agree to the")}{" "}
                  <a href="/terms.html" target="_blank" rel="noreferrer">
                    {t("Terms & Conditions")}
                  </a>{" "}
                  {t("and")}{" "}
                  <a href="/privacy.html" target="_blank" rel="noreferrer">
                    {t("Privacy Policy")}
                  </a>
                  .
                </label>
              )}
              <ErrorBox error={error} />
              {message && (
                <p className="p-success" role="status">
                  {t(message)}
                </p>
              )}
              <button className="p-button primary" disabled={busy}>
                {t(
                  busy
                    ? "Please wait…"
                    : mode === "login"
                      ? "Sign in"
                      : mode === "register"
                        ? "Create account"
                        : "Save",
                )}
                <ArrowRight size={17} />
              </button>
              {mode === "login" && (
                <>
                  <Link to="/auth/forgot">{t("Forgot password?")}</Link>
                  {import.meta.env.VITE_GOOGLE_AUTH === "true" && (
                    <button
                      type="button"
                      onClick={async () => {
                        const { error } = await supabase!.auth.signInWithOAuth({
                          provider: "google",
                          options: {
                            redirectTo: window.location.origin + safeNext,
                          },
                        });
                        if (error) setError(error.message);
                      }}
                    >
                      {t("Continue with Google")}
                    </button>
                  )}
                </>
              )}
              <Link
                to={
                  mode === "login"
                    ? "/auth/register?next=" + encodeURIComponent(safeNext)
                    : "/auth/login?next=" + encodeURIComponent(safeNext)
                }
              >
                {t(
                  mode === "login"
                    ? "New customer? Create an account"
                    : "Already registered? Sign in",
                )}
              </Link>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
