import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { USER_ROLE_LIST, UserRole } from "../constants/orderStatus";

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLE_LIST as readonly string[]).includes(value)
  );
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !/^bearer\s+/i.test(authHeader)) {
    res.status(401).json({ message: "Authentication token is missing." });
    return;
  }

  const token = authHeader.replace(/^bearer\s+/i, "").trim();
  if (!token) {
    res.status(401).json({ message: "Authentication token is missing." });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ message: "JWT secret is not configured." });
    return;
  }

  try {
    const decoded = jwt.verify(token, secret) as JwtPayload | string;
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.userId !== "string" ||
      !decoded.userId.trim() ||
      !isUserRole(decoded.role)
    ) {
      res.status(401).json({ message: "Invalid token payload." });
      return;
    }

    req.auth = {
      userId: decoded.userId,
      role: decoded.role,
    };
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token." });
  }
}

export function requireRole(allowedRoles: UserRole | readonly UserRole[]) {
  const roleSet = new Set<UserRole>(
    Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]
  );

  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.auth) {
      res.status(401).json({ message: "Authentication required." });
      return;
    }

    if (!roleSet.has(req.auth.role)) {
      res.status(403).json({ message: "Insufficient permissions." });
      return;
    }

    next();
  };
}