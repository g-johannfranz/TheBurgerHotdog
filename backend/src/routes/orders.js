import { randomUUID } from "node:crypto";
import { Router } from "express";
import { writeAuditLog } from "../lib/audit.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { throwDatabaseError } from "../lib/databaseError.js";
import { HttpError } from "../lib/httpError.js";
import {
    finiteNumber,
    isoDate,
    oneOf,
    optionalEmail,
    requiredString,
} from "../lib/validation.js";
import { supabase } from "../lib/supabase.js";

const router = Router();
const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseItems(items) {
    if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
        throw new HttpError(400, "Add at least one menu item to the order.", "INVALID_INPUT");
    }

    return items.map((item, index) => {
        const menuItemId = requiredString(item?.menuItemId, `Item ${index + 1}`, {
            maxLength: 64,
        });
        if (!UUID_PATTERN.test(menuItemId)) {
            throw new HttpError(400, "A menu item is no longer available. Refresh the menu and try again.", "INVALID_INPUT");
        }

        const quantity = finiteNumber(item.quantity, "Quantity", {
            min: 1,
            integer: true,
        });
        if (quantity > 100) {
            throw new HttpError(400, "An item quantity cannot exceed 100.", "INVALID_NUMBER");
        }
        const modifierCodes = item.modifierCodes ?? [];
        if (
            !Array.isArray(modifierCodes) ||
            modifierCodes.length > 10 ||
            modifierCodes.some(
                (code) => typeof code !== "string" || code.length > 40,
            )
        ) {
            throw new HttpError(400, "The selected add-ons are invalid.", "INVALID_INPUT");
        }

        return {
            menuItemId,
            quantity,
            notes:
                typeof item.notes === "string"
                    ? item.notes.trim().slice(0, 200)
                    : "",
            modifierCodes: [...new Set(modifierCodes)],
        };
    });
}

async function createOrder(request, source) {
    const diningMode = oneOf(request.body?.diningMode, "Dining option", [
        "dine_in",
        "take_out",
    ]);
    const paymentMethod = oneOf(request.body?.paymentMethod, "Payment option", [
        "cash",
        "online",
    ]);
    const paymentChannel =
        paymentMethod === "cash"
            ? "cash"
            : oneOf(request.body?.paymentChannel || "qr_ph", "Online payment option", [
                  "qr_ph",
                  "gcash",
                  "maya",
                  "card",
                  "other",
              ]);
    if (paymentMethod === "online") {
        const { data: paymentSetting, error: settingError } = await supabase
            .from("service_settings")
            .select("is_enabled")
            .eq("channel", "payment")
            .maybeSingle();
        if (settingError) throwDatabaseError(settingError);
        if (paymentSetting && !paymentSetting.is_enabled) {
            throw new HttpError(
                409,
                "Online checkout is currently unavailable. Choose cash or ask an employee for help.",
                "PAYMENT_UNAVAILABLE",
            );
        }
    }
    const customerEmail = optionalEmail(
        request.body?.customerEmail,
        "Customer email",
    );
    const customerName =
        typeof request.body?.customerName === "string"
            ? request.body.customerName.trim().slice(0, 120)
            : "Walk-in Customer";
    const customerPhone =
        typeof request.body?.customerPhone === "string"
            ? request.body.customerPhone.trim().slice(0, 40)
            : "";
    const items = parseItems(request.body?.items);
    const idempotencyKey = request.body?.idempotencyKey || randomUUID();
    if (!UUID_PATTERN.test(idempotencyKey)) {
        throw new HttpError(400, "The order request is invalid. Please try again.", "INVALID_INPUT");
    }

    let amountTendered = null;
    if (paymentMethod === "cash" && source === "employee_pos") {
        amountTendered = finiteNumber(
            request.body?.amountTendered,
            "Cash received",
            { min: 0.01 },
        );
    } else if (request.body?.amountTendered !== undefined) {
        amountTendered = finiteNumber(
            request.body.amountTendered,
            "Cash received",
            { min: 0 },
        );
    }

    const { data, error } = await supabase.rpc("create_order_with_payment", {
        p_source: source,
        p_dining_mode: diningMode,
        p_payment_method: paymentMethod,
        p_payment_channel: paymentChannel,
        p_customer_name: customerName,
        p_customer_phone: customerPhone || null,
        p_customer_email: customerEmail,
        p_created_by: request.user?.id || null,
        p_idempotency_key: idempotencyKey,
        p_amount_tendered: amountTendered,
        p_items: items,
    });
    if (error) throwDatabaseError(error);
    return data;
}

router.post("/kiosk/orders", async (request, response) => {
    const order = await createOrder(request, "customer_kiosk");
    response.status(201).json({ order });
});

router.use("/orders", authenticate, requireRole("employee", "admin"));

router.post("/orders", async (request, response) => {
    const order = await createOrder(request, "employee_pos");
    response.status(201).json({ order });
});

router.get("/orders", async (_request, response) => {
    const { data, error } = await supabase
        .from("orders")
        .select(
            "id, order_number, source, status, dining_mode, customer_name, customer_phone, customer_email, total_amount, created_at, cancel_reason, order_items(id, item_name_snapshot, quantity, unit_price, special_note), order_notifications(id, channel, status, created_at), payment_transactions(id, transaction_number, payment_method, payment_channel, status, amount, amount_tendered, change_given, payment_reference, paid_at)",
        )
        .order("created_at", { ascending: false });
    if (error) throwDatabaseError(error);
    response.json({ orders: data });
});

