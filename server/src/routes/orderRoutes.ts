import { Response, Router } from "express";
import { Types } from "mongoose";
import { PaymentGatewayAdapter } from "../adapters/razorpayAdapter";
import { USER_ROLES } from "../constants/orderStatus";
import { createPaymentController } from "../controllers/paymentController";
import { AuthenticatedRequest, requireAuth } from "../middleware/authMiddleware";
import { Order } from "../models/Order";
import {
  OrderPlacementFacade,
  PlaceOrderCommand,
} from "../services/orderPlacementService";

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return (value[0] ?? "").trim();
  }
  return (value ?? "").trim();
}

export function createOrderRouter(
  paymentGateway: PaymentGatewayAdapter,
  orderPlacementFacade?: OrderPlacementFacade
): Router {
  const router = Router();
  const verifyPayment = createPaymentController(paymentGateway);

  router.use(requireAuth);

  // Create order + Razorpay test order
  router.post(
    "/",
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        if (!req.auth) {
          res.status(401).json({ message: "Authentication required." });
          return;
        }

        if (!orderPlacementFacade) {
          res
            .status(500)
            .json({ message: "Order placement service is not configured." });
          return;
        }

        const body = req.body as Omit<PlaceOrderCommand, "userId">;
        const result = await orderPlacementFacade.placeOrder({
          ...body,
          userId: req.auth.userId,
        });

        res.status(201).json(result);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to place order.";
        const statusCode = message.toLowerCase().includes("not found")
          ? 404
          : 400;
        res.status(statusCode).json({ message });
      }
    }
  );

  // Polling endpoint: returns the authenticated user's orders & current statuses
  router.get(
    "/",
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        if (!req.auth) {
          res.status(401).json({ message: "Authentication required." });
          return;
        }

        if (!Types.ObjectId.isValid(req.auth.userId)) {
          res.status(400).json({ message: "Invalid authenticated user ID." });
          return;
        }

        const orders = await Order.find({
          userId: new Types.ObjectId(req.auth.userId),
        })
          .select(
            "_id items totalAmount currency status paymentStatus createdAt updatedAt"
          )
          .sort({ createdAt: -1 })
          .lean()
          .exec();

        res.status(200).json({
          polledAt: new Date().toISOString(),
          orders,
        });
      } catch (error) {
        console.error("GET /api/orders error:", error);
        res.status(500).json({ message: "Failed to fetch orders." });
      }
    }
  );

  // Single-order status endpoint for targeted polling
  router.get(
    "/:orderId/status",
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        if (!req.auth) {
          res.status(401).json({ message: "Authentication required." });
          return;
        }

        const orderId = getSingleParam(req.params.orderId);
        if (!Types.ObjectId.isValid(orderId)) {
          res.status(400).json({ message: "Invalid order ID." });
          return;
        }

        const order = await Order.findById(orderId)
          .select("_id userId currency status paymentStatus updatedAt")
          .lean()
          .exec();

        if (!order) {
          res.status(404).json({ message: "Order not found." });
          return;
        }

        const isOwner = order.userId.toString() === req.auth.userId;
        const isAdmin = req.auth.role === USER_ROLES.ADMIN;
        if (!isOwner && !isAdmin) {
          res
            .status(403)
            .json({ message: "Not authorized to view this order." });
          return;
        }

        res.status(200).json({
          orderId: order._id.toString(),
          currency: order.currency ?? "ETB",
          status: order.status,
          paymentStatus: order.paymentStatus,
          updatedAt: order.updatedAt,
        });
      } catch (error) {
        console.error("GET /api/orders/:orderId/status error:", error);
        res.status(500).json({ message: "Failed to fetch order status." });
      }
    }
  );

  // Verify Razorpay test-mode payment signature
  router.post("/verify-payment", verifyPayment);

  return router;
}