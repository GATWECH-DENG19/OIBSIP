import dotenv from "dotenv";

dotenv.config();

export interface AppEnvConfig {
  nodeEnv: string;
  port: number;
  mongoUri: string;
  jwtSecret: string;
  corsOrigin: string;
  adminAlertEmail: string;
  lowStockCronSchedule: string;
  geminiApiKey?: string;
  geminiModel: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  smtp: {
    host?: string;
    port: number;
    secure: boolean;
    user?: string;
    pass?: string;
    fromAddress: string;
  };
}

function optionalTrimmedEnv(key: string): string | undefined {
  const trimmed = process.env[key]?.trim();
  return trimmed ? trimmed : undefined;
}

function requireEnv(key: string): string {
  const value = optionalTrimmedEnv(key);
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parsePort(raw: string | undefined, fallback: number): number {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return fallback;
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid port value: "${raw}"`);
  }
  return parsed;
}

export function loadEnvConfig(): AppEnvConfig {
  const nodeEnv = optionalTrimmedEnv("NODE_ENV") ?? "development";
  const port = parsePort(process.env.PORT, 5000);
  const smtpPort = parsePort(process.env.SMTP_PORT, 587);
  const mongoUri = requireEnv("MONGO_URI");
  const jwtSecret = requireEnv("JWT_SECRET");
  const corsOrigin = optionalTrimmedEnv("CORS_ORIGIN") ?? "*";

  if (nodeEnv === "production" && jwtSecret.length < 16) {
    throw new Error(
      "JWT_SECRET must be at least 16 characters in production."
    );
  }

  return {
    nodeEnv,
    port,
    mongoUri,
    jwtSecret,
    corsOrigin,
    adminAlertEmail:
      optionalTrimmedEnv("ADMIN_ALERT_EMAIL") ?? "admin@pizzapulse.local",
    lowStockCronSchedule:
      optionalTrimmedEnv("LOW_STOCK_CRON_SCHEDULE") ?? "0 */6 * * *",
    geminiApiKey: optionalTrimmedEnv("GEMINI_API_KEY"),
    geminiModel:
      optionalTrimmedEnv("GEMINI_MODEL") ?? "gemini-2.5-flash-lite",
    razorpayKeyId: optionalTrimmedEnv("RAZORPAY_KEY_ID"),
    razorpayKeySecret: optionalTrimmedEnv("RAZORPAY_KEY_SECRET"),
    smtp: {
      host: optionalTrimmedEnv("SMTP_HOST"),
      port: smtpPort,
      secure: optionalTrimmedEnv("SMTP_SECURE") === "true",
      user: optionalTrimmedEnv("SMTP_USER"),
      pass: optionalTrimmedEnv("SMTP_PASS"),
      fromAddress:
        optionalTrimmedEnv("SMTP_FROM") ?? "no-reply@pizzapulse.local",
    },
  };
}