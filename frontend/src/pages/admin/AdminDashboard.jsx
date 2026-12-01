import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    getStockBadgeStatus,
    useAdminData,
} from "../../context/AdminDataContext";
import { getPaymentMethodLabel } from "../../lib/paymentLabels";
import styles from "./AdminDashboard.module.css";

export default function AdminDashboard() {
    const {
        orders,
        todayOrders,
        todayTransactions,
        activeOrdersCount,
        ingredients,
        menuWithStock,
        dailyProducts,
        salesAnalyticsByPeriod,
    } = useAdminData();

    const [period, setPeriod] = useState("Today");
    const [selectedBarIndex, setSelectedBarIndex] = useState(4);
    const [topCategoryFilter, setTopCategoryFilter] = useState("All");

    const todaySales = useMemo(
        () => todayTransactions.reduce((sum, txn) => sum + txn.amount, 0),
        [todayTransactions],
    );

    const paidOrdersToday = useMemo(
        () => new Set(todayTransactions.map((txn) => txn.orderId)).size,
        [todayTransactions],
    );

    const outOfStockCount = useMemo(() => {
        const emptyIngredients = ingredients.filter(
            (i) => i.quantity <= 0,
        ).length;
        const emptyMenus = menuWithStock.filter((m) => !m.inStock).length;
        return emptyIngredients + emptyMenus;
    }, [ingredients, menuWithStock]);

    const lowOrExpiringItems = useMemo(() => {
        return ingredients.filter((item) => {
            const status = getStockBadgeStatus(item);
            return status !== "In Stock";
        });
    }, [ingredients]);

    const chartSeries = useMemo(
        () => salesAnalyticsByPeriod[period] || [],
        [period, salesAnalyticsByPeriod],
    );
    const maxSalesValue = useMemo(
        () => Math.max(1, ...chartSeries.map((d) => d.sales)),
        [chartSeries],
    );
    const activePoint =
        chartSeries[Math.min(selectedBarIndex, chartSeries.length - 1)] ||
        chartSeries[0];

    const filteredTopItems = useMemo(() => {
        if (topCategoryFilter === "All") return dailyProducts;
        return dailyProducts.filter(
            (item) => item.category === topCategoryFilter,
        );
    }, [dailyProducts, topCategoryFilter]);

    const maxSoldCount = useMemo(
        () => Math.max(1, ...filteredTopItems.map((i) => i.sold)),
        [filteredTopItems],
    );

    return (
        <div>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h1 className={styles.pageTitle}>ADMIN DASHBOARD</h1>
                    <p className="text-muted small mb-0">
                        Live store sales, active orders, and stock alerts at a
                        glance.
                    </p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    <Link to="/admin/orders" className="btn btn-sm btn-dark">
                        <i className="fa-solid fa-bag-shopping me-1"></i>
                        Manage Orders
                    </Link>
                    <Link
                        to="/admin/inventory"
                        className="btn btn-sm btn-outline-dark"
                    >
                        <i className="fa-solid fa-boxes-stacked me-1"></i>
                        Check Inventory
                    </Link>
                </div>
            </div>

            <div className="row g-3 mb-4">
                <div className="col-12 col-sm-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className={styles.kpiTop}>
                            <span className="small fw-semibold text-muted">
                                Current Orders
                            </span>
                            <span
                                className={styles.kpiIcon}
                                style={{
                                    backgroundColor: "#e4eff5",
                                    color: "var(--brand-info)",
                                }}
                            >
                                <i className="fa-solid fa-receipt"></i>
                            </span>
                        </div>
                        <div className={styles.kpiValue}>
                            {activeOrdersCount} Active
                        </div>
                        <small className="text-muted">
                            {todayOrders.length} total orders recorded today
                        </small>
                    </div>
                </div>

                <div className="col-12 col-sm-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className={styles.kpiTop}>
                            <span className="small fw-semibold text-muted">
                                Out of Stock Items
                            </span>
                            <span
                                className={styles.kpiIcon}
                                style={{
                                    backgroundColor: "#fbe4e1",
                                    color: "var(--brand-danger)",
                                }}
                            >
                                <i className="fa-solid fa-circle-xmark"></i>
                            </span>
                        </div>
                        <div className={styles.kpiValue}>{outOfStockCount}</div>
                        <small className="text-danger fw-semibold">
                            Needs restock to unlock menu items
                        </small>
                    </div>
                </div>

                <div className="col-12 col-sm-6 col-xl-3">
                    <div className={styles.kpiCard}>
                        <div className={styles.kpiTop}>
                            <span className="small fw-semibold text-muted">
                                Low Stock &amp; Expiring
                            </span>
                            <span
                                className={styles.kpiIcon}
                                style={{
                                    backgroundColor: "#fdf1d6",
                                    color: "#946200",
                                }}
                            >
                                <i className="fa-solid fa-triangle-exclamation"></i>
                            </span>
                        </div>
                        <div className={styles.kpiValue}>
                            {lowOrExpiringItems.length} Items
                        </div>
                        <small className="text-muted">
                            Ingredients running low or nearing expiry
                        </small>
                    </div>
                </div>

                <div className="col-12 col-sm-6 col-xl-3">
                    <div
                        className={styles.kpiCard}
                        style={{
                            backgroundColor: "var(--brand-dark)",
                            color: "var(--brand-bg)",
                        }}
                    >
                        <div className={styles.kpiTop}>
                            <span className="small fw-semibold opacity-75">
                                Total Sales Today
                            </span>
                            <span
                                className={styles.kpiIcon}
                                style={{
                                    backgroundColor: "var(--brand-primary)",
                                    color: "var(--brand-dark)",
                                }}
                            >
                                <i className="fa-solid fa-peso-sign"></i>
                            </span>
                        </div>
                        <div
                            className={styles.kpiValue}
                            style={{ color: "var(--brand-primary)" }}
                        >
                            ₱{todaySales.toLocaleString()}
                        </div>
                        <small className="opacity-75">
                            From {paidOrdersToday} paid customer orders
                        </small>
                    </div>
                </div>
            </div>

            <div className="row g-4 mb-4">
                <div className="col-12 col-xl-7">
                    <div className={styles.panelCard}>
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Sales &amp; Order Volume
                                </h2>
                                <small className="text-muted">
                                    Click any bar to inspect exact revenue and
                                    order count
                                </small>
                            </div>

                            <div className={styles.periodToggle}>
                                {["Today", "This Week", "                                This Month"].map(
                                    (tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            className={`${styles.periodBtn} ${
                                                period === tab
                                                    ? styles.periodBtnActive
                                                    : ""
                                            }`}
                                            onClick={() => {
                                                setPeriod(tab);
                                                setSelectedBarIndex(0);
                                            }}
                                        >
                                            {tab}
                                        </button>
                                    ),
                                )}
                            </div>
                        </div>

                        {activePoint && (
                            <div className="p-2 px-3 rounded-3 bg-white border d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2 small">
                                <span>
                                    Selected:{" "}
                                    <strong>{activePoint.label}</strong>
                                </span>
                                <span>
                                    Sales:{" "}
                                    <strong className="text-success">
                                        ₱{activePoint.sales.toLocaleString()}
                                    </strong>{" "}
                                    &bull; Orders:{" "}
                                    <strong>{activePoint.orders}</strong>
                                </span>
                            </div>
                        )}

                        <div className={styles.barChartGrid}>
                            {chartSeries.map((point, idx) => {
                                const heightPct = Math.round(
                                    (point.sales / maxSalesValue) * 100,
                                );
                                const isSelected = idx === selectedBarIndex;
                                return (
                                    <div
                                        key={point.label}
                                        className={styles.barColumn}
                                        onClick={() => setSelectedBarIndex(idx)}
                                    >
                                        <small
                                            className="fw-semibold mb-1"
                                            style={{ fontSize: "0.7rem" }}
                                        >
                                            ₱{(point.sales / 1000).toFixed(1)}k
                                        </small>
                                        <div
                                            className={`${styles.barFill} ${
                                                isSelected
                                                    ? styles.barFillSelected
                                                    : ""
                                            }`}
                                            style={{
                                                height: `${Math.max(12, heightPct)}%`,
                                            }}
                                        ></div>
                                        <small className="text-muted mt-2 fw-semibold">
                                            {point.label}
                                        </small>
                                    </div>
                                );
                            })}
                            {chartSeries.length === 0 && (
                                <p className="text-muted small mb-0">
                                    No paid sales recorded for this period.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-xl-5">
                    <div className={styles.panelCard}>
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Top-Selling Menu Items
                                </h2>
                                <small className="text-muted">
                                    Best performers by units sold
                                </small>
                            </div>

                            <select
                                className="form-select form-select-sm w-auto"
                                value={topCategoryFilter}
                                onChange={(e) =>
                                    setTopCategoryFilter(e.target.value)
                                }
                            >
                                <option value="All">All Categories</option>
                                <option value="Burgers">Burgers</option>
                                <option value="Hotdogs">Hotdogs</option>
                                <option value="Combos">Combos</option>
                                <option value="Sides">Sides</option>
                                <option value="Drinks">Drinks</option>
                                <option value="Drinks and Add-Ons">
                                    Drinks and Add-Ons
                                </option>
                            </select>
                        </div>

                        <div className="d-flex flex-column gap-3">
                            {filteredTopItems.map((item) => {
                                const widthPct = Math.round(
                                    (item.sold / maxSoldCount) * 100,
                                );
                                return (
                                    <div key={item.name}>
                                        <div className="d-flex justify-content-between small mb-1">
                                            <span className="fw-semibold">
                                                {item.name}
                                            </span>
                                            <span>
                                                <strong>
                                                    {item.sold} sold
                                                </strong>{" "}
                                                (₱
                                                {item.revenue.toLocaleString()})
                                            </span>
                                        </div>
                                        <div className={styles.progressTrack}>
                                            <div
                                                className={styles.progressFill}
                                                style={{
                                                    width: `${widthPct}%`,
                                                }}
                                            ></div>
                                        </div>
                                    </div>
                                );
                            })}
                            {filteredTopItems.length === 0 && (
                                <p className="text-muted small mb-0">
                                    No product sales recorded today.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4">
                <div className="col-12 col-xl-7">
                    <div className={styles.panelCard}>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Live Incoming Orders
                                </h2>
                                <small className="text-muted">
                                    Recent orders placed at the counter
                                </small>
                            </div>
                            <Link
                                to="/admin/orders"
                                className="btn btn-sm btn-outline-dark"
                            >
                                View All Orders
                            </Link>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-hover align-middle mb-0 bg-white">
                                <thead>
                                    <tr>
                                        <th>Order ID</th>
                                        <th>Time</th>
                                        <th>Items</th>
                                        <th>Payment</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.slice(0, 5).map((ord) => (
                                        <tr key={ord.id}>
                                            <td className="fw-bold">
                                                {ord.id}
                                            </td>
                                            <td className="small text-muted">
                                                {ord.timeReceived}
                                            </td>
                                            <td className="small">
                                                {ord.items
                                                    .map(
                                                        (i) =>
                                                            `${i.qty}x ${i.name}`,
                                                    )
                                                    .join(", ")}
                                            </td>
                                            <td className="small">
                                                ₱{ord.total} (
                                                {getPaymentMethodLabel(
                                                    ord.paymentMethod,
                                                )}
                                                )
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge ${
                                                        ord.status ===
                                                        "Preparing"
                                                            ? "bg-warning text-dark"
                                                            : ord.status ===
                                                                "Ready"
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
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div className="col-12 col-xl-5">
                    <div className={styles.panelCard}>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Stock &amp; Expiration Alerts
                                </h2>
                                <small className="text-muted">
                                    Items that need restocking or quick use
                                </small>
                            </div>
                            <Link
                                to="/admin/inventory"
                                className="btn btn-sm btn-outline-dark"
                            >
                                Open Stock
                            </Link>
                        </div>

                        <div className="d-flex flex-column gap-2 mb-3">
                            {lowOrExpiringItems.map((item) => {
                                const status = getStockBadgeStatus(item);
                                return (
                                    <div
                                        key={item.id}
                                        className={`${styles.alertRow} d-flex justify-content-between align-items-center gap-2`}
                                    >
                                        <div>
                                            <div className="fw-bold small">
                                                {item.name}
                                            </div>
                                            <small className="text-muted">
                                                Left: {item.quantity}{" "}
                                                {item.unit} &bull; Exp:{" "}
                                                {item.expirationDate}
                                            </small>
                                        </div>
                                        <span
                                            className={`badge ${
                                                status === "Out of Stock"
                                                    ? "bg-danger"
                                                    : status === "Low Stock"
                                                      ? "bg-warning text-dark"
                                                      : "bg-info text-dark"
                                            }`}
                                        >
                                            {status}
                                        </span>
                                    </div>
                                );
                            })}
                            {lowOrExpiringItems.length === 0 && (
                                <p className="text-muted small mb-0">
                                    All ingredients are well-stocked and fresh.
                                </p>
                            )}
                        </div>

                        <Link
                            to="/admin/settings-maintenance"
                            className="btn btn-sm btn-dark w-100"
                        >
                            <i className="fa-solid fa-utensils me-2"></i>
                            Review Menu Recipe Ingredients
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
