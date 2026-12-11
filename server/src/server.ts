import http from "http";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { RazorpayTestAdapter } from "./adapters/razorpayAdapter";
import {
  ConsoleLowStockChannel,
  EmailLowStockChannel,
  LowStockAlertChannel,
} from "./channels/lowStockAlertChannel";
import { AppEnvConfig, loadEnvConfig } from "./config/env";
import { INVENTORY_CATEGORIES } from "./constants/orderStatus";
import { LowStockAlertScheduler } from "./jobs/lowStockAlertJob";
import { InventoryItem } from "./models/InventoryItem";
import { StandardPricingStrategy } from "./patterns/pricingStrategy";
import { OrderStatusHub } from "./realtime/orderStatusHub";
import { InventoryRepository } from "./repositories/inventoryRepository";
import { createAdminRouter } from "./routes/adminRoutes";
import { createAssistantRouter } from "./routes/assistantRoutes";
import { createAuthRouter } from "./routes/authRoutes";
import { createOrderRouter } from "./routes/orderRoutes";
import { OrderPlacementFacade } from "./services/orderPlacementService";
import { seedIngredients } from "./seed/seedIngredients";

function buildAlertChannel(config: AppEnvConfig): LowStockAlertChannel {
  if (config.smtp.host && config.smtp.user && config.smtp.pass) {
    return new EmailLowStockChannel({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      user: config.smtp.user,
      pass: config.smtp.pass,
      fromAddress: config.smtp.fromAddress,
    });
  }

  return new ConsoleLowStockChannel();
}

function buildPaymentAdapter(config: AppEnvConfig): RazorpayTestAdapter {
  const keyId = config.razorpayKeyId || "rzp_test_placeholder_key";
  const keySecret = config.razorpayKeySecret || "rzp_test_placeholder_secret";
  return new RazorpayTestAdapter(keyId, keySecret);
}

function resolveCorsOrigin(
  origin: string | string[] | undefined
): string | string[] | boolean {
  if (!origin) {
    return true;
  }
  if (Array.isArray(origin)) {
    return origin;
  }
  const parts = origin
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : parts[0] ?? true;
}

function closeHttpServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}

async function startServer(): Promise<void> {
  const config = loadEnvConfig();
  await mongoose.connect(config.mongoUri);
  await seedIngredients(false);

  const app = express();
  app.use(cors({ origin: resolveCorsOrigin(config.corsOrigin) }));
  app.use(express.json({ limit: "1mb" }));

  const inventoryRepo = new InventoryRepository();
  const pricingStrategy = new StandardPricingStrategy();
  const paymentAdapter = buildPaymentAdapter(config);
  const orderPlacementFacade = new OrderPlacementFacade(
    inventoryRepo,
    pricingStrategy,
    paymentAdapter
  );

  app.get("/health", (_req: Request, res: Response) => {
    res
      .status(200)
      .json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Public catalog ingredients endpoint for custom pizza builder
  app.get("/api/ingredients", async (_req: Request, res: Response) => {
    try {
      const items = await InventoryItem.find()
        .select("_id name category unitPrice quantity")
        .sort({ category: 1, name: 1 })
        .lean()
        .exec();

      const grouped = {
        bases: items.filter((i) => i.category === INVENTORY_CATEGORIES.BASE),
        sauces: items.filter((i) => i.category === INVENTORY_CATEGORIES.SAUCE),
        cheeses: items.filter((i) => i.category === INVENTORY_CATEGORIES.CHEESE),
        vegetables: items.filter(
          (i) => i.category === INVENTORY_CATEGORIES.VEGETABLE
        ),
      };

      res.status(200).json({ currency: "ETB", items, grouped });
    } catch (error) {
      console.error("GET /api/ingredients error:", error);
      res.status(500).json({ message: "Failed to load pizza ingredients." });
    }
  });

  app.use("/api/auth", createAuthRouter());
  app.use(
    "/api/assistant",
    createAssistantRouter({
      apiKey: config.geminiApiKey,
      model: config.geminiModel,
    })
  );
  app.use(
    "/api/orders",
    createOrderRouter(paymentAdapter, orderPlacementFacade)
  );
  app.use("/api/admin", createAdminRouter());

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
      if (
        typeof err === "object" &&
        err !== null &&
        "type" in err &&
        (err as { type?: string }).type === "entity.parse.failed"
      ) {
        res.status(400).json({ message: "Invalid JSON request body." });
        return;
      }

      console.error("Unhandled Express error:", err);
      res.status(500).json({ message: "Internal server error." });
    }
  );

  const httpServer = http.createServer(app);
  const orderStatusHub = new OrderStatusHub(httpServer, "/ws/orders");

  const lowStockScheduler = new LowStockAlertScheduler({
    adminEmail: config.adminAlertEmail,
    channel: buildAlertChannel(config),
    cronExpression: config.lowStockCronSchedule,
  });
  lowStockScheduler.start();

  httpServer.listen(config.port, () => {
    console.log(
      `Pizza Delivery server listening on port ${config.port} (${config.nodeEnv})`
    );
  });

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${signal}. Shutting down cleanly...`);
    lowStockScheduler.stop();
    orderStatusHub.close();
    await closeHttpServer(httpServer);
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

void startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});