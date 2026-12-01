import { randomUUID } from "node:crypto";
import { Router } from "express";
import { writeAuditLog } from "../lib/audit.js";
import { throwDatabaseError } from "../lib/databaseError.js";
import { HttpError } from "../lib/httpError.js";
import {
    finiteNumber,
    isoDate,
    oneOf,
    requiredString,
} from "../lib/validation.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { supabase } from "../lib/supabase.js";

const router = Router();
const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const staffRoles = ["employee", "admin"];

router.use(authenticate, requireRole(...staffRoles));

router.get("/ingredients", async (_request, response) => {
    const { data, error } = await supabase
        .from("ingredients")
        .select(
            "id, sku, name, category, unit, low_stock_threshold, is_active, inventory_batches(id, batch_code, expiration_date, quantity_on_hand, received_at)",
        )
        .eq("is_active", true)
        .order("name");
    if (error) throwDatabaseError(error);

    response.json({
        ingredients: data.map((ingredient) => {
            const batches = (ingredient.inventory_batches || []).filter(
                (batch) => Number(batch.quantity_on_hand) > 0,
            );
            const quantity = batches.reduce(
                (total, batch) => total + Number(batch.quantity_on_hand),
                0,
            );
            const nextBatch = batches.sort((first, second) => {
                if (!first.expiration_date) return 1;
                if (!second.expiration_date) return -1;
                return first.expiration_date.localeCompare(
                    second.expiration_date,
                );
            })[0];
            return {
                id: ingredient.id,
                sku: ingredient.sku,
                name: ingredient.name,
                category: ingredient.category,
                unit: ingredient.unit,
                quantity,
                lowStockThreshold: Number(ingredient.low_stock_threshold),
                expirationDate: nextBatch?.expiration_date || "",
                batchNumber: nextBatch?.batch_code || "",
                active: ingredient.is_active,
            };
        }),
    });
});

router.get("/movements", async (_request, response) => {
    const { data, error } = await supabase
        .from("inventory_movements")
        .select(
            "id, movement_type, quantity_delta, reason, created_at, ingredients(name, unit), profiles(full_name)",
        )
        .order("created_at", { ascending: false })
        .limit(100);
    if (error) throwDatabaseError(error);
    response.json({ movements: data });
});

router.post("/ingredients", async (request, response) => {
    const sku = requiredString(request.body?.sku, "Item code", {
        maxLength: 40,
    }).toUpperCase();
    const name = requiredString(request.body?.name, "Item name", {
        maxLength: 120,
    });
    const category = requiredString(request.body?.category, "Category", {
        maxLength: 80,
    });
    const unit = requiredString(request.body?.unit, "Unit", { maxLength: 24 });
    const lowStockThreshold = finiteNumber(
        request.body?.lowStockThreshold ?? 0,
        "Low-stock threshold",
        { min: 0 },
    );
    const initialQuantity = finiteNumber(
        request.body?.initialQuantity ?? 0,
        "Opening stock",
        { min: 0 },
    );
    const expirationDate = isoDate(
        request.body?.expirationDate,
        "Expiration date",
        { optional: true },
    );

    const { data, error } = await supabase
        .from("ingredients")
        .insert({
            sku,
            name,
            category,
            unit,
            low_stock_threshold: lowStockThreshold,
        })
        .select("id, sku, name, category, unit, low_stock_threshold")
        .single();
    if (error) throwDatabaseError(error);

    if (initialQuantity > 0) {
        const { error: stockError } = await supabase.rpc(
            "adjust_inventory_stock",
            {
                p_ingredient_id: data.id,
                p_delta: initialQuantity,
                p_reason: "Opening stock",
                p_expiration_date: expirationDate,
                p_actor_id: request.user.id,
            },
        );
        if (stockError) {
            const { error: rollbackError } = await supabase
                .from("ingredients")
                .delete()
                .eq("id", data.id);
            if (rollbackError) {
                console.error(
                    "Inventory item creation rollback failed:",
                    rollbackError.message,
                );
            }
            throwDatabaseError(stockError);
        }
    }

    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "inventory.ingredient_created",
        targetType: "ingredient",
        targetId: data.id,
        summary: `Inventory item ${data.name} created.`,
        metadata: { sku: data.sku, category: data.category, unit: data.unit },
    });
    response.status(201).json({ ingredient: data });
});

