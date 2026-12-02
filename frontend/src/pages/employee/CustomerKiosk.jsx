import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { useEmployeeData } from "../../context/EmployeeDataContext";
import { MENU_CATEGORIES } from "../../lib/mockStoreData";
import { getPaymentMethodLabel } from "../../lib/paymentLabels";
import styles from "./CustomerKiosk.module.css";

const FLOW_STEPS = ["Menu", "Cart", "Dining", "Payment", "Done"];
export default function CustomerKiosk() {
    const {
        menuWithAvailability,
        completeOrderPayment,
        getKioskPaymentStatus,
    } = useEmployeeData();
    const [step, setStep] = useState("start");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [cart, setCart] = useState([]);
    const [diningMode, setDiningMode] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("");
    const [checkoutQr, setCheckoutQr] = useState("");
    const [paymentCheckError, setPaymentCheckError] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [completedOrder, setCompletedOrder] = useState(null);
    const [submissionError, setSubmissionError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const cartItemCount = useMemo(
        () => cart.reduce((total, item) => total + item.quantity, 0),
        [cart],
    );
    const cartTotal = useMemo(
        () =>
            cart.reduce(
                (total, item) => total + item.unitPrice * item.quantity,
                0,
            ),
        [cart],
    );
    const filteredMenu = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return menuWithAvailability.filter((item) => {
            const matchesCategory =
                selectedCategory === "All" ||
                item.category === selectedCategory;
            const matchesSearch =
                item.name.toLowerCase().includes(query) ||
                item.description.toLowerCase().includes(query);
            return matchesCategory && matchesSearch;
        });
    }, [menuWithAvailability, selectedCategory, searchQuery]);
    useEffect(() => {
        const qrPayload =
            completedOrder?.qrCodePayload || completedOrder?.checkoutUrl;
        if (!qrPayload || step !== "online-payment") {
            return undefined;
        }
        let active = true;
        QRCode.toDataURL(qrPayload, {
            width: 420,
            margin: 1,
            color: { dark: "#202020", light: "#ffffff" },
        })
            .then((url) => {
                if (active) setCheckoutQr(url);
            })
            .catch((error) => {
                if (active) setPaymentCheckError(error.message);
            });
        return () => {
            active = false;
        };
    }, [
        completedOrder?.checkoutUrl,
        completedOrder?.qrCodePayload,
        step,
    ]);

    useEffect(() => {
        if (step !== "online-payment" || !completedOrder?.recordId) {
            return undefined;
        }
        let active = true;
        const checkPayment = async () => {
            try {
                const status = await getKioskPaymentStatus(
                    completedOrder.recordId,
                );
                if (!active) return;
                setPaymentCheckError("");
                if (status.paymentStatus === "paid") {
                    setCompletedOrder((current) => ({
                        ...current,
                        paymentStatus: "Paid",
                        status: "Preparing",
                    }));
                    setStep("done");
                }
            } catch (error) {
                if (active) setPaymentCheckError(error.message);
            }
        };
        checkPayment();
        const timer = window.setInterval(checkPayment, 2500);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [completedOrder?.recordId, getKioskPaymentStatus, step]);

    const addToCart = (item) => {
        if (!item.available) return;
        setCart((currentCart) => {
            const existing = currentCart.find(
                (row) => row.menuId === item.id && !row.notes,
            );
            const currentQuantity = currentCart
                .filter((row) => row.menuId === item.id)
                .reduce((sum, row) => sum + row.quantity, 0);
            if (currentQuantity >= item.servingsLeft) return currentCart;
            if (existing) {
                return currentCart.map((row) =>
                    row.lineId === existing.lineId
                        ? { ...row, quantity: row.quantity + 1 }
                        : row,
                );
            }
            return [
                ...currentCart,
                {
                    lineId: `${item.id}-${Date.now()}`,
                    menuId: item.id,
                    name: item.name,
                    unitPrice: item.price,
                    quantity: 1,
                    notes: "",
                },
            ];
        });
    };

    const updateQuantity = (lineId, delta) => {
        setCart((currentCart) => {
            const selectedLine = currentCart.find(
                (row) => row.lineId === lineId,
            );
            if (!selectedLine) return currentCart;
            if (delta > 0) {
                const menuItem = menuWithAvailability.find(
                    (item) => item.id === selectedLine.menuId,
                );
                const currentQuantity = currentCart
                    .filter((row) => row.menuId === selectedLine.menuId)
                    .reduce((sum, row) => sum + row.quantity, 0);
                if (
                    !menuItem ||
                    currentQuantity + delta > menuItem.servingsLeft
                ) {
                    return currentCart;
                }
            }
            return currentCart
                .map((row) =>
                    row.lineId === lineId
                        ? { ...row, quantity: row.quantity + delta }
                        : row,
                )
                .filter((row) => row.quantity > 0);
        });
    };

    const continueToPayment = () => {
        setPaymentMethod("");
        setStep("payment");
    };

    const placeOrder = async (event) => {
        event.preventDefault();
        if (!cart.length || !diningMode || !paymentMethod || submitting) return;
        setSubmissionError("");
        setSubmitting(true);
        try {
            const result = await completeOrderPayment({
                cartItems: cart,
                diningMode,
                paymentMethod,
                customerEmail: customerEmail.trim(),
                source: "customer_kiosk",
            });
            setCompletedOrder(result.order);
            setStep(
                paymentMethod === "Online Payment"
                    ? "online-payment"
                    : "done",
            );
        } catch (error) {
            setSubmissionError(error.message);
        } finally {
            setSubmitting(false);
        }
    };

    const startNewOrder = () => {
        setCart([]);
        setSelectedCategory("All");
        setSearchQuery("");
        setDiningMode("");
        setPaymentMethod("");
        setCheckoutQr("");
        setPaymentCheckError("");
        setCustomerEmail("");
        setCompletedOrder(null);
        setStep("start");
    };

    const flowStepIndex = FLOW_STEPS.indexOf(
        step === "dining"
            ? "Dining"
            : step === "online-payment"
              ? "Payment"
              : step.charAt(0).toUpperCase() + step.slice(1),
    );

    return (
        <main className={styles.kioskShell}>
            <header className={styles.kioskHeader}>
                <div className={styles.brand}>
                    <span className={styles.brandMark}>
                        <i className="fa-solid fa-burger"></i>
                    </span>
                    <div>
                        <div className={styles.brandName}>
                            THE<span>BURGER</span>HOTDOG
                        </div>
                        <small>Self-Service Ordering</small>
                    </div>
                </div>
                {step !== "start" && step !== "done" && (
                    <div className={styles.headerCart}>
                        <i className="fa-solid fa-bag-shopping"></i>
                        <span>{cartItemCount} items</span>
                        <strong>₱{cartTotal.toLocaleString()}</strong>
                    </div>
                )}
            </header>

            {step !== "start" && step !== "done" && (
                <nav className={styles.stepTracker} aria-label="Order progress">
                    {FLOW_STEPS.map((label, index) => (
                        <span
                            key={label}
                            className={`${styles.step} ${
                                index <= flowStepIndex ? styles.stepActive : ""
                            }`}
                        >
                            <span>{index + 1}</span>
                            {label === "Dining" ? "Dine In / Take Out" : label}
                        </span>
                    ))}
                </nav>
            )}

            {step === "start" && (
                <section className={styles.welcomePanel}>
                    <span className={styles.welcomeIcon}>
                        <i className="fa-solid fa-burger"></i>
                    </span>
                    <p className={styles.eyebrow}>Fresh from our kitchen</p>
                    <h1>
                        GOOD FOOD.
                        <br />
                        <span>YOUR WAY.</span>
                    </h1>
                    <p className={styles.welcomeCopy}>
                        Build your order, choose how you&apos;ll enjoy it, and
                        check out right here.
                    </p>
                    <button
                        type="button"
                        className={styles.primaryButton}
                        onClick={() => setStep("menu")}
                    >
                        Start Ordering
                        <i className="fa-solid fa-arrow-right"></i>
                    </button>
                </section>
            )}

            {step === "menu" && (
                <section className={styles.contentPanel}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <p className={styles.eyebrow}>Made for you</p>
                            <h1>Choose your favorites</h1>
                        </div>
                        <button
                            type="button"
                            className={styles.primaryButton}
                            disabled={cart.length === 0}
                            onClick={() => setStep("cart")}
                        >
                            View Cart ({cartItemCount})
                            <i className="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>

                    <div className={styles.menuTools}>
                        <input
                            type="search"
                            aria-label="Search menu"
                            placeholder="Search the menu..."
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                        />
                        <div className={styles.categoryList}>
                            {MENU_CATEGORIES.map((category) => (
                                <button
                                    key={category}
                                    type="button"
                                    className={
                                        selectedCategory === category
                                            ? styles.categoryActive
                                            : ""
                                    }
                                    onClick={() =>
                                        setSelectedCategory(category)
                                    }
                                >
                                    {category}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className={styles.menuGrid}>
                        {filteredMenu.map((item) => (
                            <article className={styles.menuCard} key={item.id}>
                                <div className={styles.menuIcon}>
                                    <i className={`fa-solid ${item.icon}`}></i>
                                </div>
                                <div className={styles.menuInfo}>
                                    <span className={styles.menuCategory}>
                                        {item.category}
                                    </span>
                                    <h2>{item.name}</h2>
                                    <p>{item.description}</p>
                                </div>
                                <div className={styles.menuFooter}>
                                    <strong>₱{item.price}</strong>
                                    <button
                                        type="button"
                                        className={styles.addButton}
                                        disabled={
                                            !item.available ||
                                            cart
                                                .filter(
                                                    (row) =>
                                                        row.menuId === item.id,
                                                )
                                                .reduce(
                                                    (sum, row) =>
                                                        sum + row.quantity,
                                                    0,
                                                ) >= item.servingsLeft
                                        }
                                        onClick={() => addToCart(item)}
                                    >
                                        {item.available
                                            ? "Add to Order"
                                            : "Sold Out"}
                                    </button>
                                </div>
                            </article>
                        ))}
                        {filteredMenu.length === 0 && (
                            <p className={styles.emptyState}>
                                No menu items match your search.
                            </p>
                        )}
                    </div>
                </section>
            )}

            {step === "cart" && (
                <section className={`${styles.contentPanel} ${styles.narrowPanel}`}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <p className={styles.eyebrow}>Review your order</p>
                            <h1>Your Cart</h1>
                        </div>
                    </div>
                    {cart.length ? (
                        <>
                            <div className={styles.cartList}>
                                {cart.map((item) => (
                                    <article
                                        className={styles.cartRow}
                                        key={item.lineId}
                                    >
                                        <div>
                                            <strong>{item.name}</strong>
                                            <small>
                                                ₱{item.unitPrice} each
                                            </small>
                                        </div>
                                        <div className={styles.quantityControl}>
                                            <button
                                                type="button"
                                                aria-label={`Remove one ${item.name}`}
                                                onClick={() =>
                                                    updateQuantity(
                                                        item.lineId,
                                                        -1,
                                                    )
                                                }
                                            >
                                                −
                                            </button>
                                            <strong>{item.quantity}</strong>
                                            <button
                                                type="button"
                                                aria-label={`Add one ${item.name}`}
                                                onClick={() =>
                                                    updateQuantity(
                                                        item.lineId,
                                                        1,
                                                    )
                                                }
                                            >
                                                +
                                            </button>
                                        </div>
                                        <strong>
                                            ₱
                                            {(
                                                item.unitPrice * item.quantity
                                            ).toLocaleString()}
                                        </strong>
                                    </article>
                                ))}
                            </div>
                            <div className={styles.totalRow}>
                                <span>Order Total</span>
                                <strong>₱{cartTotal.toLocaleString()}</strong>
                            </div>
                        </>
                    ) : (
                        <div className={styles.emptyState}>
                            Your cart is empty. Add a menu item to continue.
                        </div>
                    )}
                    <div className={styles.buttonRow}>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setStep("menu")}
                        >
                            <i className="fa-solid fa-arrow-left"></i>
                            Back to Menu
                        </button>
                        <button
                            type="button"
                            className={styles.primaryButton}
                            disabled={cart.length === 0}
                            onClick={() => setStep("dining")}
                        >
                            Choose Dining Option
                            <i className="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                </section>
            )}

            {step === "dining" && (
                <section className={`${styles.contentPanel} ${styles.narrowPanel}`}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <p className={styles.eyebrow}>Almost there</p>
                            <h1>How would you like your order?</h1>
                        </div>
                    </div>
                    <div className={styles.diningGrid}>
                        <button
                            type="button"
                            className={`${styles.diningCard} ${
                                diningMode === "Dine-In"
                                    ? styles.diningSelected
                                    : ""
                            }`}
                            aria-pressed={diningMode === "Dine-In"}
                            onClick={() => setDiningMode("Dine-In")}
                        >
                            <i className="fa-solid fa-utensils"></i>
                            <strong>Dine In</strong>
                            <span>Enjoy your meal here</span>
                        </button>
                        <button
                            type="button"
                            className={`${styles.diningCard} ${
                                diningMode === "Take-Out"
                                    ? styles.diningSelected
                                    : ""
                            }`}
                            aria-pressed={diningMode === "Take-Out"}
                            onClick={() => setDiningMode("Take-Out")}
                        >
                            <i className="fa-solid fa-bag-shopping"></i>
                            <strong>Take Out</strong>
                            <span>Pack it up to go</span>
                        </button>
                    </div>
                    <div className={styles.buttonRow}>
                        <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setStep("cart")}
                        >
                            <i className="fa-solid fa-arrow-left"></i>
                            Back to Cart
                        </button>
                        <button
                            type="button"
                            className={styles.primaryButton}
                            disabled={!diningMode}
                            onClick={continueToPayment}
                        >
                            Continue to Payment
                            <i className="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                </section>
            )}

            {step === "payment" && (
                <section className={`${styles.contentPanel} ${styles.narrowPanel}`}>
                    <div className={styles.sectionHeading}>
                        <div>
                            <p className={styles.eyebrow}>
                                {diningMode === "Dine-In" ? "Dine In" : "Take Out"}
                            </p>
                            <h1>Choose payment</h1>
                        </div>
                    </div>
                    <form onSubmit={placeOrder}>
                        <div className={styles.paymentGrid}>
                            {[
                                {
                                    id: "Cash",
                                    title: "Cash",
                                    subtitle: "Pay cash at the counter",
                                    icon: "fa-money-bill-wave",
                                },
                                {
                                    id: "Online Payment",
                                    title: "Online Payment",
                                    subtitle: "Scan QR Ph with a supported bank or wallet app",
                                    icon: "fa-qrcode",
                                },
                            ].map((method) => (
                                <button
                                    type="button"
                                    key={method.id}
                                    className={`${styles.paymentCard} ${
                                        paymentMethod === method.id
                                            ? styles.paymentSelected
                                            : ""
                                    }`}
                                    aria-pressed={paymentMethod === method.id}
                                    onClick={() => {
                                        setPaymentMethod(method.id);
                                    }}
                                >
                                    <i
                                        className={`fa-solid ${method.icon}`}
                                    ></i>
                                    <span>
                                        <strong>{method.title}</strong>
                                        <small>{method.subtitle}</small>
                                    </span>
                                    {paymentMethod === method.id && (
                                        <i className="fa-solid fa-circle-check"></i>
                                    )}
                                </button>
                            ))}
                        </div>

                        <div className={styles.emailField}>
                            <label htmlFor="kiosk-customer-email">
                                Email for order updates{" "}
                                <span>(optional)</span>
                            </label>
                            <input
                                id="kiosk-customer-email"
                                type="email"
                                autoComplete="email"
                                placeholder="you@example.com"
                                value={customerEmail}
                                onChange={(event) =>
                                    setCustomerEmail(event.target.value)
                                }
                            />
                            <small>
                                We&apos;ll email your order number and let you
                                know when your order is ready.
                            </small>
                        </div>

                        {paymentMethod === "Online Payment" && (
                            <div className={styles.qrPaymentPanel}>
                                <div className={styles.qrHeading}>
                                    <span className={styles.qrBadge}>
                                        QR Ph
                                    </span>
                                    <div>
                                        <strong>Online payment</strong>
                                        <small>Secure HitPay checkout</small>
                                    </div>
                                </div>
                                <div className={styles.qrPaymentContent}>
                                    <span className={styles.paymentReadyIcon}>
                                        <i className="fa-solid fa-shield-halved"></i>
                                    </span>
                                    <div className={styles.qrInstructions}>
                                        <span className={styles.secureBadge}>
                                            SECURE CHECKOUT
                                        </span>
                                        <p>
                                            After you place the order, a unique
                                            scannable HitPay QR code will appear
                                            here. Scan it with your phone to
                                            complete payment.
                                        </p>
                                        <p className={styles.qrDisclaimer}>
                                            Preparation begins automatically
                                            only after HitPay confirms the
                                            payment.
                                        </p>
                                        <div>
                                            <span>Order total</span>
                                            <strong>
                                                ₱{cartTotal.toLocaleString()}
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {submissionError && (
                            <div className="alert alert-danger py-2 small">
                                {submissionError}
                            </div>
                        )}
                        <div className={styles.totalRow}>
                            <span>Total Due</span>
                            <strong>₱{cartTotal.toLocaleString()}</strong>
                        </div>
                        <div className={styles.buttonRow}>
                            <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() => setStep("dining")}
                            >
                                <i className="fa-solid fa-arrow-left"></i>
                                Change Dining Option
                            </button>
                            <button
                                type="submit"
                                className={styles.primaryButton}
                                disabled={!paymentMethod || submitting}
                            >
                                {submitting ? "Submitting Order..." : "Place Order"}
                                <i className="fa-solid fa-arrow-right"></i>
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {step === "online-payment" && completedOrder && (
                <section
                    className={`${styles.contentPanel} ${styles.narrowPanel} ${styles.paymentWaitingPanel}`}
                >
                    <div className={styles.paymentPulse}>
                        <i className="fa-solid fa-wifi"></i>
                    </div>
                    <p className={styles.eyebrow}>Secure HitPay checkout</p>
                    <h1>Scan to pay</h1>
                    <p className={styles.paymentWaitingCopy}>
                        Scan this code with your phone. Keep this screen open;
                        we&apos;ll move your order to the kitchen as soon as
                        payment is confirmed.
                    </p>
                    <div className={styles.liveQrFrame}>
                        {checkoutQr ? (
                            <img
                                src={checkoutQr}
                                alt={`HitPay QR code for ${completedOrder.id}`}
                            />
                        ) : (
                            <i className="fa-solid fa-spinner fa-spin"></i>
                        )}
                    </div>
                    <div className={styles.paymentOrderSummary}>
                        <span>
                            <small>Order</small>
                            <strong>{completedOrder.id}</strong>
                        </span>
                        <span>
                            <small>Amount</small>
                            <strong>
                                ₱{completedOrder.total.toLocaleString()}
                            </strong>
                        </span>
                    </div>
                    <a
                        className={styles.primaryButton}
                        href={completedOrder.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Open payment page
                        <i className="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                    <p className={styles.waitingStatus} aria-live="polite">
                        <span></span>
                        Waiting for secure payment confirmation...
                    </p>
                    {paymentCheckError && (
                        <div className="alert alert-warning py-2 small mt-3">
                            {paymentCheckError}
                        </div>
                    )}
                </section>
            )}

            {step === "done" && completedOrder && (
                <section className={`${styles.welcomePanel} ${styles.donePanel}`}>
                    <span className={styles.doneIcon}>
                        <i className="fa-solid fa-circle-check"></i>
                    </span>
                    <p className={styles.eyebrow}>
                        {completedOrder.paymentStatus === "Paid"
                            ? "Payment complete"
                            : "Order received"}
                    </p>
                    <h1>THANK YOU!</h1>
                    <p className={styles.welcomeCopy}>
                        Order <strong>{completedOrder.id}</strong>{" "}
                        {completedOrder.paymentStatus === "Paid"
                            ? "is being prepared."
                            : "is awaiting payment. Please pay at the counter to begin preparation."}{" "}
                        Enjoy your {completedOrder.diningMode.toLowerCase()}!
                    </p>
                    {completedOrder.customerEmail && (
                        <p className={styles.emailConfirmation}>
                            Order number and ready updates requested for{" "}
                            <strong>{completedOrder.customerEmail}</strong>
                        </p>
                    )}
                    <div className={styles.doneSummary}>
                        <span>
                            {cartItemCount} items ·{" "}
                            {getPaymentMethodLabel(paymentMethod)}
                        </span>
                        <strong>₱{completedOrder.total.toLocaleString()}</strong>
                    </div>
                    <button
                        type="button"
                        className={styles.primaryButton}
                        onClick={startNewOrder}
                    >
                        <i className="fa-solid fa-rotate-left"></i>
                        Start New Order
                    </button>
                </section>
            )}

            <footer className={styles.kioskFooter}>
                <span>THEBURGERHOTDOG</span>
                <span>Freshly made. Happily served.</span>
            </footer>
        </main>
    );
}
