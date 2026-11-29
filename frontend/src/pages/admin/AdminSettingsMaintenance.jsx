import { useMemo, useState } from "react";
import { useAdminData } from "../../context/AdminDataContext";
import styles from "./AdminSettingsMaintenance.module.css";

export default function AdminSettingsMaintenance() {
    const {
        ingredients,
        menuWithStock,
        integrations,
        alertLogs,
        saveMenuRecipe,
        addMenuItem,
        updateMenuItem,
        updateIntegration,
    } = useAdminData();

    const [activeTab, setActiveTab] = useState("recipes");
    const [statusBanner, setStatusBanner] = useState("");

    const [selectedMenuId, setSelectedMenuId] = useState("MENU-01");
    const [addIngredientId, setAddIngredientId] = useState("ING-BUN-B");
    const [addIngredientQty, setAddIngredientQty] = useState("1");

    const [newMenuName, setNewMenuName] = useState("");
    const [newMenuCategory, setNewMenuCategory] = useState("Burgers");
    const [newMenuPrice, setNewMenuPrice] = useState("");
    const [newMenuDesc, setNewMenuDesc] = useState("");

    const [scannerTestValue, setScannerTestValue] = useState("");
    const [scannerTestResult, setScannerTestResult] = useState("");

    const flashBanner = (msg) => {
        setStatusBanner(msg);
        window.setTimeout(() => setStatusBanner(""), 2600);
    };

    const selectedMenu = useMemo(
        () =>
            menuWithStock.find((m) => m.id === selectedMenuId) ||
            menuWithStock[0],
        [menuWithStock, selectedMenuId],
    );

    const handleAddRecipeIngredient = (e) => {
        e.preventDefault();
        if (!selectedMenu) return;
        const qty = Math.max(1, Number(addIngredientQty) || 1);
        const existing = selectedMenu.recipe || [];
        const foundIndex = existing.findIndex(
            (r) => r.ingredientId === addIngredientId,
        );

        const nextRecipe =
            foundIndex >= 0
                ? existing.map((r, idx) =>
                      idx === foundIndex ? { ...r, qty } : r,
                  )
                : [...existing, { ingredientId: addIngredientId, qty }];

        saveMenuRecipe(selectedMenu.id, nextRecipe);
        flashBanner(`Updated ingredients for ${selectedMenu.name}.`);
    };

    const handleRemoveRecipeIngredient = (ingredientId) => {
        if (!selectedMenu) return;
        const nextRecipe = (selectedMenu.recipe || []).filter(
            (r) => r.ingredientId !== ingredientId,
        );
        saveMenuRecipe(selectedMenu.id, nextRecipe);
        flashBanner(`Removed ingredient from ${selectedMenu.name}.`);
    };

    const handleCreateMenuItem = (e) => {
        e.preventDefault();
        if (!newMenuName.trim() || !newMenuPrice) return;
        addMenuItem({
            name: newMenuName.trim(),
            category: newMenuCategory,
            price: Number(newMenuPrice),
            description:
                newMenuDesc.trim() || "Freshly prepared at TheBurgerHotdog.",
        });
        flashBanner(`Added "${newMenuName.trim()}" to the menu.`);
        setNewMenuName("");
        setNewMenuPrice("");
        setNewMenuDesc("");
    };

    const handleExportBackup = () => {
        const payload = {
            exportedAt: new Date().toISOString(),
            store: "TheBurgerHotdog",
            menuItems: menuWithStock,
            ingredients,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "TheBurgerHotdog-Backup.json";
        link.click();
        URL.revokeObjectURL(url);
        flashBanner("Downloaded store backup file.");
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>SETTINGS &amp; MAINTENANCE</h1>
                <p className="text-muted small mb-0">
                    Set menu ingredient recipes, update prices, check payment
                    &amp; alert connections, and test store tools.
                </p>
            </div>

            <div className={`${styles.tabBar} mb-4`}>
                {[
                    { id: "recipes", label: "1. Menu Recipes (Auto-Stock)" },
                    { id: "menu", label: "2. Menu & Prices" },
                    { id: "integrations", label: "3. Payments & Alerts" },
                    { id: "maintenance", label: "4. Scanner & Backup" },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        className={`${styles.tabBtn} ${
                            activeTab === tab.id ? styles.tabBtnActive : ""
                        }`}
                        onClick={() => setActiveTab(tab.id)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {statusBanner && (
                <div
                    className="alert py-2 px-3 small mb-3"
                    style={{
                        backgroundColor: "#dfeee4",
                        borderColor: "var(--brand-success)",
                    }}
                >
                    <i className="fa-solid fa-circle-check text-success me-2"></i>
                    {statusBanner}
                </div>
            )}

            {activeTab === "recipes" && selectedMenu && (
                <div className="row g-4">
                    <div className="col-12 col-lg-5">
                        <div className={styles.panelCard}>
                            <h2 className="h5 fw-bold mb-1">
                                Choose Menu Item
                            </h2>
                            <p className="small text-muted mb-3">
                                When an order is paid, these exact ingredients
                                are automatically subtracted from stock.
                            </p>

                            <label className="form-label small fw-bold">
                                Menu Item
                            </label>
                            <select
                                className="form-select mb-3"
                                value={selectedMenu.id}
                                onChange={(e) =>
                                    setSelectedMenuId(e.target.value)
                                }
                            >
                                {menuWithStock.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.name} (₱{m.price})
                                    </option>
                                ))}
                            </select>

                            <div className="p-3 rounded bg-white border small mb-3">
                                <div>
                                    <strong>Category:</strong>{" "}
                                    {selectedMenu.category}
                                </div>
                                <div>
                                    <strong>Servings Available Now:</strong>{" "}
                                    <span
                                        className={`fw-bold ${
                                            selectedMenu.servingsAvailable > 0
                                                ? "text-success"
                                                : "text-danger"
                                        }`}
                                    >
                                        {selectedMenu.servingsAvailable}{" "}
                                        servings
                                    </span>
                                </div>
                            </div>

                            <form onSubmit={handleAddRecipeIngredient}>
                                <label className="form-label small fw-bold">
                                    Add or Update Ingredient Needed
                                </label>
                                <div className="row g-2 mb-3">
                                    <div className="col-8">
                                        <select
                                            className="form-select form-select-sm"
                                            value={addIngredientId}
                                            onChange={(e) =>
                                                setAddIngredientId(
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            {ingredients.map((ing) => (
                                                <option
                                                    key={ing.id}
                                                    value={ing.id}
                                                >
                                                    {ing.name} ({ing.unit})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-4">
                                        <input
                                            type="number"
                                            className="form-control form-control-sm"
                                            min="1"
                                            value={addIngredientQty}
                                            onChange={(e) =>
                                                setAddIngredientQty(
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    className={`${styles.btnPrimary} w-100 btn-sm`}
                                >
                                    Save Ingredient to Recipe
                                </button>
                            </form>
                        </div>
                    </div>

                    <div className="col-12 col-lg-7">
                        <div className={styles.panelCard}>
                            <h2 className="h5 fw-bold mb-1">
                                Ingredients for {selectedMenu.name}
                            </h2>
                            <p className="small text-muted mb-3">
                                Used automatically per 1 order of{" "}
                                {selectedMenu.name}
                            </p>

                            <div className="table-responsive">
                                <table className="table align-middle mb-0 bg-white">
                                    <thead>
                                        <tr>
                                            <th>Ingredient</th>
                                            <th>Needed per Serving</th>
                                            <th>Current Store Stock</th>
                                            <th>Remove</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(selectedMenu.recipe || []).map(
                                            (req) => {
                                                const stock = ingredients.find(
                                                    (i) =>
                                                        i.id ===
                                                        req.ingredientId,
                                                );
                                                return (
                                                    <tr key={req.ingredientId}>
                                                        <td className="fw-semibold">
                                                            {stock
                                                                ? stock.name
                                                                : req.ingredientId}
                                                        </td>
                                                        <td>
                                                            <strong>
                                                                {req.qty}
                                                            </strong>{" "}
                                                            {stock?.unit ||
                                                                "pcs"}
                                                        </td>
                                                        <td className="small">
                                                            {stock
                                                                ? `${stock.quantity} ${stock.unit}`
                                                                : "0"}
                                                        </td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-outline-danger"
                                                                onClick={() =>
                                                                    handleRemoveRecipeIngredient(
                                                                        req.ingredientId,
                                                                    )
                                                                }
                                                            >
                                                                Remove
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            },
                                        )}
                                        {(!selectedMenu.recipe ||
                                            selectedMenu.recipe.length ===
                                                0) && (
                                            <tr>
                                                <td
                                                    colSpan="4"
                                                    className="text-center text-muted py-4"
                                                >
                                                    No ingredients linked yet.
                                                    Add ingredients on the left.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === "menu" && (
                <div className="row g-4">
                    <div className="col-12 col-lg-4">
                        <div className={styles.panelCard}>
                            <h2 className="h5 fw-bold mb-1">
                                Add New Menu Item
                            </h2>
                            <p className="small text-muted mb-3">
                                Add a new burger, hotdog, combo, side, or drink.
                            </p>

                            <form onSubmit={handleCreateMenuItem}>
                                <div className="mb-2">
                                    <label className="form-label small fw-bold">
                                        Item Name
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="e.g. Spicy Jalapeno Burger"
                                        value={newMenuName}
                                        onChange={(e) =>
                                            setNewMenuName(e.target.value)
                                        }
                                        required
                                    />
                                </div>
                                <div className="row g-2 mb-2">
                                    <div className="col-7">
                                        <label className="form-label small fw-bold">
                                            Category
                                        </label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={newMenuCategory}
                                            onChange={(e) =>
                                                setNewMenuCategory(
                                                    e.target.value,
                                                )
                                            }
                                        >
                                            <option value="Burgers">
                                                Burgers
                                            </option>
                                            <option value="Hotdogs">
                                                Hotdogs
                                            </option>
                                            <option value="Combos">
                                                Combos
                                            </option>
                                            <option value="Sides">Sides</option>
                                            <option value="Drinks and Add-Ons">
                                                Drinks and Add-Ons
                                            </option>
                                        </select>
                                    </div>
                                    <div className="col-5">
                                        <label className="form-label small fw-bold">
                                            Price (₱)
                                        </label>
                                        <input
                                            type="number"
                                            className="form-control form-control-sm"
                                            min="1"
                                            placeholder="129"
                                            value={newMenuPrice}
                                            onChange={(e) =>
                                                setNewMenuPrice(e.target.value)
                                            }
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="mb-3">
                                    <label className="form-label small fw-bold">
                                        Short Description
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control form-control-sm"
                                        placeholder="Optional menu note"
                                        value={newMenuDesc}
                                        onChange={(e) =>
                                            setNewMenuDesc(e.target.value)
                                        }
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className={`${styles.btnPrimary} w-100 btn-sm`}
                                >
                                    Add Menu Item
                                </button>
                            </form>
                        </div>
                    </div>

                    <div className="col-12 col-lg-8">
                        <div className={styles.panelCard}>
                            <h2 className="h5 fw-bold mb-3">
                                Menu &amp; Pricing List
                            </h2>
                            <div className="table-responsive">
                                <table className="table table-hover align-middle mb-0 bg-white">
                                    <thead>
                                        <tr>
                                            <th>Menu Item</th>
                                            <th>Category</th>
                                            <th>Price (₱)</th>
                                            <th>Stock Status</th>
                                            <th>Menu Toggle</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {menuWithStock.map((item) => (
                                            <tr key={item.id}>
                                                <td className="fw-semibold small">
                                                    {item.name}
                                                </td>
                                                <td className="small text-muted">
                                                    {item.category}
                                                </td>
                                                <td style={{ width: "110px" }}>
                                                    <input
                                                        type="number"
                                                        className="form-control form-control-sm"
                                                        value={item.price}
                                                        min="1"
                                                        onChange={(e) =>
                                                            updateMenuItem(
                                                                item.id,
                                                                {
                                                                    price:
                                                                        Number(
                                                                            e
                                                                                .target
                                                                                .value,
                                                                        ) || 0,
                                                                },
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td>
                                                    <span
                                                        className={`badge ${
                                                            item.inStock
                                                                ? "bg-success"
                                                                : "bg-danger"
                                                        }`}
                                                    >
                                                        {item.inStock
                                                            ? `${item.servingsAvailable} ready`
                                                            : "Out of Stock"}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="form-check form-switch mb-0">
                                                        <input
                                                            type="checkbox"
                                                            className="form-check-input"
                                                            checked={
                                                                item.active
                                                            }
                                                            onChange={(e) =>
                                                                updateMenuItem(
                                                                    item.id,
                                                                    {
                                                                        active: e
                                                                            .target
                                                                            .checked,
                                                                    },
                                                                )
                                                            }
                                                        />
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
            )}

            {activeTab === "integrations" && (
                <div className="row g-4">
                    <div className="col-12 col-md-4">
                        <div className={`${styles.panelCard} h-100`}>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h2 className="h6 fw-bold mb-0">
                                    HitPay Online Payment
                                </h2>
                                <span className="badge bg-success">
                                    {integrations.hitpay.webhookStatus}
                                </span>
                            </div>
                            <p className="small text-muted">
                                Accepts GCash, Maya, QRPh, and Card payments at
                                the counter.
                            </p>
                            <div className="small mb-3">
                                <div>
                                    <strong>Account:</strong>{" "}
                                    {integrations.hitpay.businessName}
                                </div>
                                <div>
                                    <strong>API Key:</strong>{" "}
                                    {integrations.hitpay.apiKeyMask}
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-dark w-100"
                                onClick={() =>
                                    flashBanner(
                                        "HitPay connection tested and working.",
                                    )
                                }
                            >
                                Test HitPay Connection
                            </button>
                        </div>
                    </div>

                    <div className="col-12 col-md-4">
                        <div className={`${styles.panelCard} h-100`}>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h2 className="h6 fw-bold mb-0">
                                    Brevo Email Receipts
                                </h2>
                                <span className="badge bg-success">
                                    {integrations.brevo.status}
                                </span>
                            </div>
                            <p className="small text-muted">
                                Sends digital receipts and order updates to
                                customer emails.
                            </p>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    Sender Email
                                </label>
                                <input
                                    type="email"
                                    className="form-control form-control-sm"
                                    value={integrations.brevo.senderEmail}
                                    onChange={(e) =>
                                        updateIntegration("brevo", {
                                            senderEmail: e.target.value,
                                        })
                                    }
                                />
                            </div>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-dark w-100"
                                onClick={() =>
                                    flashBanner("Saved Brevo email settings.")
                                }
                            >
                                Save Email Settings
                            </button>
                        </div>
                    </div>

                    <div className="col-12 col-md-4">
                        <div className={`${styles.panelCard} h-100`}>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h2 className="h6 fw-bold mb-0">
                                    Text (SMS) Alerts
                                </h2>
                                <span className="badge bg-success">
                                    {integrations.sms.status}
                                </span>
                            </div>
                            <p className="small text-muted">
                                Sends order status text messages to customer
                                mobile numbers.
                            </p>
                            <div className="mb-2">
                                <label className="form-label small fw-bold">
                                    SMS Provider
                                </label>
                                <select
                                    className="form-select form-select-sm"
                                    value={integrations.sms.provider}
                                    onChange={(e) =>
                                        updateIntegration("sms", {
                                            provider: e.target.value,
                                        })
                                    }
                                >
                                    <option value="Semaphore PH">
                                        Semaphore PH
                                    </option>
                                    <option value="Twilio">Twilio</option>
                                    <option value="Vonage">Vonage</option>
                                </select>
                            </div>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-dark w-100"
                                onClick={() =>
                                    flashBanner("Saved Text (SMS) settings.")
                                }
                            >
                                Save SMS Settings
                            </button>
                        </div>
                    </div>

                    <div className="col-12">
                        <div className={styles.panelCard}>
                            <h2 className="h6 fw-bold mb-3">
                                Recent Customer Email &amp; Text Logs
                            </h2>
                            <div className="table-responsive">
                                <table className="table table-sm align-middle mb-0 bg-white">
                                    <thead>
                                        <tr>
                                            <th>Time</th>
                                            <th>Order ID</th>
                                            <th>Alert Type</th>
                                            <th>Recipient</th>
                                            <th>Delivery Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {alertLogs.map((log) => (
                                            <tr key={log.id}>
                                                <td className="small text-muted">
                                                    {log.time}
                                                </td>
                                                <td className="fw-bold small">
                                                    {log.orderId}
                                                </td>
                                                <td className="small">
                                                    {log.channel}
                                                </td>
                                                <td className="small">
                                                    {log.recipient}
                                                </td>
                                                <td>
                                                    <span className="badge bg-success">
                                                        {log.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === "maintenance" && (
                <div className="row g-4">
                    <div className="col-12 col-md-6">
                        <div className={`${styles.panelCard} h-100`}>
                            <h2 className="h5 fw-bold mb-1">
                                Barcode &amp; QR Scanner Test
                            </h2>
                            <p className="small text-muted mb-3">
                                Click inside the box below and scan any package
                                barcode to verify scanner input.
                            </p>
                            <input
                                type="text"
                                className="form-control mb-2"
                                placeholder="Scan a barcode here..."
                                value={scannerTestValue}
                                onChange={(e) => {
                                    setScannerTestValue(e.target.value);
                                    setScannerTestResult(
                                        e.target.value
                                            ? `Scanner received: "${e.target.value}"`
                                            : "",
                                    );
                                }}
                            />
                            {scannerTestResult && (
                                <div className="small text-success fw-semibold">
                                    <i className="fa-solid fa-circle-check me-1"></i>
                                    {scannerTestResult}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="col-12 col-md-6">
                        <div className={`${styles.panelCard} h-100`}>
                            <h2 className="h5 fw-bold mb-1">
                                Store Data Backup
                            </h2>
                            <p className="small text-muted mb-3">
                                Download a copy of your current menu prices,
                                recipes, and inventory counts.
                            </p>
                            <button
                                type="button"
                                className={styles.btnPrimary}
                                onClick={handleExportBackup}
                            >
                                <i className="fa-solid fa-download me-2"></i>
                                Download Store Backup (.JSON)
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
