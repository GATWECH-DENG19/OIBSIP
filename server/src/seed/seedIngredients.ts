import mongoose from "mongoose";
import { loadEnvConfig } from "../config/env";
import {
  INVENTORY_CATEGORIES,
  InventoryCategory,
} from "../constants/orderStatus";
import { InventoryItem } from "../models/InventoryItem";

interface SeedIngredientInput {
  name: string;
  category: InventoryCategory;
  unitPrice: number;
  quantity: number;
  lowStockThreshold: number;
}

export interface SeedIngredientsResult {
  total: number;
  inserted: number;
  matched: number;
}

const INITIAL_INGREDIENTS: SeedIngredientInput[] = [
  // 5 Pizza Bases
  { name: "Classic Hand-Tossed", category: INVENTORY_CATEGORIES.BASE, unitPrice: 4.5, quantity: 50, lowStockThreshold: 20 },
  { name: "Thin Crust", category: INVENTORY_CATEGORIES.BASE, unitPrice: 4.0, quantity: 45, lowStockThreshold: 20 },
  { name: "Cheese Burst", category: INVENTORY_CATEGORIES.BASE, unitPrice: 6.0, quantity: 35, lowStockThreshold: 20 },
  { name: "Whole Wheat Crust", category: INVENTORY_CATEGORIES.BASE, unitPrice: 4.75, quantity: 40, lowStockThreshold: 20 },
  { name: "Gluten-Free Crust", category: INVENTORY_CATEGORIES.BASE, unitPrice: 5.5, quantity: 25, lowStockThreshold: 20 },

  // 5 Sauces
  { name: "San Marzano Marinara", category: INVENTORY_CATEGORIES.SAUCE, unitPrice: 1.5, quantity: 60, lowStockThreshold: 20 },
  { name: "Roasted Garlic Alfredo", category: INVENTORY_CATEGORIES.SAUCE, unitPrice: 2.0, quantity: 40, lowStockThreshold: 20 },
  { name: "Smoky BBQ Glaze", category: INVENTORY_CATEGORIES.SAUCE, unitPrice: 1.75, quantity: 35, lowStockThreshold: 20 },
  { name: "Basil Pesto", category: INVENTORY_CATEGORIES.SAUCE, unitPrice: 2.25, quantity: 30, lowStockThreshold: 20 },
  { name: "Spicy Arrabbiata", category: INVENTORY_CATEGORIES.SAUCE, unitPrice: 1.75, quantity: 38, lowStockThreshold: 20 },

  // Cheeses
  { name: "Fresh Mozzarella", category: INVENTORY_CATEGORIES.CHEESE, unitPrice: 2.0, quantity: 65, lowStockThreshold: 20 },
  { name: "Aged Cheddar Blend", category: INVENTORY_CATEGORIES.CHEESE, unitPrice: 1.75, quantity: 45, lowStockThreshold: 20 },
  { name: "Parmesan & Provolone", category: INVENTORY_CATEGORIES.CHEESE, unitPrice: 2.25, quantity: 32, lowStockThreshold: 20 },

  // Vegetables
  { name: "Red Onions", category: INVENTORY_CATEGORIES.VEGETABLE, unitPrice: 0.75, quantity: 50, lowStockThreshold: 20 },
  { name: "Green Bell Peppers", category: INVENTORY_CATEGORIES.VEGETABLE, unitPrice: 0.75, quantity: 50, lowStockThreshold: 20 },
  { name: "Cremini Mushrooms", category: INVENTORY_CATEGORIES.VEGETABLE, unitPrice: 1.0, quantity: 40, lowStockThreshold: 20 },
  { name: "Black Olives", category: INVENTORY_CATEGORIES.VEGETABLE, unitPrice: 0.9, quantity: 38, lowStockThreshold: 20 },
  { name: "Sweet Corn & Jalapenos", category: INVENTORY_CATEGORIES.VEGETABLE, unitPrice: 0.85, quantity: 42, lowStockThreshold: 20 },
];

export async function seedIngredients(
  disconnectAfter = true
): Promise<SeedIngredientsResult> {
  const alreadyConnected = mongoose.connection.readyState === 1;
  if (!alreadyConnected) {
    const config = loadEnvConfig();
    await mongoose.connect(config.mongoUri);
  }

  try {
    const operations = INITIAL_INGREDIENTS.map((ingredient) => ({
      updateOne: {
        filter: { name: ingredient.name, category: ingredient.category },
        update: {
          $setOnInsert: {
            unitPrice: ingredient.unitPrice,
            quantity: ingredient.quantity,
            lowStockThreshold: ingredient.lowStockThreshold,
          },
        },
        upsert: true,
      },
    }));

    const result = await InventoryItem.bulkWrite(operations, { ordered: false });
    const summary: SeedIngredientsResult = {
      total: INITIAL_INGREDIENTS.length,
      inserted: result.upsertedCount ?? 0,
      matched: result.matchedCount ?? 0,
    };

    console.log(
      `Seeded/verified ${summary.total} pizza ingredients (${summary.inserted} inserted, ${summary.matched} already present).`
    );

    return summary;
  } finally {
    if (!alreadyConnected && disconnectAfter) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  void seedIngredients(true).catch((err) => {
    console.error("Ingredient seed failed:", err);
    process.exit(1);
  });
}