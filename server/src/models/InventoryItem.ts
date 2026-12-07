import mongoose, { Document, Model, Schema } from "mongoose";
import {
  INVENTORY_CATEGORIES,
  InventoryCategory,
} from "../constants/orderStatus";

export interface IInventoryItem extends Document {
  name: string;
  category: InventoryCategory;
  unitPrice: number;
  quantity: number;
  lowStockThreshold: number;
  lastLowStockAlertAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const inventoryItemSchema = new Schema<IInventoryItem>(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: Object.values(INVENTORY_CATEGORIES),
      required: true,
      index: true,
    },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 20 },
    lastLowStockAlertAt: { type: Date },
  },
  { timestamps: true }
);

inventoryItemSchema.index({ name: 1, category: 1 }, { unique: true });
inventoryItemSchema.index({ category: 1, quantity: 1 });

export const InventoryItem: Model<IInventoryItem> =
  (mongoose.models.InventoryItem as Model<IInventoryItem> | undefined) ??
  mongoose.model<IInventoryItem>("InventoryItem", inventoryItemSchema);