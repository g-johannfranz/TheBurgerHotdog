import { createContext, useContext, useMemo, useState } from "react";
import {
    DEFAULT_EMPLOYEE_PREFERENCES,
    INITIAL_INGREDIENTS,
    INITIAL_MENU_ITEMS,
    INITIAL_ORDERS,
    INITIAL_SCAN_LOGS,
    INITIAL_TRANSACTIONS,
    SAMPLE_BARCODES,
} from "../lib/mockStoreData";

const EmployeeDataContext = createContext(null);

function formatCurrentTime() {
    return new Intl.DateTimeFormat("en-PH", {
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date());
}

export function getIngredientStatus(item) {
    if (item.quantity <= 0) return "Out of Stock";
    const today = new Date("2026-11-29T00:00:00");
    const exp = new Date(`${item.expirationDate}T00:00:00`);
    const daysLeft = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 2) return "Expiring Soon";
    if (item.quantity <= item.lowStockThreshold) return "Low Stock";
    return "In Stock";
}

export function EmployeeDataProvider({ children }) {
    const [ingredients, setIngredients] = useState(INITIAL_INGREDIENTS);
    const [menuItems] = useState(INITIAL_MENU_ITEMS);
    const [orders, setOrders] = useState(INITIAL_ORDERS);
    const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);
    const [scanLogs, setScanLogs] = useState(INITIAL_SCAN_LOGS);
    const [preferences, setPreferences] = useState(
        DEFAULT_EMPLOYEE_PREFERENCES,
    );

    const menuWithAvailability = useMemo(() => {
        const stockMap = new Map(ingredients.map((ing) => [ing.id, ing]));
        return menuItems.map((item) => {
            let maxServings = Infinity;
            const missingIngredients = [];

            item.recipe.forEach((req) => {
                const stock = stockMap.get(req.ingredientId);
                const availableQty = stock ? stock.quantity : 0;
                const possible = Math.floor(availableQty / req.qty);
                if (possible < maxServings) maxServings = possible;
                if (possible <= 0 && stock) {
                    missingIngredients.push(stock.name);
                }
            });

            const servingsLeft = Number.isFinite(maxServings) ? maxServings : 0;
            return {
                ...item,
                available: servingsLeft > 0,
                servingsLeft,
                missingIngredients,
            };
        });
    }, [ingredients, menuItems]);

    const playOrderChime = () => {
        if (!preferences.soundAlerts) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(784, ctx.currentTime);
            osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.12);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(
                0.001,
                ctx.currentTime + 0.35,
            );
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.36);
        } catch {
            // Ignore audio block if browser requires interaction
        }
    };

    const completeOrderPayment = ({
        cartItems,
        diningMode,
        paymentMethod,
        total,
        amountTendered = total,
        changeGiven = 0,
        hitpayReference = "",
    }) => {
        const deductions = {};
        cartItems.forEach((cartRow) => {
            const menu = menuItems.find((m) => m.id === cartRow.menuId);
            if (!menu) return;
            menu.recipe.forEach((req) => {
                deductions[req.ingredientId] =
                    (deductions[req.ingredientId] || 0) +
                    req.qty * cartRow.quantity;
            });
        });

        setIngredients((prev) =>
            prev.map((ing) => {
                const used = deductions[ing.id] || 0;
                if (!used) return ing;
                return { ...ing, quantity: Math.max(0, ing.quantity - used) };
            }),
        );

        const orderNum = `ORD-${1043 + orders.length}`;
        const txnNum = `TXN-${8804 + transactions.length}`;
        const timeNow = formatCurrentTime();

        const newOrder = {
            id: orderNum,
            timeReceived: timeNow,
            date: "2026-11-29",
            diningMode,
            paymentMethod,
            paymentStatus: "Paid",
            status: "Preparing",
            total,
            customerName: "Walk-in Customer",
            customerPhone: "",
            customerEmail: "",
            smsStatus: "Not Requested",
            emailStatus: "Not Requested",
            items: cartItems.map((c) => ({
                name: c.name,
                qty: c.quantity,
                unitPrice: c.unitPrice,
                notes: c.notes,
            })),
        };

        const newTransaction = {
            id: txnNum,
            orderId: orderNum,
            date: "2026-11-29",
            time: timeNow,
            paymentMethod,
            amount: total,
            amountTendered,
            changeGiven,
            hitpayReference,
            paymentStatus: "Paid",
            smsStatus: "Not Requested",
            emailStatus: "Not Requested",
            customerName: "Walk-in Customer",
            customerPhone: "",
            customerEmail: "",
            items: cartItems.map((c) => ({
                name: c.name,
                qty: c.quantity,
                price: c.unitPrice * c.quantity,
            })),
        };

        setOrders((prev) => [newOrder, ...prev]);
        setTransactions((prev) => [newTransaction, ...prev]);
        playOrderChime();

        return { order: newOrder, transaction: newTransaction };
    };

    const updateOrderNotifications = (orderId, details) => {
        setOrders((prev) =>
            prev.map((ord) =>
                ord.id === orderId
                    ? {
                          ...ord,
                          customerName:
                              details.customerName || "Walk-in Customer",
                          customerPhone: details.customerPhone || "",
                          customerEmail: details.customerEmail || "",
                          smsStatus: details.smsStatus,
                          emailStatus: details.emailStatus,
                      }
                    : ord,
            ),
        );

        setTransactions((prev) =>
            prev.map((txn) =>
                txn.orderId === orderId
                    ? {
                          ...txn,
                          customerName:
                              details.customerName || "Walk-in Customer",
                          customerPhone: details.customerPhone || "",
                          customerEmail: details.customerEmail || "",
                          smsStatus: details.smsStatus,
                          emailStatus: details.emailStatus,
                      }
                    : txn,
            ),
        );
    };

    const advanceOrderStatus = (orderId, nextStatus) => {
        setOrders((prev) =>
            prev.map((ord) =>
                ord.id === orderId ? { ...ord, status: nextStatus } : ord,
            ),
        );
    };

    const simulateIncomingOrder = () => {
        const orderNum = `ORD-${1043 + orders.length}`;
        const sampleOrder = {
            id: orderNum,
            timeReceived: formatCurrentTime(),
            date: "2026-11-29",
            diningMode: "Take-Out",
            paymentMethod: "HitPay",
            paymentStatus: "Paid",
            status: "Preparing",
            total: 188,
            customerName: "Katrina Velasco",
            customerPhone: "09175550192",
            customerEmail: "katrina.v@email.com",
            smsStatus: "Sent",
            emailStatus: "Sent",
            items: [
                {
                    name: "Classic Beef Burger",
                    qty: 1,
                    unitPrice: 99,
                    notes: "No Onions",
                },
                {
                    name: "Classic Chili Hotdog",
                    qty: 1,
                    unitPrice: 89,
                    notes: "",
                },
            ],
        };
        setOrders((prev) => [sampleOrder, ...prev]);
        playOrderChime();
    };

    const logInventoryScan = ({
        code,
        productName,
        expirationDate,
        quantity,
    }) => {
        const cleanCode = String(code || "")
            .trim()
            .toUpperCase();
        const cleanName = String(productName || "").trim();
        const addQty = Math.max(1, Number(quantity) || 1);

        setIngredients((prev) => {
            const existingIndex = prev.findIndex(
                (item) =>
                    item.sku.toUpperCase() === cleanCode ||
                    item.name.toLowerCase() === cleanName.toLowerCase(),
            );

            if (existingIndex >= 0) {
                return prev.map((item, idx) =>
                    idx === existingIndex
                        ? {
                              ...item,
                              quantity: item.quantity + addQty,
                              expirationDate:
                                  expirationDate || item.expirationDate,
                          }
                        : item,
                );
            }

            return [
                {
                    id: `ING-${Date.now()}`,
                    sku: cleanCode || `TBH-${Date.now().toString().slice(-4)}`,
                    name: cleanName,
                    category: "Supplies",
                    quantity: addQty,
                    unit: "pcs",
                    lowStockThreshold: 10,
                    expirationDate: expirationDate || "2026-12-15",
                },
                ...prev,
            ];
        });

        const newLog = {
            id: `SCAN-${Date.now()}`,
            timestamp: formatCurrentTime(),
            code: cleanCode || "MANUAL",
            productName: cleanName,
            quantity: addQty,
            expirationDate: expirationDate || "2026-12-15",
            status: "Saved",
        };

        setScanLogs((prev) => [newLog, ...prev]);
    };

    const updatePreferences = (partial) => {
        setPreferences((prev) => ({ ...prev, ...partial }));
    };

    const activeOrdersCount = useMemo(
        () => orders.filter((o) => o.status !== "Completed").length,
        [orders],
    );

    return (
        <EmployeeDataContext.Provider
            value={{
                ingredients,
                menuWithAvailability,
                orders,
                activeOrdersCount,
                transactions,
                scanLogs,
                sampleBarcodes: SAMPLE_BARCODES,
                preferences,
                completeOrderPayment,
                updateOrderNotifications,
                advanceOrderStatus,
                simulateIncomingOrder,
                logInventoryScan,
                updatePreferences,
            }}
        >
            {children}
        </EmployeeDataContext.Provider>
    );
}

export function useEmployeeData() {
    const context = useContext(EmployeeDataContext);
    if (!context) {
        throw new Error(
            "useEmployeeData must be used inside EmployeeDataProvider",
        );
    }
    return context;
}
