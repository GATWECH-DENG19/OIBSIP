import cron, { ScheduledTask } from "node-cron";
import { LowStockAlertChannel } from "../channels/lowStockAlertChannel";
import { IInventoryItem, InventoryItem } from "../models/InventoryItem";

const DEFAULT_CRON_EXPRESSION = "0 */6 * * *"; // Every 6 hours
const ALERT_COOLDOWN_MS = 1000 * 60 * 60 * 6 - 60_000; // ~6 hours with 1m buffer

export interface LowStockJobOptions {
  adminEmail: string;
  channel: LowStockAlertChannel;
  cronExpression?: string;
  timezone?: string;
}

export class LowStockAlertScheduler {
  private readonly adminEmail: string;
  private readonly channel: LowStockAlertChannel;
  private readonly cronExpression: string;
  private readonly timezone?: string;
  private task: ScheduledTask | null = null;
  private isRunningCheck = false;

  constructor(options: LowStockJobOptions) {
    if (!options.adminEmail.trim()) {
      throw new Error("Admin alert recipient email is required.");
    }
    this.adminEmail = options.adminEmail.trim();
    this.channel = options.channel;
    this.cronExpression =
      options.cronExpression?.trim() || DEFAULT_CRON_EXPRESSION;
    this.timezone = options.timezone?.trim() || undefined;
  }

  public isRunning(): boolean {
    return this.task !== null;
  }

  public async runCheckNow(): Promise<IInventoryItem[]> {
    if (this.isRunningCheck) {
      return [];
    }
    this.isRunningCheck = true;

    try {
      const cooldownCutoff = new Date(Date.now() - ALERT_COOLDOWN_MS);

      const lowStockItems = await InventoryItem.find({
        $expr: { $lt: ["$quantity", "$lowStockThreshold"] },
        $or: [
          { lastLowStockAlertAt: { $exists: false } },
          { lastLowStockAlertAt: null },
          { lastLowStockAlertAt: { $lte: cooldownCutoff } },
        ],
      }).exec();

      if (lowStockItems.length === 0) {
        return [];
      }

      const alertTimestamp = new Date();

      await this.channel.sendLowStockAlert({
        adminEmail: this.adminEmail,
        items: lowStockItems,
        generatedAt: alertTimestamp,
      });

      const ids = lowStockItems.map((item) => item._id);
      await InventoryItem.updateMany(
        {
          _id: { $in: ids },
          $expr: { $lt: ["$quantity", "$lowStockThreshold"] },
        },
        { $set: { lastLowStockAlertAt: alertTimestamp } }
      ).exec();

      return lowStockItems;
    } finally {
      this.isRunningCheck = false;
    }
  }

  public start(): ScheduledTask {
    if (this.task) {
      return this.task;
    }

    if (!cron.validate(this.cronExpression)) {
      throw new Error(`Invalid cron schedule: "${this.cronExpression}"`);
    }

    this.task = cron.schedule(
      this.cronExpression,
      () => {
        void this.runCheckNow().catch((err) => {
          console.error("Scheduled low-stock check failed:", err);
        });
      },
      this.timezone ? { timezone: this.timezone } : undefined
    );

    return this.task;
  }

  public stop(): void {
    if (this.task) {
      void this.task.stop();
      this.task = null;
    }
  }
}