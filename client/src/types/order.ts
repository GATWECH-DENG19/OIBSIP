export type OrderStatus =
  | "Order Received"
  | "In Kitchen"
  | "Sent to Delivery"
  | "Delivered";

export type OrderPaymentStatus = "Pending" | "Paid" | "Failed";

export interface CustomPizzaConfig {
  baseId: string;
  sauceId: string;
  cheeseId: string;
  vegetableIds: string[];
}

export interface OrderItem {
  pizzaName: string;
  quantity: number;
  unitPrice: number;
  customConfig?: CustomPizzaConfig;
}

export interface OrderRecord {
  id: string;
  userId: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  deliveryAddress?: string;
  razorpayOrderId?: string;
  createdAt: string;
  updatedAt?: string;
}