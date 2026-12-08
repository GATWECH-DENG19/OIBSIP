export interface ApiRequestOptions extends Omit<RequestInit, "body" | "signal"> {
  token?: string | null;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

function resolveDefaultBaseUrl(): string {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    const viteApiUrl =
      (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
      (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
    if (viteApiUrl) {
      return viteApiUrl;
    }
    if (import.meta.env.DEV) {
      return "http://localhost:5000";
    }
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "";
}

function normalizeBaseUrl(baseUrl: string): string {
  const candidate = baseUrl.trim() || resolveDefaultBaseUrl().trim();
  const trimmed = candidate.replace(/\/+$/, "");
  if (!trimmed) {
    throw new Error("API base URL is required.");
  }
  return trimmed;
}

function normalizeToken(token: string | null | undefined): string | null {
  if (typeof token !== "string") {
    return null;
  }
  const trimmed = token.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) {
    return "/";
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class ApiClient {
  private readonly baseUrl: string;
  private authToken: string | null;

  constructor(baseUrl: string, authToken: string | null = null) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
    this.authToken = normalizeToken(authToken);
  }

  public setAuthToken(token: string | null): void {
    this.authToken = normalizeToken(token);
  }

  public getAuthToken(): string | null {
    return this.authToken;
  }

  public async request<T>(
    path: string,
    options: ApiRequestOptions = {}
  ): Promise<T> {
    const {
      token,
      body,
      headers: customHeaders,
      timeoutMs,
      signal: externalSignal,
      ...rest
    } = options;
    const effectiveToken =
      token !== undefined ? normalizeToken(token) : this.authToken;

    const headers = new Headers(customHeaders);
    if (
      body !== undefined &&
      !(body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    if (effectiveToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${effectiveToken}`);
    }

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort(externalSignal?.reason);
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        externalSignal.addEventListener("abort", onExternalAbort, {
          once: true,
        });
      }
    }

    const timeoutId =
      typeof timeoutMs === "number" && timeoutMs > 0
        ? window.setTimeout(() => controller.abort(new Error("Request timed out.")), timeoutMs)
        : null;

    const url = `${this.baseUrl}${normalizePath(path)}`;
    const serializedBody =
      body === undefined
        ? undefined
        : body instanceof FormData || typeof body === "string"
          ? body
          : JSON.stringify(body);

    try {
      const response = await fetch(url, {
        ...rest,
        headers,
        body: serializedBody,
        signal: controller.signal,
      });

      const parsed = await parseResponseBody(response);

      if (!response.ok) {
        const serverMessage =
          typeof parsed === "object" &&
          parsed !== null &&
          "message" in parsed &&
          typeof (parsed as { message?: unknown }).message === "string"
            ? (parsed as { message: string }).message
            : `Request failed (${response.status} ${response.statusText}).`;

        throw new ApiClientError(serverMessage, response.status, parsed);
      }

      return parsed as T;
    } finally {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  public get<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  public post<T>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  public patch<T>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  public delete<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }
}