router.patch(
    "/orders/:orderId/notifications",
    authenticate,
    requireRole("employee", "admin"),
    async (request, response) => {
        const orderId = requiredString(request.params.orderId, "Order ID", {
            maxLength: 64,
        });
        if (!UUID_PATTERN.test(orderId)) {
            throw new HttpError(400, "Order ID is invalid.", "INVALID_INPUT");
        }
        const email = optionalEmail(request.body?.customerEmail, "Customer email");
        const customerName =
            typeof request.body?.customerName === "string"
                ? request.body.customerName.trim().slice(0, 120)
                : undefined;
        const customerPhone =
            typeof request.body?.customerPhone === "string"
                ? request.body.customerPhone.trim().slice(0, 40) || null
                : undefined;
        const updates = { customer_email: email };
        if (customerName !== undefined) updates.customer_name = customerName;
        if (customerPhone !== undefined) updates.customer_phone = customerPhone;

        const { data: order, error: updateError } = await supabase
            .from("orders")
            .update(updates)
            .eq("id", orderId)
            .select("id, order_number")
            .maybeSingle();
        if (updateError) throwDatabaseError(updateError);
        if (!order) throw new HttpError(404, "Order was not found.", "NOT_FOUND");

        if (email) {
            const { error } = await supabase.from("order_notifications").insert({
                order_id: orderId,
                notification_type: "order_confirmation",
                channel: "email",
                recipient: email,
                status: "requested",
            });
            if (error) throwDatabaseError(error);
        }
        await writeAuditLog({
            actorProfileId: request.user.id,
            actionType: "order.notification_requested",
            targetType: "order",
            targetId: orderId,
            summary: `Order ${order.order_number} customer details updated.`,
            metadata: { emailProvided: Boolean(email) },
        });
        response.status(204).end();
    },
);

router.patch(
    "/orders/:orderId/status",
    requireRole("employee", "admin"),
    async (request, response) => {
    const orderId = requiredString(request.params.orderId, "Order ID", {
        maxLength: 64,
    });
    if (!UUID_PATTERN.test(orderId)) {
        throw new HttpError(400, "Order ID is invalid.", "INVALID_INPUT");
    }
    const nextStatus = oneOf(request.body?.status, "Order status", [
        "preparing",
        "ready",
        "completed",
        "cancelled",
    ]);
    if (nextStatus === "cancelled" && request.user.role !== "admin") {
        throw new HttpError(403, "Only an Admin can cancel an order.", "FORBIDDEN");
    }
    const reason =
        typeof request.body?.reason === "string"
            ? request.body.reason.trim().slice(0, 500)
            : "";
    const refundConfirmed = request.body?.refundConfirmed === true;

    const { data, error } = await supabase.rpc("set_order_status", {
        p_order_id: orderId,
        p_next_status: nextStatus,
        p_reason: reason,
        p_refund_confirmed: refundConfirmed,
        p_actor_id: request.user.id,
    });
    if (error) throwDatabaseError(error);
    response.json({ order: data });
    },
);

router.use("/payments", authenticate, requireRole("employee", "admin"));
router.post("/payments/:paymentId/confirm", requireRole("employee", "admin"), async (request, response) => {
    const paymentId = requiredString(request.params.paymentId, "Payment ID", {
        maxLength: 64,
    });
    if (!UUID_PATTERN.test(paymentId)) {
        throw new HttpError(400, "Payment ID is invalid.", "INVALID_INPUT");
    }
    const amountTendered =
        request.body?.amountTendered === undefined ||
        request.body?.amountTendered === null
            ? null
            : finiteNumber(request.body.amountTendered, "Cash received", {
                  min: 0.01,
              });

    const { data, error } = await supabase.rpc("confirm_order_payment", {
        p_payment_id: paymentId,
        p_actor_id: request.user.id,
        p_amount_tendered: amountTendered,
    });
    if (error) throwDatabaseError(error);
    response.json({ order: data });
});

router.use("/transactions", authenticate, requireRole("employee", "admin"));
router.get("/transactions", async (_request, response) => {
    const { data, error } = await supabase
        .from("payment_transactions")
        .select(
            "id, transaction_number, order_id, payment_method, payment_channel, status, amount, amount_tendered, change_given, payment_reference, paid_at, created_at, orders(order_number, customer_name, customer_email, dining_mode, order_items(item_name_snapshot, quantity, unit_price))",
        )
        .order("created_at", { ascending: false });
    if (error) throwDatabaseError(error);
    response.json({ transactions: data });
});

router.use("/reports", authenticate, requireRole("employee", "admin"));
router.get("/reports/daily-products", async (request, response) => {
    const date = isoDate(request.query.date, "Selling date");
    const { data, error } = await supabase
        .from("daily_product_orders")
        .select("selling_date, menu_item_id, product_name, category_name, quantity_ordered, order_count, sales_amount")
        .eq("selling_date", date)
        .order("quantity_ordered", { ascending: false });
    if (error) throwDatabaseError(error);
    response.json({ products: data });
});

router.get("/reports/sales-trend", async (request, response) => {
    const from = isoDate(request.query.from, "Start date");
    const to = isoDate(request.query.to, "End date");
    if (from > to) {
        throw new HttpError(400, "Choose a valid sales date range.", "INVALID_INPUT");
    }
    const { data, error } = await supabase
        .from("sales_by_selling_date")
        .select("selling_date, sales_amount, paid_transaction_count, paid_order_count")
        .gte("selling_date", from)
        .lte("selling_date", to)
        .order("selling_date");
    if (error) throwDatabaseError(error);
    response.json({ sellingDates: data });
});

export default router;
