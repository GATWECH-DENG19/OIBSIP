export type AuthMode = "login" | "register" | "forgot" | "reset";

export type AccountRole = "user" | "admin";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
}

export interface LoginSuccessResponse {
  token: string;
  user: AuthenticatedUser;
}

export interface MessageApiResponse {
  message: string;
  userId?: string;
}

export function isAdminUser(user: AuthenticatedUser | null | undefined): boolean {
  return user?.role === "admin";
}