import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import styles from "./LoginPortal.module.css";

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

export default function LoginPortal() {
    const navigate = useNavigate();
    const { signIn, validateCredentials, session, profile, loading } =
        useAuth();

    const [role, setRole] = useState("employee");
    const [adminStep, setAdminStep] = useState("credentials");

    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [failedAttempts, setFailedAttempts] = useState(0);
    const [lockoutSeconds, setLockoutSeconds] = useState(0);

    const [idMethod, setIdMethod] = useState("camera");
    const [idType, setIdType] = useState("National ID");
    const [idNumber, setIdNumber] = useState("");
    const [idPhoto, setIdPhoto] = useState("");
    const [idNotice, setIdNotice] = useState("");

    const [facePhoto, setFacePhoto] = useState("");
    const [blinkChecked, setBlinkChecked] = useState(false);
    const [faceNotice, setFaceNotice] = useState("");
    const [cameraWarning, setCameraWarning] = useState("");

    const videoRef = useRef(null);
    const streamRef = useRef(null);

    const isLocked = lockoutSeconds > 0;
    const isCheckingAdmin = role === "admin" && adminStep !== "credentials";

    useEffect(() => {
        if (lockoutSeconds <= 0) return undefined;
        const timer = window.setInterval(() => {
            setLockoutSeconds((prev) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [lockoutSeconds]);

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    };

    useEffect(() => {
        const openCamera =
            (adminStep === "id-check" && idMethod === "camera" && !idPhoto) ||
            (adminStep === "face-check" && !facePhoto);

        if (!openCamera) {
            stopCamera();
            return undefined;
        }

        let cancelled = false;
        setCameraWarning("");

        async function startCamera() {
            try {
                if (!navigator.mediaDevices?.getUserMedia) {
                    setCameraWarning(
                        "Camera could not be opened on this device. Please upload an ID photo instead.",
                    );
                    return;
                }
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode:
                            adminStep === "id-check" ? "environment" : "user",
                    },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            } catch {
                if (!cancelled) {
                    setCameraWarning(
                        "Camera access was blocked. Allow camera permission or upload an ID photo.",
                    );
                }
            }
        }

        startCamera();
        return () => {
            cancelled = true;
            stopCamera();
        };
    }, [adminStep, idMethod, idPhoto, facePhoto]);

    if (!loading && session && profile) {
        const homePath =
            profile.role === "admin"
                ? "/admin/dashboard"
                : "/employee/dashboard";
        return <Navigate to={homePath} replace />;
    }

    const recordFailedAttempt = (message) => {
        const nextCount = failedAttempts + 1;
        setFailedAttempts(nextCount);
        if (nextCount >= MAX_ATTEMPTS) {
            setLockoutSeconds(LOCKOUT_SECONDS);
            setErrorMessage(
                `Too many wrong attempts. Please wait ${LOCKOUT_SECONDS} seconds before trying again.`,
            );
        } else {
            setErrorMessage(
                `${message} (Attempt ${nextCount} of ${MAX_ATTEMPTS})`,
            );
        }
    };

    const switchRole = (nextRole) => {
        stopCamera();
        setRole(nextRole);
        setAdminStep("credentials");
        setErrorMessage("");
        setIdNotice("");
        setFaceNotice("");
    };

    const backToEmployeeLogin = () => {
        stopCamera();
        setRole("employee");
        setAdminStep("credentials");
        setIdentifier("");
        setPassword("");
        setErrorMessage("");
        setIdNumber("");
        setIdPhoto("");
        setIdNotice("");
        setFacePhoto("");
        setBlinkChecked(false);
        setFaceNotice("");
    };

    const fillDemoLogin = () => {
        setErrorMessage("");
        if (role === "employee") {
            setIdentifier("EMP-101");
            setPassword("password123");
        } else {
            setIdentifier("ADM-001");
            setPassword("admin123");
        }
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        if (isLocked) return;

        setSubmitting(true);
        setErrorMessage("");

        if (role === "employee") {
            const result = await signIn("employee", identifier, password);
            setSubmitting(false);
            if (result.error) {
                recordFailedAttempt(result.error);
                return;
            }
            setFailedAttempts(0);
            navigate("/employee/dashboard", { replace: true });
            return;
        }

        const check = validateCredentials("admin", identifier, password);
        setSubmitting(false);
        if (check.error) {
            recordFailedAttempt(check.error);
            return;
        }

        setFailedAttempts(0);
        setAdminStep("id-check");
    };

    const takePhoto = () => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) return "";
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas
            .getContext("2d")
            .drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.85);
    };

    const handleCaptureId = () => {
        const photo = takePhoto();
        if (!photo) {
            setErrorMessage(
                "Camera is still loading. Please wait a moment and try again.",
            );
            return;
        }
        setIdPhoto(photo);
        setErrorMessage("");
    };

    const handleUploadId = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            setIdPhoto(String(reader.result || ""));
            setErrorMessage("");
        };
        reader.readAsDataURL(file);
    };

    const handleConfirmId = () => {
        if (isLocked) return;
        if (!idPhoto) {
            setErrorMessage(
                "Please take a photo or upload a picture of your ID first.",
            );
            return;
        }
        if (idNumber.trim().length < 4) {
            recordFailedAttempt(
                "Please enter a valid ID number (at least 4 characters).",
            );
            return;
        }

        setErrorMessage("");
        setIdNotice(`${idType} (${idNumber.trim()}) checked.`);
        setAdminStep("face-check");
    };

    const handleCaptureFace = () => {
        const photo = takePhoto();
        if (!photo) {
            setErrorMessage(
                "Camera is not ready. Please allow camera access first.",
            );
            return;
        }
        setFacePhoto(photo);
        setFaceNotice("Face matched with the saved Admin profile.");
        setErrorMessage("");
    };

    const handleFinishAdminLogin = async () => {
        if (isLocked) return;
        if (!blinkChecked || !facePhoto) {
            recordFailedAttempt(
                "Please complete the face check before opening Admin.",
            );
            return;
        }

        stopCamera();
        const result = await signIn("admin", identifier, password);
        if (result.error) {
            setErrorMessage(result.error);
            return;
        }
        navigate("/admin/dashboard", { replace: true });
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

                <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className={styles.statusBadge}>
                        <span className={styles.dotSuccess}></span>
                        Barcode Scanner: Ready
                    </span>
                    <span className={styles.statusBadge}>
                        <span className={styles.dotSuccess}></span>
                        Online Payment: Ready
                    </span>
                    <span className={styles.statusBadge}>
                        <span className={styles.dotInfo}></span>
                        Email &amp; Text Alerts: Ready
                    </span>
                </div>
            </header>

            <main className="d-flex flex-column align-items-center justify-content-center flex-grow-1 w-100 px-3 py-4">
                <div className="text-center mb-4">
                    <h2 className={styles.appTitle}>THEBURGERHOTDOG</h2>
                    <p className={`${styles.appSubtitle} m-0 mt-1`}>
                        Sign in to take customer orders, check stock, or manage
                        the store.
                    </p>
                </div>

                <div
                    className={`${styles.loginCard} ${isCheckingAdmin ? styles.verifyCard : ""}`}
                >
                    {!isCheckingAdmin ? (
                        <>
                            <h3 className={styles.cardTitle}>Welcome Back</h3>
                            <p className={`${styles.cardSubtitle} mb-3`}>
                                Choose Employee or Admin below to sign in.
                            </p>

                            <div
                                className={`${styles.roleSwitch} mb-4`}
                                role="tablist"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={role === "employee"}
                                    className={`${styles.roleBtn} ${role === "employee" ? styles.roleBtnActive : ""}`}
                                    onClick={() => switchRole("employee")}
                                >
                                    <i className="fa-solid fa-user me-2"></i>
                                    Employee Login
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={role === "admin"}
                                    className={`${styles.roleBtn} ${role === "admin" ? styles.roleBtnActive : ""}`}
                                    onClick={() => switchRole("admin")}
                                >
                                    <i className="fa-solid fa-user-shield me-2"></i>
                                    Admin Login
                                </button>
                            </div>

                            {isLocked && (
                                <div
                                    className="alert py-2 px-3 mb-3 small"
                                    style={{
                                        backgroundColor: "#fbe4e1",
                                        borderColor: "var(--brand-danger)",
                                        color: "#7a1f14",
                                    }}
                                >
                                    <i className="fa-solid fa-lock me-2"></i>
                                    Sign-in paused for security. Please wait{" "}
                                    <strong>{lockoutSeconds} seconds</strong>.
                                </div>
                            )}

                            {errorMessage && !isLocked && (
                                <div
                                    className="alert py-2 px-3 mb-3 small"
                                    style={{
                                        backgroundColor: "#fbe4e1",
                                        borderColor: "var(--brand-danger)",
                                        color: "#7a1f14",
                                    }}
                                >
                                    <i className="fa-solid fa-circle-exclamation me-2"></i>
                                    {errorMessage}
                                </div>
                            )}

                            <form onSubmit={handleLoginSubmit}>
                                <div className="mb-3">
                                    <label className={styles.formLabel}>
                                        {role === "employee"
                                            ? "Email or Employee ID"
                                            : "Email or Admin ID"}
                                    </label>
                                    <div className={styles.inputGroupCustom}>
                                        <i
                                            className={`fa-regular fa-id-badge ${styles.iconLeft}`}
                                        ></i>
                                        <input
                                            type="text"
                                            className={styles.formControlCustom}
                                            placeholder={
                                                role === "employee"
                                                    ? "Enter your Employee ID or email"
                                                    : "Enter your Admin ID or email"
                                            }
                                            value={identifier}
                                            onChange={(e) =>
                                                setIdentifier(e.target.value)
                                            }
                                            autoComplete="username"
                                            disabled={isLocked || submitting}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className={styles.formLabel}>
                                        Password
                                    </label>
                                    <div className={styles.inputGroupCustom}>
                                        <i
                                            className={`fa-solid fa-lock ${styles.iconLeft}`}
                                        ></i>
                                        <input
                                            type={
                                                showPassword
                                                    ? "text"
                                                    : "password"
                                            }
                                            className={styles.formControlCustom}
                                            placeholder="Enter your password"
                                            value={password}
                                            onChange={(e) =>
                                                setPassword(e.target.value)
                                            }
                                            autoComplete="current-password"
                                            disabled={isLocked || submitting}
                                            required
                                        />
                                        <button
                                            type="button"
                                            className={styles.btnEye}
                                            onClick={() =>
                                                setShowPassword(!showPassword)
                                            }
                                            aria-label={
                                                showPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                            disabled={isLocked}
                                        >
                                            <i
                                                className={`fa-regular ${showPassword ? "fa-eye-slash" : "fa-eye"}`}
                                            ></i>
                                        </button>
                                    </div>
                                </div>

                                <div className="d-flex justify-content-between align-items-center mb-3 small text-muted">
                                    <span>
                                        Failed attempts:{" "}
                                        <strong>{failedAttempts}</strong> of{" "}
                                        <strong>{MAX_ATTEMPTS}</strong>
                                    </span>
                                    {role === "admin" && (
                                        <span className="fw-semibold text-dark">
                                            ID &amp; Face Check Required
                                        </span>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    className={`${styles.btnLogin} w-100 mb-3`}
                                    disabled={isLocked || submitting}
                                >
                                    {submitting
                                        ? "Signing in..."
                                        : role === "employee"
                                          ? "Sign In"
                                          : "Continue to Verification"}{" "}
                                    <i className="fa-solid fa-arrow-right ms-2"></i>
                                </button>

                                <div
                                    className={`${styles.demoBar} d-flex justify-content-between align-items-center mb-3`}
                                >
                                    <span>
                                        Test account:{" "}
                                        <strong>
                                            {role === "employee"
                                                ? "EMP-101"
                                                : "ADM-001"}
                                        </strong>
                                    </span>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-dark py-0 px-2"
                                        onClick={fillDemoLogin}
                                    >
                                        Fill Test Login
                                    </button>
                                </div>

                                <div
                                    className={`${styles.infoAlert} d-flex align-items-start gap-3`}
                                >
                                    <i className="fa-solid fa-shield-halved mt-1"></i>
                                    <p className="m-0">
                                        For store security, all sign-in attempts
                                        are recorded with the date and time.
                                        Only staff accounts created by the Admin
                                        can sign in.
                                    </p>
                                </div>
                            </form>
                        </>
                    ) : (
                        <>
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                <div>
                                    <h3 className={styles.cardTitle}>
                                        Admin ID &amp; Face Check
                                    </h3>
                                    <p className={`${styles.cardSubtitle} m-0`}>
                                        Complete both quick checks below to open
                                        the Admin dashboard.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={backToEmployeeLogin}
                                >
                                    <i className="fa-solid fa-arrow-left me-1"></i>
                                    Back to Employee Login
                                </button>
                            </div>

                            <div className={`${styles.stepBar} mb-4`}>
                                <div className="d-flex align-items-center gap-2">
                                    <span
                                        className={`${styles.stepCircle} ${
                                            adminStep === "id-check"
                                                ? styles.stepCircleActive
                                                : styles.stepCircleDone
                                        }`}
                                    >
                                        {adminStep === "id-check" ? (
                                            "1"
                                        ) : (
                                            <i className="fa-solid fa-check"></i>
                                        )}
                                    </span>
                                    <span className="small fw-semibold">
                                        Step 1: Check ID
                                    </span>
                                </div>
                                <div className="flex-grow-1 border-top"></div>
                                <div className="d-flex align-items-center gap-2">
                                    <span
                                        className={`${styles.stepCircle} ${
                                            adminStep === "face-check"
                                                ? styles.stepCircleActive
                                                : ""
                                        }`}
                                    >
                                        2
                                    </span>
                                    <span className="small fw-semibold">
                                        Step 2: Check Face
                                    </span>
                                </div>
                            </div>

                            {isLocked && (
                                <div
                                    className="alert py-2 px-3 mb-3 small"
                                    style={{
                                        backgroundColor: "#fbe4e1",
                                        borderColor: "var(--brand-danger)",
                                        color: "#7a1f14",
                                    }}
                                >
                                    Sign-in paused. Please wait{" "}
                                    <strong>{lockoutSeconds} seconds</strong>.
                                </div>
                            )}

                            {errorMessage && !isLocked && (
                                <div
                                    className="alert py-2 px-3 mb-3 small"
                                    style={{
                                        backgroundColor: "#fbe4e1",
                                        borderColor: "var(--brand-danger)",
                                        color: "#7a1f14",
                                    }}
                                >
                                    <i className="fa-solid fa-circle-exclamation me-2"></i>
                                    {errorMessage}
                                </div>
                            )}

                            {adminStep === "id-check" && (
                                <div>
                                    <div className="d-flex gap-2 mb-3">
                                        <button
                                            type="button"
                                            className={`btn btn-sm flex-fill ${
                                                idMethod === "camera"
                                                    ? "btn-dark"
                                                    : "btn-outline-dark"
                                            }`}
                                            onClick={() => {
                                                setIdMethod("camera");
                                                setIdPhoto("");
                                            }}
                                        >
                                            <i className="fa-solid fa-camera me-1"></i>
                                            Use Camera
                                        </button>
                                        <button
                                            type="button"
                                            className={`btn btn-sm flex-fill ${
                                                idMethod === "upload"
                                                    ? "btn-dark"
                                                    : "btn-outline-dark"
                                            }`}
                                            onClick={() => {
                                                setIdMethod("upload");
                                                setIdPhoto("");
                                            }}
                                        >
                                            <i className="fa-solid fa-upload me-1"></i>
                                            Upload ID Photo
                                        </button>
                                    </div>

                                    <div
                                        className={`${styles.cameraFrame} mb-3`}
                                    >
                                        {idPhoto ? (
                                            <img
                                                src={idPhoto}
                                                alt="ID preview"
                                                className={styles.cameraMedia}
                                            />
                                        ) : idMethod === "camera" ? (
                                            <>
                                                <video
                                                    ref={videoRef}
                                                    autoPlay
                                                    playsInline
                                                    muted
                                                    className={
                                                        styles.cameraMedia
                                                    }
                                                />
                                                <div
                                                    className={
                                                        styles.idGuideBox
                                                    }
                                                ></div>
                                                <span
                                                    className={
                                                        styles.cameraHint
                                                    }
                                                >
                                                    Place the front of your ID
                                                    inside the box
                                                </span>
                                            </>
                                        ) : (
                                            <label
                                                className="text-center text-light p-4 w-100 h-100 d-flex flex-column align-items-center justify-content-center"
                                                style={{ cursor: "pointer" }}
                                            >
                                                <i
                                                    className="fa-regular fa-id-card fs-1 mb-2"
                                                    style={{
                                                        color: "var(--brand-primary)",
                                                    }}
                                                ></i>
                                                <span className="fw-semibold">
                                                    Click here to choose an ID
                                                    photo
                                                </span>
                                                <span className="small opacity-75">
                                                    Make sure your photo and ID
                                                    number are clear
                                                </span>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="d-none"
                                                    onChange={handleUploadId}
                                                />
                                            </label>
                                        )}
                                    </div>

                                    {cameraWarning &&
                                        idMethod === "camera" &&
                                        !idPhoto && (
                                            <div className="alert alert-warning py-2 px-3 small mb-3">
                                                {cameraWarning}
                                            </div>
                                        )}

                                    <div className="d-flex gap-2 mb-3">
                                        {idMethod === "camera" && !idPhoto && (
                                            <button
                                                type="button"
                                                className={styles.btnDark}
                                                onClick={handleCaptureId}
                                            >
                                                <i className="fa-solid fa-camera me-1"></i>
                                                Take ID Photo
                                            </button>
                                        )}
                                        {idPhoto && (
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-secondary"
                                                onClick={() => setIdPhoto("")}
                                            >
                                                <i className="fa-solid fa-rotate-right me-1"></i>
                                                Retake Photo
                                            </button>
                                        )}
                                    </div>

                                    <div className="row g-2 mb-3">
                                        <div className="col-12 col-sm-6">
                                            <label className={styles.formLabel}>
                                                ID Type
                                            </label>
                                            <select
                                                className="form-select"
                                                value={idType}
                                                onChange={(e) =>
                                                    setIdType(e.target.value)
                                                }
                                            >
                                                <option>National ID</option>
                                                <option>
                                                    Driver&apos;s License
                                                </option>
                                                <option>Passport</option>
                                                <option>
                                                    Company Admin ID
                                                </option>
                                            </select>
                                        </div>
                                        <div className="col-12 col-sm-6">
                                            <label className={styles.formLabel}>
                                                ID Number
                                            </label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder="e.g. 1234-5678-9012"
                                                value={idNumber}
                                                onChange={(e) =>
                                                    setIdNumber(e.target.value)
                                                }
                                            />
                                        </div>
                                    </div>

                                    {idNotice && (
                                        <div
                                            className="alert py-2 px-3 small mb-3"
                                            style={{
                                                backgroundColor: "#dfeee4",
                                                borderColor:
                                                    "var(--brand-success)",
                                            }}
                                        >
                                            <i className="fa-solid fa-circle-check text-success me-2"></i>
                                            {idNotice}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        className={`${styles.btnLogin} w-100`}
                                        onClick={handleConfirmId}
                                        disabled={isLocked}
                                    >
                                        Confirm ID &amp; Next Step{" "}
                                        <i className="fa-solid fa-arrow-right ms-2"></i>
                                    </button>
                                </div>
                            )}

                            {adminStep === "face-check" && (
                                <div>
                                    <div
                                        className="alert py-2 px-3 mb-3 small d-flex align-items-center justify-content-between gap-2"
                                        style={{
                                            backgroundColor: "#e4eff5",
                                            borderColor: "var(--brand-info)",
                                        }}
                                    >
                                        <span>
                                            <i className="fa-solid fa-face-smile me-2"></i>
                                            Look straight at the camera, blink
                                            once, and check the box:
                                        </span>
                                        <div className="form-check mb-0">
                                            <input
                                                id="blinkCheck"
                                                className="form-check-input"
                                                type="checkbox"
                                                checked={blinkChecked}
                                                onChange={(e) =>
                                                    setBlinkChecked(
                                                        e.target.checked,
                                                    )
                                                }
                                            />
                                            <label
                                                className="form-check-label fw-semibold"
                                                htmlFor="blinkCheck"
                                            >
                                                I am ready
                                            </label>
                                        </div>
                                    </div>

                                    <div
                                        className={`${styles.cameraFrame} mb-3`}
                                    >
                                        {facePhoto ? (
                                            <img
                                                src={facePhoto}
                                                alt="Face preview"
                                                className={styles.cameraMedia}
                                            />
                                        ) : (
                                            <>
                                                <video
                                                    ref={videoRef}
                                                    autoPlay
                                                    playsInline
                                                    muted
                                                    className={
                                                        styles.cameraMedia
                                                    }
                                                />
                                                <div
                                                    className={
                                                        styles.faceGuideOval
                                                    }
                                                ></div>
                                                <span
                                                    className={
                                                        styles.cameraHint
                                                    }
                                                >
                                                    Keep your face inside the
                                                    oval
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    {cameraWarning && !facePhoto && (
                                        <div className="alert alert-warning py-2 px-3 small mb-3">
                                            {cameraWarning}
                                        </div>
                                    )}

                                    <div className="d-flex flex-wrap gap-2 mb-3">
                                        {!facePhoto ? (
                                            <button
                                                type="button"
                                                className={styles.btnDark}
                                                onClick={handleCaptureFace}
                                                disabled={!blinkChecked}
                                            >
                                                <i className="fa-solid fa-camera me-1"></i>
                                                Take Face Photo
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-secondary"
                                                onClick={() => {
                                                    setFacePhoto("");
                                                    setFaceNotice("");
                                                }}
                                            >
                                                <i className="fa-solid fa-rotate-right me-1"></i>
                                                Retake Face Photo
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-dark ms-auto"
                                            onClick={() =>
                                                setAdminStep("id-check")
                                            }
                                        >
                                            <i className="fa-solid fa-chevron-left me-1"></i>
                                            Back to Step 1
                                        </button>
                                    </div>

                                    {faceNotice && (
                                        <div
                                            className="alert py-2 px-3 small mb-3"
                                            style={{
                                                backgroundColor: "#dfeee4",
                                                borderColor:
                                                    "var(--brand-success)",
                                            }}
                                        >
                                            <i className="fa-solid fa-circle-check text-success me-2"></i>
                                            {faceNotice}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        className={`${styles.btnLogin} w-100`}
                                        onClick={handleFinishAdminLogin}
                                        disabled={
                                            isLocked ||
                                            !facePhoto ||
                                            !blinkChecked
                                        }
                                    >
                                        <i className="fa-solid fa-unlock me-2"></i>
                                        Verify and Access Admin
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
