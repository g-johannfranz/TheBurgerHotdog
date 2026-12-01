import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isValidEmail, passwordError } from "../lib/validation";
import styles from "./LoginPortal.module.css";

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

export default function LoginPortal() {
    const navigate = useNavigate();
    const { signIn, session, profile, loading } = useAuth();
    const [role, setRole] = useState("employee");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [failedAttempts, setFailedAttempts] = useState(0);
    const [lockoutSeconds, setLockoutSeconds] = useState(0);

    useEffect(() => {
        if (lockoutSeconds <= 0) return undefined;
        const timer = window.setInterval(() => {
            setLockoutSeconds((remaining) =>
                remaining > 1 ? remaining - 1 : 0,
            );
        }, 1000);
        return () => window.clearInterval(timer);
    }, [lockoutSeconds]);

    if (!loading && session && profile) {
        return (
            <Navigate
                to={
                    profile.role === "admin"
                        ? "/admin/dashboard"
                        : "/employee/dashboard"
                }
                replace
            />
        );
    }

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (lockoutSeconds > 0 || submitting) return;
        if (identifier.includes("@") && !isValidEmail(identifier)) {
            setErrorMessage("Enter a valid email address.");
            return;
        }
        const passwordIssue = passwordError(password);
        if (passwordIssue) {
            setErrorMessage(passwordIssue);
            return;
        }

        setSubmitting(true);
        setErrorMessage("");
        try {
            const result = await signIn(role, identifier.trim(), password);
            setFailedAttempts(0);
            navigate(
                result.profile.role === "admin"
                    ? "/admin/dashboard"
                    : "/employee/dashboard",
                { replace: true },
            );
        } catch (error) {
            const nextAttempts = failedAttempts + 1;
            setFailedAttempts(nextAttempts);
            if (nextAttempts >= MAX_ATTEMPTS) {
                setLockoutSeconds(LOCKOUT_SECONDS);
                setErrorMessage(
                    `Too many sign-in attempts. Please wait ${LOCKOUT_SECONDS} seconds.`,
                );
            } else {
                setErrorMessage(error.message);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const selectRole = (nextRole) => {
        setRole(nextRole);
        setErrorMessage("");
    };

    return (
        <div className={styles.loginWrapper}>
            <header
                className={`py-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-3 w-100 ${styles.headerLogin}`}
            >
                <div className="d-flex align-items-center gap-3">
                    <div className={styles.brandBadge}>
                        <i className="fa-solid fa-burger"></i>
                    </div>
                    <div>
                        <h1 className={`${styles.headerTitle} m-0`}>
                            THE
                            <span className={styles.headerAccent}>BURGER</span>
                            HOTDOG
                        </h1>
                        <small className="text-light opacity-75">
                            Counter Ordering &amp; Stock System
                        </small>
                    </div>
                </div>
                <Link
                    className="btn btn-sm btn-outline-light"
                    to="/kiosk"
                >
                    <i className="fa-solid fa-cash-register me-2"></i>
                    Customer Ordering
                </Link>
            </header>

            <main className="d-flex flex-column align-items-center justify-content-center flex-grow-1 w-100 px-3 py-4">
                <div className="text-center mb-4">
                    <h2 className={styles.appTitle}>THEBURGERHOTDOG</h2>
                    <p className={`${styles.appSubtitle} m-0 mt-1`}>
                        Sign in to take orders, check stock, or manage the store.
                    </p>
                </div>

                <section className={styles.loginCard}>
                    <h3 className={styles.cardTitle}>Welcome Back</h3>
                    <p className={`${styles.cardSubtitle} mb-3`}>
                        Choose your staff role and sign in with your account.
                    </p>

                    <div
                        className={`${styles.roleSwitch} mb-4`}
                        role="tablist"
                        aria-label="Staff role"
                    >
                        {[
                            ["employee", "Employee Login", "fa-user"],
                            ["admin", "Admin Login", "fa-user-shield"],
                        ].map(([value, label, icon]) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={role === value}
                                className={`${styles.roleBtn} ${
                                    role === value ? styles.roleBtnActive : ""
                                }`}
                                onClick={() => selectRole(value)}
                            >
                                <i className={`fa-solid ${icon} me-2`}></i>
                                {label}
                            </button>
                        ))}
                    </div>

                    {errorMessage && (
                        <div
                            className="alert py-2 px-3 mb-3 small"
                            role="alert"
                        >
                            <i className="fa-solid fa-circle-exclamation me-2"></i>
                            {errorMessage}
                        </div>
                    )}
                    {lockoutSeconds > 0 && (
                        <div className="small text-danger mb-3">
                            Sign-in paused for {lockoutSeconds} seconds.
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="mb-3">
                            <label className={styles.formLabel} htmlFor="login-identifier">
                                Email or Staff ID
                            </label>
                            <div className={styles.inputGroupCustom}>
                                <i
                                    className={`fa-regular fa-id-badge ${styles.iconLeft}`}
                                ></i>
                                <input
                                    id="login-identifier"
                                    type="text"
                                    className={styles.formControlCustom}
                                    placeholder="Enter your work email or staff ID"
                                    value={identifier}
                                    onChange={(event) =>
                                        setIdentifier(event.target.value)
                                    }
                                    autoComplete="username"
                                    maxLength={254}
                                    required
                                    disabled={lockoutSeconds > 0 || submitting}
                                />
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className={styles.formLabel} htmlFor="login-password">
                                Password
                            </label>
                            <div className={styles.inputGroupCustom}>
                                <i
                                    className={`fa-solid fa-lock ${styles.iconLeft}`}
                                ></i>
                                <input
                                    id="login-password"
                                    type={showPassword ? "text" : "password"}
                                    className={styles.formControlCustom}
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(event) =>
                                        setPassword(event.target.value)
                                    }
                                    autoComplete="current-password"
                                    minLength={12}
                                    maxLength={128}
                                    required
                                    disabled={lockoutSeconds > 0 || submitting}
                                />
                                <button
                                    type="button"
                                    className={styles.btnEye}
                                    onClick={() =>
                                        setShowPassword((visible) => !visible)
                                    }
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                    disabled={lockoutSeconds > 0}
                                >
                                    <i
                                        className={`fa-regular ${showPassword ? "fa-eye-slash" : "fa-eye"}`}
                                    ></i>
                                </button>
                            </div>
                            <small className="text-muted">
                                Use at least 12 characters with uppercase,
                                lowercase, a number, and a symbol.
                            </small>
                        </div>

                        <div className="small text-muted mb-3">
                            Failed attempts: {failedAttempts} of {MAX_ATTEMPTS}
                        </div>
                        <button
                            type="submit"
                            className={`${styles.btnLogin} w-100 mb-3`}
                            disabled={lockoutSeconds > 0 || submitting}
                        >
                            {submitting ? "Signing in..." : "Sign In"}
                            <i className="fa-solid fa-arrow-right ms-2"></i>
                        </button>
                    </form>

                    <div className={`${styles.demoBar} mb-3`}>
                        Development test account details are listed in{" "}
                        <strong>backend/.env.example</strong>. Seed them with{" "}
                        <strong>npm run seed:dev</strong>.
                    </div>
                    <div className={styles.infoAlert}>
                        <i className="fa-solid fa-shield-halved mt-1"></i>
                        <p className="m-0">
                            Staff access is verified by the server. Admin ID and
                            face checks are optional and currently skipped.
                        </p>
                    </div>
                </section>
            </main>
        </div>
    );
}
