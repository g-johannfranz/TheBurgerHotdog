import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    getIngredientStatus,
    useEmployeeData,
} from "../../context/EmployeeDataContext";
import { businessDate } from "../../lib/storeData";
import { getPaymentMethodLabel } from "../../lib/paymentLabels";
import styles from "./EmployeeDashboard.module.css";

export default function EmployeeDashboard() {
    const {
        orders,
        activeOrdersCount,
        ingredients,
        dailyProducts,
    } = useEmployeeData();
    const [selectedOrderId, setSelectedOrderId] = useState(null);

    const orderedProducts = useMemo(
        () => ({
            date: businessDate(),
            items: dailyProducts.map((item) => ({
                name: item.name,
                quantity: item.quantity,
            })),
        }),
        [dailyProducts],
    );

    const activeOrders = useMemo(
        () =>
            orders.filter(
                (order) =>
                    order.status !== "Completed" &&
                    order.status !== "Cancelled",
            ),
        [orders],
    );
    const selectedOrder =
        orders.find((order) => order.id === selectedOrderId) ||
        activeOrders[0] ||
        orders[0] ||
        null;
    const stockAlertsCount = ingredients.filter(
        (item) => getIngredientStatus(item) !== "In Stock",
    ).length;
    const maxProductQuantity = Math.max(
        1,
        ...orderedProducts.items.map((item) => item.quantity),
    );
    const sellingDateLabel = orderedProducts.date
        ? new Intl.DateTimeFormat("en-PH", {
              month: "short",
              day: "numeric",
              year: "numeric",
          }).format(new Date(`${orderedProducts.date}T00:00:00`))
        : "";

    const getStatusClass = (status) => {
        if (status === "Preparing") return styles.statusPreparing;
        if (status === "Ready") return styles.statusReady;
        return styles.statusCompleted;
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>EMPLOYEE DASHBOARD</h1>
                    <p className="text-muted small mb-0">
                        Your counter overview, active orders, and quick actions.
                    </p>
                </div>
                <Link
                    to="/kiosk"
                    className={`${styles.primaryAction} text-decoration-none`}
                >
                    <i className="fa-solid fa-cash-register me-2"></i>
                    Open Customer Ordering
                </Link>
            </div>

            <div className={styles.dashboardGrid}>
                <div className={styles.workspace}>
                    <section className={styles.metricsGrid} aria-label="Shift overview">
                        <article className={styles.metricCard}>
                            <span className={styles.metricIcon}>
                                <i className="fa-solid fa-bell"></i>
                            </span>
                            <div>
                                <div className={styles.metricLabel}>
                                    Active Orders
                                </div>
                                <div className={styles.metricValue}>
                                    {activeOrdersCount}
                                </div>
                            </div>
                        </article>
                        <article className={styles.metricCard}>
                            <span className={styles.metricIcon}>
                                <i className="fa-solid fa-triangle-exclamation"></i>
                            </span>
                            <div>
                                <div className={styles.metricLabel}>
                                    Stock Alerts
                                </div>
                                <div className={styles.metricValue}>
                                    {stockAlertsCount}
                                </div>
                            </div>
                        </article>
                    </section>

                    <section className={styles.quickActions}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h2 className={styles.sectionTitle}>
                                    Counter Workspace
                                </h2>
                                <p className="text-muted small mb-0">
                                    Jump into the tools you use during your shift.
                                </p>
                            </div>
                        </div>
                        <div className={styles.actionGrid}>
                            <Link
                                to="/kiosk"
                                className={styles.actionCard}
                            >
                                <i className="fa-solid fa-cash-register"></i>
                                <span>
                                    <strong>Customer Ordering</strong>
                                    <small>Place an order at the customer kiosk</small>
                                </span>
                                <i className="fa-solid fa-arrow-right"></i>
                            </Link>
                            <Link
                                to="/employee/ordering"
                                className={styles.actionCard}
                            >
                                <i className="fa-solid fa-money-bill-transfer"></i>
                                <span>
                                    <strong>Employee POS</strong>
                                    <small>Take and manage counter orders</small>
                                </span>
                                <i className="fa-solid fa-arrow-right"></i>
                            </Link>
                            <Link
                                to="/employee/inventory"
                                className={styles.actionCard}
                            >
                                <i className="fa-solid fa-boxes-stacked"></i>
                                <span>
                                    <strong>Store Inventory</strong>
                                    <small>Review stock and log deliveries</small>
                                </span>
                                <i className="fa-solid fa-arrow-right"></i>
                            </Link>
                            <Link
                                to="/employee/transactions"
                                className={styles.actionCard}
                            >
                                <i className="fa-solid fa-receipt"></i>
                                <span>
                                    <strong>Transactions</strong>
                                    <small>Review completed payments</small>
                                </span>
                                <i className="fa-solid fa-arrow-right"></i>
                            </Link>
                        </div>
                    </section>

                    <section className={styles.productChart}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h2 className={styles.sectionTitle}>
                                    Ordered Products of the Day
                                </h2>
                                <p className="text-muted small mb-0">
                                    {sellingDateLabel
                                        ? `Quantities ordered on ${sellingDateLabel}`
                                        : "Product quantities will appear when orders are recorded."}
                                </p>
                            </div>
                            {orderedProducts.items.length > 0 && (
                                <span className={styles.queueCount}>
                                    {orderedProducts.items.reduce(
                                        (sum, item) => sum + item.quantity,
                                        0,
                                    )}{" "}
                                    items
                                </span>
                            )}
                        </div>
                        {orderedProducts.items.length > 0 ? (
                            <div
                                className={styles.productBars}
                                role="img"
                                aria-label={`Ordered product quantities for ${sellingDateLabel}`}
                            >
                                {orderedProducts.items.map((item) => (
                                    <div
                                        className={styles.productBarColumn}
                                        key={item.name}
                                        title={`${item.name}: ${item.quantity} ordered`}
                                    >
                                        <strong>{item.quantity}</strong>
                                        <div className={styles.productBarTrack}>
                                            <span
                                                className={styles.productBarFill}
                                                style={{
                                                    height: `${Math.max(
                                                        12,
                                                        (item.quantity /
                                                            maxProductQuantity) *
                                                            100,
                                                    )}%`,
                                                }}
                                            ></span>
                                        </div>
                                        <span className={styles.productBarLabel}>
                                            {item.name}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className={styles.emptyQueue}>
                                No orders have been recorded yet.
                            </div>
                        )}
                    </section>

                    <section className={styles.orderQueue}>
                        <div className={styles.sectionHeader}>
                            <div>
                                <h2 className={styles.sectionTitle}>
                                    Incoming Orders
                                </h2>
                                <p className="text-muted small mb-0">
                                    Select an incoming order to preview its
                                    details.
                                </p>
                            </div>
                            <span className={styles.queueCount}>
                                {activeOrders.length} active
                            </span>
                        </div>

                        {activeOrders.length > 0 ? (
                            <div className={styles.orderList}>
                                {activeOrders.map((order) => (
                                    <button
                                        key={order.id}
                                        type="button"
                                        className={`${styles.orderRow} ${
                                            selectedOrder?.id === order.id
                                                ? styles.orderRowSelected
                                                : ""
                                        }`}
                                        onClick={() =>
                                            setSelectedOrderId(order.id)
                                        }
                                        aria-pressed={
                                            selectedOrder?.id === order.id
                                        }
                                    >
                                        <span className={styles.orderRowIcon}>
                                            <i className="fa-solid fa-bag-shopping"></i>
                                        </span>
                                        <span className={styles.orderRowInfo}>
                                            <strong>{order.id}</strong>
                                            <small>
                                                {order.customerName} ·{" "}
                                                {order.timeReceived}
                                            </small>
                                        </span>
                                        <span
                                            className={`${styles.statusBadge} ${getStatusClass(
                                                order.status,
                                            )}`}
                                        >
                                            {order.status}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className={styles.emptyQueue}>
                                <i className="fa-solid fa-circle-check"></i>
                                <span>No active orders right now.</span>
                            </div>
                        )}
                    </section>
                </div>

                <aside className={styles.previewPanel} aria-label="Order Preview">
                    <div className={styles.previewHeading}>
                        <div className={styles.previewIcon}>
                            <i className="fa-solid fa-receipt"></i>
                        </div>
                        <div>
                            <h2 className={styles.sectionTitle}>Order Preview</h2>
                            <p className="text-muted small mb-0">
                                {selectedOrder
                                    ? selectedOrder.id
                                    : "No recent order"}
                            </p>
                        </div>
                    </div>

                    {selectedOrder ? (
                        <>
                            <div className={styles.previewStatusLine}>
                                <span
                                    className={`${styles.statusBadge} ${getStatusClass(
                                        selectedOrder.status,
                                    )}`}
                                >
                                    {selectedOrder.status}
                                </span>
                                <span className="small text-muted">
                                    {selectedOrder.timeReceived}
                                </span>
                            </div>

                            <div className={styles.customerDetails}>
                                <div className={styles.previewLabel}>
                                    CUSTOMER
                                </div>
                                <strong>{selectedOrder.customerName}</strong>
                                <small>
                                    {selectedOrder.diningMode} ·{" "}
                                    {getPaymentMethodLabel(
                                        selectedOrder.paymentMethod,
                                    )}
                                </small>
                            </div>

                            <div className={styles.previewItems}>
                                <div className={styles.previewLabel}>
                                    ORDER ITEMS
                                </div>
                                {selectedOrder.items.map((item, index) => (
                                    <div
                                        className={styles.previewItem}
                                        key={`${selectedOrder.id}-${item.name}-${index}`}
                                    >
                                        <span>
                                            <strong>{item.qty}×</strong>{" "}
                                            {item.name}
                                            {item.notes && (
                                                <small>{item.notes}</small>
                                            )}
                                        </span>
                                        <strong>
                                            ₱
                                            {(
                                                item.unitPrice * item.qty
                                            ).toLocaleString()}
                                        </strong>
                                    </div>
                                ))}
                            </div>

                            <div className={styles.previewTotal}>
                                <span>Total</span>
                                <strong>
                                    ₱{selectedOrder.total.toLocaleString()}
                                </strong>
                            </div>
                            <Link
                                to="/employee/ordering"
                                className={styles.previewLink}
                            >
                                Open Employee POS
                                <i className="fa-solid fa-arrow-right"></i>
                            </Link>
                        </>
                    ) : (
                        <div className={styles.emptyPreview}>
                            <i className="fa-solid fa-receipt"></i>
                            <p className="mb-0">
                                New and active orders will appear here.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
