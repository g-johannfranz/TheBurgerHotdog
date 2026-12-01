import { randomUUID } from "node:crypto";
import { Router } from "express";
import { writeAuditLog } from "../lib/audit.js";
import { throwDatabaseError } from "../lib/databaseError.js";
import { HttpError } from "../lib/httpError.js";
import {
    finiteNumber,
    oneOf,
    optionalEmail,
    requiredEmail,
    requiredString,
    strongPassword,
} from "../lib/validation.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { supabase } from "../lib/supabase.js";

const router = Router();
const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const channels = ["payment", "email", "sms"];

router.use("/admin", authenticate, requireRole("admin"));
router.use("/employee", authenticate, requireRole("employee", "admin"));

router.get("/admin/users", async (_request, response) => {
    const { data, error } = await supabase
        .from("profiles")
        .select(
            "id, employee_code, role, full_name, email, phone, station, is_active, last_login_at",
        )
        .order("full_name");
    if (error) throwDatabaseError(error);
    response.json({ users: data });
});

router.post("/admin/users", async (request, response) => {
    const fullName = requiredString(request.body?.fullName, "Full name", {
        maxLength: 120,
    });
    const email = requiredEmail(request.body?.email);
    const password = strongPassword(request.body?.password);
    const phone =
        typeof request.body?.phone === "string"
            ? request.body.phone.trim().slice(0, 40)
            : "";
    const station = requiredString(
        request.body?.station || "Counter 1",
        "Assigned station",
        { maxLength: 80 },
    );
    const employeeCode = `EMP-${randomUUID().slice(0, 6).toUpperCase()}`;

    const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
    });
    if (error || !data.user) {
        if (error?.code === "email_exists") {
            throw new HttpError(409, "An account already uses that email.", "DUPLICATE_RECORD");
        }
        console.error("Employee account creation failed:", error?.message);
        throw new HttpError(500, "The employee account could not be created.", "ACCOUNT_CREATE_FAILED");
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .update({
            employee_code: employeeCode,
            role: "employee",
            full_name: fullName,
            email,
            phone: phone || null,
            station,
            is_active: true,
        })
        .eq("id", data.user.id)
        .select(
            "id, employee_code, role, full_name, email, phone, station, is_active, last_login_at",
        )
        .single();

    if (profileError) {
        const { error: deleteError } = await supabase.auth.admin.deleteUser(
            data.user.id,
        );
        if (deleteError) {
            console.error("Employee account rollback failed:", deleteError.message);
        }
        throwDatabaseError(profileError);
    }

    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "account.employee_created",
        targetType: "profile",
        targetId: profile.id,
        summary: `Employee account ${profile.full_name} created.`,
        metadata: { email, employeeCode, station },
    });
    response.status(201).json({ user: profile });
});

router.patch("/admin/users/:profileId", async (request, response) => {
    const profileId = request.params.profileId;
    if (!UUID_PATTERN.test(profileId)) {
        throw new HttpError(400, "Account ID is invalid.", "INVALID_INPUT");
    }
    const updates = {};
    if (request.body?.fullName !== undefined) {
        updates.full_name = requiredString(request.body.fullName, "Full name", {
            maxLength: 120,
        });
    }
    if (request.body?.email !== undefined) {
        updates.email = requiredEmail(request.body.email);
    }
    if (request.body?.phone !== undefined) {
        updates.phone =
            typeof request.body.phone === "string"
                ? request.body.phone.trim().slice(0, 40) || null
                : null;
    }
    if (request.body?.station !== undefined) {
        updates.station = requiredString(request.body.station, "Station", {
            maxLength: 80,
        });
    }
    if (request.body?.isActive !== undefined) {
        if (typeof request.body.isActive !== "boolean") {
            throw new HttpError(400, "Account status must be active or inactive.", "INVALID_INPUT");
        }
        updates.is_active = request.body.isActive;
    }
    if (!Object.keys(updates).length) {
        throw new HttpError(400, "Add at least one account detail to update.", "INVALID_INPUT");
    }

    let previousEmail;
    if (updates.email) {
        const { data: currentProfile, error: currentError } = await supabase
            .from("profiles")
            .select("id, email")
            .eq("id", profileId)
            .eq("role", "employee")
            .maybeSingle();
        if (currentError) throwDatabaseError(currentError);
        if (!currentProfile) {
            throw new HttpError(404, "Employee account was not found.", "NOT_FOUND");
        }
        previousEmail = currentProfile.email;
        const { error: authUpdateError } =
            await supabase.auth.admin.updateUserById(profileId, {
                email: updates.email,
                email_confirm: true,
            });
        if (authUpdateError) throwDatabaseError(authUpdateError);
    }

    const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", profileId)
        .eq("role", "employee")
        .select(
            "id, employee_code, role, full_name, email, phone, station, is_active, last_login_at",
        )
        .maybeSingle();
    if (error) {
        if (updates.email && previousEmail) {
            const { error: rollbackError } =
                await supabase.auth.admin.updateUserById(profileId, {
                    email: previousEmail,
                    email_confirm: true,
                });
            if (rollbackError) {
                console.error(
                    "Employee email rollback failed:",
                    rollbackError.message,
                );
            }
        }
        throwDatabaseError(error);
    }
    if (!data) throw new HttpError(404, "Employee account was not found.", "NOT_FOUND");

    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "account.employee_updated",
        targetType: "profile",
        targetId: profileId,
        summary: `Employee account ${data.full_name} updated.`,
        metadata: updates,
    });
    response.json({ user: data });
});

