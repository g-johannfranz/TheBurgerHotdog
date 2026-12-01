import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useEmployeeData } from "../../context/EmployeeDataContext";
import {
    getPaymentMethodLabel,
    getPaymentStatusLabel,
} from "../../lib/paymentLabels";
import { numericInputProps } from "../../lib/validation";
import { ADD_ON_OPTIONS, MENU_CATEGORIES } from "../../lib/mockStoreData";
import styles from "./EmployeeOrdering.module.css";

const ORDER_STEPS = [
    { id: 1, label: "1. Welcome" },
    { id: 2, label: "2. Menu" },
    { id: 3, label: "3. Cart" },
    { id: 4, label: "4. Payment" },
    { id: 5, label: "5. Done" },
];

export default function EmployeeOrdering() {
    const navigate = useNavigate();
    const incomingRef = useRef(null);
    const {
        menuWithAvailability,
        orders,
        activeOrdersCount,
        preferences,
        completeOrderPayment,
        updateOrderNotifications,
        advanceOrderStatus,
        confirmOrderPayment,
        updatePreferences,
    } = useEmployeeData();

    const [step, setStep] = useState(1);
    const [diningMode, setDiningMode] = useState(
        preferences.defaultDiningMode || "Dine-In",
    );
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState([]);

    const [customizingItem, setCustomizingItem] = useState(null);
    const [customQty, setCustomQty] = useState(1);
    const [selectedAddOns, setSelectedAddOns] = useState([]);
    const [customNote, setCustomNote] = useState("");

    const [paymentMethod, setPaymentMethod] = useState("Cash");
    const [amountTendered, setAmountTendered] = useState("");
    const [onlinePaymentStatus, setOnlinePaymentStatus] = useState("Idle");
    const [paymentError, setPaymentError] = useState("");

    const [completedOrder, setCompletedOrder] = useState(null);
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [sendEmail, setSendEmail] = useState(true);
    const [alertFeedback, setAlertFeedback] = useState("");
    const [incomingCashReceived, setIncomingCashReceived] = useState({});
    const [incomingPaymentError, setIncomingPaymentError] = useState("");

    const [orderStatusFilter, setOrderStatusFilter] = useState("All");

    const featuredItems = useMemo(
        () => menuWithAvailability.filter((item) => item.featured),
        [menuWithAvailability],
    );

    const filteredMenu = useMemo(() => {
        return menuWithAvailability.filter((item) => {
            const matchesCategory =
                selectedCategory === "All" ||
                item.category === selectedCategory;
            const matchesSearch =
                item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.description
                            .toLowerCase()
                            .includes(searchQuery.toLowerCase());
            return matchesCategory && matchesSearch;
        });
    }, [menuWithAvailability, selectedCategory, searchQuery]);

    const cartItemCount = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart],
    );

    const cartSubtotal = useMemo(
        () =>
            cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
        [cart],
    );

    const grandTotal = cartSubtotal;

    const filteredIncomingOrders = useMemo(() => {
        if (orderStatusFilter === "All") return orders;
        return orders.filter((ord) => ord.status === orderStatusFilter);
    }, [orders, orderStatusFilter]);

    const getCartQtyForMenu = (menuId) => {
        return cart
            .filter((row) => row.menuId === menuId)
            .reduce((sum, row) => sum + row.quantity, 0);
    };

    const quickAddToCart = (item) => {
        if (!item.available) return;
        const alreadyInCart = getCartQtyForMenu(item.id);
        if (alreadyInCart + 1 > item.servingsLeft) return;

        setCart((prev) => {
            const existingIndex = prev.findIndex(
                (row) => row.menuId === item.id && !row.notes,
            );
            if (existingIndex >= 0) {
                return prev.map((row, idx) =>
                    idx === existingIndex
                        ? { ...row, quantity: row.quantity + 1 }
                        : row,
                );
            }
            return [
                ...prev,
                {
                    lineId: `${item.id}-plain-${Date.now()}`,
                    menuId: item.id,
                    name: item.name,
                    unitPrice: item.price,
                    quantity: 1,
                    notes: "",
                },
            ];
        });
    };

    const openCustomizeModal = (item) => {
        setCustomizingItem(item);
        setCustomQty(1);
        setSelectedAddOns([]);
        setCustomNote("");
    };

    const toggleAddOn = (addOnId) => {
        setSelectedAddOns((prev) =>
            prev.includes(addOnId)
                ? prev.filter((id) => id !== addOnId)
                : [...prev, addOnId],
        );
    };

    const customUnitPrice = useMemo(() => {
        if (!customizingItem) return 0;
        const addOnTotal = selectedAddOns.reduce((sum, id) => {
            const found = ADD_ON_OPTIONS.find((opt) => opt.id === id);
            return sum + (found ? found.price : 0);
        }, 0);
        return customizingItem.price + addOnTotal;
    }, [customizingItem, selectedAddOns]);

    const confirmCustomizeAdd = () => {
        if (!customizingItem) return;
        const alreadyInCart = getCartQtyForMenu(customizingItem.id);
        const maxAllowed = Math.max(
            0,
            customizingItem.servingsLeft - alreadyInCart,
        );
        const safeQty = Math.min(customQty, maxAllowed);
        if (safeQty <= 0) {
            setCustomizingItem(null);
            return;
        }

        const addOnLabels = selectedAddOns
            .map((id) => ADD_ON_OPTIONS.find((opt) => opt.id === id)?.label)
            .filter(Boolean);
        const combinedNotes = [...addOnLabels, customNote.trim()]
            .filter(Boolean)
            .join(", ");

        setCart((prev) => [
            ...prev,
            {
                lineId: `${customizingItem.id}-${Date.now()}`,
                menuId: customizingItem.id,
                name: customizingItem.name,
                unitPrice: customUnitPrice,
                quantity: safeQty,
                notes: combinedNotes,
                modifierCodes: selectedAddOns,
            },
        ]);
        setCustomizingItem(null);
    };

    const updateCartLineQty = (lineId, delta) => {
        setCart((prev) =>
            prev
                .map((row) => {
                    if (row.lineId !== lineId) return row;
                    const menu = menuWithAvailability.find(
                        (m) => m.id === row.menuId,
                    );
                    const otherLinesQty =
                        getCartQtyForMenu(row.menuId) - row.quantity;
                    const maxForLine = menu
                        ? Math.max(1, menu.servingsLeft - otherLinesQty)
                        : 99;
                    const nextQty = Math.min(maxForLine, row.quantity + delta);
                    return { ...row, quantity: nextQty };
                })
                .filter((row) => row.quantity > 0),
        );
    };

    const removeCartLine = (lineId) => {
        setCart((prev) => prev.filter((row) => row.lineId !== lineId));
    };

    const numericTendered = Number(amountTendered) || 0;
    const changeDue = Math.max(0, numericTendered - grandTotal);

    const handleConfirmCashPayment = async () => {
        if (numericTendered < grandTotal) {
            setPaymentError(
                `Cash received must be at least ₱${grandTotal.toLocaleString()}.`,
            );
            return;
        }
        setPaymentError("");
        try {
            const result = await completeOrderPayment({
                cartItems: cart,
                diningMode,
                paymentMethod: "Cash",
                amountTendered: numericTendered,
            });
            setCompletedOrder(result.order);
            setStep(5);
        } catch (error) {
            setPaymentError(error.message);
        }
    };

    const handleStartOnlinePayment = () => {
        setPaymentError("");
        setOnlinePaymentStatus("Pending");
    };

    const handleConfirmOnlinePayment = async () => {
        setPaymentError("");
        try {
            const result = await completeOrderPayment({
                cartItems: cart,
                diningMode,
                paymentMethod: "Online Payment",
            });
            await confirmOrderPayment(result.transaction.paymentId);
            setOnlinePaymentStatus("Paid");
            setCompletedOrder({
                ...result.order,
                paymentStatus: "Paid",
                status: "Preparing",
            });
            setStep(5);
        } catch (error) {
            setPaymentError(error.message);
        }
    };

    const handleConfirmIncomingPayment = async (order) => {
        const cashReceived =
            order.paymentMethod === "Cash"
                ? Number(incomingCashReceived[order.id])
                : undefined;
        if (
            order.paymentMethod === "Cash" &&
            (!Number.isFinite(cashReceived) || cashReceived < order.total)
        ) {
            setIncomingPaymentError(
                `Enter cash received of at least ₱${order.total.toLocaleString()} for ${order.id}.`,
            );
            return;
        }
        setIncomingPaymentError("");
        try {
            await confirmOrderPayment(order.paymentId, cashReceived);
        } catch (error) {
            setIncomingPaymentError(error.message);
        }
    };

    const handleSendCustomerAlerts = (e) => {
        e.preventDefault();
        if (!completedOrder) return;

        updateOrderNotifications(completedOrder.id, {
            customerName: customerName.trim() || "Walk-in Customer",
            customerPhone: customerPhone.trim(),
            customerEmail:
                sendEmail && customerEmail.trim()
                    ? customerEmail.trim()
                    : "",
        }).then(() => {
            setAlertFeedback(
                sendEmail && customerEmail.trim()
                    ? "Customer details saved. Email delivery is not configured."
                    : "Customer details saved. No email notification requested.",
            );
        }).catch((error) => {
            setAlertFeedback(error.message);
        });

        if (preferences.autoReturnWelcome) {
            window.setTimeout(() => {
                resetForNextCustomer();
            }, 1500);
        }
    };

    const resetForNextCustomer = () => {
        setCart([]);
        setStep(1);
        setDiningMode(preferences.defaultDiningMode || "Dine-In");
        setSelectedCategory("All");
        setSearchQuery("");
        setPaymentMethod("Cash");
        setAmountTendered("");
        setOnlinePaymentStatus("Idle");
        setPaymentError("");
        setCompletedOrder(null);
        setCustomerName("");
        setCustomerPhone("");
        setCustomerEmail("");
        setAlertFeedback("");
    };

    const scrollToIncomingOrders = () => {
        incomingRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    return (
        <div>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h1 className={styles.pageTitle}>CUSTOMER ORDERING</h1>
                    <p className="text-muted small mb-0">
                        Take walk-in orders, accept payments, and manage live
                        kitchen orders.
                    </p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-dark"
                        onClick={scrollToIncomingOrders}
                    >
                        <i className="fa-solid fa-bell me-1"></i>
                        Incoming Orders ({activeOrdersCount})
                    </button>
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-dark"
                        onClick={() => navigate("/employee/inventory")}
                    >
                        <i className="fa-solid fa-boxes-stacked me-1"></i>
                        Check Inventory
                    </button>
                </div>
            </div>

            <div className={`${styles.stepTracker} mb-4`}>
                {ORDER_STEPS.map((s) => (
                    <span
                        key={s.id}
                        className={`${styles.stepPill} ${
                            step === s.id
                                ? styles.stepPillActive
                                : step > s.id
                                  ? styles.stepPillDone
                                  : ""
                        }`}
                    >
                        {s.label}
                    </span>
                ))}
                <span className="ms-auto small fw-semibold align-self-center">
                    Mode: {diningMode}
                </span>
            </div>

            <div className="row g-4">
                <div className="col-12 col-xl-8">
                    {step === 1 && (
                        <div className={styles.welcomeHero}>
                            <span
                                className="badge text-uppercase mb-2"
                                style={{
                                    backgroundColor: "var(--brand-primary)",
                                    color: "var(--brand-dark)",
                                }}
                            >
                                Walk-In Counter POS
                            </span>
                            <h2 className={styles.heroTitle}>
                                FRESH{" "}
                                <span className={styles.heroAccent}>
                                    BURGERS
                                </span>{" "}
                                &amp;{" "}
                                <span className={styles.heroAccent}>
                                    HOTDOGS
                                </span>{" "}
                                READY TO SERVE
                            </h2>
                            <p className="opacity-75 mb-4">
                                Choose Dine-In or Take-Out below, then tap Start
                                Order to open the menu.
                            </p>

                            <div className="row g-3 mb-4">
                                <div className="col-6 col-sm-4">
                                    <button
                                        type="button"
                                        className={`w-100 ${styles.diningChoice} ${
                                            diningMode === "Dine-In"
                                                ? styles.diningChoiceActive
                                                : ""
                                        }`}
                                        onClick={() => setDiningMode("Dine-In")}
                                    >
                                        <i className="fa-solid fa-utensils me-2"></i>
                                        Dine-In
                                    </button>
                                </div>
                                <div className="col-6 col-sm-4">
                                    <button
                                        type="button"
                                        className={`w-100 ${styles.diningChoice} ${
                                            diningMode === "Take-Out"
                                                ? styles.diningChoiceActive
                                                : ""
                                        }`}
                                        onClick={() =>
                                            setDiningMode("Take-Out")
                                        }
                                    >
                                        <i className="fa-solid fa-bag-shopping me-2"></i>
                                        Take-Out
                                    </button>
                                </div>
                            </div>

                            <div className="d-flex flex-wrap gap-2 mb-4">
                                <button
                                    type="button"
                                    className={`${styles.btnPrimary} fs-5 px-4`}
                                    onClick={() => setStep(2)}
                                >
                                    <i className="fa-solid fa-play me-2"></i>
                                    Start Order
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline-light"
                                    onClick={scrollToIncomingOrders}
                                >
                                    View Incoming Orders
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline-light"
                                    onClick={() =>
                                        navigate("/employee/inventory")
                                    }
                                >
                                    Open Inventory
                                </button>
                            </div>

                            <div className="border-top border-secondary pt-3">
                                <div className="small text-uppercase fw-bold opacity-75 mb-2">
                                    Today&apos;s Featured Favorites
                                </div>
                                <div className="row g-2">
                                    {featuredItems.map((item) => (
                                        <div
                                            key={item.id}
                                            className="col-12 col-sm-6"
                                        >
                                            <div
                                                className="p-2 px-3 rounded-3 d-flex justify-content-between align-items-center"
                                                style={{
                                                    backgroundColor:
                                                        "rgba(255,255,255,0.08)",
                                                }}
                                            >
                                                <div>
                                                    <div className="fw-semibold small">
                                                        {item.name}
                                                    </div>
                                                    <small className="opacity-75">
                                                        {item.available
                                                            ? "Ready to order"
                                                            : "Out of stock"}
                                                    </small>
                                                </div>
                                                <span
                                                    className="fw-bold"
                                                    style={{
                                                        color: "var(--brand-primary)",
                                                    }}
                                                >
                                                    ₱{item.price}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className={styles.panelCard}>
                            <div
                                className={`${styles.cartSummaryPill} mb-3 flex-wrap`}
                            >
                                <div>
                                    <span className="small opacity-75 me-2">
                                        Current Cart:
                                    </span>
                                    <strong>
                                        {cartItemCount}{" "}
                                        {cartItemCount === 1 ? "item" : "items"}
                                    </strong>{" "}
                                    &bull;{" "}
                                    <strong
                                        style={{
                                            color: "var(--brand-primary)",
                                        }}
                                    >
                                        ₱{cartSubtotal.toLocaleString()}
                                    </strong>
                                </div>
                                <div className="d-flex gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-light"
                                        onClick={() => setStep(1)}
                                    >
                                        Welcome Screen
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-sm fw-bold"
                                        style={{
                                            backgroundColor:
                                                "var(--brand-primary)",
                                            color: "var(--brand-dark)",
                                        }}
                                        disabled={cart.length === 0}
                                        onClick={() => setStep(3)}
                                    >
                                        View Cart ({cartItemCount})
                                    </button>
                                </div>
                            </div>

                            <div className="row g-2 mb-3">
                                <div className="col-12 col-md-5">
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="Search burgers, hotdogs, combos..."
                                        value={searchQuery}
                                        onChange={(e) =>
                                            setSearchQuery(e.target.value)
                                        }
                                    />
                                </div>
                                <div className="col-12 col-md-7 d-flex gap-2 overflow-auto pb-1">
                                    {MENU_CATEGORIES.map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            className={`${styles.categoryBtn} ${
                                                selectedCategory === cat
                                                    ? styles.categoryBtnActive
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                setSelectedCategory(cat)
                                            }
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="row g-3">
                                {filteredMenu.map((item) => {
                                    const inCartQty = getCartQtyForMenu(
                                        item.id,
                                    );
                                    const remainingToAdd = Math.max(
                                        0,
                                        item.servingsLeft - inCartQty,
                                    );
                                    return (
                                        <div
                                            key={item.id}
                                            className="col-12 col-md-6"
                                        >
                                            <div className={styles.menuCard}>
                                                <div>
                                                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                                                        <div className="d-flex align-items-center gap-2">
                                                            <div
                                                                className={
                                                                    styles.menuIconBox
                                                                }
                                                            >
                                                                <i
                                                                    className={`fa-solid ${item.icon}`}
                                                                ></i>
                                                            </div>
                                                            <div>
                                                                <h3 className="h6 fw-bold mb-0">
                                                                    {item.name}
                                                                </h3>
                                                                <small className="text-muted">
                                                                    {
                                                                        item.category
                                                                    }
                                                                </small>
                                                            </div>
                                                        </div>
                                                        <span
                                                            className={
                                                                item.available
                                                                    ? styles.badgeAvailable
                                                                    : styles.badgeOut
                                                            }
                                                        >
                                                            {item.available
                                                                ? `Available (${item.servingsLeft})`
                                                                : "Out of Stock"}
                                                        </span>
                                                    </div>

                                                    <p className="small text-muted mb-2">
                                                        {item.description}
                                                    </p>

                                                    {!item.available &&
                                                        item.missingIngredients
                                                            .length > 0 && (
                                                            <div
                                                                className="small mb-2 fw-semibold"
                                                                style={{
                                                                    color: "var(--brand-danger)",
                                                                }}
                                                            >
                                                                Missing stock:{" "}
                                                                {item.missingIngredients.join(
                                                                    ", ",
                                                                )}
                                                            </div>
                                                        )}
                                                </div>

                                                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                                                    <span className="fw-bold fs-5">
                                                        ₱{item.price}
                                                    </span>
                                                    <div className="d-flex gap-2">
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-outline-dark"
                                                            disabled={
                                                                !item.available ||
                                                                remainingToAdd <=
                                                                    0
                                                            }
                                                            onClick={() =>
                                                                openCustomizeModal(
                                                                    item,
                                                                )
                                                            }
                                                        >
                                                            Customize
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm fw-bold"
                                                            style={{
                                                                backgroundColor:
                                                                    item.available &&
                                                                    remainingToAdd >
                                                                        0
                                                                        ? "var(--brand-primary)"
                                                                        : "var(--brand-disabled)",
                                                                color:
                                                                    item.available &&
                                                                    remainingToAdd >
                                                                        0
                                                                        ? "var(--brand-dark)"
                                                                        : "#ffffff",
                                                            }}
                                                            disabled={
                                                                !item.available ||
                                                                remainingToAdd <=
                                                                    0
                                                            }
                                                            onClick={() =>
                                                                quickAddToCart(
                                                                    item,
                                                                )
                                                            }
                                                        >
                                                            + Add
                                                            {inCartQty > 0
                                                                ? ` (${inCartQty})`
                                                                : ""}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className={styles.panelCard}>
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h2 className="h4 fw-bold mb-0">
                                    Order Cart ({diningMode})
                                </h2>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={() => setStep(2)}
                                >
                                    <i className="fa-solid fa-arrow-left me-1"></i>
                                    Back to Menu
                                </button>
                            </div>

                            {cart.length === 0 ? (
                                <div className="text-center py-5">
                                    <p className="text-muted mb-3">
                                        Your order cart is empty.
                                    </p>
                                    <button
                                        type="button"
                                        className={styles.btnPrimary}
                                        onClick={() => setStep(2)}
                                    >
                                        Choose Menu Items
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <div className="d-flex flex-column gap-2 mb-4">
                                        {cart.map((row) => (
                                            <div
                                                key={row.lineId}
                                                className="p-3 rounded-3 bg-white border d-flex flex-wrap justify-content-between align-items-center gap-3"
                                            >
                                                <div>
                                                    <div className="fw-bold">
                                                        {row.name}
                                                    </div>
                                                    {row.notes && (
                                                        <small className="text-muted d-block">
                                                            Notes: {row.notes}
                                                        </small>
                                                    )}
                                                    <small className="text-muted">
                                                        ₱{row.unitPrice} each
                                                    </small>
                                                </div>

                                                <div className="d-flex align-items-center gap-2">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-dark"
                                                        onClick={() =>
                                                            updateCartLineQty(
                                                                row.lineId,
                                                                -1,
                                                            )
                                                        }
                                                    >
                                                        -
                                                    </button>
                                                    <span className="fw-bold px-2">
                                                        {row.quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-dark"
                                                        onClick={() =>
                                                            updateCartLineQty(
                                                                row.lineId,
                                                                1,
                                                            )
                                                        }
                                                    >
                                                        +
                                                    </button>
                                                    <span className="fw-bold ms-3 me-2">
                                                        ₱
                                                        {(
                                                            row.unitPrice *
                                                            row.quantity
                                                        ).toLocaleString()}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-danger"
                                                        onClick={() =>
                                                            removeCartLine(
                                                                row.lineId,
                                                            )
                                                        }
                                                        aria-label="Remove item"
                                                    >
                                                        <i className="fa-solid fa-trash"></i>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="p-3 rounded-3 bg-white border mb-3">
                                        <div className="d-flex justify-content-between mb-1">
                                            <span>Subtotal</span>
                                            <span>
                                                ₱{cartSubtotal.toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="d-flex justify-content-between mb-2 text-muted small">
                                            <span>Extra Fees</span>
                                            <span>₱0</span>
                                        </div>
                                        <div className="d-flex justify-content-between fw-bold fs-5 border-top pt-2">
                                            <span>Grand Total</span>
                                            <span>
                                                ₱{grandTotal.toLocaleString()}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="d-flex flex-wrap justify-content-between gap-2">
                                        <button
                                            type="button"
                                            className="btn btn-outline-dark"
                                            onClick={() => setStep(2)}
                                        >
                                            Back to Menu
                                        </button>
                                        <button
                                            type="button"
                                            className={styles.btnPrimary}
                                            onClick={() => {
                                                setAmountTendered(
                                                    String(grandTotal),
                                                );
                                                setStep(4);
                                            }}
                                        >
                                            Proceed to Payment{" "}
                                            <i className="fa-solid fa-arrow-right ms-1"></i>
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {step === 4 && (
                        <div className={styles.panelCard}>
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                <div>
                                    <span className="small text-muted">
                                        Order Ref: ORD-{1043 + orders.length}{" "}
                                        &bull; {diningMode}
                                    </span>
                                    <h2 className="h3 fw-bold mb-0">
                                        Total Due: ₱
                                        {grandTotal.toLocaleString()}
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={() => setStep(3)}
                                >
                                    Back to Cart
                                </button>
                            </div>

                            <div className="row g-3 mb-4">
                                <div className="col-12 col-sm-6">
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        className={`${styles.paymentMethodCard} ${
                                            paymentMethod === "Cash"
                                                ? styles.paymentMethodActive
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setPaymentMethod("Cash");
                                            setPaymentError("");
                                        }}
                                        onKeyDown={(e) =>
                                            e.key === "Enter" &&
                                            setPaymentMethod("Cash")
                                        }
                                    >
                                        <div className="fw-bold mb-1">
                                            <i className="fa-solid fa-money-bill-wave me-2 text-success"></i>
                                            Cash Payment
                                        </div>
                                        <small className="text-muted">
                                            Enter cash received and compute
                                            customer change.
                                        </small>
                                    </div>
                                </div>

                                <div className="col-12 col-sm-6">
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        className={`${styles.paymentMethodCard} ${
                                            paymentMethod === "Online Payment"
                                                ? styles.paymentMethodActive
                                                : ""
                                        }`}
                                        onClick={() => {
                                            setPaymentMethod("Online Payment");
                                            setPaymentError("");
                                        }}
                                        onKeyDown={(e) =>
                                            e.key === "Enter" &&
                                            setPaymentMethod("Online Payment")
                                        }
                                    >
                                        <div className="fw-bold mb-1">
                                            <i className="fa-solid fa-qrcode me-2 text-primary"></i>
                                            Online Payment
                                        </div>
                                        <small className="text-muted">
                                            Accept GCash, Maya, QRPh, or
                                            Debit/Credit Card.
                                        </small>
                                    </div>
                                </div>
                            </div>

                            {paymentError && (
                                <div
                                    className="alert py-2 px-3 small mb-3"
                                    style={{
                                        backgroundColor: "#fbe4e1",
                                        borderColor: "var(--brand-danger)",
                                        color: "#7a1f14",
                                    }}
                                >
                                    {paymentError}
                                </div>
                            )}

                            {paymentMethod === "Cash" ? (
                                <div className="p-3 rounded-3 bg-white border">
                                    <label className="form-label fw-bold">
                                        Cash Received (₱)
                                    </label>
                                    <input
                                        type="number"
                                        className="form-control form-control-lg mb-2"
                                        value={amountTendered}
                                        min="0"
                                        step="0.01"
                                        onChange={(e) =>
                                            setAmountTendered(e.target.value)
                                        }
                                        {...numericInputProps()}
                                    />

                                    <div className="d-flex flex-wrap gap-2 mb-3">
                                        {[grandTotal, 200, 500, 1000].map(
                                            (amt, idx) => (
                                                <button
                                                    key={`${amt}-${idx}`}
                                                    type="button"
                                                    className="btn btn-sm btn-outline-dark"
                                                    onClick={() =>
                                                        setAmountTendered(
                                                            String(amt),
                                                        )
                                                    }
                                                >
                                                    {idx === 0
                                                        ? `Exact (₱${amt})`
                                                        : `₱${amt}`}
                                                </button>
                                            ),
                                        )}
                                    </div>

                                    <div
                                        className="p-3 rounded-3 mb-3 d-flex justify-content-between align-items-center"
                                        style={{
                                            backgroundColor: "var(--brand-bg)",
                                        }}
                                    >
                                        <span className="fw-semibold">
                                            Change Due:
                                        </span>
                                        <span className="fs-4 fw-bold text-success">
                                            ₱{changeDue.toLocaleString()}
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        className={`${styles.btnPrimary} w-100`}
                                        onClick={handleConfirmCashPayment}
                                    >
                                        <i className="fa-solid fa-circle-check me-2"></i>
                                        Confirm Cash Payment
                                    </button>
                                </div>
                            ) : (
                                <div className="p-3 rounded-3 bg-white border">
                                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                        <div>
                                            <div className="fw-bold">
                                                Online Payment
                                            </div>
                                            <small className="text-muted">
                                                Supports GCash, Maya, QRPh, Visa
                                                &amp; Mastercard
                                            </small>
                                        </div>
                                        <span className="badge bg-dark">
                                            Status:{" "}
                                            {getPaymentStatusLabel(onlinePaymentStatus)}
                                        </span>
                                    </div>

                                    {onlinePaymentStatus === "Idle" && (
                                        <button
                                            type="button"
                                            className={`${styles.btnPrimary} w-100`}
                                            onClick={handleStartOnlinePayment}
                                        >
                                            <i className="fa-solid fa-credit-card me-2"></i>
                                            Continue to Online Payment (₱
                                            {grandTotal.toLocaleString()})
                                        </button>
                                    )}

                                    {onlinePaymentStatus === "Pending" && (
                                        <div className="text-center p-3 border rounded-3">
                                            <div className="mb-2 fw-semibold">
                                                Waiting for customer online
                                                payment...
                                            </div>
                                            <p className="small text-muted mb-3">
                                                Once the customer completes
                                                payment on their phone, confirm
                                                below.
                                            </p>
                                            <div className="d-flex flex-wrap justify-content-center gap-2">
                                                <button
                                                    type="button"
                                                    className="btn btn-success fw-bold"
                                                    onClick={
                                                        handleConfirmOnlinePayment
                                                    }
                                                >
                                                    <i className="fa-solid fa-check me-1"></i>
                                                    Confirm Payment Received
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-danger"
                                                    onClick={() =>
                                                        setOnlinePaymentStatus(
                                                            "Failed",
                                                        )
                                                    }
                                                >
                                                    Mark as Not Paid
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {onlinePaymentStatus === "Failed" && (
                                        <div className="alert alert-danger mb-0 d-flex justify-content-between align-items-center">
                                            <span>
                                                Online payment was not
                                                completed.
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-danger"
                                                onClick={handleStartOnlinePayment}
                                            >
                                                Retry Online Payment
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {step === 5 && completedOrder && (
                        <div className={styles.panelCard}>
                            <div
                                className="p-3 rounded-3 mb-4 text-white"
                                style={{
                                    backgroundColor: "var(--brand-success)",
                                }}
                            >
                                <div className="d-flex align-items-center gap-2 mb-1">
                                    <i className="fa-solid fa-circle-check fs-4"></i>
                                    <h2 className="h4 fw-bold mb-0">
                                        Thank You! Order #{completedOrder.id}{" "}
                                        Confirmed
                                    </h2>
                                </div>
                                <p className="small mb-0 opacity-90">
                                    Paid ₱
                                    {completedOrder.total.toLocaleString()} via{" "}
                                    {getPaymentMethodLabel(
                                        completedOrder.paymentMethod,
                                    )}
                                    . Ingredients
                                    were automatically deducted from stock.
                                </p>
                            </div>

                            <form
                                onSubmit={handleSendCustomerAlerts}
                                className="mb-4"
                            >
                                <h3 className="h6 fw-bold mb-1">
                                    Send Receipt &amp; Order Updates (Optional)
                                </h3>
                                <p className="small text-muted mb-3">
                                    Enter customer contact details to send a
                                    text message or email receipt.
                                </p>

                                <div className="mb-3">
                                    <label className="form-label small fw-semibold">
                                        Customer Name (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder="e.g. Juan Dela Cruz"
                                        value={customerName}
                                        onChange={(e) =>
                                            setCustomerName(e.target.value)
                                        }
                                    />
                                </div>

                                <div className="row g-3 mb-3">
                                    <div className="col-12 col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Mobile Number (optional)
                                        </label>
                                        <input
                                            type="tel"
                                            className="form-control mb-1"
                                            placeholder="e.g. 09171234567"
                                            value={customerPhone}
                                            onChange={(e) =>
                                                setCustomerPhone(e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="col-12 col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Email Address (optional)
                                        </label>
                                        <input
                                            type="email"
                                            className="form-control mb-1"
                                            placeholder="e.g. customer@email.com"
                                            value={customerEmail}
                                            onChange={(e) =>
                                                setCustomerEmail(e.target.value)
                                            }
                                        />
                                        <div className="form-check">
                                            <input
                                                id="optEmail"
                                                type="checkbox"
                                                className="form-check-input"
                                                checked={sendEmail}
                                                onChange={(e) =>
                                                    setSendEmail(
                                                        e.target.checked,
                                                    )
                                                }
                                            />
                                            <label
                                                htmlFor="optEmail"
                                                className="form-check-label small"
                                            >
                                                Request an email when the order is ready
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                {alertFeedback && (
                                    <div
                                        className="alert py-2 px-3 small mb-3"
                                        style={{
                                            backgroundColor: "#e4eff5",
                                            borderColor: "var(--brand-info)",
                                        }}
                                    >
                                        <i className="fa-solid fa-paper-plane me-2"></i>
                                        {alertFeedback}
                                    </div>
                                )}

                                <div className="d-flex flex-wrap gap-2">
                                    <button
                                        type="submit"
                                        className="btn btn-dark"
                                    >
                                        <i className="fa-solid fa-paper-plane me-2"></i>
                                        Save Customer Details
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.btnPrimary}
                                        onClick={resetForNextCustomer}
                                    >
                                        <i className="fa-solid fa-rotate-left me-2"></i>
                                        Back to Welcome Screen
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </div>

                <div className="col-12 col-xl-4" ref={incomingRef}>
                    <div className={styles.panelCard}>
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    <i className="fa-solid fa-bell text-warning me-2"></i>
                                    Incoming Orders
                                </h2>
                                <small className="text-muted">
                                    Live orders waiting for preparation
                                </small>
                            </div>

                            <div className="d-flex align-items-center gap-2">
                                <button
                                    type="button"
                                    className={`btn btn-sm ${
                                        preferences.soundAlerts
                                            ? "btn-dark"
                                            : "btn-outline-secondary"
                                    }`}
                                    title="Toggle sound alert"
                                    onClick={() =>
                                        updatePreferences({
                                            soundAlerts:
                                                !preferences.soundAlerts,
                                        })
                                    }
                                >
                                    <i
                                        className={`fa-solid ${
                                            preferences.soundAlerts
                                                ? "fa-volume-high"
                                                : "fa-volume-xmark"
                                        }`}
                                    ></i>
                                </button>
                            </div>
                        </div>

                        <div className="d-flex flex-wrap gap-1 mb-3">
                            {["All", "Preparing", "Ready", "Completed"].map(
                                (tab) => (
                                    <button
                                        key={tab}
                                        type="button"
                                        className={`btn btn-sm ${
                                            orderStatusFilter === tab
                                                ? "btn-dark"
                                                : "btn-outline-secondary"
                                        }`}
                                        onClick={() =>
                                            setOrderStatusFilter(tab)
                                        }
                                    >
                                        {tab}
                                    </button>
                                ),
                            )}
                        </div>

                        <div className="d-flex flex-column gap-3">
                            {filteredIncomingOrders.map((ord) => (
                                <div key={ord.id} className={styles.orderCard}>
                                    <div className="d-flex justify-content-between align-items-center mb-1">
                                        <strong>{ord.id}</strong>
                                        <span
                                            className={`badge ${
                                                ord.status === "Preparing"
                                                    ? "bg-warning text-dark"
                                                    : ord.status === "Ready"
                                                      ? "bg-success"
                                                      : "bg-secondary"
                                            }`}
                                        >
                                            {ord.status}
                                        </span>
                                    </div>

                                    <div className="small text-muted mb-2">
                                        {ord.timeReceived} &bull;{" "}
                                        {ord.diningMode} &bull;{" "}
                                        {getPaymentMethodLabel(
                                            ord.paymentMethod,
                                        )}{" "}
                                        (
                                        {getPaymentStatusLabel(
                                            ord.paymentStatus,
                                        )}
                                        )
                                    </div>

                                    <ul className="list-unstyled small mb-2 border-top pt-2">
                                        {ord.items.map((it, idx) => (
                                            <li key={idx} className="mb-1">
                                                <strong>{it.qty}x</strong>{" "}
                                                {it.name}
                                                {it.notes && (
                                                    <span className="text-muted">
                                                        {" "}
                                                        ({it.notes})
                                                    </span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>

                                    {ord.paymentStatus === "Pending Payment" && (
                                        <div className="border-top pt-2 mb-2">
                                            {ord.paymentMethod === "Cash" && (
                                                <label className="form-label small fw-semibold">
                                                    Cash received (₱)
                                                    <input
                                                        type="number"
                                                        min={ord.total}
                                                        step="0.01"
                                                        className="form-control form-control-sm mt-1"
                                                        value={
                                                            incomingCashReceived[
                                                                ord.id
                                                            ] || ""
                                                        }
                                                        onChange={(event) =>
                                                            setIncomingCashReceived(
                                                                (current) => ({
                                                                    ...current,
                                                                    [ord.id]:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                        {...numericInputProps()}
                                                    />
                                                </label>
                                            )}
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-success w-100"
                                                disabled={!ord.paymentId}
                                                onClick={() =>
                                                    handleConfirmIncomingPayment(
                                                        ord,
                                                    )
                                                }
                                            >
                                                Confirm Payment Received
                                            </button>
                                        </div>
                                    )}

                                    <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                                        <span className="fw-bold">
                                            ₱{ord.total}
                                        </span>
                                        {ord.status === "Preparing" && (
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-success"
                                                onClick={() =>
                                                    advanceOrderStatus(
                                                        ord.id,
                                                        "Ready",
                                                    )
                                                }
                                            >
                                                Mark Ready
                                            </button>
                                        )}
                                        {ord.status === "Ready" && (
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-dark"
                                                onClick={() =>
                                                    advanceOrderStatus(
                                                        ord.id,
                                                        "Completed",
                                                    )
                                                }
                                            >
                                                Complete Order
                                            </button>
                                        )}
                                        {ord.status === "Completed" && (
                                            <span className="small text-muted">
                                                Served
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {incomingPaymentError && (
                                <div className="alert alert-danger py-2 small">
                                    {incomingPaymentError}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {customizingItem && (
                <div className={styles.modalBackdrop}>
                    <div className={styles.modalDialogBox}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <h3 className="h5 fw-bold mb-0">
                                {customizingItem.name}
                            </h3>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setCustomizingItem(null)}
                            ></button>
                        </div>
                        <p className="small text-muted mb-3">
                            {customizingItem.description}
                        </p>

                        <div className="mb-3">
                            <label className="form-label small fw-bold">
                                Quantity
                            </label>
                            <div className="d-flex align-items-center gap-2">
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={() =>
                                        setCustomQty((q) => Math.max(1, q - 1))
                                    }
                                >
                                    -
                                </button>
                                <span className="fw-bold px-2">
                                    {customQty}
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={() =>
                                        setCustomQty((q) =>
                                            Math.min(
                                                Math.max(
                                                    1,
                                                    customizingItem.servingsLeft -
                                                        getCartQtyForMenu(
                                                            customizingItem.id,
                                                        ),
                                                ),
                                                q + 1,
                                            ),
                                        )
                                    }
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="form-label small fw-bold">
                                Add-Ons &amp; Preferences
                            </label>
                            <div className="d-flex flex-column gap-2">
                                {ADD_ON_OPTIONS.map((opt) => (
                                    <label
                                        key={opt.id}
                                        className="d-flex justify-content-between align-items-center p-2 border rounded bg-white small"
                                        style={{ cursor: "pointer" }}
                                    >
                                        <span>
                                            <input
                                                type="checkbox"
                                                className="form-check-input me-2"
                                                checked={selectedAddOns.includes(
                                                    opt.id,
                                                )}
                                                onChange={() =>
                                                    toggleAddOn(opt.id)
                                                }
                                            />
                                            {opt.label}
                                        </span>
                                        <span className="fw-semibold">
                                            {opt.price > 0
                                                ? `+₱${opt.price}`
                                                : "Free"}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="form-label small fw-bold">
                                Special Note
                            </label>
                            <input
                                type="text"
                                className="form-control"
                                placeholder="e.g. Cut hotdog in half"
                                value={customNote}
                                onChange={(e) => setCustomNote(e.target.value)}
                            />
                        </div>

                        <button
                            type="button"
                            className={`${styles.btnPrimary} w-100`}
                            onClick={confirmCustomizeAdd}
                        >
                            Confirm Add to Cart — ₱
                            {(customUnitPrice * customQty).toLocaleString()}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
