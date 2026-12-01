import { useMemo, useRef, useState } from "react";
import {
    getIngredientStatus,
    useEmployeeData,
} from "../../context/EmployeeDataContext";
import { numericInputProps } from "../../lib/validation";
import styles from "./EmployeeInventory.module.css";

export default function EmployeeInventory() {
    const { ingredients, scanLogs, sampleBarcodes, logInventoryScan } =
        useEmployeeData();

    const codeInputRef = useRef(null);
    const [scannedCode, setScannedCode] = useState("");
    const [productName, setProductName] = useState("");
    const [expirationDate, setExpirationDate] = useState("");
    const [quantity, setQuantity] = useState("10");
    const [scanMessage, setScanMessage] = useState("");
    const [scanError, setScanError] = useState(false);

    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    const applyScannedPayload = (rawInput) => {
        const clean = String(rawInput || "").trim();
        if (!clean) return;

        // Support QR format: CODE|YYYY-MM-DD|QTY or plain SKU
        const parts = clean.split("|");
        const lookupCode = parts[0].trim().toUpperCase();
        const matched = sampleBarcodes.find(
            (item) => item.code.toUpperCase() === lookupCode,
        );
        const matchedIngredient = ingredients.find(
            (ing) => ing.sku.toUpperCase() === lookupCode,
        );

        setScannedCode(lookupCode);

        if (matched) {
            setProductName(matched.productName);
            setExpirationDate(parts[1] || matched.defaultExpiration);
            setQuantity(parts[2] || String(matched.defaultQty));
            setScanMessage(
                `Scanned ${matched.productName}. Check details and save.`,
            );
        } else if (matchedIngredient) {
            setProductName(matchedIngredient.name);
            setExpirationDate(parts[1] || matchedIngredient.expirationDate);
            setQuantity(parts[2] || "10");
            setScanMessage(
                `Scanned ${matchedIngredient.name}. Check details and save.`,
            );
        } else {
            setScanMessage(
                "Barcode read. Enter the product name and expiration date below.",
            );
        }
    };

    const handleCodeKeyDown = (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            applyScannedPayload(scannedCode);
        }
    };

    const handleSaveInventory = async (e) => {
        e.preventDefault();
        if (!productName.trim()) {
            setScanMessage("Please enter or scan a product name first.");
            setScanError(true);
            return;
        }

        setScanError(false);
        try {
            await logInventoryScan({
                code: scannedCode,
                productName: productName.trim(),
                expirationDate,
                quantity,
            });
            setScanMessage(
                `Added ${quantity} ${productName.trim()} to store inventory.`,
            );
            setScannedCode("");
            setProductName("");
            setExpirationDate("");
            setQuantity("10");
            codeInputRef.current?.focus();
        } catch (error) {
            setScanMessage(error.message);
            setScanError(true);
        }
    };

    const handleClearScan = () => {
        setScannedCode("");
        setProductName("");
        setExpirationDate("");
        setQuantity("10");
        setScanMessage("");
        setScanError(false);
        codeInputRef.current?.focus();
    };

    const filteredIngredients = useMemo(() => {
        return ingredients.filter((item) => {
            const status = getIngredientStatus(item);
            const matchesStatus =
                statusFilter === "All" || status === statusFilter;
            const matchesQuery =
                item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.sku.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesStatus && matchesQuery;
        });
    }, [ingredients, searchTerm, statusFilter]);

    const getBadgeClass = (status) => {
        if (status === "Out of Stock") return styles.badgeOutStock;
        if (status === "Low Stock") return styles.badgeLowStock;
        if (status === "Expiring Soon") return styles.badgeExpiring;
        return styles.badgeInStock;
    };

    return (
        <div>
            <div className="mb-3">
                <h1 className={styles.pageTitle}>STORE INVENTORY</h1>
                <p className="text-muted small mb-0">
                    Add deliveries and monitor ingredient stock. Scan a product
                    code or enter item details manually.
                </p>
            </div>

            <div
                className={`${styles.scannerBanner} mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3`}
            >
                <div className="d-flex align-items-center gap-3">
                    <i className="fa-solid fa-box-open fs-4"></i>
                    <div>
                        <div className="fw-bold">
                            Update Inventory
                        </div>
                        <small className="opacity-75">
                            Scan a product code or choose a sample item to
                            quickly fill in its details.
                        </small>
                    </div>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    {sampleBarcodes.slice(0, 3).map((sample) => (
                        <button
                            key={sample.code}
                            type="button"
                            className="btn btn-sm btn-outline-light"
                            onClick={() => applyScannedPayload(sample.code)}
                        >
                            Sample: {sample.productName}
                        </button>
                    ))}
                </div>
            </div>

            <div className="row g-4 mb-4">
                <div className="col-12 col-lg-5">
                    <div className={styles.panelCard}>
                        <h2 className="h5 fw-bold mb-1">Scan-to-Log Stock</h2>
                        <p className="small text-muted mb-3">
                            Fields fill automatically when a code is scanned, or
                            you can type manually.
                        </p>

                        {scanMessage && (
                            <div
                                className={`alert py-2 px-3 small mb-3 ${
                                    scanError ? "alert-danger" : ""
                                }`}
                                style={{
                                    backgroundColor: scanError
                                        ? "#fbe4e1"
                                        : "#dfeee4",
                                    borderColor: scanError
                                        ? "var(--brand-danger)"
                                        : "var(--brand-success)",
                                }}
                            >
                                <i
                                    className={`fa-solid ${
                                        scanError
                                            ? "fa-circle-exclamation text-danger"
                                            : "fa-circle-check text-success"
                                    } me-2`}
                                ></i>
                                {scanMessage}
                            </div>
                        )}

                        <form onSubmit={handleSaveInventory}>
                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Scanned Barcode / QR Code
                                </label>
                                <div className="input-group">
                                    <input
                                        ref={codeInputRef}
                                        type="text"
                                        className="form-control"
                                        placeholder="Scan code or type e.g. TBH-BAC-01"
                                        value={scannedCode}
                                        onChange={(e) =>
                                            setScannedCode(e.target.value)
                                        }
                                        onKeyDown={handleCodeKeyDown}
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-dark"
                                        onClick={() =>
                                            applyScannedPayload(scannedCode)
                                        }
                                    >
                                        Lookup
                                    </button>
                                </div>
                            </div>

                            <div className="mb-3">
                                <label className="form-label small fw-bold">
                                    Product Name
                                </label>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="e.g. Crispy Bacon Strips"
                                    value={productName}
                                    onChange={(e) =>
                                        setProductName(e.target.value)
                                    }
                                    required
                                />
                            </div>

                            <div className="row g-2 mb-3">
                                <div className="col-12 col-sm-7">
                                    <label className="form-label small fw-bold">
                                        Expiration Date
                                    </label>
                                    <input
                                        type="date"
                                        className="form-control"
                                        value={expirationDate}
                                        onChange={(e) =>
                                            setExpirationDate(e.target.value)
                                        }
                                    />
                                </div>
                                <div className="col-12 col-sm-5">
                                    <label className="form-label small fw-bold">
                                        Quantity
                                    </label>
                                    <input
                                        type="number"
                                        className="form-control"
                                        min="1"
                                        value={quantity}
                                        onChange={(e) =>
                                            setQuantity(e.target.value)
                                        }
                                        {...numericInputProps()}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="d-flex flex-wrap gap-2">
                                <button
                                    type="submit"
                                    className={`${styles.btnPrimary} flex-grow-1`}
                                >
                                    <i className="fa-solid fa-floppy-disk me-2"></i>
                                    Save to Inventory
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline-dark"
                                    onClick={handleClearScan}
                                >
                                    Clear / Scan Next
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                <div className="col-12 col-lg-7">
                    <div className={`${styles.panelCard} h-100`}>
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                            <div>
                                <h2 className="h5 fw-bold mb-0">
                                    Recent Scans Log
                                </h2>
                                <small className="text-muted">
                                    Items scanned and added during this shift
                                </small>
                            </div>
                            <span className="badge bg-dark">
                                {scanLogs.length} scans
                            </span>
                        </div>

                        <div className="table-responsive">
                            <table className="table table-sm align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th>Time</th>
                                        <th>Product Name</th>
                                        <th>Qty Added</th>
                                        <th>Expiration</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {scanLogs.map((log) => (
                                        <tr key={log.id}>
                                            <td className="small text-muted">
                                                {log.timestamp}
                                            </td>
                                            <td>
                                                <div className="fw-semibold small">
                                                    {log.productName}
                                                </div>
                                                <small className="text-muted">
                                                    {log.code}
                                                </small>
                                            </td>
                                            <td className="fw-bold text-success">
                                                +{log.quantity}
                                            </td>
                                            <td className="small">
                                                {log.expirationDate}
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

            <div className={styles.panelCard}>
                <div className="row g-2 align-items-center mb-3">
                    <div className="col-12 col-md-4">
                        <h2 className="h5 fw-bold mb-0">
                            Current Ingredient Stock
                        </h2>
                    </div>
                    <div className="col-12 col-md-4">
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Search ingredient or barcode..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="col-12 col-md-4">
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
                                <th>Product Name</th>
                                <th>Code / SKU</th>
                                <th>Current Stock</th>
                                <th>Expiration Date</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredIngredients.map((item) => {
                                const status = getIngredientStatus(item);
                                return (
                                    <tr key={item.id}>
                                        <td className="fw-semibold">
                                            {item.name}
                                        </td>
                                        <td className="small text-muted">
                                            {item.sku}
                                        </td>
                                        <td>
                                            <strong>{item.quantity}</strong>{" "}
                                            {item.unit}
                                        </td>
                                        <td className="small">
                                            {item.expirationDate}
                                        </td>
                                        <td>
                                            <span
                                                className={`${styles.statusBadge} ${getBadgeClass(
                                                    status,
                                                )}`}
                                            >
                                                {status}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
