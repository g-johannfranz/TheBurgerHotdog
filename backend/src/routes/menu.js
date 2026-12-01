import { Router } from "express";
import { supabase } from "../lib/supabase.js";

const router = Router();

router.get("/", async (_request, response) => {
    const [menuResult, stockResult] = await Promise.all([
        supabase
            .from("menu_items")
            .select(
                "id, menu_code, name, description, price, icon_key, is_featured, menu_categories(name), menu_recipes(ingredient_id, quantity_per_item, ingredients(id, name))",
            )
            .eq("is_active", true)
            .order("name"),
        supabase
            .from("ingredient_stock_summary")
            .select("id, name, quantity_on_hand"),
    ]);

    if (menuResult.error) throw menuResult.error;
    if (stockResult.error) throw stockResult.error;

    const stockById = new Map(
        stockResult.data.map((ingredient) => [
            ingredient.id,
            Number(ingredient.quantity_on_hand),
        ]),
    );

    response.json({
        items: menuResult.data.map((row) => {
            const recipe = (row.menu_recipes || []).map((entry) => ({
                ingredientId: entry.ingredient_id,
                name: entry.ingredients?.name || "Ingredient",
                qty: Number(entry.quantity_per_item),
            }));
            const servingsLeft =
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
                description: row.description,
                price: Number(row.price),
                featured: row.is_featured,
                icon: row.icon_key || "fa-burger",
                recipe,
                available: servingsLeft > 0,
                servingsLeft,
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
