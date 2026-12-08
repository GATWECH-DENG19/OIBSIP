import { useCallback, useEffect, useRef, useState } from "react";
import { OrderLifecycleStatus, TrackedOrder } from "../types/pizza";

interface UseOrderTrackerOptions {
  apiBaseUrl?: string;
  wsBaseUrl?: string;
  authToken: string | null;
  pollIntervalMs?: number;
}

interface OrderStatusEventMessage {
  type: "order.statusChanged";
  data: {
    orderId: string;
    nextStatus: OrderLifecycleStatus;
    updatedAt?: string;
  };
}

interface OrderCreatedEventMessage {
  type: "order.created";
  data: {
    order?: RawOrderPayload;
  };
}

type OrderSocketMessage = OrderStatusEventMessage | OrderCreatedEventMessage;

type RawOrderPayload = Partial<TrackedOrder> & {
  _id?: string | { toString(): string };
};

function normalizeOrders(rawList: RawOrderPayload[] | undefined): TrackedOrder[] {
  if (!Array.isArray(rawList)) {
    return [];
  }

  return rawList.map((item, index) => {
    const rawId =
      item.id ??
      (typeof item._id === "string"
        ? item._id
        : item._id?.toString()) ??
      `order-${index}`;

    return {
      id: rawId,
      items: Array.isArray(item.items) ? item.items : [],
      totalAmount: typeof item.totalAmount === "number" ? item.totalAmount : 0,
      status: (item.status ?? "Order Received") as OrderLifecycleStatus,
      paymentStatus: item.paymentStatus ?? "pending",
      createdAt: item.createdAt ?? new Date().toISOString(),
      updatedAt: item.updatedAt ?? new Date().toISOString(),
    };
  });
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

function getDefaultApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return stripTrailingSlashes(envUrl.trim());
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return stripTrailingSlashes(window.location.origin);
  }
  return "";
}

function toWebSocketBase(url: string): string {
  const cleaned = stripTrailingSlashes(url);
  if (/^wss?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned
      .replace(/^https:\/\//i, "wss://")
      .replace(/^http:\/\//i, "ws://");
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    const originWs = window.location.origin
      .replace(/^https:\/\//i, "wss://")
      .replace(/^http:\/\//i, "ws://");
    return cleaned ? `${originWs}/${cleaned.replace(/^\/+/, "")}` : originWs;
  }
  return cleaned;
}

export function useOrderTracker({
  apiBaseUrl,
  wsBaseUrl,
  authToken,
  pollIntervalMs = 8000,
}: UseOrderTrackerOptions) {
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionMode, setConnectionMode] = useState<
    "websocket" | "polling" | "disconnected"
  >("disconnected");

  const wsRef = useRef<WebSocket | null>(null);
  const requestSeqRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  const resolvedApiBase = stripTrailingSlashes(
    apiBaseUrl?.trim() || getDefaultApiBaseUrl()
  );
  const resolvedWsBase = wsBaseUrl?.trim() || resolvedApiBase;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchOrders = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!authToken) {
      if (isMountedRef.current) {
        setOrders([]);
        setError(null);
        setIsLoading(false);
      }
      return;
    }

    try {
      if (isMountedRef.current) {
        setIsLoading(true);
      }

      const response = await fetch(`${resolvedApiBase}/api/orders`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to load orders (${response.status}).`);
      }

      const payload = (await response.json()) as {
        orders?: RawOrderPayload[];
      };

      if (!isMountedRef.current || seq !== requestSeqRef.current) {
        return;
      }

      setOrders(normalizeOrders(payload.orders));
      setError(null);
    } catch (err) {
      if (!isMountedRef.current || seq !== requestSeqRef.current) {
        return;
      }
      setError(
        err instanceof Error ? err.message : "Unable to sync orders."
      );
    } finally {
      if (isMountedRef.current && seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [resolvedApiBase, authToken]);

  useEffect(() => {
    if (!authToken) {
      setConnectionMode("disconnected");
      setOrders([]);
      setError(null);
      return;
    }

    void fetchOrders();

    const socketBase = toWebSocketBase(resolvedWsBase);
    const wsUrl = `${socketBase}/ws/orders?token=${encodeURIComponent(
      authToken
    )}`;
    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      if (isMountedRef.current) {
        setConnectionMode("websocket");
      }
    };

    socket.onmessage = (event: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(event.data) as OrderSocketMessage;
        if (!isMountedRef.current) {
          return;
        }

        if (parsed.type === "order.statusChanged" && parsed.data?.orderId) {
          const { orderId, nextStatus, updatedAt } = parsed.data;
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    status: nextStatus,
                    updatedAt: updatedAt ?? new Date().toISOString(),
                  }
                : order
            )
          );
        } else if (parsed.type === "order.created" && parsed.data?.order) {
          const [created] = normalizeOrders([parsed.data.order]);
          if (created) {
            setOrders((prev) => {
              const withoutDup = prev.filter((item) => item.id !== created.id);
              return [created, ...withoutDup];
            });
          }
        }
      } catch {
        // Ignore non-JSON heartbeat/system frames
      }
    };

    socket.onclose = () => {
      if (isMountedRef.current) {
        setConnectionMode("polling");
      }
    };

    socket.onerror = () => {
      if (isMountedRef.current) {
        setConnectionMode("polling");
      }
    };

    const pollTimer = window.setInterval(() => {
      void fetchOrders();
    }, pollIntervalMs);

    return () => {
      window.clearInterval(pollTimer);
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
      if (wsRef.current === socket) {
        wsRef.current = null;
      }
    };
  }, [authToken, fetchOrders, pollIntervalMs, resolvedWsBase]);

  return {
    orders,
    isLoading,
    error,
    connectionMode,
    refreshOrders: fetchOrders,
  };
}
