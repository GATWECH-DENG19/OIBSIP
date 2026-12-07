import { EventEmitter } from "events";
import { OrderStatus } from "../constants/orderStatus";

export interface OrderPlacedEventPayload {
  orderId: string;
  userId: string;
  totalAmount: number;
  currency?: string;
  ingredientIds: string[];
}

export interface OrderPaymentVerifiedEventPayload {
  orderId: string;
  userId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  totalAmount: number;
  currency: string;
}

export interface OrderStatusChangedEventPayload {
  orderId: string;
  userId: string;
  previousStatus: OrderStatus;
  nextStatus: OrderStatus;
  updatedAt?: string;
}

export interface DomainEventMap {
  "order.placed": OrderPlacedEventPayload;
  "order.paymentVerified": OrderPaymentVerifiedEventPayload;
  "order.statusChanged": OrderStatusChangedEventPayload;
}

type DomainEventName = keyof DomainEventMap;

class DomainEventBus extends EventEmitter {
  private static instance: DomainEventBus | null = null;

  private constructor() {
    super();
    this.setMaxListeners(25);
  }

  public static getInstance(): DomainEventBus {
    if (!DomainEventBus.instance) {
      DomainEventBus.instance = new DomainEventBus();
    }
    return DomainEventBus.instance;
  }

  public override emit<K extends DomainEventName>(
    eventName: K,
    payload: DomainEventMap[K]
  ): boolean {
    return super.emit(eventName, payload);
  }

  public override on<K extends DomainEventName>(
    eventName: K,
    listener: (payload: DomainEventMap[K]) => void
  ): this {
    return super.on(eventName, listener);
  }

  public override once<K extends DomainEventName>(
    eventName: K,
    listener: (payload: DomainEventMap[K]) => void
  ): this {
    return super.once(eventName, listener);
  }

  public override off<K extends DomainEventName>(
    eventName: K,
    listener: (payload: DomainEventMap[K]) => void
  ): this {
    return super.off(eventName, listener);
  }
}

export const domainEventBus = DomainEventBus.getInstance();