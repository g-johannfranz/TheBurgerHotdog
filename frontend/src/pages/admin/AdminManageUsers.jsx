import { useState } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import styles from "./AdminManageUsers.module.css";

export default function AdminManageUsers() {
    const {
        employees,
        adminProfiles,
        verificationLogs,
        addEmployee,
        updateEmployee,
        updateAdminVerificationProfile,
    } = useAdminData();

    const [newName, setNewName] = useState("");
    const [newEmail, setNewEmail] = useState("");
    const [newPhone, setNewPhone] = useState("");
    const [newStation, setNewStation] = useState("Counter 1");
    const [notice, setNotice] = useState("");

    const [selectedAdminId, setSelectedAdminId] = useState("ADM-001");
    const [updatedIdType, setUpdatedIdType] = useState("National ID");
    const [updatedIdNumber, setUpdatedIdNumber] = useState("4829-1920-8831");

    const showTempNotice = (msg) => {
        setNotice(msg);
        window.setTimeout(() => setNotice(""), 2600);
    };

    const handleCreateEmployee = (e) => {
        e.preventDefault();
        if (!newName.trim() || !newEmail.trim()) return;
        addEmployee({
            fullName: newName.trim(),
            email: newEmail.trim(),
            phone: newPhone.trim(),
            station: newStation,
        });
        showTempNotice(`Created new Employee account for ${newName.trim()}.`);
        setNewName("");
        setNewEmail("");
        setNewPhone("");
    };

    const handleToggleEmployeeActive = (emp) => {
        updateEmployee(emp.id, { active: !emp.active });
        showTempNotice(
            `${emp.fullName} is now ${!emp.active ? "Active" : "Deactivated"}.`,
        );
    };

    const handleResetPassword = (emp) => {
        showTempNotice(
            `Temporary password reset sent to ${emp.fullName} (${emp.email}).`,
        );
    };

    const handleReEnrollAdmin = (e) => {
        e.preventDefault();
        if (!updatedIdNumber.trim()) return;
        updateAdminVerificationProfile(selectedAdminId, {
            idType: updatedIdType,
            idNumber: updatedIdNumber.trim(),
        });
        showTempNotice("Updated Admin ID and Facial Verification profile.");
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>
                    MANAGE USERS &amp; SECURITY
                </h1>
                <p className="text-muted small mb-0">
                    Add or manage Employee logins and review Admin ID and face
                    check records.
                </p>
            </div>

            {notice && (
                <div
                    className="alert py-2 px-3 small mb-3"
                    style={{
                        backgroundColor: "#dfeee4",
                        borderColor: "var(--brand-success)",
                    }}
                >
                    <i className="fa-solid fa-circle-check text-success me-2"></i>
                    {notice}
                </div>
            )}

            <div className="row g-4 mb-4">
                <div className="col-12 col-lg-4">
                    <div className={`${styles.panelCard} h-100`}>
                        <h2 className="h5 fw-bold mb-1">
                            Add Employee Account
                        </h2>
                        <p className="small text-muted mb-3">
                            Create a login for a new counter or kitchen staff
                            member.
                        </p>

                        <form onSubmit={handleCreateEmployee}>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    placeholder="e.g. Sofia Reyes"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    className="form-control form-control-sm"
                                    placeholder="e.g. sofia@theburgerhotdog.com"
                                    value={newEmail}
                                    onChange={(e) =>
                                        setNewEmail(e.target.value)
                                    }
                                    required
                                />
                            </div>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Mobile Number
                                </label>
                                <input
                                    type="tel"
                                    className="form-control form-control-sm"
                                    placeholder="e.g. 09171234567"
                                    value={newPhone}
                                    onChange={(e) =>
                                        setNewPhone(e.target.value)
                                    }
                                />
                            </div>
                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Assigned Station
                                </label>
                                <select
                                    className="form-select form-select-sm"
                                    value={newStation}
                                    onChange={(e) =>
                                        setNewStation(e.target.value)
                                    }
                                >
                                    <option value="Counter 1">Counter 1</option>
                                    <option value="Counter 2">Counter 2</option>
                                    <option value="Kitchen & Stock">
                                        Kitchen &amp; Stock
                                    </option>
                                </select>
                            </div>
                            <button
                                type="submit"
                                className={`${styles.btnPrimary} w-100 btn-sm`}
                            >
                                <i className="fa-solid fa-user-plus me-2"></i>
                                Create Employee Account
                            </button>
                        </form>
                    </div>
                </div>

                <div className="col-12 col-lg-8">
                    <div className={`${styles.panelCard} h-100`}>
                        <h2 className="h5 fw-bold mb-1">Employee Accounts</h2>
                        <p className="small text-muted mb-3">
                            Manage staff access, station assignments, and
                            password resets
                        </p>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0 bg-white">
                                <thead>
                                    <tr>
                                        <th>ID &amp; Name</th>
                                        <th>Station</th>
                                        <th>Last Login</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {employees.map((emp) => (
                                        <tr key={emp.id}>
                                            <td>
                                                <div className="fw-bold small">
                                                    {emp.fullName}
                                                </div>
                                                <small className="text-muted">
                                                    {emp.id} &bull; {emp.email}
                                                </small>
                                            </td>
                                            <td className="small">
                                                {emp.station}
                                            </td>
                                            <td className="small text-muted">
                                                {emp.lastLogin}
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge ${
                                                        emp.active
                                                            ? "bg-success"
                                                            : "bg-secondary"
                                                    }`}
                                                >
                                                    {emp.active
                                                        ? "Active"
                                                        : "Inactive"}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="d-flex flex-wrap gap-1">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-dark"
                                                        onClick={() =>
                                                            handleToggleEmployeeActive(
                                                                emp,
                                                            )
                                                        }
                                                    >
                                                        {emp.active
                                                            ? "Deactivate"
                                                            : "Activate"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-secondary"
                                                        onClick={() =>
                                                            handleResetPassword(
                                                                emp,
                                                            )
                                                        }
                                                    >
                                                        Reset Password
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-5">
                    <div className={`${styles.panelCard} h-100`}>
                        <h2 className="h5 fw-bold mb-1">
                            Admin ID &amp; Face Profile
                        </h2>
                        <p className="small text-muted mb-3">
                            Saved ID and face check record required for Admin
                            sign-in
                        </p>

                        {adminProfiles.map((adm) => (
                            <div
                                key={adm.id}
                                className="p-3 rounded bg-white border small mb-3"
                            >
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                    <strong>
                                        {adm.fullName} ({adm.id})
                                    </strong>
                                    <span className="badge bg-success">
                                        {adm.status}
                                    </span>
                                </div>
                                <div>
                                    <strong>Saved ID:</strong> {adm.idType} (
                                    {adm.idNumber})
                                </div>
                                <div>
                                    <strong>Face Profile:</strong> Enrolled on{" "}
                                    {adm.enrolledDate}
                                </div>
                            </div>
                        ))}

                        <form onSubmit={handleReEnrollAdmin}>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Admin Account
                                </label>
                                <select
                                    className="form-select form-select-sm"
                                    value={selectedAdminId}
                                    onChange={(e) =>
                                        setSelectedAdminId(e.target.value)
                                    }
                                >
                                    {adminProfiles.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.fullName} ({a.id})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="row g-2 mb-3">
                                <div className="col-6">
                                    <label className="form-label small fw-bold">
                                        ID Type
                                    </label>
                                    <select
                                        className="form-select form-select-sm"
                                        value={updatedIdType}
                                        onChange={(e) =>
                                            setUpdatedIdType(e.target.value)
                                        }
                                    >
                                        <option>National ID</option>
                                        <option>Driver&apos;s License</option>
                                        <option>Passport</option>
                                        <option>Company Admin ID</option>
                                    </select>
                                </div>
                                <div className="col-6">
                                    <label className="form-label small fw-bold">
                                        ID Number
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        value={updatedIdNumber}
                                        onChange={(e) =>
                                            setUpdatedIdNumber(e.target.value)
                                        }
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                className="btn btn-sm btn-dark w-100"
                            >
                                <i className="fa-solid fa-camera-rotate me-2"></i>
                                Update Reference ID &amp; Face Profile
                            </button>
                        </form>
                    </div>
                </div>

                <div className="col-12 col-lg-7">
                    <div className={`${styles.panelCard} h-100`}>
                        <h2 className="h5 fw-bold mb-1">
                            Admin Sign-In Security Logs
                        </h2>
                        <p className="small text-muted mb-3">
                            History of ID and face verification checks when
                            opening Admin
                        </p>

                        <div className="table-responsive">
                            <table className="table table-sm align-middle mb-0 bg-white">
                                <thead>
                                    <tr>
                                        <th>Date &amp; Time</th>
                                        <th>Admin</th>
                                        <th>ID Check</th>
                                        <th>Face Check</th>
                                        <th>Device</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {verificationLogs.map((log) => (
                                        <tr key={log.id}>
                                            <td className="small text-muted">
                                                {log.timestamp}
                                            </td>
                                            <td className="small fw-semibold">
                                                {log.adminName}
                                            </td>
                                            <td className="small">
                                                {log.idResult}
                                            </td>
                                            <td className="small">
                                                {log.faceResult}
                                            </td>
                                            <td className="small text-muted">
                                                {log.device}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
