import {
  AuthenticatedUser,
  LoginSuccessResponse,
  MessageApiResponse,
} from "../types/auth";
import { ApiClient } from "./apiClient";

interface RawLoginResponse {
  token?: unknown;
  accessToken?: unknown;
  user?: Partial<AuthenticatedUser> & { _id?: unknown };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeLoginResponse(raw: RawLoginResponse | null | undefined): LoginSuccessResponse {
  const token =
    typeof raw?.token === "string" && raw.token.trim().length > 0
      ? raw.token.trim()
      : typeof raw?.accessToken === "string" && raw.accessToken.trim().length > 0
        ? raw.accessToken.trim()
        : "";

  const rawUser = raw?.user;
  const userId =
    typeof rawUser?.id === "string" && rawUser.id.trim().length > 0
      ? rawUser.id.trim()
      : typeof rawUser?._id === "string" && rawUser._id.trim().length > 0
        ? rawUser._id.trim()
        : "";

  if (!token || !userId || !rawUser?.email) {
    throw new Error("Invalid login response received from server.");
  }

  return {
    token,
    user: {
      id: userId,
      name:
        typeof rawUser.name === "string" && rawUser.name.trim().length > 0
          ? rawUser.name.trim()
          : rawUser.email,
      email: normalizeEmail(rawUser.email),
      role: rawUser.role === "admin" ? "admin" : "user",
    },
  };
}

export class AuthApiClient {
  private readonly http: ApiClient;

  constructor(baseUrl: string) {
    this.http = new ApiClient(baseUrl, null);
  }

  private normalizeMessageResponse(
    raw: Partial<MessageApiResponse> | null | undefined,
    fallbackMessage: string
  ): MessageApiResponse {
    return {
      message:
        typeof raw?.message === "string" && raw.message.trim().length > 0
          ? raw.message
          : fallbackMessage,
    };
  }

  public async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<MessageApiResponse> {
    const cleanName = input.name.trim();
    const cleanEmail = normalizeEmail(input.email);
    if (!cleanName || !cleanEmail || !input.password) {
      throw new Error("Name, email, and password are required.");
    }

    const res = await this.http.post<Partial<MessageApiResponse>>(
      "/api/auth/register",
      {
        name: cleanName,
        email: cleanEmail,
        password: input.password,
      },
      { token: null }
    );
    return this.normalizeMessageResponse(
      res,
      "Registration completed successfully."
    );
  }

  public async login(input: {
    email: string;
    password: string;
  }): Promise<LoginSuccessResponse> {
    const cleanEmail = normalizeEmail(input.email);
    if (!cleanEmail || !input.password) {
      throw new Error("Email and password are required.");
    }

    const res = await this.http.post<RawLoginResponse>(
      "/api/auth/login",
      {
        email: cleanEmail,
        password: input.password,
      },
      { token: null }
    );
    return normalizeLoginResponse(res);
  }

  public async requestPasswordReset(email: string): Promise<MessageApiResponse> {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
      throw new Error("Email is required to request a password reset.");
    }

    const res = await this.http.post<Partial<MessageApiResponse>>(
      "/api/auth/forgot-password",
      {
        email: cleanEmail,
      },
      { token: null }
    );
    return this.normalizeMessageResponse(
      res,
      "If an account exists for that email, a reset token has been sent."
    );
  }

  public async resetPassword(input: {
    token: string;
    newPassword: string;
  }): Promise<MessageApiResponse> {
    const cleanToken = input.token.trim();
    if (!cleanToken || !input.newPassword) {
      throw new Error("Reset token and new password are required.");
    }

    const res = await this.http.post<Partial<MessageApiResponse>>(
      "/api/auth/reset-password",
      {
        token: cleanToken,
        newPassword: input.newPassword,
      },
      { token: null }
    );
    return this.normalizeMessageResponse(
      res,
      "Password has been updated. You can now sign in."
    );
  }
}