import { createContext, useContext, useMemo, useState } from "react";
import {
    ADMIN_INGREDIENTS,
    ADMIN_MENU_ITEMS,
    ADMIN_ORDERS,
    INITIAL_ADMIN_PROFILES,
    INITIAL_ALERT_LOGS,
    INITIAL_EMPLOYEES,
    INITIAL_INTEGRATIONS,
    INITIAL_STOCK_ADJUSTMENTS,
    INITIAL_VERIFICATION_LOGS,
} from "../lib/mockAdminData";

const AdminDataContext = createContext(null);

export function getStockBadgeStatus(item) {
    if (item.quantity <= 0) return "Out of Stock";
    const today = new Date("2026-11-29T00:00:00");
    const exp = new Date(`${item.expirationDate}T00:00:00`);
    const daysLeft = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 2) return "Expiring Soon";
    if (item.quantity <= item.lowStockThreshold) return "Low Stock";
    return "In Stock";
}

function nowLabel() {
    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date());
}

export function AdminDataProvider({ children }) {
    const [ingredients, setIngredients] = useState(ADMIN_INGREDIENTS);
    const [menuItems, setMenuItems] = useState(ADMIN_MENU_ITEMS);
    const [orders, setOrders] = useState(ADMIN_ORDERS);
    const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
    const [adminProfiles, setAdminProfiles] = useState(INITIAL_ADMIN_PROFILES);
    const [verificationLogs, setVerificationLogs] = useState(
        INITIAL_VERIFICATION_LOGS,
    );
    const [stockAdjustments, setStockAdjustments] = useState(
        INITIAL_STOCK_ADJUSTMENTS,
    );
    const [integrations, setIntegrations] = useState(INITIAL_INTEGRATIONS);
    const [alertLogs, setAlertLogs] = useState(INITIAL_ALERT_LOGS);

    const menuWithStock = useMemo(() => {
        const stockMap = new Map(ingredients.map((i) => [i.id, i]));
        return menuItems.map((menu) => {
            if (!menu.recipe || menu.recipe.length === 0) {
                return { ...menu, servingsAvailable: 0, inStock: false };
            }
            let minServings = Infinity;
            menu.recipe.forEach((req) => {
                const found = stockMap.get(req.ingredientId);
                const possible = found
                    ? Math.floor(found.quantity / req.qty)
                    : 0;
                if (possible < minServings) minServings = possible;
            });
            const servingsAvailable = Number.isFinite(minServings)
                ? minServings
                : 0;
            return {
                ...menu,
                servingsAvailable,
                inStock: menu.active && servingsAvailable > 0,
            };
        });
    }, [ingredients, menuItems]);

    const updateOrderStatus = (orderId, nextStatus, cancelReason = "") => {
        setOrders((prev) =>
            prev.map((ord) => {
                if (ord.id !== orderId) return ord;
                return {
                    ...ord,
                    status: nextStatus,
                    paymentStatus:
                        nextStatus === "Cancelled" &&
                        ord.paymentStatus === "Paid"
                            ? "Refunded"
                            : ord.paymentStatus,
                    cancelReason: cancelReason || ord.cancelReason || "",
                };
            }),
        );
    };

    const adjustIngredientStock = ({
        ingredientId,
        delta,
        reason,
        expirationDate,
        lowStockThreshold,
    }) => {
        const target = ingredients.find((i) => i.id === ingredientId);
        if (!target) return;

        const numericDelta = Number(delta) || 0;
        const nextQty = Math.max(0, target.quantity + numericDelta);

        setIngredients((prev) =>
            prev.map((item) =>
                item.id === ingredientId
                    ? {
                          ...item,
                          quantity: nextQty,
                          expirationDate: expirationDate || item.expirationDate,
                          lowStockThreshold:
                              lowStockThreshold !== undefined &&
                              lowStockThreshold !== ""
                                  ? Number(lowStockThreshold)
                                  : item.lowStockThreshold,
                      }
                    : item,
            ),
        );

        if (numericDelta !== 0) {
            const sign =
                numericDelta > 0 ? `+${numericDelta}` : `${numericDelta}`;
            setStockAdjustments((prev) => [
                {
                    id: `ADJ-${Date.now()}`,
                    timestamp: nowLabel(),
                    ingredientName: target.name,
                    change: `${sign} ${target.unit}`,
                    reason: reason || "Manual stock count update",
                    by: "Jordan Santos",
                },
                ...prev,
            ]);
        }
    };

    const saveMenuRecipe = (menuId, nextRecipe) => {
        setMenuItems((prev) =>
            prev.map((item) =>
                item.id === menuId ? { ...item, recipe: nextRecipe } : item,
            ),
        );
    };

    const addMenuItem = (newMenu) => {
        setMenuItems((prev) => [
            {
                id: `MENU-${String(prev.length + 1).padStart(2, "0")}`,
                featured: false,
                icon: "fa-burger",
                active: true,
                recipe: [],
                ...newMenu,
                price: Number(newMenu.price) || 0,
            },
            ...prev,
        ]);
    };

    const updateMenuItem = (menuId, updates) => {
        setMenuItems((prev) =>
            prev.map((item) =>
                item.id === menuId ? { ...item, ...updates } : item,
            ),
        );
    };

    const addEmployee = (emp) => {
        const nextNum = 101 + employees.length;
        setEmployees((prev) => [
            {
                id: `EMP-${nextNum}`,
                fullName: emp.fullName,
                email: emp.email,
                phone: emp.phone,
                station: emp.station || "Counter 1",
                active: true,
                lastLogin: "Never logged in yet",
            },
            ...prev,
        ]);
    };

    const updateEmployee = (empId, updates) => {
        setEmployees((prev) =>
            prev.map((emp) =>
                emp.id === empId ? { ...emp, ...updates } : emp,
            ),
        );
    };

    const updateAdminVerificationProfile = (adminId, updates) => {
        setAdminProfiles((prev) =>
            prev.map((adm) =>
                adm.id === adminId
                    ? {
                          ...adm,
                          ...updates,
                          enrolledDate: "Nov 29, 2026",
                          faceEnrolled: true,
                          status: "Verified",
                      }
                    : adm,
            ),
        );
        setVerificationLogs((prev) => [
            {
                id: `LOG-${Date.now().toString().slice(-3)}`,
                timestamp: nowLabel(),
                adminId,
                adminName: "Jordan Santos",
                idResult: "Updated Reference ID",
                faceResult: "Re-enrolled Face Profile",
                device: "Admin Settings Console",
            },
            ...prev,
        ]);
    };

    const updateIntegration = (key, updates) => {
        setIntegrations((prev) => ({
            ...prev,
            [key]: { ...prev[key], ...updates },
        }));
    };

    const activeOrdersCount = useMemo(
        () =>
            orders.filter(
                (o) => o.status !== "Completed" && o.status !== "Cancelled",
            ).length,
        [orders],
    );

    return (
        <AdminDataContext.Provider
            value={{
                ingredients,
                menuItems,
                menuWithStock,
                orders,
                activeOrdersCount,
                employees,
                adminProfiles,
                verificationLogs,
                stockAdjustments,
                integrations,
                alertLogs,
                updateOrderStatus,
                adjustIngredientStock,
                saveMenuRecipe,
                addMenuItem,
                updateMenuItem,
                addEmployee,
                updateEmployee,
                updateAdminVerificationProfile,
                updateIntegration,
            }}
        >
            {children}
        </AdminDataContext.Provider>
    );
}

export function useAdminData() {
    const context = useContext(AdminDataContext);
    if (!context) {
        throw new Error("useAdminData must be used inside AdminDataProvider");
    }
    return context;
}
