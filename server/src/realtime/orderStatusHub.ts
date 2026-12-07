import { IncomingMessage, Server } from "http";
import { WebSocket, WebSocketServer } from "ws";
import jwt, { JwtPayload } from "jsonwebtoken";
import {
  OrderStatus,
  USER_ROLE_LIST,
  USER_ROLES,
  UserRole,
} from "../constants/orderStatus";
import {
  domainEventBus,
  OrderStatusChangedEventPayload,
} from "../events/domainEvents";
import { AuthTokenPayload } from "../middleware/authMiddleware";

interface ClientSocketMeta {
  ws: WebSocket;
  userId: string;
  role: UserRole;
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLE_LIST as readonly string[]).includes(value)
  );
}

export class OrderStatusHub {
  private readonly wss: WebSocketServer;
  private readonly clients = new Set<ClientSocketMeta>();
  private isSubscribed = false;
  private readonly handleOrderStatusChanged = (
    payload: OrderStatusChangedEventPayload
  ): void => {
    this.broadcastStatusChange(
      payload.orderId,
      payload.userId,
      payload.previousStatus,
      payload.nextStatus,
      payload.updatedAt
    );
  };

  constructor(server: Server, path = "/ws/orders") {
    this.wss = new WebSocketServer({ server, path });
    this.bindSocketEvents();
    this.bindDomainEvents();
  }

  private extractToken(req: IncomingMessage): string | null {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === "string" && /^bearer\s+/i.test(authHeader)) {
      const headerToken = authHeader.replace(/^bearer\s+/i, "").trim();
      if (headerToken) {
        return headerToken;
      }
    }

    if (!req.url) {
      return null;
    }

    const parsedUrl = new URL(req.url, "http://localhost");
    const queryToken = parsedUrl.searchParams.get("token")?.trim();
    return queryToken || null;
  }

  private authenticateUpgrade(req: IncomingMessage): AuthTokenPayload | null {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return null;
    }

    try {
      const token = this.extractToken(req);
      if (!token) {
        return null;
      }

      const decoded = jwt.verify(token, secret) as JwtPayload | string;
      if (
        typeof decoded !== "object" ||
        decoded === null ||
        typeof decoded.userId !== "string" ||
        !decoded.userId.trim() ||
        !isUserRole(decoded.role)
      ) {
        return null;
      }

      return {
        userId: decoded.userId,
        role: decoded.role,
      };
    } catch {
      return null;
    }
  }

  private bindSocketEvents(): void {
    this.wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
      const auth = this.authenticateUpgrade(req);
      if (!auth) {
        ws.close(4001, "Unauthorized WebSocket connection");
        return;
      }

      const meta: ClientSocketMeta = {
        ws,
        userId: auth.userId,
        role: auth.role,
      };
      this.clients.add(meta);

      try {
        ws.send(
          JSON.stringify({
            type: "connection.ready",
            userId: auth.userId,
          })
        );
      } catch {
        this.clients.delete(meta);
        ws.terminate();
        return;
      }

      ws.on("close", () => {
        this.clients.delete(meta);
      });

      ws.on("error", () => {
        this.clients.delete(meta);
      });
    });
  }

  private bindDomainEvents(): void {
    if (this.isSubscribed) {
      return;
    }
    this.isSubscribed = true;
    domainEventBus.on("order.statusChanged", this.handleOrderStatusChanged);
  }

  public broadcastStatusChange(
    orderId: string,
    ownerUserId: string,
    previousStatus: OrderStatus,
    nextStatus: OrderStatus,
    updatedAt?: string
  ): void {
    const message = JSON.stringify({
      type: "order.statusChanged",
      data: {
        orderId,
        previousStatus,
        nextStatus,
        updatedAt: updatedAt ?? new Date().toISOString(),
      },
    });

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) {
        continue;
      }

      const canReceive =
        client.role === USER_ROLES.ADMIN || client.userId === ownerUserId;
      if (!canReceive) {
        continue;
      }

      try {
        client.ws.send(message);
      } catch {
        this.clients.delete(client);
        client.ws.terminate();
      }
    }
  }

  public close(): void {
    if (this.isSubscribed) {
      domainEventBus.off("order.statusChanged", this.handleOrderStatusChanged);
      this.isSubscribed = false;
    }

    for (const client of this.clients) {
      try {
        client.ws.close(1001, "Server shutting down");
      } catch {
        client.ws.terminate();
      }
    }
    this.clients.clear();
    this.wss.close();
  }
}