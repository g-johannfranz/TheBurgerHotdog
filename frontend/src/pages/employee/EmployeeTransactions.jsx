import { useMemo, useState } from "react";
import { useEmployeeData } from "../../context/EmployeeDataContext";
import styles from "./EmployeeTransactions.module.css";

export default function EmployeeTransactions() {
    const { transactions } = useEmployeeData();

    const [searchQuery, setSearchQuery] = useState("");
    const [methodFilter, setMethodFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");
    const [dateFilter, setDateFilter] = useState("2026-11-29");
    const [selectedReceipt, setSelectedReceipt] = useState(null);

    const filteredTransactions = useMemo(() => {
        return transactions.filter((txn) => {
            const matchesMethod =
                methodFilter === "All" || txn.paymentMethod === methodFilter;
            const matchesStatus =
                statusFilter === "All" || txn.paymentStatus === statusFilter;
            const matchesDate = !dateFilter || txn.date === dateFilter;
            const q = searchQuery.toLowerCase();
            const matchesSearch =
                txn.id.toLowerCase().includes(q) ||
                txn.orderId.toLowerCase().includes(q) ||
                (txn.hitpayReference || "").toLowerCase().includes(q);
            return (
                matchesMethod && matchesStatus && matchesDate && matchesSearch
            );
        });
    }, [transactions, searchQuery, methodFilter, statusFilter, dateFilter]);

    const shiftTotals = useMemo(() => {
        const paid = filteredTransactions.filter(
            (t) => t.paymentStatus === "Paid",
        );
        const cashTotal = paid
            .filter((t) => t.paymentMethod === "Cash")
            .reduce((sum, t) => sum + t.amount, 0);
        const hitpayTotal = paid
            .filter((t) => t.paymentMethod === "HitPay")
            .reduce((sum, t) => sum + t.amount, 0);

        return {
            completedCount: paid.length,
            cashTotal,
            hitpayTotal,
            combinedTotal: cashTotal + hitpayTotal,
        };
    }, [filteredTransactions]);

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>SHIFT TRANSACTIONS</h1>
                <p className="text-muted small mb-0">
                    Review completed Cash and HitPay payments and customer
                    receipt alerts.
                </p>
            </div>

            <div className="row g-3 mb-4">
                <div className="col-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className="small text-muted fw-semibold">
                            Completed Orders
                        </div>
                        <div className={styles.kpiValue}>
                            {shiftTotals.completedCount}
                        </div>
                    </div>
                </div>
                <div className="col-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className="small text-muted fw-semibold">
                            Cash Total
                        </div>
                        <div className={styles.kpiValue}>
                            ₱{shiftTotals.cashTotal.toLocaleString()}
                        </div>
                    </div>
                </div>
                <div className="col-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className="small text-muted fw-semibold">
                            HitPay Online Total
                        </div>
                        <div className={styles.kpiValue}>
                            ₱{shiftTotals.hitpayTotal.toLocaleString()}
                        </div>
                    </div>
                </div>
                <div className="col-6 col-xl-3">
                    <div
                        className={styles.kpiCard}
                        style={{
                            backgroundColor: "var(--brand-dark)",
                            color: "var(--brand-bg)",
                        }}
                    >
                        <div className="small opacity-75 fw-semibold">
                            Combined Shift Total
                        </div>
                        <div
                            className={styles.kpiValue}
                            style={{ color: "var(--brand-primary)" }}
                        >
                            ₱{shiftTotals.combinedTotal.toLocaleString()}
                        </div>
                    </div>
                </div>
            </div>

            <div className={styles.panelCard}>
                <div className="row g-2 mb-3">
                    <div className="col-12 col-md-4">
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Search Order ID, Transaction ID, or HitPay ref..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="col-6 col-md-3">
                        <select
                            className="form-select form-select-sm"
                            value={methodFilter}
                            onChange={(e) => setMethodFilter(e.target.value)}
                        >
                            <option value="All">All Payment Methods</option>
                            <option value="Cash">Cash</option>
                            <option value="HitPay">HitPay</option>
                        </select>
                    </div>
                    <div className="col-6 col-md-2">
                        <select
                            className="form-select form-select-sm"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Statuses</option>
                            <option value="Paid">Paid</option>
                            <option value="Pending">Pending</option>
                            <option value="Failed">Failed</option>
                        </select>
                    </div>
                    <div className="col-12 col-md-3">
                        <input
                            type="date"
                            className="form-control form-control-sm"
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead>
                            <tr>
                                <th>Transaction ID</th>
                                <th>Order ID</th>
                                <th>Date &amp; Time</th>
                                <th>Method</th>
                                <th>Amount</th>
                                <th>Change / Reference</th>
                                <th>Status</th>
                                <th>Alerts</th>
                                <th>Receipt</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredTransactions.map((txn) => (
                                <tr key={txn.id}>
                                    <td className="fw-semibold small">
                                        {txn.id}
                                    </td>
                                    <td className="fw-bold">{txn.orderId}</td>
                                    <td className="small text-muted">
                                        {txn.date} · {txn.time}
                                    </td>
                                    <td>{txn.paymentMethod}</td>
                                    <td className="fw-bold">
                                        ₱{txn.amount.toLocaleString()}
                                    </td>
                                    <td className="small">
                                        {txn.paymentMethod === "Cash"
                                            ? `Change: ₱${txn.changeGiven}`
                                            : txn.hitpayReference || "—"}
                                    </td>
                                    <td>
                                        <span className="badge bg-success">
                                            {txn.paymentStatus}
                                        </span>
                                    </td>
                                    <td className="small">
                                        <div>Text: {txn.smsStatus}</div>
                                        <div>Email: {txn.emailStatus}</div>
                                    </td>
                                    <td>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-dark"
                                            onClick={() =>
                                                setSelectedReceipt(txn)
                                            }
                                        >
                                            View Receipt
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredTransactions.length === 0 && (
                                <tr>
                                    <td
                                        colSpan="9"
                                        className="text-center text-muted py-4"
                                    >
                                        No matching transactions found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {selectedReceipt && (
                <div className={styles.modalBackdrop}>
                    <div className={styles.receiptBox}>
                        <div className="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
                            <div>
                                <h3
                                    className="mb-0"
                                    style={{
                                        fontFamily: "var(--heading-font)",
                                        fontSize: "1.6rem",
                                    }}
                                >
                                    THEBURGERHOTDOG
                                </h3>
                                <small className="text-muted">
                                    Receipt {selectedReceipt.id} &bull; Order{" "}
                                    {selectedReceipt.orderId}
                                </small>
                            </div>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close receipt"
                                onClick={() => setSelectedReceipt(null)}
                            ></button>
                        </div>

                        <div className="small mb-3">
                            <div>
                                <strong>Customer:</strong>{" "}
                                {selectedReceipt.customerName}
                            </div>
                            <div>
                                <strong>Date &amp; Time:</strong>{" "}
                                {selectedReceipt.date} at {selectedReceipt.time}
                            </div>
                            <div>
                                <strong>Payment Method:</strong>{" "}
                                {selectedReceipt.paymentMethod}
                            </div>
                            {selectedReceipt.hitpayReference && (
                                <div>
                                    <strong>HitPay Ref:</strong>{" "}
                                    {selectedReceipt.hitpayReference}
                                </div>
                            )}
                        </div>

                        <div className="border-top border-bottom py-2 mb-3">
                            {selectedReceipt.items.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="d-flex justify-content-between small py-1"
                                >
                                    <span>
                                        {item.qty}x {item.name}
                                    </span>
                                    <span className="fw-semibold">
                                        ₱{item.price}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="small mb-3">
                            <div className="d-flex justify-content-between fw-bold fs-6">
                                <span>Total Paid</span>
                                <span>
                                    ₱{selectedReceipt.amount.toLocaleString()}
                                </span>
                            </div>
                            {selectedReceipt.paymentMethod === "Cash" && (
                                <>
                                    <div className="d-flex justify-content-between text-muted">
                                        <span>Cash Received</span>
                                        <span>
                                            ₱{selectedReceipt.amountTendered}
                                        </span>
                                    </div>
                                    <div className="d-flex justify-content-between text-muted">
                                        <span>Change Given</span>
                                        <span>
                                            ₱{selectedReceipt.changeGiven}
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="p-2 rounded bg-light small mb-3">
                            <div>
                                <strong>Text (SMS) Alert:</strong>{" "}
                                {selectedReceipt.smsStatus}
                            </div>
                            <div>
                                <strong>Email Receipt (Brevo):</strong>{" "}
                                {selectedReceipt.emailStatus}
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn btn-dark w-100"
                            onClick={() => setSelectedReceipt(null)}
                        >
                            Close Receipt
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