router.patch("/ingredients/:ingredientId", async (request, response) => {
    const ingredientId = requiredString(
        request.params.ingredientId,
        "Item ID",
        { maxLength: 64 },
    );
    if (!UUID_PATTERN.test(ingredientId)) {
        throw new HttpError(400, "Item ID is invalid.", "INVALID_INPUT");
    }

    const updates = {};
    if (request.body?.name !== undefined) {
        updates.name = requiredString(request.body.name, "Item name", {
            maxLength: 120,
        });
    }
    if (request.body?.category !== undefined) {
        updates.category = requiredString(request.body.category, "Category", {
            maxLength: 80,
        });
    }
    if (request.body?.unit !== undefined) {
        updates.unit = requiredString(request.body.unit, "Unit", {
            maxLength: 24,
        });
    }
    if (request.body?.lowStockThreshold !== undefined) {
        updates.low_stock_threshold = finiteNumber(
            request.body.lowStockThreshold,
            "Low-stock threshold",
            { min: 0 },
        );
    }
    let expirationDate;
    if (request.body?.expirationDate !== undefined) {
        expirationDate = isoDate(
            request.body.expirationDate,
            "Expiration date",
            { optional: true },
        );
    }
    if (!Object.keys(updates).length && expirationDate === undefined) {
        throw new HttpError(400, "Add at least one item detail to update.", "INVALID_INPUT");
    }

    let data;
    if (Object.keys(updates).length) {
        const { data: updatedIngredient, error } = await supabase
            .from("ingredients")
            .update(updates)
            .eq("id", ingredientId)
            .select("id, sku, name, category, unit, low_stock_threshold")
            .maybeSingle();
        if (error) throwDatabaseError(error);
        if (!updatedIngredient) {
            throw new HttpError(404, "Inventory item was not found.", "NOT_FOUND");
        }
        data = updatedIngredient;
    } else {
        const { data: foundIngredient, error } = await supabase
            .from("ingredients")
            .select("id, sku, name, category, unit, low_stock_threshold")
            .eq("id", ingredientId)
            .maybeSingle();
        if (error) throwDatabaseError(error);
        if (!foundIngredient) {
            throw new HttpError(404, "Inventory item was not found.", "NOT_FOUND");
        }
        data = foundIngredient;
    }

    if (expirationDate !== undefined) {
        const { data: batch, error: batchError } = await supabase
            .from("inventory_batches")
            .select("id")
            .eq("ingredient_id", ingredientId)
            .gt("quantity_on_hand", 0)
            .order("expiration_date", { ascending: true, nullsFirst: false })
            .order("received_at", { ascending: true })
            .limit(1)
            .maybeSingle();
        if (batchError) throwDatabaseError(batchError);
        if (batch) {
            const { error: expiryError } = await supabase
                .from("inventory_batches")
                .update({ expiration_date: expirationDate })
                .eq("id", batch.id);
            if (expiryError) throwDatabaseError(expiryError);
        } else if (expirationDate) {
            throw new HttpError(
                409,
                "Add stock before setting its expiration date.",
                "NO_STOCK_BATCH",
            );
        }
    }

    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "inventory.ingredient_updated",
        targetType: "ingredient",
        targetId: ingredientId,
        summary: `Inventory item ${data.name} updated.`,
        metadata: updates,
    });
    response.json({ ingredient: data });
});

router.delete("/ingredients/:ingredientId", async (request, response) => {
    const ingredientId = requiredString(
        request.params.ingredientId,
        "Item ID",
        { maxLength: 64 },
    );
    if (!UUID_PATTERN.test(ingredientId)) {
        throw new HttpError(400, "Item ID is invalid.", "INVALID_INPUT");
    }
    const { data, error } = await supabase
        .from("ingredients")
        .update({ is_active: false })
        .eq("id", ingredientId)
        .eq("is_active", true)
        .select("id, name")
        .maybeSingle();
    if (error) throwDatabaseError(error);
    if (!data) {
        throw new HttpError(404, "Inventory item was not found.", "NOT_FOUND");
    }
    await writeAuditLog({
        actorProfileId: request.user.id,
        actionType: "inventory.ingredient_archived",
        targetType: "ingredient",
        targetId: ingredientId,
        summary: `Inventory item ${data.name} archived.`,
    });
    response.status(204).end();
});

router.post("/ingredients/:ingredientId/adjustments", async (request, response) => {
    const ingredientId = requiredString(
        request.params.ingredientId,
        "Item ID",
        { maxLength: 64 },
    );
    if (!UUID_PATTERN.test(ingredientId)) {
        throw new HttpError(400, "Item ID is invalid.", "INVALID_INPUT");
    }
    const quantity = finiteNumber(request.body?.quantity, "Quantity", {
        min: 0.001,
    });
    const direction = oneOf(request.body?.direction, "Adjustment", [
        "add",
        "remove",
    ]);
    const reason = requiredString(request.body?.reason, "Reason", {
        maxLength: 300,
    });
    const expirationDate = isoDate(
        request.body?.expirationDate,
        "Expiration date",
        { optional: true },
    );

    const { error } = await supabase.rpc("adjust_inventory_stock", {
        p_ingredient_id: ingredientId,
        p_delta: direction === "add" ? quantity : -quantity,
        p_reason: reason,
        p_expiration_date: expirationDate,
        p_actor_id: request.user.id,
    });
    if (error) throwDatabaseError(error);
    response.status(204).end();
});

router.post("/receive", async (request, response) => {
    const name = requiredString(request.body?.productName, "Item name", {
        maxLength: 120,
    });
    const sku = request.body?.code
        ? requiredString(request.body.code, "Item code", { maxLength: 40 }).toUpperCase()
        : `MANUAL-${randomUUID().slice(0, 8).toUpperCase()}`;
    const quantity = finiteNumber(request.body?.quantity, "Quantity", {
        min: 0.001,
    });

    let { data: ingredient, error: findError } = await supabase
        .from("ingredients")
        .select("id, name")
        .eq("sku", sku)
        .maybeSingle();
    if (findError) throwDatabaseError(findError);

    if (!ingredient) {
        const { data, error } = await supabase
            .from("ingredients")
            .insert({
                sku,
                name,
                category: "Supplies",
                unit: "pcs",
                low_stock_threshold: 10,
            })
            .select("id, name")
            .single();
        if (error) throwDatabaseError(error);
        ingredient = data;
        await writeAuditLog({
            actorProfileId: request.user.id,
            actionType: "inventory.ingredient_created",
            targetType: "ingredient",
            targetId: ingredient.id,
            summary: `Inventory item ${ingredient.name} created.`,
            metadata: { sku, source: "manual_stock_entry" },
        });
    }

    const { error: adjustError } = await supabase.rpc(
        "adjust_inventory_stock",
        {
            p_ingredient_id: ingredient.id,
            p_delta: quantity,
            p_reason: "Stock received",
            p_expiration_date: isoDate(
                request.body?.expirationDate,
                "Expiration date",
                { optional: true },
            ),
            p_actor_id: request.user.id,
        },
    );
    if (adjustError) throwDatabaseError(adjustError);
    response.status(204).end();
});

export default router;
