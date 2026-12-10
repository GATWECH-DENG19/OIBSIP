import React, { useMemo, useState } from "react";
import { AuthApiClient } from "../services/authApi";
import { AuthMode, LoginSuccessResponse } from "../types/auth";
import { useLocalization } from "../localization/LocalizationProvider";

const MIN_PASSWORD_LENGTH = 8;

interface AuthPanelProps {
  apiBaseUrl: string;
  currentSession: LoginSuccessResponse | null;
  onAuthenticated: (session: LoginSuccessResponse) => void;
  onLogout: () => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  apiBaseUrl,
  currentSession,
  onAuthenticated,
  onLogout,
}) => {
  const { t } = useLocalization();
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [resetToken, setResetToken] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const authApi = useMemo(() => new AuthApiClient(apiBaseUrl), [apiBaseUrl]);

  const switchMode = (nextMode: AuthMode) => {
    if (isSubmitting) {
      return;
    }
    setMode(nextMode);
    setErrorMessage(null);
    setStatusMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    try {
      setIsSubmitting(true);

      if (mode === "register") {
        if (
          !name.trim() ||
          !email.trim() ||
          password.length < MIN_PASSWORD_LENGTH
        ) {
          throw new Error(
            t(
              "Name, valid email, and password (at least {count} characters) are required."
            ).replace("{count}", String(MIN_PASSWORD_LENGTH))
          );
        }

        const res = await authApi.register({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        setPassword("");
        setStatusMessage(res.message);
        setMode("login");
        return;
      }

      if (mode === "login") {
        if (!email.trim() || !password) {
          throw new Error(t("Email and password are required to sign in."));
        }

        const session = await authApi.login({
          email: email.trim(),
          password,
        });
        setPassword("");
        onAuthenticated(session);
        setStatusMessage(
          t("Signed in as {name} ({role}).")
            .replace("{name}", session.user.name)
            .replace("{role}", t(session.user.role))
        );
        return;
      }

      if (mode === "forgot") {
        if (!email.trim()) {
          throw new Error(t("Please enter your account email address."));
        }

        const res = await authApi.requestPasswordReset(email.trim());
        setStatusMessage(res.message);
        setMode("reset");
        return;
      }

      if (mode === "reset") {
        if (!resetToken.trim() || newPassword.length < MIN_PASSWORD_LENGTH) {
          throw new Error(
            t(
              "Reset token and a new password (at least {count} characters) are required."
            ).replace("{count}", String(MIN_PASSWORD_LENGTH))
          );
        }

        const res = await authApi.resetPassword({
          token: resetToken.trim(),
          newPassword,
        });
        setResetToken("");
        setNewPassword("");
        setStatusMessage(res.message);
        setMode("login");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? t(err.message)
          : t("Authentication request failed.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (currentSession) {
    return (
      <section aria-label={t("Account Session")} className="auth-panel">
        <div className="auth-panel__session">
          <div>
            <strong>{currentSession.user.name}</strong>
            <span> ({t(currentSession.user.role)})</span>
            <p style={{ margin: "0.25rem 0 0" }}>{currentSession.user.email}</p>
          </div>
          <button type="button" className="btn-secondary" onClick={onLogout}>
            {t("Sign Out")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t("Account Authentication")} className="auth-panel">
      <div
        role="tablist"
        aria-label={t("Authentication mode")}
        className="auth-panel__tabs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          className={mode === "login" ? undefined : "btn-secondary"}
          disabled={isSubmitting}
          onClick={() => switchMode("login")}
        >
          {t("Login")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={mode === "register" ? undefined : "btn-secondary"}
          disabled={isSubmitting}
          onClick={() => switchMode("register")}
        >
          {t("Register")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "forgot"}
          className={mode === "forgot" ? undefined : "btn-secondary"}
          disabled={isSubmitting}
          onClick={() => switchMode("forgot")}
        >
          {t("Forgot Password")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "reset"}
          className={mode === "reset" ? undefined : "btn-secondary"}
          disabled={isSubmitting}
          onClick={() => switchMode("reset")}
        >
          {t("Reset Password")}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="auth-panel__form" noValidate>
        {mode === "register" && (
          <div className="auth-panel__field">
            <label htmlFor="auth-name">{t("Full Name")}</label>
            <input
              id="auth-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("Your full name")}
              disabled={isSubmitting}
              required
            />
          </div>
        )}

        {(mode === "login" || mode === "register" || mode === "forgot") && (
          <div className="auth-panel__field">
            <label htmlFor="auth-email">{t("Email Address")}</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              disabled={isSubmitting}
              required
            />
          </div>
        )}

        {(mode === "login" || mode === "register") && (
          <div className="auth-panel__field">
            <label htmlFor="auth-password">{t("Password")}</label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Minimum {count} characters").replace(
                "{count}",
                String(MIN_PASSWORD_LENGTH)
              )}
              disabled={isSubmitting}
              required
            />
          </div>
        )}

        {mode === "reset" && (
          <>
            <div className="auth-panel__field">
              <label htmlFor="auth-reset-token">{t("Reset Token")}</label>
              <input
                id="auth-reset-token"
                type="text"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder={t("Paste reset token from email")}
                disabled={isSubmitting}
                required
              />
            </div>
            <div className="auth-panel__field">
              <label htmlFor="auth-new-password">{t("New Password")}</label>
              <input
                id="auth-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("Minimum {count} characters").replace(
                  "{count}",
                  String(MIN_PASSWORD_LENGTH)
                )}
                disabled={isSubmitting}
                required
              />
            </div>
          </>
        )}

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? t("Please wait...")
            : mode === "login"
              ? t("Sign In")
              : mode === "register"
                ? t("Create Account")
                : mode === "forgot"
                  ? t("Send Reset Link")
                  : t("Update Password")}
        </button>

        {errorMessage && (
          <p
            role="alert"
            className="auth-panel__error"
            style={{ color: "var(--danger)", margin: 0, gridColumn: "1 / -1" }}
          >
            {errorMessage}
          </p>
        )}

        {statusMessage && (
          <p
            role="status"
            className="auth-panel__status"
            style={{
              color: "var(--accent-dark)",
              margin: 0,
              gridColumn: "1 / -1",
            }}
          >
            {statusMessage}
          </p>
        )}
      </form>
    </section>
  );
};