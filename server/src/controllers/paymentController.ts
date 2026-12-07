import { Response } from "express";
import { Types } from "mongoose";
import { PaymentGatewayAdapter } from "../adapters/razorpayAdapter";
import { USER_ROLES } from "../constants/orderStatus";
import { domainEventBus } from "../events/domainEvents";
import { AuthenticatedRequest } from "../middleware/authMiddleware";
import { Order } from "../models/Order";

export interface VerifyPaymentRequestBody {
  orderId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}

export function createPaymentController(paymentGateway: PaymentGatewayAdapter) {
  return async function verifyRazorpayPayment(
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> {
    try {
      if (!req.auth) {
        res.status(401).json({ message: "Authentication required." });
        return;
      }

      const body = req.body as VerifyPaymentRequestBody;
      const paramOrderId =
        typeof req.params.orderId === "string" ? req.params.orderId : undefined;
      const orderId = (body.orderId ?? paramOrderId)?.trim();
      const razorpayOrderId = body.razorpayOrderId?.trim();
      const razorpayPaymentId = body.razorpayPaymentId?.trim();
      const razorpaySignature = body.razorpaySignature?.trim();

      if (
        !orderId ||
        !Types.ObjectId.isValid(orderId) ||
        !razorpayOrderId ||
        !razorpayPaymentId ||
        !razorpaySignature
      ) {
        res.status(400).json({
          message:
            "orderId, razorpayOrderId, razorpayPaymentId, and razorpaySignature are required.",
        });
        return;
      }

      const order = await Order.findById(orderId).exec();
      if (!order) {
        res.status(404).json({ message: "Order not found." });
        return;
      }

      const isOwner = order.userId.toString() === req.auth.userId;
      const isAdmin = req.auth.role === USER_ROLES.ADMIN;
      if (!isOwner && !isAdmin) {
        res
          .status(403)
          .json({ message: "Not authorized to verify this order." });
        return;
      }

      if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
        res.status(400).json({
          message: "razorpayOrderId does not match the recorded order.",
        });
        return;
      }

      if (order.paymentStatus === "Paid") {
        res.status(200).json({
          verified: true,
          orderId: order._id.toString(),
          paymentStatus: order.paymentStatus,
          status: order.status,
          totalAmount: order.totalAmount,
          currency: order.currency ?? "ETB",
        });
        return;
      }

      const isValidSignature = paymentGateway.verifyPaymentSignature({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      });

      if (!isValidSignature) {
        order.paymentStatus = "Failed";
        await order.save();
        res.status(400).json({
          verified: false,
          message: "Invalid Razorpay payment signature.",
        });
        return;
      }

      order.paymentStatus = "Paid";
      order.razorpayOrderId = razorpayOrderId;
      order.razorpayPaymentId = razorpayPaymentId;
      await order.save();

      domainEventBus.emit("order.paymentVerified", {
        orderId: order._id.toString(),
        userId: String(order.userId),
        razorpayOrderId,
        razorpayPaymentId,
        totalAmount: order.totalAmount,
        currency: order.currency ?? "ETB",
      });

      res.status(200).json({
        verified: true,
        orderId: order._id.toString(),
        paymentStatus: order.paymentStatus,
        status: order.status,
        totalAmount: order.totalAmount,
        currency: order.currency ?? "ETB",
      });
    } catch (error) {
      console.error("verifyRazorpayPayment error:", error);
      res.status(500).json({ message: "Failed to verify payment." });
    }
  };
}