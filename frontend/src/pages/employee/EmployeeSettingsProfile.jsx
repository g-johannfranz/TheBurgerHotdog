import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useEmployeeData } from "../../context/EmployeeDataContext";
import styles from "./EmployeeSettingsProfile.module.css";

export default function EmployeeSettingsProfile() {
    const navigate = useNavigate();
    const { profile, signOut } = useAuth();
    const { preferences, updatePreferences } = useEmployeeData();
    const [cameraCheckMessage, setCameraCheckMessage] = useState(
        "Ready (Click Test Camera to verify)",
    );
    const [savedNotice, setSavedNotice] = useState("");

    const handleTestCamera = async () => {
        try {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCameraCheckMessage("No camera found on this device.");
                return;
            }
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
            });
            stream.getTracks().forEach((t) => t.stop());
            setCameraCheckMessage("Camera is working properly.");
        } catch {
            setCameraCheckMessage("Camera permission blocked or unavailable.");
        }
    };

    const handlePreferenceChange = (partial) => {
        updatePreferences(partial);
        setSavedNotice("Session preferences saved.");
        window.setTimeout(() => setSavedNotice(""), 2000);
    };

    const handleLogout = async () => {
        await signOut();
        navigate("/login", { replace: true });
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>
                    PROFILE &amp; STATION SETTINGS
                </h1>
                <p className="text-muted small mb-0">
                    View your staff account details, check counter devices, and
                    set ordering preferences.
                </p>
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-5">
                    <div className={styles.panelCard}>
                        <div className="d-flex align-items-center gap-3 mb-4">
                            <div className={styles.profileAvatar}>
                                {(profile?.full_name || "AR")
                                    .split(" ")
                                    .map((p) => p[0])
                                    .join("")
                                    .slice(0, 2)}
                            </div>
                            <div>
                                <span className="badge bg-dark mb-1">
                                    Employee
                                </span>
                                <h2 className="h4 fw-bold mb-0">
                                    {profile?.full_name || "Alex Rivera"}
                                </h2>
                                <small className="text-muted">
                                    ID: {profile?.id || "EMP-101"}
                                </small>
                            </div>
                        </div>

                        <div className="d-flex flex-column gap-2 small mb-4">
                            <div className="p-3 rounded bg-white border">
                                <div className="text-muted">
                                    Assigned Station
                                </div>
                                <div className="fw-bold">
                                    {profile?.station ||
                                        "Counter 1 — Main Branch"}
                                </div>
                            </div>
                            <div className="p-3 rounded bg-white border">
                                <div className="text-muted">Email Address</div>
                                <div className="fw-bold">
                                    {profile?.email ||
                                        "employee@theburgerhotdog.com"}
                                </div>
                            </div>
                            <div className="p-3 rounded bg-white border">
                                <div className="text-muted">Shift Status</div>
                                <div className="fw-bold text-success">
                                    Active on Duty
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn btn-danger w-100 fw-bold"
                            onClick={handleLogout}
                        >
                            <i className="fa-solid fa-right-from-bracket me-2"></i>
                            Log Out of Station
                        </button>
                    </div>
                </div>

                <div className="col-12 col-lg-7">
                    <div className="d-flex flex-column gap-4">
                        <div className={styles.panelCard}>
                            <h2 className="h5 fw-bold mb-3">
                                Station &amp; Service Status
                            </h2>
                            <div className="d-flex flex-column gap-2">
                                <div className={styles.hardwareRow}>
                                    <div>
                                        <div className="fw-semibold small">
                                            <i className="fa-solid fa-barcode me-2"></i>
                                            Barcode / QR Scanner
                                        </div>
                                        <small className="text-muted">
                                            Connected and ready for inventory
                                            scanning
                                        </small>
                                    </div>
                                    <span className={styles.statusOnline}>
                                        Connected
                                    </span>
                                </div>

                                <div className={styles.hardwareRow}>
                                    <div>
                                        <div className="fw-semibold small">
                                            <i className="fa-solid fa-camera me-2"></i>
                                            Station Camera Check
                                        </div>
                                        <small className="text-muted">
                                            {cameraCheckMessage}
                                        </small>
                                    </div>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-dark"
                                        onClick={handleTestCamera}
                                    >
                                        Test Camera
                                    </button>
                                </div>

                                <div className={styles.hardwareRow}>
                                    <div>
                                        <div className="fw-semibold small">
                                            <i className="fa-solid fa-credit-card me-2"></i>
                                            HitPay Online Payment
                                        </div>
                                        <small className="text-muted">
                                            GCash, Maya, QRPh, and Card checkout
                                            active
                                        </small>
                                    </div>
                                    <span className={styles.statusOnline}>
                                        Connected
                                    </span>
                                </div>

                                <div className={styles.hardwareRow}>
                                    <div>
                                        <div className="fw-semibold small">
                                            <i className="fa-solid fa-envelope-open-text me-2"></i>
                                            Email (Brevo) &amp; Text (SMS)
                                            Alerts
                                        </div>
                                        <small className="text-muted">
                                            Customer receipt notifications ready
                                        </small>
                                    </div>
                                    <span className={styles.statusOnline}>
                                        Ready
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className={styles.panelCard}>
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h2 className="h5 fw-bold mb-0">
                                    Session Preferences
                                </h2>
                                {savedNotice && (
                                    <span className="badge bg-success">
                                        {savedNotice}
                                    </span>
                                )}
                            </div>

                            <div className="d-flex flex-column gap-3">
                                <div className="form-check form-switch">
                                    <input
                                        id="prefSound"
                                        className="form-check-input"
                                        type="checkbox"
                                        checked={preferences.soundAlerts}
                                        onChange={(e) =>
                                            handlePreferenceChange({
                                                soundAlerts: e.target.checked,
                                            })
                                        }
                                    />
                                    <label
                                        className="form-check-label fw-semibold"
                                        htmlFor="prefSound"
                                    >
                                        Play sound alert when a new order
                                        arrives
                                    </label>
                                </div>

                                <div className="form-check form-switch">
                                    <input
                                        id="prefAutoReturn"
                                        className="form-check-input"
                                        type="checkbox"
                                        checked={preferences.autoReturnWelcome}
                                        onChange={(e) =>
                                            handlePreferenceChange({
                                                autoReturnWelcome:
                                                    e.target.checked,
                                            })
                                        }
                                    />
                                    <label
                                        className="form-check-label fw-semibold"
                                        htmlFor="prefAutoReturn"
                                    >
                                        Automatically return to Welcome Screen
                                        after sending receipt
                                    </label>
                                </div>

                                <div>
                                    <label className="form-label small fw-bold">
                                        Default Order Mode
                                    </label>
                                    <select
                                        className="form-select"
                                        value={preferences.defaultDiningMode}
                                        onChange={(e) =>
                                            handlePreferenceChange({
                                                defaultDiningMode:
                                                    e.target.value,
                                            })
                                        }
                                    >
                                        <option value="Dine-In">Dine-In</option>
                                        <option value="Take-Out">
                                            Take-Out
                                        </option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
