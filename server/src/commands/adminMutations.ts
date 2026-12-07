import { Types } from "mongoose";
import { OrderStatus } from "../constants/orderStatus";
import { domainEventBus } from "../events/domainEvents";
import { IInventoryItem, InventoryItem } from "../models/InventoryItem";
import { IOrder, Order } from "../models/Order";
import { assertValidOrderTransition } from "../patterns/orderState";

export interface AdminCommand<TResult> {
  execute(): Promise<TResult>;
}

export class SetInventoryStockCommand implements AdminCommand<IInventoryItem> {
  private readonly itemId: string;
  private readonly nextQuantity: number;
  private readonly nextThreshold?: number;

  constructor(itemId: string, nextQuantity: number, nextThreshold?: number) {
    if (!Types.ObjectId.isValid(itemId)) {
      throw new Error("Invalid inventory item ID.");
    }
    if (!Number.isFinite(nextQuantity) || nextQuantity < 0) {
      throw new Error("Stock quantity must be a non-negative number.");
    }
    if (
      nextThreshold !== undefined &&
      (!Number.isFinite(nextThreshold) || nextThreshold < 0)
    ) {
      throw new Error("Low-stock threshold must be a non-negative number.");
    }

    this.itemId = itemId;
    this.nextQuantity = Math.floor(nextQuantity);
    this.nextThreshold =
      nextThreshold !== undefined ? Math.floor(nextThreshold) : undefined;
  }

  public async execute(): Promise<IInventoryItem> {
    const current = await InventoryItem.findById(this.itemId).exec();
    if (!current) {
      throw new Error("Inventory item not found.");
    }

    const setDoc: Partial<IInventoryItem> = {
      quantity: this.nextQuantity,
    };

    if (this.nextThreshold !== undefined) {
      setDoc.lowStockThreshold = this.nextThreshold;
    }

    const effectiveThreshold = this.nextThreshold ?? current.lowStockThreshold;
    const shouldClearAlert = this.nextQuantity >= effectiveThreshold;

    const mongoUpdate: {
      $set: Partial<IInventoryItem>;
      $unset?: { lastLowStockAlertAt: "" };
    } = { $set: setDoc };

    if (shouldClearAlert) {
      mongoUpdate.$unset = { lastLowStockAlertAt: "" };
    }

    const updated = await InventoryItem.findByIdAndUpdate(
      this.itemId,
      mongoUpdate,
      { new: true, runValidators: true }
    ).exec();

    if (!updated) {
      throw new Error("Failed to update inventory item.");
    }

    return updated;
  }
}

export class AdvanceOrderStatusCommand implements AdminCommand<IOrder> {
  private readonly orderId: string;
  private readonly nextStatus: OrderStatus;

  constructor(orderId: string, nextStatus: OrderStatus) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new Error("Invalid order ID.");
    }
    this.orderId = orderId;
    this.nextStatus = nextStatus;
  }

  public async execute(): Promise<IOrder> {
    const order = await Order.findById(this.orderId).exec();
    if (!order) {
      throw new Error("Order not found.");
    }

    const previousStatus = order.status;
    assertValidOrderTransition(previousStatus, this.nextStatus);

    order.status = this.nextStatus;
    const saved = await order.save();

    domainEventBus.emit("order.statusChanged", {
      orderId: String(saved._id),
      userId: String(saved.userId),
      previousStatus,
      nextStatus: saved.status,
      updatedAt: saved.updatedAt?.toISOString() ?? new Date().toISOString(),
    });

    return saved;
  }
}