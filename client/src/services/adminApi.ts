import { AdminInventoryItem, AdminOrderRecord } from "../types/admin";
import { OrderLifecycleStatus } from "../types/pizza";

interface RawInventoryDoc {
  _id?: string;
  id?: string;
  name: string;
  category: AdminInventoryItem["category"];
  unitPrice: number;
  quantity: number;
  lowStockThreshold: number;
  lastLowStockAlertAt?: string;
}

interface RawOrderDoc {
  _id?: string;
  id?: string;
  userId?: { name?: string; email?: string } | string;
  items?: AdminOrderRecord["items"];
  totalAmount: number;
  status: OrderLifecycleStatus;
  paymentStatus: AdminOrderRecord["paymentStatus"];
  deliveryAddress: string;
  createdAt: string;
  updatedAt?: string;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeInventoryItem(raw: RawInventoryDoc): AdminInventoryItem {
  return {
    id: raw.id ?? raw._id ?? "",
    name: raw.name,
    category: raw.category,
    unitPrice: toFiniteNumber(raw.unitPrice, 0),
    quantity: toFiniteNumber(raw.quantity, 0),
    lowStockThreshold: toFiniteNumber(raw.lowStockThreshold, 0),
    ...(raw.lastLowStockAlertAt
      ? { lastLowStockAlertAt: raw.lastLowStockAlertAt }
      : {}),
  };
}

function normalizeOrder(raw: RawOrderDoc): AdminOrderRecord {
  const userObj =
    typeof raw.userId === "object" && raw.userId !== null ? raw.userId : null;

  return {
    id: raw.id ?? raw._id ?? "",
    ...(userObj?.name ? { customerName: userObj.name } : {}),
    ...(userObj?.email ? { customerEmail: userObj.email } : {}),
    items: Array.isArray(raw.items) ? raw.items : [],
    totalAmount: toFiniteNumber(raw.totalAmount, 0),
    status: raw.status,
    paymentStatus: raw.paymentStatus,
    deliveryAddress: raw.deliveryAddress,
    createdAt: raw.createdAt,
    ...(raw.updatedAt ? { updatedAt: raw.updatedAt } : {}),
  };
}

function requireNonEmptyId(id: string, label: string): string {
  const trimmed = id.trim();
  if (!trimmed) {
    throw new Error(`Invalid ${label} ID.`);
  }
  return trimmed;
}

export class AdminApiClient {
  private readonly baseUrl: string;
  private readonly authToken: string;

  constructor(baseUrl: string, authToken: string) {
    const resolvedBase =
      baseUrl.trim() ||
      (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : "");
    this.baseUrl = resolvedBase.replace(/\/+$/, "");
    this.authToken = authToken.trim();
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.authToken) {
      throw new Error("Administrator authentication token is required.");
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.authToken}`,
        ...(init?.headers ?? {}),
      },
    });

    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
    } & T;

    if (!response.ok) {
      throw new Error(data.message ?? `Request failed (${response.status}).`);
    }

    return data;
  }

  public async getInventory(): Promise<AdminInventoryItem[]> {
    const data = await this.request<{ items?: RawInventoryDoc[] }>(
      "/api/admin/inventory"
    );
    return (data.items ?? []).map(normalizeInventoryItem);
  }

  public async updateInventoryItem(
    itemId: string,
    payload: { quantity: number; lowStockThreshold?: number }
  ): Promise<AdminInventoryItem> {
    const safeId = requireNonEmptyId(itemId, "inventory item");
    const data = await this.request<{ item?: RawInventoryDoc } & RawInventoryDoc>(
      `/api/admin/inventory/${encodeURIComponent(safeId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
    return normalizeInventoryItem(data.item ?? data);
  }

  public async getOrders(): Promise<AdminOrderRecord[]> {
    const data = await this.request<{ orders?: RawOrderDoc[] }>(
      "/api/admin/orders"
    );
    return (data.orders ?? []).map(normalizeOrder);
  }

  public async updateOrderStatus(
    orderId: string,
    status: OrderLifecycleStatus
  ): Promise<AdminOrderRecord> {
    const safeId = requireNonEmptyId(orderId, "order");
    const data = await this.request<{ order?: RawOrderDoc } & RawOrderDoc>(
      `/api/admin/orders/${encodeURIComponent(safeId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    );
    return normalizeOrder(data.order ?? data);
  }
}