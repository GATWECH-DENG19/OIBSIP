import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminApiClient } from "../services/adminApi";
import { AdminInventoryItem, AdminOrderRecord } from "../types/admin";
import { OrderLifecycleStatus } from "../types/pizza";

interface UseAdminDashboardOptions {
  apiBaseUrl: string;
  authToken: string | null;
}

export function useAdminDashboard({
  apiBaseUrl,
  authToken,
}: UseAdminDashboardOptions) {
  const [inventory, setInventory] = useState<AdminInventoryItem[]>([]);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const requestSeqRef = useRef<number>(0);

  const client = useMemo(() => {
    if (!authToken) {
      return null;
    }
    return new AdminApiClient(apiBaseUrl, authToken);
  }, [apiBaseUrl, authToken]);

  const loadAll = useCallback(async () => {
    const seq = ++requestSeqRef.current;

    if (!client) {
      setInventory([]);
      setOrders([]);
      setBusyId(null);
      setError(null);
      setFeedbackMessage(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setFeedbackMessage(null);
      const [invList, orderList] = await Promise.all([
        client.getInventory(),
        client.getOrders(),
      ]);
      if (seq !== requestSeqRef.current) {
        return;
      }
      setInventory(invList);
      setOrders(orderList);
    } catch (err) {
      if (seq !== requestSeqRef.current) {
        return;
      }
      setError(
        err instanceof Error ? err.message : "Failed to load admin dashboard."
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, [client]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const saveInventoryItem = useCallback(
    async (
      itemId: string,
      quantity: number,
      lowStockThreshold: number
    ): Promise<void> => {
      if (!client) {
        return;
      }

      try {
        setBusyId(itemId);
        setError(null);
        setFeedbackMessage(null);
        const updated = await client.updateInventoryItem(itemId, {
          quantity,
          lowStockThreshold,
        });
        setInventory((prev) =>
          prev.map((item) => (item.id === itemId ? updated : item))
        );
        setFeedbackMessage(`Updated stock for "${updated.name}".`);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to update inventory item."
        );
      } finally {
        setBusyId(null);
      }
    },
    [client]
  );

  const transitionOrderStatus = useCallback(
    async (
      orderId: string,
      nextStatus: OrderLifecycleStatus
    ): Promise<void> => {
      if (!client) {
        return;
      }

      try {
        setBusyId(orderId);
        setError(null);
        setFeedbackMessage(null);
        const updated = await client.updateOrderStatus(orderId, nextStatus);
        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  status: updated.status,
                  ...(updated.updatedAt ? { updatedAt: updated.updatedAt } : {}),
                }
              : order
          )
        );
        setFeedbackMessage(
          `Order #${orderId.slice(-6).toUpperCase()} moved to "${updated.status}".`
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to update order status."
        );
      } finally {
        setBusyId(null);
      }
    },
    [client]
  );

  const lowStockItems = useMemo(
    () => inventory.filter((item) => item.quantity < item.lowStockThreshold),
    [inventory]
  );

  return {
    inventory,
    orders,
    lowStockItems,
    isLoading,
    busyId,
    error,
    feedbackMessage,
    refresh: loadAll,
    saveInventoryItem,
    transitionOrderStatus,
  };
}