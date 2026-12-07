import mongoose, { Document, Model, Schema, Types } from "mongoose";
import { ORDER_STATUSES, OrderStatus } from "../constants/orderStatus";

export interface IOrderLineItem {
  itemType: "preset" | "custom";
  title: string;
  quantity: number;
  unitPrice: number;
  ingredientIds: Types.ObjectId[];
}

export interface IOrder extends Document {
  userId: Types.ObjectId;
  items: IOrderLineItem[];
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  paymentStatus: "Pending" | "Paid" | "Failed";
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  deliveryAddress: string;
  createdAt: Date;
  updatedAt: Date;
}

const orderLineItemSchema = new Schema<IOrderLineItem>(
  {
    itemType: { type: String, enum: ["preset", "custom"], required: true },
    title: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    ingredientIds: [{ type: Schema.Types.ObjectId, ref: "InventoryItem" }],
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    items: {
      type: [orderLineItemSchema],
      required: true,
      validate: {
        validator: (items: IOrderLineItem[]) =>
          Array.isArray(items) && items.length > 0,
        message: "Order must contain at least one line item.",
      },
    },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, trim: true, default: "ETB" },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUSES),
      default: ORDER_STATUSES.RECEIVED,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed"],
      default: "Pending",
    },
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String },
    deliveryAddress: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export const Order: Model<IOrder> =
  (mongoose.models.Order as Model<IOrder> | undefined) ??
  mongoose.model<IOrder>("Order", orderSchema);