router.put("/admin/users/:profileId/password", async (request, response) => {
    const profileId = request.params.profileId;
    if (!UUID_PATTERN.test(profileId)) {
        throw new HttpError(400, "Account ID is invalid.", "INVALID_INPUT");
    }
    const password = strongPassword(request.body?.password, "New password");
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", profileId)
        .eq("role", "employee")
        .maybeSingle();
    if (profileError) throwDatabaseError(profileError);
    if (!profile) throw new HttpError(404, "Employee account was not found.", "NOT_FOUND");

    const { error } = await supabase.auth.admin.updateUserById(profileId, {
        password,
    });
    if (error) throwDatabaseError(error);
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "account.password_reset",
        targetType: "profile",
        targetId: profileId,
        summary: `Password reset for ${profile.full_name}.`,
    });
    response.status(204).end();
});

router.get("/admin/auth-events", async (_request, response) => {
    const { data, error } = await supabase
        .from("auth_audit_events")
        .select(
            "id, profile_id, attempted_role, event_type, occurred_at, profiles(full_name, email, employee_code)",
        )
        .order("occurred_at", { ascending: false })
        .limit(100);
    if (error) throwDatabaseError(error);
    response.json({ events: data });
});

router.get("/admin/notifications", async (_request, response) => {
    const { data, error } = await supabase
        .from("order_notifications")
        .select(
            "id, order_id, notification_type, channel, recipient, status, created_at, orders(order_number)",
        )
        .order("created_at", { ascending: false })
        .limit(100);
    if (error) throwDatabaseError(error);
    response.json({ notifications: data });
});

router.get("/admin/audit-logs", async (request, response) => {
    const limit = Math.min(
        finiteNumber(request.query.limit || 100, "Result limit", {
            min: 1,
            integer: true,
        }),
        500,
    );
    const { data, error } = await supabase
        .from("admin_action_logs")
        .select(
            "id, actor_profile_id, action_type, target_type, target_id, summary, metadata, created_at, profiles(full_name, email, role, employee_code)",
        )
        .order("created_at", { ascending: false })
        .limit(limit);
    if (error) throwDatabaseError(error);
    response.json({ logs: data });
});

router.get("/admin/menu-items", async (_request, response) => {
    const [menuResult, stockResult] = await Promise.all([
        supabase
            .from("menu_items")
            .select(
                "id, menu_code, name, description, price, icon_key, is_featured, is_active, menu_categories(name), menu_recipes(ingredient_id, quantity_per_item, ingredients(id, name))",
            )
            .order("name"),
        supabase
            .from("ingredient_stock_summary")
            .select("id, name, quantity_on_hand"),
    ]);
    if (menuResult.error) throwDatabaseError(menuResult.error);
    if (stockResult.error) throwDatabaseError(stockResult.error);

    const stockById = new Map(
        stockResult.data.map((ingredient) => [
            ingredient.id,
            Number(ingredient.quantity_on_hand),
        ]),
    );
    response.json({
        menuItems: menuResult.data.map((row) => {
            const recipe = (row.menu_recipes || []).map((entry) => ({
                ingredientId: entry.ingredient_id,
                qty: Number(entry.quantity_per_item),
            }));
            const servingsAvailable =
                recipe.length > 0
                    ? Math.min(
                          ...recipe.map((entry) =>
                              Math.floor(
                                  (stockById.get(entry.ingredientId) || 0) /
                                      entry.qty,
                              ),
                          ),
                      )
                    : 0;
            return {
                id: row.id,
                code: row.menu_code,
                name: row.name,
                category: row.menu_categories?.name || "",
                price: Number(row.price),
                description: row.description,
                featured: row.is_featured,
                icon: row.icon_key || "fa-burger",
                active: row.is_active,
                recipe,
                servingsAvailable,
                inStock: row.is_active && servingsAvailable > 0,
            };
        }),
    });
});

