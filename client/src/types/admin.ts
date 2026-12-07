import { IngredientCategory, OrderLifecycleStatus } from "./pizza";

export interface AdminInventoryItem {
  id: string;
  name: string;
  category: IngredientCategory;
  unitPrice: number;
  quantity: number;
  lowStockThreshold: number;
  lastLowStockAlertAt?: string;
}

export interface AdminOrderLineSummary {
  title: string;
  quantity: number;
  unitPrice: number;
}

export type AdminPaymentStatus = "Pending" | "Paid" | "Failed";

export interface AdminOrderRecord {
  id: string;
  customerName?: string;
  customerEmail?: string;
  items: AdminOrderLineSummary[];
  totalAmount: number;
  status: OrderLifecycleStatus;
  paymentStatus: AdminPaymentStatus;
  deliveryAddress: string;
  createdAt: string;
  updatedAt?: string;
}

const NEXT_STATUS_BY_CURRENT: Record<
  OrderLifecycleStatus,
  OrderLifecycleStatus | null
> = {
  "Order Received": "In Kitchen",
  "In Kitchen": "Sent to Delivery",
  "Sent to Delivery": "Delivered",
  Delivered: null,
};

export function getNextOrderStatus(
  currentStatus: OrderLifecycleStatus
): OrderLifecycleStatus | null {
  return Object.prototype.hasOwnProperty.call(
    NEXT_STATUS_BY_CURRENT,
    currentStatus
  )
    ? NEXT_STATUS_BY_CURRENT[currentStatus]
    : null;
}

export function normalizeAdminPaymentStatus(
  rawStatus: unknown
): AdminPaymentStatus {
  if (typeof rawStatus !== "string") {
    return "Pending";
  }
  switch (rawStatus.trim().toLowerCase()) {
    case "paid":
      return "Paid";
    case "failed":
      return "Failed";
    default:
      return "Pending";
  }
}