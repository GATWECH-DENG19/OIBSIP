import { IngredientCategory } from "../types/pizza";
import { ApiClient } from "./apiClient";

export interface CatalogIngredientItem {
  id: string;
  name: string;
  category: IngredientCategory;
  unitPrice: number;
  inStock: boolean;
}

interface RawCatalogIngredientDoc {
  _id?: string | { toString(): string };
  id?: string;
  name?: string;
  category?: IngredientCategory;
  unitPrice?: number;
  quantity?: number;
  inStock?: boolean;
}

const VALID_CATEGORIES = new Set<IngredientCategory>([
  "base",
  "sauce",
  "cheese",
  "vegetable",
]);

function resolveDefaultBaseUrl(): string {
  const configured =
    (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (import.meta.env.DEV) {
    return "http://localhost:5000";
  }

  return typeof window !== "undefined" ? window.location.origin : "";
}

function resolveId(raw: RawCatalogIngredientDoc): string {
  if (typeof raw.id === "string" && raw.id.trim()) {
    return raw.id.trim();
  }
  if (typeof raw._id === "string" && raw._id.trim()) {
    return raw._id.trim();
  }
  if (raw._id && typeof raw._id.toString === "function") {
    return raw._id.toString().trim();
  }
  return "";
}

function normalizeCategory(rawCategory: unknown): IngredientCategory {
  if (
    typeof rawCategory === "string" &&
    VALID_CATEGORIES.has(rawCategory as IngredientCategory)
  ) {
    return rawCategory as IngredientCategory;
  }
  return "base";
}

function normalizeIngredient(
  raw: RawCatalogIngredientDoc
): CatalogIngredientItem {
  const quantity =
    typeof raw.quantity === "number" && Number.isFinite(raw.quantity)
      ? raw.quantity
      : 0;
  const computedInStock =
    typeof raw.inStock === "boolean" ? raw.inStock : quantity > 0;
  const price =
    typeof raw.unitPrice === "number" && Number.isFinite(raw.unitPrice)
      ? raw.unitPrice
      : 0;

  return {
    id: resolveId(raw),
    name: typeof raw.name === "string" ? raw.name.trim() : "",
    category: normalizeCategory(raw.category),
    unitPrice: price,
    inStock: computedInStock,
  };
}

export class InventoryApiClient {
  private readonly http: ApiClient;

  constructor(
    baseUrl: string = resolveDefaultBaseUrl(),
    authToken: string | null = null
  ) {
    this.http = new ApiClient(baseUrl || resolveDefaultBaseUrl(), authToken);
  }

  public setAuthToken(token: string | null): void {
    this.http.setAuthToken(token);
  }

  public async getIngredients(
    category?: IngredientCategory
  ): Promise<CatalogIngredientItem[]> {
    const query = category
      ? `?category=${encodeURIComponent(category)}`
      : "";
    const data = await this.http.get<
      | { items?: RawCatalogIngredientDoc[]; ingredients?: RawCatalogIngredientDoc[] }
      | RawCatalogIngredientDoc[]
    >(`/api/ingredients${query}`);

    const list = Array.isArray(data)
      ? data
      : data.items ?? data.ingredients ?? [];

    return list
      .map(normalizeIngredient)
      .filter((item) => item.id.length > 0 && item.name.length > 0);
  }

  public async getGroupedIngredients(): Promise<
    Record<IngredientCategory, CatalogIngredientItem[]>
  > {
    const all = await this.getIngredients();
    return {
      base: all.filter((item) => item.category === "base"),
      sauce: all.filter((item) => item.category === "sauce"),
      cheese: all.filter((item) => item.category === "cheese"),
      vegetable: all.filter((item) => item.category === "vegetable"),
    };
  }
}
