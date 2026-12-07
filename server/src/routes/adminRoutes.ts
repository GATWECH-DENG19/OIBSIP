import { Request, Response, Router } from "express";
import { Types } from "mongoose";
import {
  AdvanceOrderStatusCommand,
  SetInventoryStockCommand,
} from "../commands/adminMutations";
import {
  ORDER_STATUSES,
  OrderStatus,
  USER_ROLES,
} from "../constants/orderStatus";
import { requireAuth, requireRole } from "../middleware/authMiddleware";
import { InventoryItem } from "../models/InventoryItem";
import { Order } from "../models/Order";

const VALID_STATUS_SET = new Set<string>(Object.values(ORDER_STATUSES));

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

function getErrorStatusCode(message: string): number {
  return message.toLowerCase().includes("not found") ? 404 : 400;
}

export function createAdminRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireRole(USER_ROLES.ADMIN));

  // List all inventory items sorted by category & name (optional ?lowStockOnly=true)
  router.get(
    "/inventory",
    async (req: Request, res: Response): Promise<void> => {
      try {
        const lowStockOnly = req.query.lowStockOnly === "true";
        const filter = lowStockOnly
          ? { $expr: { $lt: ["$quantity", "$lowStockThreshold"] } }
          : {};

        const items = await InventoryItem.find(filter)
          .sort({ category: 1, name: 1 })
          .lean()
          .exec();
        res.status(200).json({ items });
      } catch (error) {
        console.error("GET /admin/inventory error:", error);
        res.status(500).json({ message: "Failed to load inventory." });
      }
    }
  );

  // Update stock quantity and/or low-stock threshold for an item
  router.patch(
    "/inventory/:itemId",
    async (req: Request, res: Response): Promise<void> => {
      try {
        const itemId = getSingleParam(req.params.itemId).trim();
        if (!Types.ObjectId.isValid(itemId)) {
          res.status(400).json({ message: "Invalid inventory item ID." });
          return;
        }

        const { quantity, lowStockThreshold } = req.body as {
          quantity?: number;
          lowStockThreshold?: number;
        };

        if (quantity === undefined && lowStockThreshold === undefined) {
          res.status(400).json({
            message: "At least one of quantity or lowStockThreshold is required.",
          });
          return;
        }

        if (
          quantity !== undefined &&
          (!Number.isFinite(quantity) || quantity < 0)
        ) {
          res.status(400).json({
            message: "Quantity must be a non-negative number.",
          });
          return;
        }

        if (
          lowStockThreshold !== undefined &&
          (!Number.isFinite(lowStockThreshold) || lowStockThreshold < 0)
        ) {
          res.status(400).json({
            message: "lowStockThreshold must be a non-negative number.",
          });
          return;
        }

        let effectiveQuantity = quantity;
        if (effectiveQuantity === undefined) {
          const existing = await InventoryItem.findById(itemId).lean().exec();
          if (!existing) {
            res.status(404).json({ message: "Inventory item not found." });
            return;
          }
          effectiveQuantity = existing.quantity;
        }

        const command = new SetInventoryStockCommand(
          itemId,
          effectiveQuantity,
          lowStockThreshold
        );
        const updated = await command.execute();

        res.status(200).json({ item: updated });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to update inventory.";
        res.status(getErrorStatusCode(message)).json({ message });
      }
    }
  );

  // View incoming customer orders (optional ?status=...)
  router.get("/orders", async (req: Request, res: Response): Promise<void> => {
    try {
      const statusParam =
        typeof req.query.status === "string" ? req.query.status.trim() : "";
      if (statusParam && !VALID_STATUS_SET.has(statusParam)) {
        res.status(400).json({ message: "Invalid order status filter." });
        return;
      }

      const query = statusParam ? { status: statusParam } : {};
      const orders = await Order.find(query)
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .lean()
        .exec();
      res.status(200).json({ orders });
    } catch (error) {
      console.error("GET /admin/orders error:", error);
      res.status(500).json({ message: "Failed to load orders." });
    }
  });

  // Advance order status (Order Received -> In Kitchen -> Sent to Delivery -> Delivered)
  router.patch(
    "/orders/:orderId/status",
    async (req: Request, res: Response): Promise<void> => {
      try {
        const orderId = getSingleParam(req.params.orderId).trim();
        if (!Types.ObjectId.isValid(orderId)) {
          res.status(400).json({ message: "Invalid order ID." });
          return;
        }

        const { status } = req.body as { status?: string };
        if (!status || !VALID_STATUS_SET.has(status)) {
          res.status(400).json({ message: "Invalid target order status." });
          return;
        }

        const command = new AdvanceOrderStatusCommand(
          orderId,
          status as OrderStatus
        );
        const updatedOrder = await command.execute();

        res.status(200).json({ order: updatedOrder });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to update order status.";
        res.status(getErrorStatusCode(message)).json({ message });
      }
    }
  );

  return router;
}