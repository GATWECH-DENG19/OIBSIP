export const ORDER_STATUSES = {
  RECEIVED: "Order Received",
  IN_KITCHEN: "In Kitchen",
  SENT_TO_DELIVERY: "Sent to Delivery",
  DELIVERED: "Delivered",
} as const;

export type OrderStatus = (typeof ORDER_STATUSES)[keyof typeof ORDER_STATUSES];

export const ORDER_STATUS_LIST: readonly OrderStatus[] = [
  ORDER_STATUSES.RECEIVED,
  ORDER_STATUSES.IN_KITCHEN,
  ORDER_STATUSES.SENT_TO_DELIVERY,
  ORDER_STATUSES.DELIVERED,
];

export const USER_ROLES = {
  USER: "user",
  ADMIN: "admin",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_ROLE_LIST: readonly UserRole[] = [
  USER_ROLES.USER,
  USER_ROLES.ADMIN,
];

export const INVENTORY_CATEGORIES = {
  BASE: "base",
  SAUCE: "sauce",
  CHEESE: "cheese",
  VEGETABLE: "vegetable",
} as const;

export type InventoryCategory =
  (typeof INVENTORY_CATEGORIES)[keyof typeof INVENTORY_CATEGORIES];

export const INVENTORY_CATEGORY_LIST: readonly InventoryCategory[] = [
  INVENTORY_CATEGORIES.BASE,
  INVENTORY_CATEGORIES.SAUCE,
  INVENTORY_CATEGORIES.CHEESE,
  INVENTORY_CATEGORIES.VEGETABLE,
];