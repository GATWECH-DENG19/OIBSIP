import { Types } from "mongoose";
import { PaymentGatewayAdapter } from "../adapters/razorpayAdapter";
import { ORDER_STATUSES } from "../constants/orderStatus";
import { domainEventBus } from "../events/domainEvents";
import { Order } from "../models/Order";
import { PricingStrategy } from "../patterns/pricingStrategy";
import {
  InventoryRepository,
  StockRequirement,
} from "../repositories/inventoryRepository";

export interface PlaceOrderLineInput {
  itemType: "preset" | "custom";
  title: string;
  quantity: number;
  unitPrice: number;
  ingredientIds: string[];
}

export interface PlaceOrderCommand {
  userId: string;
  deliveryAddress: string;
  items: PlaceOrderLineInput[];
}

export interface PlaceOrderResult {
  orderId: string;
  totalAmount: number;
  gatewayOrderId: string;
  amountInSubunits: number;
  currency: string;
}

interface OrderValidationContext {
  command: PlaceOrderCommand;
  requirements: StockRequirement[];
  aggregatedTotals: Map<string, number>;
}

type ValidationHandler = (ctx: OrderValidationContext) => Promise<void>;

export class OrderPlacementFacade {
  private readonly inventoryRepo: InventoryRepository;
  private readonly pricingStrategy: PricingStrategy;
  private readonly paymentGateway: PaymentGatewayAdapter;
  private readonly validators: ValidationHandler[];

  constructor(
    inventoryRepo: InventoryRepository,
    pricingStrategy: PricingStrategy,
    paymentGateway: PaymentGatewayAdapter
  ) {
    this.inventoryRepo = inventoryRepo;
    this.pricingStrategy = pricingStrategy;
    this.paymentGateway = paymentGateway;

    this.validators = [
      this.validatePayloadAndAddress.bind(this),
      this.validateInventoryAvailability.bind(this),
    ];
  }

  private async validatePayloadAndAddress(
    ctx: OrderValidationContext
  ): Promise<void> {
    if (!Types.ObjectId.isValid(ctx.command.userId)) {
      throw new Error("Invalid user identifier.");
    }
    if (!ctx.command.deliveryAddress.trim()) {
      throw new Error("Delivery address is required.");
    }
    if (!Array.isArray(ctx.command.items) || ctx.command.items.length === 0) {
      throw new Error("Order must contain at least one item.");
    }

    for (const item of ctx.command.items) {
      if (!item.title.trim()) {
        throw new Error("Order item title is required.");
      }
      if (
        !Number.isFinite(item.quantity) ||
        item.quantity < 1 ||
        !Number.isFinite(item.unitPrice) ||
        item.unitPrice < 0
      ) {
        throw new Error(`Invalid quantity or price for item "${item.title}".`);
      }

      for (const ingredientId of item.ingredientIds) {
        if (!Types.ObjectId.isValid(ingredientId)) {
          throw new Error(`Invalid ingredient ID "${ingredientId}".`);
        }
        ctx.requirements.push({
          ingredientId,
          quantityNeeded: item.quantity,
        });
        const prev = ctx.aggregatedTotals.get(ingredientId) ?? 0;
        ctx.aggregatedTotals.set(ingredientId, prev + item.quantity);
      }
    }
  }

  private async validateInventoryAvailability(
    ctx: OrderValidationContext
  ): Promise<void> {
    const uniqueIds = Array.from(ctx.aggregatedTotals.keys());
    if (uniqueIds.length === 0) {
      return;
    }

    const items = await this.inventoryRepo.findByIds(uniqueIds);
    const stockById = new Map(
      items.map((doc) => [doc._id.toString(), doc.quantity])
    );

    for (const [ingredientId, totalNeeded] of ctx.aggregatedTotals.entries()) {
      const available = stockById.get(ingredientId) ?? 0;
      if (available < totalNeeded) {
        throw new Error(
          `Ingredient ${ingredientId} is out of stock or below requested quantity.`
        );
      }
    }
  }

  public async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    const context: OrderValidationContext = {
      command,
      requirements: [],
      aggregatedTotals: new Map<string, number>(),
    };

    for (const handle of this.validators) {
      await handle(context);
    }

    const totalAmount = this.pricingStrategy.calculateTotal(
      command.items.map((item) => ({
        unitPrice: item.unitPrice,
        quantity: item.quantity,
      }))
    );

    await this.inventoryRepo.decrementStockAtomic(context.requirements);

    const normalizedItems = command.items.map((item) => ({
      itemType: item.itemType,
      title: item.title.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      ingredientIds: item.ingredientIds.map((id) => new Types.ObjectId(id)),
    }));

    const orderDoc = await Order.create({
      userId: new Types.ObjectId(command.userId),
      items: normalizedItems,
      totalAmount,
      status: ORDER_STATUSES.RECEIVED,
      paymentStatus: "Pending",
      deliveryAddress: command.deliveryAddress.trim(),
    });

    const gatewayOrder = await this.paymentGateway.createOrder({
      amountInMajorUnits: totalAmount,
      receiptId: orderDoc._id.toString(),
    });

    orderDoc.razorpayOrderId = gatewayOrder.gatewayOrderId;
    await orderDoc.save();

    domainEventBus.emit("order.placed", {
      orderId: orderDoc._id.toString(),
      userId: command.userId,
      totalAmount,
      ingredientIds: context.requirements.map((r) => r.ingredientId),
    });

    return {
      orderId: orderDoc._id.toString(),
      totalAmount,
      gatewayOrderId: gatewayOrder.gatewayOrderId,
      amountInSubunits: gatewayOrder.amountInSubunits,
      currency: gatewayOrder.currency,
    };
  }
}