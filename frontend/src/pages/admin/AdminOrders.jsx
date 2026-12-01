import { useMemo, useState } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import {
    getPaymentMethodLabel,
    getPaymentStatusLabel,
} from "../../lib/paymentLabels";
import { numericInputProps } from "../../lib/validation";
import styles from "./AdminOrders.module.css";

export default function AdminOrders() {
    const { orders, updateOrderStatus, confirmOrderPayment } = useAdminData();

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [paymentFilter, setPaymentFilter] = useState("All");
    const [dateFilter, setDateFilter] = useState("");
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [cancelReason, setCancelReason] = useState("");
    const [cashReceived, setCashReceived] = useState("");
    const [actionError, setActionError] = useState("");

    const filteredOrders = useMemo(() => {
        return orders.filter((ord) => {
            const matchesStatus =
                statusFilter === "All" || ord.status === statusFilter;
            const matchesPayment =
                paymentFilter === "All" || ord.paymentMethod === paymentFilter;
            const matchesDate = !dateFilter || ord.date === dateFilter;
            const q = searchQuery.toLowerCase();
            const matchesSearch =
                ord.id.toLowerCase().includes(q) ||
                ord.customerName.toLowerCase().includes(q) ||
                ord.items.some((i) => i.name.toLowerCase().includes(q));
            return (
                matchesStatus && matchesPayment && matchesDate && matchesSearch
            );
        });
    }, [orders, searchQuery, statusFilter, paymentFilter, dateFilter]);

    const currentModalOrder = useMemo(() => {
        if (!selectedOrder) return null;
        return orders.find((o) => o.id === selectedOrder.id) || selectedOrder;
    }, [orders, selectedOrder]);

    const handleStatusChange = async (orderId, nextStatus) => {
        setActionError("");
        try {
            await updateOrderStatus(orderId, nextStatus);
        } catch (error) {
            setActionError(error.message);
        }
    };

    const handleCancelOrder = async (orderId) => {
        const confirmed = window.confirm(
            "Cancel this order? If it has been paid, the payment will be refunded.",
        );
        if (!confirmed) return;
        setActionError("");
        try {
            await updateOrderStatus(
                orderId,
                "Cancelled",
                cancelReason.trim() || "Cancelled by Admin",
                true,
            );
            setCancelReason("");
        } catch (error) {
            setActionError(error.message);
        }
    };

    const handleConfirmPayment = async (order) => {
        const amount =
            order.paymentMethod === "Cash" ? Number(cashReceived) : undefined;
        if (
            order.paymentMethod === "Cash" &&
            (!Number.isFinite(amount) || amount < order.total)
        ) {
            setActionError(
                `Cash received must be at least ₱${order.total.toLocaleString()}.`,
            );
            return;
        }
        setActionError("");
        try {
            await confirmOrderPayment(order.paymentId, amount);
            setCashReceived("");
        } catch (error) {
            setActionError(error.message);
        }
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>ORDERS MANAGEMENT</h1>
                <p className="text-muted small mb-0">
                    Search store orders, review customer alerts, and update
                    order status or refunds.
                </p>
            </div>

            {actionError && (
                <div className="alert alert-danger py-2 small" role="alert">
                    {actionError}
                </div>
            )}

            <div className={styles.panelCard}>
                <div className="row g-2 mb-3">
                    <div className="col-12 col-md-4">
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Search Order ID, customer, or menu item..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <div className="col-6 col-md-3">
                        <select
                            className="form-select form-select-sm"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Order Statuses</option>
                            <option value="Pending Payment">Pending Payment</option>
                            <option value="Preparing">Preparing</option>
                            <option value="Ready">Ready</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                        </select>
                    </div>
                    <div className="col-6 col-md-2">
                        <select
                            className="form-select form-select-sm"
                            value={paymentFilter}
                            onChange={(e) => setPaymentFilter(e.target.value)}
                        >
                            <option value="All">All Payments</option>
                            <option value="Cash">Cash</option>
                            <option value="Online Payment">Online Payment</option>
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
                                <th>Order ID</th>
                                <th>Date &amp; Time</th>
                                <th>Customer</th>
                                <th>Ordered Items</th>
                                <th>Total &amp; Method</th>
                                <th>Alerts</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredOrders.map((ord) => (
                                <tr key={ord.id}>
                                    <td className="fw-bold">{ord.id}</td>
                                    <td className="small text-muted">
                                        {ord.date}
                                        <div>{ord.timeReceived}</div>
                                    </td>
                                    <td className="small">
                                        <div className="fw-semibold">
                                            {ord.customerName}
                                        </div>
                                        <span className="text-muted">
                                            {ord.diningMode}
                                        </span>
                                    </td>
                                    <td className="small">
                                        {ord.items.map((item, idx) => (
                                            <div key={idx}>
                                                {item.qty}x {item.name}
                                            </div>
                                        ))}
                                    </td>
                                    <td className="small">
                                        <div className="fw-bold">
                                            ₱{ord.total.toLocaleString()}
                                        </div>
                                        <span className="text-muted">
                                            {getPaymentMethodLabel(
                                                ord.paymentMethod,
                                            )}{" "}
                                            (
                                            {getPaymentStatusLabel(
                                                ord.paymentStatus,
                                            )}
                                            )
                                        </span>
                                    </td>
                                    <td className="small">
                                        <div>Text: {ord.smsStatus}</div>
                                        <div>Email: {ord.emailStatus}</div>
                                    </td>
                                    <td>
                                        <span
                                            className={`badge ${
                                                ord.status === "Preparing"
                                                    ? "bg-warning text-dark"
                                                    : ord.status === "Ready"
                                                      ? "bg-success"
                                                      : ord.status ===
                                                          "Cancelled"
                                                        ? "bg-danger"
                                                        : "bg-secondary"
                                            }`}
                                        >
                                            {ord.status}
                                        </span>
                                    </td>
                                    <td>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-dark"
                                            onClick={() => {
                                                setSelectedOrder(ord);
                                                setCancelReason("");
                                                setCashReceived("");
                                                setActionError("");
                                            }}
                                        >
                                            Manage
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredOrders.length === 0 && (
                                <tr>
                                    <td
                                        colSpan="8"
                                        className="text-center text-muted py-4"
                                    >
                                        No matching orders found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {currentModalOrder && (
                <div className={styles.modalBackdrop}>
                    <div className={styles.modalBox}>
                        <div className="d-flex justify-content-between align-items-start border-bottom pb-2 mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Order {currentModalOrder.id} (
                                    {currentModalOrder.diningMode})
                                </h2>
                                <small className="text-muted">
                                    {currentModalOrder.date} at{" "}
                                    {currentModalOrder.timeReceived}
                                </small>
                            </div>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setSelectedOrder(null)}
                            ></button>
                        </div>

                        <div className="small mb-3">
                            <div>
                                <strong>Customer:</strong>{" "}
                                {currentModalOrder.customerName}
                            </div>
                            <div>
                                <strong>Mobile:</strong>{" "}
                                {currentModalOrder.customerPhone ||
                                    "Not provided"}{" "}
                                (Text: {currentModalOrder.smsStatus})
                            </div>
                            <div>
                                <strong>Email:</strong>{" "}
                                {currentModalOrder.customerEmail ||
                                    "Not provided"}{" "}
                                (Email: {currentModalOrder.emailStatus})
                            </div>
                            <div>
                                <strong>Payment:</strong>{" "}
                                {getPaymentMethodLabel(
                                    currentModalOrder.paymentMethod,
                                )}{" "}
                                —{" "}
                                {getPaymentStatusLabel(
                                    currentModalOrder.paymentStatus,
                                )}
                            </div>
                        </div>

                        <div className="border-top border-bottom py-2 mb-3">
                            {currentModalOrder.items.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="d-flex justify-content-between small py-1"
                                >
                                    <span>
                                        <strong>{item.qty}x</strong> {item.name}
                                        {item.notes ? ` (${item.notes})` : ""}
                                    </span>
                                    <span>₱{item.unitPrice * item.qty}</span>
                                </div>
                            ))}
                            <div className="d-flex justify-content-between fw-bold pt-2 border-top mt-2">
                                <span>Total Amount</span>
                                <span>
                                    ₱{currentModalOrder.total.toLocaleString()}
                                </span>
                            </div>
                        </div>

                        {currentModalOrder.cancelReason && (
                            <div className="alert alert-danger py-2 px-3 small mb-3">
                                <strong>Cancel / Refund Note:</strong>{" "}
                                {currentModalOrder.cancelReason}
                            </div>
                        )}

                        <div className="mb-3">
                            {currentModalOrder.paymentStatus ===
                                "Pending Payment" && (
                                <div className="alert alert-warning small">
                                    <div className="fw-bold mb-2">
                                        Payment has not been confirmed.
                                    </div>
                                    {currentModalOrder.paymentMethod ===
                                        "Cash" && (
                                        <label className="form-label fw-semibold">
                                            Cash received (₱)
                                            <input
                                                type="number"
                                                min={currentModalOrder.total}
                                                step="0.01"
                                                className="form-control form-control-sm mt-1"
                                                value={cashReceived}
                                                onChange={(event) =>
                                                    setCashReceived(
                                                        event.target.value,
                                                    )
                                                }
                                                {...numericInputProps()}
                                            />
                                        </label>
                                    )}
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-success w-100"
                                        disabled={!currentModalOrder.paymentId}
                                        onClick={() =>
                                            handleConfirmPayment(
                                                currentModalOrder,
                                            )
                                        }
                                    >
                                        Confirm Payment Received
                                    </button>
                                </div>
                            )}
                            {actionError && (
                                <div className="alert alert-danger py-2 small">
                                    {actionError}
                                </div>
                            )}
                            <label className="form-label small fw-bold">
                                Update Order Progress
                            </label>
                            <div className="d-flex flex-wrap gap-2">
                                {["Preparing", "Ready", "Completed"].map(
                                    (st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            className={`btn btn-sm ${
                                                currentModalOrder.status === st
                                                    ? "btn-dark"
                                                    : "btn-outline-dark"
                                            }`}
                                            onClick={() =>
                                                handleStatusChange(
                                                    currentModalOrder.id,
                                                    st,
                                                )
                                            }
                                        >
                                            {st}
                                        </button>
                                    ),
                                )}
                            </div>
                        </div>

                        {currentModalOrder.status !== "Cancelled" && (
                            <div className="p-3 rounded bg-light border mb-3">
                                <label className="form-label small fw-bold text-danger">
                                    Cancel Order &amp; Mark Refunded
                                </label>
                                <div className="input-group input-group-sm">
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="Reason for cancellation..."
                                        value={cancelReason}
                                        onChange={(e) =>
                                            setCancelReason(e.target.value)
                                        }
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-danger"
                                        onClick={() =>
                                            handleCancelOrder(
                                                currentModalOrder.id,
                                            )
                                        }
                                    >
                                        Cancel &amp; Refund
                                    </button>
                                </div>
                            </div>
                        )}

                        <button
                            type="button"
                            className="btn btn-dark w-100"
                            onClick={() => setSelectedOrder(null)}
                        >
                            Done
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
