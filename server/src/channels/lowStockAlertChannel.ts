import nodemailer from "nodemailer";
import { IInventoryItem } from "../models/InventoryItem";

export interface LowStockAlertDigest {
  adminEmail: string;
  items: Pick<
    IInventoryItem,
    "_id" | "name" | "category" | "quantity" | "lowStockThreshold"
  >[];
  generatedAt: Date | string;
}

export interface LowStockAlertChannel {
  sendLowStockAlert(digest: LowStockAlertDigest): Promise<void>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromAddress: string;
}

export class EmailLowStockChannel implements LowStockAlertChannel {
  private readonly transporter: nodemailer.Transporter;
  private readonly fromAddress: string;

  constructor(config: SmtpConfig) {
    if (!config.host.trim() || !config.fromAddress.trim()) {
      throw new Error("SMTP host and fromAddress are required.");
    }

    this.fromAddress = config.fromAddress.trim();
    const hasAuth = Boolean(config.user.trim() && config.pass);

    this.transporter = nodemailer.createTransport({
      host: config.host.trim(),
      port: config.port,
      secure: config.secure,
      ...(hasAuth
        ? {
            auth: {
              user: config.user.trim(),
              pass: config.pass,
            },
          }
        : {}),
    });
  }

  public async sendLowStockAlert(digest: LowStockAlertDigest): Promise<void> {
    if (digest.items.length === 0) {
      return;
    }

    const recipient = digest.adminEmail.trim();
    if (!recipient) {
      throw new Error("Admin recipient email is required for low-stock alert.");
    }

    const timestamp = new Date(digest.generatedAt);
    const formattedTime = Number.isNaN(timestamp.getTime())
      ? new Date().toISOString()
      : timestamp.toISOString();

    const lines = digest.items.map(
      (item) =>
        `- [${String(item.category).toUpperCase()}] ${item.name}: ${item.quantity} remaining (threshold: ${item.lowStockThreshold})`
    );

    await this.transporter.sendMail({
      from: this.fromAddress,
      to: recipient,
      subject: `PizzaPulse Low Stock Alert: ${digest.items.length} Ingredient(s) Below Threshold`,
      text: [
        `Low inventory detected at ${formattedTime}:`,
        "",
        ...lines,
      ].join("\n"),
    });
  }
}

export class ConsoleLowStockChannel implements LowStockAlertChannel {
  public async sendLowStockAlert(digest: LowStockAlertDigest): Promise<void> {
    if (digest.items.length === 0) {
      return;
    }

    const timestamp = new Date(digest.generatedAt);
    const formattedTime = Number.isNaN(timestamp.getTime())
      ? new Date().toISOString()
      : timestamp.toISOString();

    console.warn(
      `[PizzaPulse LowStockAlert @ ${formattedTime} -> ${digest.adminEmail.trim()}] ${digest.items.length} item(s) below threshold:`,
      digest.items.map((item) => ({
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        threshold: item.lowStockThreshold,
      }))
    );
  }
}