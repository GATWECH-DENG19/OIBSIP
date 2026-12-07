import { ORDER_STATUSES, OrderStatus } from "../constants/orderStatus";

export interface OrderState {
  readonly status: OrderStatus;
  canTransitionTo(nextStatus: OrderStatus): boolean;
  getNextStates(): OrderStatus[];
}

class OrderReceivedState implements OrderState {
  public readonly status = ORDER_STATUSES.RECEIVED;

  public canTransitionTo(nextStatus: OrderStatus): boolean {
    return nextStatus === ORDER_STATUSES.IN_KITCHEN;
  }

  public getNextStates(): OrderStatus[] {
    return [ORDER_STATUSES.IN_KITCHEN];
  }
}

class InKitchenState implements OrderState {
  public readonly status = ORDER_STATUSES.IN_KITCHEN;

  public canTransitionTo(nextStatus: OrderStatus): boolean {
    return nextStatus === ORDER_STATUSES.SENT_TO_DELIVERY;
  }

  public getNextStates(): OrderStatus[] {
    return [ORDER_STATUSES.SENT_TO_DELIVERY];
  }
}

class SentToDeliveryState implements OrderState {
  public readonly status = ORDER_STATUSES.SENT_TO_DELIVERY;

  public canTransitionTo(nextStatus: OrderStatus): boolean {
    return nextStatus === ORDER_STATUSES.DELIVERED;
  }

  public getNextStates(): OrderStatus[] {
    return [ORDER_STATUSES.DELIVERED];
  }
}

class DeliveredState implements OrderState {
  public readonly status = ORDER_STATUSES.DELIVERED;

  public canTransitionTo(_nextStatus: OrderStatus): boolean {
    return false;
  }

  public getNextStates(): OrderStatus[] {
    return [];
  }
}

const STATE_MAP: Record<OrderStatus, OrderState> = {
  [ORDER_STATUSES.RECEIVED]: new OrderReceivedState(),
  [ORDER_STATUSES.IN_KITCHEN]: new InKitchenState(),
  [ORDER_STATUSES.SENT_TO_DELIVERY]: new SentToDeliveryState(),
  [ORDER_STATUSES.DELIVERED]: new DeliveredState(),
};

export function getOrderState(status: OrderStatus): OrderState {
  const state = STATE_MAP[status];
  if (!state) {
    throw new Error(`Unknown order status: "${String(status)}".`);
  }
  return state;
}

export function canTransitionOrderStatus(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus
): boolean {
  if (currentStatus === nextStatus) {
    return false;
  }
  return getOrderState(currentStatus).canTransitionTo(nextStatus);
}

export function assertValidOrderTransition(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus
): void {
  if (!canTransitionOrderStatus(currentStatus, nextStatus)) {
    throw new Error(
      `Invalid order transition from "${currentStatus}" to "${nextStatus}".`
    );
  }
}