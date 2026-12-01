import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    getStockBadgeStatus,
    useAdminData,
} from "../../context/AdminDataContext";
import { numericInputProps } from "../../lib/validation";
import styles from "./AdminInventory.module.css";

export default function AdminInventory() {
    const {
        ingredients,
        stockAdjustments,
        adjustIngredientStock,
        createIngredient,
        archiveIngredient,
    } = useAdminData();

    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [editingItem, setEditingItem] = useState(null);
    const [deltaQty, setDeltaQty] = useState("0");
    const [adjustmentDirection, setAdjustmentDirection] = useState("add");
    const [reasonNote, setReasonNote] = useState("");
    const [nextExpDate, setNextExpDate] = useState("");
    const [nextThreshold, setNextThreshold] = useState("");
    const [nextName, setNextName] = useState("");
    const [nextCategory, setNextCategory] = useState("");
    const [nextUnit, setNextUnit] = useState("");
    const [newSku, setNewSku] = useState("");
    const [newName, setNewName] = useState("");
    const [newCategory, setNewCategory] = useState("");
    const [newUnit, setNewUnit] = useState("");
    const [newQuantity, setNewQuantity] = useState("0");
    const [newThreshold, setNewThreshold] = useState("0");
    const [newExpiration, setNewExpiration] = useState("");
    const [feedbackMsg, setFeedbackMsg] = useState("");
    const [errorMsg, setErrorMsg] = useState("");

    const handleArchiveIngredient = async (item) => {
        if (
            !window.confirm(
                `Archive ${item.name}? Historical orders and stock records will be preserved.`,
            )
        ) {
            return;
        }
        setErrorMsg("");
        try {
            await archiveIngredient(item.id);
            setFeedbackMsg(`${item.name} was archived.`);
        } catch (requestError) {
            setErrorMsg(requestError.message);
        }
    };

    const filteredStock = useMemo(() => {
        return ingredients.filter((item) => {
            const status = getStockBadgeStatus(item);
            const matchesStatus =
                statusFilter === "All" || status === statusFilter;
            const matchesSearch =
                item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.sku.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesStatus && matchesSearch;
        });
    }, [ingredients, searchTerm, statusFilter]);

    const openAdjustModal = (item) => {
        setEditingItem(item);
        setDeltaQty("0");
        setAdjustmentDirection("add");
        setReasonNote("");
        setNextExpDate(item.expirationDate);
        setNextThreshold(String(item.lowStockThreshold));
        setNextName(item.name);
        setNextCategory(item.category);
        setNextUnit(item.unit);
    };

    const handleSaveAdjustment = async (e) => {
        e.preventDefault();
        if (!editingItem) return;
        const quantity = Number(deltaQty);
        if (!Number.isFinite(quantity) || quantity < 0) {
            setErrorMsg("Stock quantity must be zero or more.");
            return;
        }
        setErrorMsg("");
        try {
            await adjustIngredientStock({
                ingredientId: editingItem.id,
                delta:
                    quantity === 0
                        ? 0
                        : adjustmentDirection === "add"
                          ? quantity
                          : -quantity,
                reason: reasonNote.trim(),
                expirationDate: nextExpDate,
                lowStockThreshold: nextThreshold,
                name: nextName.trim(),
                category: nextCategory.trim(),
                unit: nextUnit.trim(),
            });
            setFeedbackMsg(`Updated inventory item ${nextName.trim()}.`);
            setEditingItem(null);
            window.setTimeout(() => setFeedbackMsg(""), 2500);
        } catch (requestError) {
            setErrorMsg(requestError.message);
        }
    };

    const handleCreateIngredient = async (event) => {
        event.preventDefault();
        const quantity = Number(newQuantity);
        const threshold = Number(newThreshold);
        if (
            !Number.isFinite(quantity) ||
            quantity < 0 ||
            !Number.isFinite(threshold) ||
            threshold < 0
        ) {
            setErrorMsg("Stock and low-stock values must be zero or more.");
            return;
        }
        setErrorMsg("");
        try {
            await createIngredient({
                sku: newSku.trim(),
                name: newName.trim(),
                category: newCategory.trim(),
                unit: newUnit.trim(),
                quantity,
                lowStockThreshold: threshold,
                expirationDate: newExpiration || null,
            });
            setFeedbackMsg(`Added ${newName.trim()} to inventory.`);
            setNewSku("");
            setNewName("");
            setNewCategory("");
            setNewUnit("");
            setNewQuantity("0");
            setNewThreshold("0");
            setNewExpiration("");
            window.setTimeout(() => setFeedbackMsg(""), 2500);
        } catch (requestError) {
            setErrorMsg(requestError.message);
        }
    };

    return (
        <div>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h1 className={styles.pageTitle}>
                        INVENTORY &amp; EXPIRATION LEDGER
                    </h1>
                    <p className="text-muted small mb-0">
                        Adjust ingredient stock counts, update expiration dates,
                        and set low-stock alerts.
                    </p>
                </div>

                <Link
                    to="/admin/settings-maintenance"
                    className="btn btn-sm btn-dark"
                >
                    <i className="fa-solid fa-utensils me-1"></i>
                    Edit Menu Recipes
                </Link>
            </div>

            {feedbackMsg && (
                <div
                    className="alert py-2 px-3 small mb-3"
                    style={{
                        backgroundColor: "#dfeee4",
                        borderColor: "var(--brand-success)",
                    }}
                >
                    <i className="fa-solid fa-circle-check text-success me-2"></i>
                    {feedbackMsg}
                </div>
            )}
            {errorMsg && (
                <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
                    {errorMsg}
                </div>
            )}

            <div className={`${styles.panelCard} mb-4`}>
                <h2 className="h5 fw-bold mb-1">Add Inventory Item</h2>
                <p className="small text-muted mb-3">
                    Add stock manually; a barcode is optional.
                </p>
                <form onSubmit={handleCreateIngredient}>
                    <div className="row g-2 align-items-end">
                        <div className="col-12 col-md-2">
                            <label className="form-label small fw-bold">Item Code</label>
                            <input
                                className="form-control form-control-sm"
                                value={newSku}
                                onChange={(event) => setNewSku(event.target.value)}
                                maxLength={40}
                                required
                            />
                        </div>
                        <div className="col-12 col-md-2">
                            <label className="form-label small fw-bold">Name</label>
                            <input
                                className="form-control form-control-sm"
                                value={newName}
                                onChange={(event) => setNewName(event.target.value)}
                                maxLength={120}
                                required
                            />
                        </div>
                        <div className="col-6 col-md-2">
                            <label className="form-label small fw-bold">Category</label>
                            <input
                                className="form-control form-control-sm"
                                value={newCategory}
                                onChange={(event) => setNewCategory(event.target.value)}
                                maxLength={80}
                                required
                            />
                        </div>
                        <div className="col-6 col-md-1">
                            <label className="form-label small fw-bold">Unit</label>
                            <input
                                className="form-control form-control-sm"
                                value={newUnit}
                                onChange={(event) => setNewUnit(event.target.value)}
                                maxLength={24}
                                required
                            />
                        </div>
                        <div className="col-6 col-md-1">
                            <label className="form-label small fw-bold">Opening Stock</label>
                            <input
                                type="number"
                                min="0"
                                step="0.001"
                                className="form-control form-control-sm"
                                value={newQuantity}
                                onChange={(event) => setNewQuantity(event.target.value)}
                                {...numericInputProps()}
                                required
                            />
                        </div>
                        <div className="col-6 col-md-1">
                            <label className="form-label small fw-bold">Alert At</label>
                            <input
                                type="number"
                                min="0"
                                step="0.001"
                                className="form-control form-control-sm"
                                value={newThreshold}
                                onChange={(event) => setNewThreshold(event.target.value)}
                                {...numericInputProps()}
                                required
                            />
                        </div>
                        <div className="col-8 col-md-2">
                            <label className="form-label small fw-bold">Expiration</label>
                            <input
                                type="date"
                                className="form-control form-control-sm"
                                value={newExpiration}
                                onChange={(event) => setNewExpiration(event.target.value)}
                            />
                        </div>
                        <div className="col-4 col-md-1">
                            <button type="submit" className="btn btn-sm btn-dark w-100">
                                Add
                            </button>
                        </div>
                    </div>
                </form>
            </div>

            <div className={`${styles.panelCard} mb-4`}>
                <div className="row g-2 mb-3">
                    <div className="col-12 col-md-6">
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Search ingredient name or barcode..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="col-12 col-md-6">
                        <select
                            className="form-select form-select-sm"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Stock Statuses</option>
                            <option value="In Stock">In Stock</option>
                            <option value="Low Stock">Low Stock</option>
                            <option value="Out of Stock">Out of Stock</option>
                            <option value="Expiring Soon">Expiring Soon</option>
                        </select>
                    </div>
                </div>

                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 bg-white">
                        <thead>
                            <tr>
                                <th>Ingredient</th>
                                <th>Code &amp; Batch</th>
                                <th>Current Stock</th>
                                <th>Low-Stock Alert At</th>
                                <th>Expiration Date</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStock.map((item) => {
                                const status = getStockBadgeStatus(item);
                                return (
                                    <tr key={item.id}>
                                        <td className="fw-semibold">
                                            {item.name}
                                        </td>
                                        <td className="small text-muted">
                                            {item.sku}
                                            <div>{item.batchNumber}</div>
                                        </td>
                                        <td>
                                            <strong>{item.quantity}</strong>{" "}
                                            {item.unit}
                                        </td>
                                        <td className="small">
                                            {item.lowStockThreshold} {item.unit}
                                        </td>
                                        <td className="small">
                                            {item.expirationDate}
                                        </td>
                                        <td>
                                            <span
                                                className={`badge ${
                                                    status === "Out of Stock"
                                                        ? "bg-danger"
                                                        : status === "Low Stock"
                                                          ? "bg-warning text-dark"
                                                          : status ===
                                                              "Expiring Soon"
                                                            ? "bg-info text-dark"
                                                            : "bg-success"
                                                }`}
                                            >
                                                {status}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="d-flex flex-wrap gap-1">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-dark"
                                                    onClick={() =>
                                                        openAdjustModal(item)
                                                    }
                                                >
                                                    Edit / Adjust
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-danger"
                                                    onClick={() =>
                                                        handleArchiveIngredient(item)
                                                    }
                                                >
                                                    Archive
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={styles.panelCard}>
                <h2 className="h5 fw-bold mb-1">
                    Recent Manual Stock Adjustments
                </h2>
                <p className="small text-muted mb-3">
                    Record of stock additions, spoilage removals, and count
                    corrections
                </p>

                <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0 bg-white">
                        <thead>
                            <tr>
                                <th>Date &amp; Time</th>
                                <th>Ingredient</th>
                                <th>Change</th>
                                <th>Reason Note</th>
                                <th>Updated By</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stockAdjustments.map((adj) => (
                                <tr key={adj.id}>
                                    <td className="small text-muted">
                                        {adj.timestamp}
                                    </td>
                                    <td className="fw-semibold small">
                                        {adj.ingredientName}
                                    </td>
                                    <td
                                        className={`fw-bold small ${
                                            adj.change.startsWith("+")
                                                ? "text-success"
                                                : "text-danger"
                                        }`}
                                    >
                                        {adj.change}
                                    </td>
                                    <td className="small">{adj.reason}</td>
                                    <td className="small text-muted">
                                        {adj.by}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {editingItem && (
                <div className={styles.modalBackdrop}>
                    <div className={styles.modalBox}>
                        <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                            <h2 className="h5 fw-bold mb-0">
                                Adjust {editingItem.name}
                            </h2>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setEditingItem(null)}
                            ></button>
                        </div>

                        <form onSubmit={handleSaveAdjustment}>
                            <div className="p-2 px-3 rounded bg-light border mb-3 small">
                                Current Stock:{" "}
                                <strong>
                                    {editingItem.quantity} {editingItem.unit}
                                </strong>
                            </div>

                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Quantity to Adjust
                                </label>
                                <input
                                    type="number"
                                    className="form-control"
                                    min="0"
                                    step="0.001"
                                    value={deltaQty}
                                    onChange={(e) =>
                                        setDeltaQty(e.target.value)
                                    }
                                    {...numericInputProps()}
                                />
                                <div className="d-flex gap-3 mt-2">
                                    {["add", "remove"].map((direction) => (
                                        <label
                                            key={direction}
                                            className="form-check"
                                        >
                                            <input
                                                type="radio"
                                                className="form-check-input"
                                                name="adjustment-direction"
                                                checked={adjustmentDirection === direction}
                                                onChange={() =>
                                                    setAdjustmentDirection(direction)
                                                }
                                            />
                                            <span className="form-check-label text-capitalize">
                                                {direction} stock
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="row g-2 mb-3">
                                <div className="col-12">
                                    <label className="form-label small fw-bold">
                                        Item Name
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        value={nextName}
                                        onChange={(event) => setNextName(event.target.value)}
                                        maxLength={120}
                                        required
                                    />
                                </div>
                                <div className="col-4">
                                    <label className="form-label small fw-bold">
                                        Category
                                    </label>
                                    <input
                                        className="form-control"
                                        value={nextCategory}
                                        onChange={(event) => setNextCategory(event.target.value)}
                                        maxLength={80}
                                        required
                                    />
                                </div>
                                <div className="col-4">
                                    <label className="form-label small fw-bold">
                                        Unit
                                    </label>
                                    <input
                                        className="form-control"
                                        value={nextUnit}
                                        onChange={(event) => setNextUnit(event.target.value)}
                                        maxLength={24}
                                        required
                                    />
                                </div>
                                <div className="col-4">
                                    <label className="form-label small fw-bold">
                                        Low-Stock Alert At
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        className="form-control"
                                        value={nextThreshold}
                                        onChange={(e) => setNextThreshold(e.target.value)}
                                        {...numericInputProps()}
                                    />
                                </div>
                            </div>

                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Reason Note
                                </label>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="e.g. New delivery or expired items removed"
                                    value={reasonNote}
                                    onChange={(e) =>
                                        setReasonNote(e.target.value)
                                    }
                                />
                            </div>

                            <div className="row g-2 mb-3">
                                <div className="col-6">
                                    <label className="form-label small fw-bold">
                                        Expiration Date
                                    </label>
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={nextExpDate}
                                        onChange={(e) =>
                                            setNextExpDate(e.target.value)
                                        }
                                    />
                                </div>
                                <div className="col-6">
                                </div>
                            </div>

                            <button
                                type="submit"
                                className={`${styles.btnPrimary} w-100`}
                            >
                                Save Stock Update
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
