import { CustomPizzaSelection, OrderLifecycleStatus } from "./pizza";

export const STOREFRONT_CURRENCY = "ETB" as const;
export type StorefrontCurrency = typeof STOREFRONT_CURRENCY;

export interface CartSummaryItem {
  id: string;
  itemType: "preset" | "custom";
  title: string;
  quantity: number;
  unitPrice: number;
  ingredientIds: string[];
  customSelection?: CustomPizzaSelection;
}

export interface CreateOrderApiResponse {
  orderId: string;
  totalAmount: number;
  gatewayOrderId: string;
  amountInSubunits: number;
  currency: StorefrontCurrency | string;
}

export interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export type CheckoutPaymentStatus = "Paid" | "Failed" | "Pending";

export interface VerifyPaymentApiResponse {
  verified: boolean;
  orderId?: string;
  paymentStatus?: CheckoutPaymentStatus;
  status?: OrderLifecycleStatus;
  message?: string;
}

export function formatEtb(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${safeAmount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${STOREFRONT_CURRENCY}`;
}