router.post("/admin/menu-items", async (request, response) => {
    const name = requiredString(request.body?.name, "Item name", {
        maxLength: 120,
    });
    const categoryName = requiredString(request.body?.category, "Category", {
        maxLength: 80,
    });
    const price = finiteNumber(request.body?.price, "Price", { min: 0.01 });
    const description =
        typeof request.body?.description === "string"
            ? request.body.description.trim().slice(0, 500)
            : "";

    let { data: category, error: categoryError } = await supabase
        .from("menu_categories")
        .select("id")
        .eq("name", categoryName)
        .maybeSingle();
    if (categoryError) throwDatabaseError(categoryError);
    if (!category) {
        const { data, error } = await supabase
            .from("menu_categories")
            .insert({ name: categoryName })
            .select("id")
            .single();
        if (error) throwDatabaseError(error);
        category = data;
    }

    const menuCode = `MENU-${randomUUID().slice(0, 8).toUpperCase()}`;
    const { data, error } = await supabase
        .from("menu_items")
        .insert({
            menu_code: menuCode,
            category_id: category.id,
            name,
            description,
            price,
            is_active: true,
        })
        .select("id, menu_code, name, description, price, is_active")
        .single();
    if (error) throwDatabaseError(error);
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "menu.item_created",
        targetType: "menu_item",
        targetId: data.id,
        summary: `Menu item ${data.name} created.`,
        metadata: { category: categoryName, price },
    });
    response.status(201).json({ menuItem: data });
});

router.patch("/admin/menu-items/:menuItemId", async (request, response) => {
    const menuItemId = request.params.menuItemId;
    if (!UUID_PATTERN.test(menuItemId)) {
        throw new HttpError(400, "Menu item ID is invalid.", "INVALID_INPUT");
    }
    const updates = {};
    if (request.body?.name !== undefined) {
        updates.name = requiredString(request.body.name, "Item name", {
            maxLength: 120,
        });
    }
    if (request.body?.description !== undefined) {
        updates.description =
            typeof request.body.description === "string"
                ? request.body.description.trim().slice(0, 500)
                : "";
    }
    if (request.body?.price !== undefined) {
        updates.price = finiteNumber(request.body.price, "Price", { min: 0.01 });
    }
    if (request.body?.active !== undefined) {
        if (typeof request.body.active !== "boolean") {
            throw new HttpError(400, "Menu availability must be active or inactive.", "INVALID_INPUT");
        }
        updates.is_active = request.body.active;
    }
    if (!Object.keys(updates).length) {
        throw new HttpError(400, "Add at least one menu detail to update.", "INVALID_INPUT");
    }

    const { data, error } = await supabase
        .from("menu_items")
        .update(updates)
        .eq("id", menuItemId)
        .select("id, name, price, is_active")
        .maybeSingle();
    if (error) throwDatabaseError(error);
    if (!data) throw new HttpError(404, "Menu item was not found.", "NOT_FOUND");
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "menu.item_updated",
        targetType: "menu_item",
        targetId: menuItemId,
        summary: `Menu item ${data.name} updated.`,
        metadata: updates,
    });
    response.json({ menuItem: data });
});

