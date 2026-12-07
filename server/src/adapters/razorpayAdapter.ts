import crypto from "crypto";
import Razorpay from "razorpay";

export interface CreateGatewayOrderInput {
  amountInMajorUnits: number;
  currency?: string;
  receiptId: string;
}

export interface GatewayOrderResult {
  gatewayOrderId: string;
  amountInSubunits: number;
  currency: string;
}

export interface VerifyPaymentInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface PaymentGatewayAdapter {
  createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult>;
  verifyPaymentSignature(input: VerifyPaymentInput): boolean;
}

export class RazorpayTestAdapter implements PaymentGatewayAdapter {
  private readonly client: Razorpay;
  private readonly keySecret: string;

  constructor(keyId: string, keySecret: string) {
    if (!keyId.trim() || !keySecret.trim()) {
      throw new Error("Razorpay test keyId and keySecret are required.");
    }
    this.keySecret = keySecret.trim();
    this.client = new Razorpay({
      key_id: keyId.trim(),
      key_secret: this.keySecret,
    });
  }

  public async createOrder(
    input: CreateGatewayOrderInput
  ): Promise<GatewayOrderResult> {
    if (
      !Number.isFinite(input.amountInMajorUnits) ||
      input.amountInMajorUnits <= 0
    ) {
      throw new Error("Order amount must be a positive finite number.");
    }

    const receipt = input.receiptId.trim().slice(0, 40);
    if (!receipt) {
      throw new Error("Receipt ID is required to create a gateway order.");
    }

    const currency = (input.currency ?? "ETB").trim().toUpperCase() || "ETB";
    const amountInSubunits = Math.round(input.amountInMajorUnits * 100);

    const created = await this.client.orders.create({
      amount: amountInSubunits,
      currency,
      receipt,
    });

    if (!created || typeof created.id !== "string" || !created.id.trim()) {
      throw new Error("Payment gateway did not return a valid order ID.");
    }

    return {
      gatewayOrderId: created.id,
      amountInSubunits,
      currency,
    };
  }

  public verifyPaymentSignature(input: VerifyPaymentInput): boolean {
    if (
      !input.razorpayOrderId ||
      !input.razorpayPaymentId ||
      !input.razorpaySignature
    ) {
      return false;
    }

    const payload = `${input.razorpayOrderId}|${input.razorpayPaymentId}`;
    const expectedSignature = crypto
      .createHmac("sha256", this.keySecret)
      .update(payload)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const actualBuffer = Buffer.from(input.razorpaySignature, "utf8");

    if (expectedBuffer.length !== actualBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  }
}