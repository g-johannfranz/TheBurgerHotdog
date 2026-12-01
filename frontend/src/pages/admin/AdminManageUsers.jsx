import { useState } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import { passwordError } from "../../lib/validation";
import styles from "./AdminManageUsers.module.css";

export default function AdminManageUsers() {
    const {
        employees,
        verificationLogs,
        addEmployee,
        updateEmployee,
        resetEmployeePassword,
    } = useAdminData();

    const [newName, setNewName] = useState("");
    const [newEmail, setNewEmail] = useState("");
    const [newPhone, setNewPhone] = useState("");
    const [newStation, setNewStation] = useState("Counter 1");
    const [newPassword, setNewPassword] = useState("");
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [resetEmployee, setResetEmployee] = useState(null);
    const [resetPassword, setResetPassword] = useState("");

    const handleCreateEmployee = async (event) => {
        event.preventDefault();
        const passwordIssue = passwordError(newPassword);
        if (passwordIssue) {
            setError(passwordIssue);
            return;
        }
        setError("");
        try {
            await addEmployee({
                fullName: newName.trim(),
                email: newEmail.trim(),
                phone: newPhone.trim(),
                station: newStation,
                password: newPassword,
            });
            setNotice(`Employee account created for ${newName.trim()}.`);
            setNewName("");
            setNewEmail("");
            setNewPhone("");
            setNewPassword("");
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    const handleToggleEmployeeActive = async (employee) => {
        setError("");
        try {
            await updateEmployee(employee.id, { active: !employee.active });
            setNotice(
                `${employee.fullName} is now ${!employee.active ? "Active" : "Inactive"}.`,
            );
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    const handleResetPassword = async (event) => {
        event.preventDefault();
        if (!resetEmployee) return;
        const passwordIssue = passwordError(resetPassword);
        if (passwordIssue) {
            setError(passwordIssue);
            return;
        }
        setError("");
        try {
            await resetEmployeePassword(resetEmployee.id, resetPassword);
            setNotice(`Password updated for ${resetEmployee.fullName}.`);
            setResetEmployee(null);
            setResetPassword("");
        } catch (requestError) {
            setError(requestError.message);
        }
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>MANAGE USERS &amp; SECURITY</h1>
                <p className="text-muted small mb-0">
                    Create and manage Employee accounts and review staff sign-in
                    activity.
                </p>
            </div>

            {notice && (
                <div className="alert alert-success py-2 px-3 small mb-3">
                    {notice}
                </div>
            )}
            {error && (
                <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
                    {error}
                </div>
            )}

            <div className="alert alert-info py-2 px-3 small mb-4">
                Face and ID checks are optional and currently bypassed. Admin
                pages remain protected by account role and sign-in.
            </div>

            <div className="row g-4 mb-4">
                <div className="col-12 col-lg-4">
                    <div className={`${styles.panelCard} h-100`}>
                        <h2 className="h5 fw-bold mb-1">Add Employee Account</h2>
                        <p className="small text-muted mb-3">
                            Create a staff login with a strong starting password.
                        </p>
                        <form onSubmit={handleCreateEmployee}>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={newName}
                                    onChange={(event) => setNewName(event.target.value)}
                                    maxLength={120}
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
                                    value={newEmail}
                                    onChange={(event) => setNewEmail(event.target.value)}
                                    maxLength={254}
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
                                    value={newPhone}
                                    onChange={(event) => setNewPhone(event.target.value)}
                                    maxLength={40}
                                />
                            </div>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Assigned Station
                                </label>
                                <select
                                    className="form-select form-select-sm"
                                    value={newStation}
                                    onChange={(event) => setNewStation(event.target.value)}
                                >
                                    <option value="Counter 1">Counter 1</option>
                                    <option value="Counter 2">Counter 2</option>
                                    <option value="Kitchen & Stock">
                                        Kitchen &amp; Stock
                                    </option>
                                </select>
                            </div>
                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Temporary Password
                                </label>
                                <input
                                    type="password"
                                    className="form-control form-control-sm"
                                    value={newPassword}
                                    onChange={(event) => setNewPassword(event.target.value)}
                                    autoComplete="new-password"
                                    minLength={12}
                                    required
                                />
                                <small className="text-muted">
                                    At least 12 characters with uppercase,
                                    lowercase, number, and symbol.
                                </small>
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
                        <h2 className="h5 fw-bold mb-3">Employee Accounts</h2>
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
                                    {employees.map((employee) => (
                                        <tr key={employee.id}>
                                            <td>
                                                <div className="fw-bold small">
                                                    {employee.fullName}
                                                </div>
                                                <small className="text-muted">
                                                    {employee.employeeCode || employee.id} &bull;{" "}
                                                    {employee.email}
                                                </small>
                                            </td>
                                            <td className="small">
                                                {employee.station || "Not assigned"}
                                            </td>
                                            <td className="small text-muted">
                                                {employee.lastLogin}
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge ${
                                                        employee.active
                                                            ? "bg-success"
                                                            : "bg-secondary"
                                                    }`}
                                                >
                                                    {employee.active ? "Active" : "Inactive"}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="d-flex flex-wrap gap-1">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-dark"
                                                        onClick={() =>
                                                            handleToggleEmployeeActive(employee)
                                                        }
                                                    >
                                                        {employee.active
                                                            ? "Deactivate"
                                                            : "Activate"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-secondary"
                                                        onClick={() => {
                                                            setResetEmployee(employee);
                                                            setResetPassword("");
                                                        }}
                                                    >
                                                        Set Password
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {employees.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="text-center text-muted py-4">
                                                No employee accounts found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <section className={styles.panelCard}>
                <h2 className="h5 fw-bold mb-1">Staff Sign-In Activity</h2>
                <p className="small text-muted mb-3">
                    Recent successful and unsuccessful sign-in attempts.
                </p>
                <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0 bg-white">
                        <thead>
                            <tr>
                                <th>Date &amp; Time</th>
                                <th>Account</th>
                                <th>Role</th>
                                <th>Activity</th>
                            </tr>
                        </thead>
                        <tbody>
                            {verificationLogs.map((entry) => (
                                <tr key={entry.id}>
                                    <td className="small text-muted">
                                        {entry.timestamp}
                                    </td>
                                    <td className="small">
                                        <strong>{entry.adminName}</strong>
                                        {entry.email && (
                                            <div className="text-muted">
                                                {entry.email}
                                            </div>
                                        )}
                                    </td>
                                    <td className="small text-capitalize">
                                        {entry.role}
                                    </td>
                                    <td className="small text-capitalize">
                                        {entry.action}
                                    </td>
                                </tr>
                            ))}
                            {verificationLogs.length === 0 && (
                                <tr>
                                    <td colSpan="4" className="text-center text-muted py-4">
                                        No sign-in activity recorded yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {resetEmployee && (
                <div className={styles.modalBackdrop}>
                    <div className={styles.modalBox}>
                        <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                            <h2 className="h5 fw-bold mb-0">
                                Set Password for {resetEmployee.fullName}
                            </h2>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setResetEmployee(null)}
                            ></button>
                        </div>
                        <form onSubmit={handleResetPassword}>
                            <label className="form-label small fw-bold">
                                New Password
                            </label>
                            <input
                                type="password"
                                className="form-control mb-2"
                                value={resetPassword}
                                onChange={(event) =>
                                    setResetPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                minLength={12}
                                required
                            />
                            <small className="text-muted d-block mb-3">
                                Use at least 12 characters with uppercase,
                                lowercase, number, and symbol.
                            </small>
                            <button type="submit" className="btn btn-dark w-100">
                                Save Password
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
