import crypto from "crypto";
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { USER_ROLES } from "../constants/orderStatus";
import { User } from "../models/User";

const SALT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 1000 * 60 * 30; // 30 minutes
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function signAccessToken(userId: string, role: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not defined.");
  }
  return jwt.sign({ userId, role }, secret, { expiresIn: "7d" });
}

function shouldSkipEmailVerification(): boolean {
  const isProd = (process.env.NODE_ENV ?? "development") === "production";
  if (!isProd) {
    return true;
  }
  return (process.env.SKIP_EMAIL_VERIFICATION ?? "").toLowerCase() === "true";
}

export async function registerUser(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };

    const trimmedName = name?.trim();
    const normalizedEmail = email?.toLowerCase().trim();

    if (
      !trimmedName ||
      !normalizedEmail ||
      !EMAIL_REGEX.test(normalizedEmail) ||
      !password ||
      password.length < 8
    ) {
      res.status(400).json({
        message:
          "Name, valid email, and password (min 8 chars) are required.",
      });
      return;
    }

    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      res
        .status(409)
        .json({ message: "An account with this email already exists." });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const verificationToken = crypto.randomBytes(24).toString("hex");
    const autoVerify = shouldSkipEmailVerification();

    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      role: USER_ROLES.USER,
      isEmailVerified: autoVerify,
      emailVerificationToken: autoVerify
        ? undefined
        : hashToken(verificationToken),
    });

    // TODO: Dispatch verification email with `verificationToken` via Mailer service
    res.status(201).json({
      message: autoVerify
        ? "Registration successful. You can log in now."
        : "Registration successful. Please verify your email address.",
      userId: user._id.toString(),
      ...(!autoVerify ? { requiresEmailVerification: true } : {}),
    });
  } catch (error) {
    console.error("registerUser error:", error);
    res.status(500).json({ message: "Failed to register user." });
  }
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  try {
    const rawToken =
      typeof req.query.token === "string" ? req.query.token.trim() : "";
    if (!rawToken) {
      res.status(400).json({ message: "Verification token is required." });
      return;
    }

    const hashedToken = hashToken(rawToken);
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
    }).select("+emailVerificationToken");

    if (!user) {
      res
        .status(400)
        .json({ message: "Invalid or expired verification token." });
      return;
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    await user.save();

    res.status(200).json({ message: "Email verified successfully." });
  } catch (error) {
    console.error("verifyEmail error:", error);
    res.status(500).json({ message: "Email verification failed." });
  }
}

export async function loginAccount(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required." });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+passwordHash"
    );

    if (!user) {
      res.status(401).json({ message: "Invalid credentials." });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ message: "Invalid credentials." });
      return;
    }

    const enforceEmailVerification = !shouldSkipEmailVerification();

    if (
      enforceEmailVerification &&
      user.role === USER_ROLES.USER &&
      !user.isEmailVerified
    ) {
      res
        .status(403)
        .json({ message: "Please verify your email before logging in." });
      return;
    }

    const token = signAccessToken(user._id.toString(), user.role);

    res.status(200).json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("loginAccount error:", error);
    res.status(500).json({ message: "Authentication failed." });
  }
}

export async function requestPasswordReset(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { email } = req.body as { email?: string };
    if (!email) {
      res.status(400).json({ message: "Email is required." });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+resetPasswordToken +resetPasswordExpires"
    );

    if (user) {
      const rawToken = crypto.randomBytes(24).toString("hex");
      user.resetPasswordToken = hashToken(rawToken);
      user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await user.save();
      // TODO: Send reset link containing `rawToken` via Mailer service
    }

    res.status(200).json({
      message:
        "If an account with that email exists, a reset link has been sent.",
    });
  } catch (error) {
    console.error("requestPasswordReset error:", error);
    res
      .status(500)
      .json({ message: "Could not process password reset request." });
  }
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  try {
    const { token, newPassword } = req.body as {
      token?: string;
      newPassword?: string;
    };

    if (!token || !newPassword || newPassword.length < 8) {
      res.status(400).json({
        message: "Reset token and a new password (min 8 chars) are required.",
      });
      return;
    }

    const hashedToken = hashToken(token.trim());

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+passwordHash +resetPasswordToken +resetPasswordExpires");

    if (!user) {
      res
        .status(400)
        .json({ message: "Reset token is invalid or has expired." });
      return;
    }

    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({ message: "Password has been reset successfully." });
  } catch (error) {
    console.error("resetPassword error:", error);
    res.status(500).json({ message: "Failed to reset password." });
  }
}