router.put("/admin/menu-items/:menuItemId/recipe", async (request, response) => {
    const menuItemId = request.params.menuItemId;
    if (!UUID_PATTERN.test(menuItemId)) {
        throw new HttpError(400, "Menu item ID is invalid.", "INVALID_INPUT");
    }
    const recipe = request.body?.recipe;
    if (!Array.isArray(recipe) || recipe.length > 100) {
        throw new HttpError(400, "Add a valid list of recipe ingredients.", "INVALID_INPUT");
    }
    const normalized = recipe.map((item) => {
        const ingredientId = requiredString(item?.ingredientId, "Ingredient", {
            maxLength: 64,
        });
        if (!UUID_PATTERN.test(ingredientId)) {
            throw new HttpError(400, "An ingredient selection is invalid.", "INVALID_INPUT");
        }
        return {
            ingredientId,
            quantity: finiteNumber(item.quantity, "Recipe quantity", {
                min: 0.001,
            }),
        };
    });
    const { error } = await supabase.rpc("replace_menu_recipe", {
        p_menu_item_id: menuItemId,
        p_recipe: normalized,
        p_actor_id: request.user.id,
    });
    if (error) throwDatabaseError(error);
    response.status(204).end();
});

router.get("/admin/settings", async (_request, response) => {
    const { data, error } = await supabase
        .from("service_settings")
        .select(
            "id, channel, provider_name, is_enabled, account_name, sender_name, sender_email, sender_id, connection_status",
        )
        .order("channel");
    if (error) throwDatabaseError(error);
    response.json({ settings: data });
});

router.patch("/admin/settings/:channel", async (request, response) => {
    const channel = request.params.channel;
    if (!channels.includes(channel)) {
        throw new HttpError(400, "That setting is not supported.", "INVALID_INPUT");
    }
    const updates = { channel, updated_by: request.user.id };
    const stringFields = {
        providerName: "provider_name",
        accountName: "account_name",
        senderName: "sender_name",
        senderId: "sender_id",
    };
    for (const [field, column] of Object.entries(stringFields)) {
        if (request.body?.[field] !== undefined) {
            updates[column] =
                typeof request.body[field] === "string"
                    ? request.body[field].trim().slice(0, 120) || null
                    : null;
        }
    }
    if (request.body?.senderEmail !== undefined) {
        updates.sender_email = optionalEmail(
            request.body.senderEmail,
            "Sender email",
        );
    }
    if (request.body?.isEnabled !== undefined) {
        if (typeof request.body.isEnabled !== "boolean") {
            throw new HttpError(400, "Service availability must be on or off.", "INVALID_INPUT");
        }
        updates.is_enabled = request.body.isEnabled;
    }
    if (request.body?.connectionStatus !== undefined) {
        updates.connection_status = oneOf(
            request.body.connectionStatus,
            "Connection status",
            ["unknown", "connected", "disconnected", "failed"],
        );
    }

    const { data, error } = await supabase
        .from("service_settings")
        .upsert(updates, { onConflict: "channel" })
        .select()
        .single();
    if (error) throwDatabaseError(error);
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "settings.service_updated",
        targetType: "service_setting",
        targetId: data.id,
        summary: `${channel} service settings updated.`,
        metadata: updates,
    });
    response.json({ setting: data });
});

router.get("/employee/preferences", async (request, response) => {
    const { data, error } = await supabase
        .from("employee_preferences")
        .select("sound_alerts, default_dining_mode, auto_return_welcome")
        .eq("profile_id", request.user.id)
        .maybeSingle();
    if (error) throwDatabaseError(error);
    response.json({
        preferences: data || {
            sound_alerts: true,
            default_dining_mode: "dine_in",
            auto_return_welcome: false,
        },
    });
});

router.patch("/employee/preferences", async (request, response) => {
    const updates = { profile_id: request.user.id };
    for (const [field, column] of [
        ["soundAlerts", "sound_alerts"],
        ["autoReturnWelcome", "auto_return_welcome"],
    ]) {
        if (request.body?.[field] !== undefined) {
            if (typeof request.body[field] !== "boolean") {
                throw new HttpError(400, `${field} must be on or off.`, "INVALID_INPUT");
            }
            updates[column] = request.body[field];
        }
    }
    if (request.body?.defaultDiningMode !== undefined) {
        updates.default_dining_mode = request.body.defaultDiningMode;
        if (!["dine_in", "take_out"].includes(updates.default_dining_mode)) {
            throw new HttpError(400, "Default dining option is invalid.", "INVALID_INPUT");
        }
    }
    if (Object.keys(updates).length === 1) {
        throw new HttpError(400, "Add at least one preference to save.", "INVALID_INPUT");
    }
    const { data, error } = await supabase
        .from("employee_preferences")
        .upsert(updates, { onConflict: "profile_id" })
        .select("sound_alerts, default_dining_mode, auto_return_welcome")
        .single();
    if (error) throwDatabaseError(error);
    response.json({ preferences: data });
});

export default router;
