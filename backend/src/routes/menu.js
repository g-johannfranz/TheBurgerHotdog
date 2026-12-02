import { Router } from "express";
import { throwDatabaseError } from "../lib/databaseError.js";
import {
    buildStockMap,
    mapRecipe,
    servingsLeft,
} from "../lib/menuAvailability.js";
import { supabase } from "../lib/supabase.js";

const router = Router();

// Public: the customer kiosk reads the menu before anyone signs in.
router.get("/", async (_request, response) => {
    const [menuResult, stockResult, modifierResult] = await Promise.all([
        supabase
            .from("menu_items")
            .select(
                "id, menu_code, name, description, price, icon_key, is_featured, menu_categories!inner(name, is_active), menu_recipes(ingredient_id, quantity_per_item, ingredients(id, name))",
            )
            .eq("is_active", true)
            .eq("menu_categories.is_active", true)
            .order("name"),
        supabase
            .from("ingredient_stock_summary")
            .select("id, name, quantity_on_hand"),
        supabase
            .from("menu_modifiers")
            .select("modifier_code, label, price_delta")
            .eq("is_active", true)
            .order("label"),
    ]);

    for (const result of [menuResult, stockResult, modifierResult]) {
        if (result.error) throwDatabaseError(result.error);
    }

    const stockById = buildStockMap(stockResult.data);

    response.json({
        modifiers: modifierResult.data.map((modifier) => ({
            code: modifier.modifier_code,
            label: modifier.label,
            price: Number(modifier.price_delta),
        })),
        items: menuResult.data.map((row) => {
            const recipe = mapRecipe(row.menu_recipes, { withNames: true });
            const servings = servingsLeft(recipe, stockById);

            return {
                id: row.id,
                code: row.menu_code,
                name: row.name,
                category: row.menu_categories?.name || "",
                description: row.description,
                price: Number(row.price),
                featured: row.is_featured,
                icon: row.icon_key || "fa-burger",
                recipe,
                available: servings > 0,
                servingsLeft: servings,
                missingIngredients: recipe
                    .filter(
                        (entry) =>
                            (stockById.get(entry.ingredientId) || 0) <
                            entry.qty,
                    )
                    .map((entry) => entry.name),
            };
        }),
    });
});

export default router;
