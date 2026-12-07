import { OrderItem, OrderPaymentStatus, OrderStatus } from "./order";

export type { OrderPaymentStatus };

export type IngredientCategory = "base" | "sauce" | "cheese" | "vegetable";

export interface IngredientOption {
  id: string;
  name: string;
  category: IngredientCategory;
  unitPrice: number;
  quantityAvailable: number;
}

export interface CustomPizzaSelection {
  baseId: string | null;
  sauceId: string | null;
  cheeseId: string | null;
  vegetableIds: string[];
}

export interface PresetPizzaTemplate {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly selection: CustomPizzaSelection;
  cloneSelection(): CustomPizzaSelection;
}

export type OrderLifecycleStatus = OrderStatus;

export interface TrackedOrder {
  id: string;
  totalAmount: number;
  status: OrderLifecycleStatus;
  paymentStatus: OrderPaymentStatus;
  createdAt: string;
  updatedAt?: string;
  deliveryAddress?: string;
  items?: OrderItem[];
}