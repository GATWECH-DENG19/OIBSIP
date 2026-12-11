import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { AdminDashboard } from "./components/AdminDashboard";
import { AssistantWidget } from "./components/AssistantWidget";
import { AuthPanel } from "./components/AuthPanel";
import { CustomPizzaBuilder } from "./components/CustomPizzaBuilder";
import { LanguageSelector } from "./components/LanguageSelector";
import { LiveOrderTracker } from "./components/LiveOrderTracker";
import { StorefrontFooter } from "./components/StorefrontFooter";
import { PREVIEW_INGREDIENTS } from "./data/previewIngredients";
import { PRESET_PIZZA_TEMPLATES } from "./data/presetPizzas";
import { useOrderTracker } from "./hooks/useOrderTracker";
import { useUserLocation } from "./hooks/useUserLocation";
import { useLocalization } from "./localization/LocalizationProvider";
import { CheckoutPage } from "./pages/CheckoutPage";
import { InventoryApiClient } from "./services/inventory";
import { LoginSuccessResponse } from "./types/auth";
import { CartSummaryItem } from "./types/checkout";
import {
  CustomPizzaSelection,
  IngredientOption,
  PresetPizzaTemplate,
} from "./types/pizza";

const SESSION_STORAGE_KEY = "pizzapulse_auth_session";

function resolveApiBaseUrl(): string {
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

function resolveWsBaseUrl(apiBase: string): string {
  const configuredWs = (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim();
  if (configuredWs) {
    return configuredWs.replace(/\/+$/, "");
  }
  return apiBase.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
}

export const API_BASE_URL = resolveApiBaseUrl();

const WS_BASE_URL = resolveWsBaseUrl(API_BASE_URL);

const RAZORPAY_KEY_ID =
  import.meta.env.VITE_RAZORPAY_KEY_ID ?? "rzp_test_placeholder_key";

const FALLBACK_PIZZA_IMAGE =
  "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80";

type ActiveTab = "menu" | "builder" | "tracker" | "admin";
type FulfillmentMode = "Delivery" | "Pickup";
type PizzaSize = "Small" | "Medium" | "Large";
type PizzaCrust = "Pan" | "Thin Crust" | "Stuffed Crust";

interface StorefrontPizzaCard {
  id: string;
  title: string;
  basePriceEtb: number;
  description: string;
  imageUrl: string;
}

const EXPLORE_CATEGORIES = [
  { id: "deals", label: "Deals", tag: "DEALS" },
  { id: "pizza", label: "Pizza", tag: "PIZZAS" },
  { id: "sides", label: "Sides", tag: "SIDES" },
  { id: "melts", label: "Melts", tag: "MELTS" },
  { id: "custom", label: "Custom Builder", tag: "BUILD YOUR OWN" },
];

const BEST_SELLER_PIZZAS: StorefrontPizzaCard[] = [
  {
    id: "hot-spicy-chicken",
    title: "HOT & SPICY CHICKEN",
    basePriceEtb: 919.0,
    description:
      "A bold chicken pizza with onion, tomato and green chilli, finished with tomato sauce and mozzarella.",
    imageUrl:
      "https://images.unsplash.com/photo-1610614819513-58e34989848b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "chicken-mushroom",
    title: "CHICKEN & MUSHROOM",
    basePriceEtb: 919.0,
    description:
      "Tender chicken and savory mushrooms paired with tomato sauce and creamy melted cheese.",
    imageUrl:
      "https://images.unsplash.com/photo-1717398804885-a6c22b3e5c2f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "bbq-chicken",
    title: "BBQ CHICKEN",
    basePriceEtb: 899.0,
    description:
      "A satisfying blend of turkey ham and chicken with smoky BBQ tomato sauce and melted mozzarella.",
    imageUrl:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "sweet-chili-chicken",
    title: "SWEET CHILI CHICKEN",
    basePriceEtb: 899.0,
    description:
      "Chicken and mozzarella come together with tomato sauce for a deliciously sweet-and-zesty bite.",
    imageUrl:
      "https://images.unsplash.com/photo-1542834291-c514e77b215f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "super-supreme",
    title: "SUPER SUPREME",
    basePriceEtb: 1199.0,
    description:
      "A loaded favorite featuring beef, pepperoni, turkey ham, onion, capsicum and black olives.",
    imageUrl:
      "https://images.unsplash.com/photo-1542834291-c514e77b215f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "cheese",
    title: "CHEESE",
    basePriceEtb: 679.0,
    description:
      "A cheesy classic with rich tomato sauce, melted mozzarella and cheddar for a golden finish.",
    imageUrl:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "margherita",
    title: "MARGHERITA",
    basePriceEtb: 699.0,
    description:
      "A timeless favorite topped with rich tomato sauce, creamy mozzarella and fresh sliced tomato.",
    imageUrl:
      "https://images.unsplash.com/photo-1717398804885-a6c22b3e5c2f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "veggie-supreme",
    title: "VEGGIE SUPREME",
    basePriceEtb: 749.0,
    description:
      "A generous garden-inspired topping of onion, capsicum, fresh tomato and olives with tomato sauce.",
    imageUrl:
      "https://images.unsplash.com/photo-1610614819513-58e34989848b?auto=format&fit=crop&w=600&q=80",
  },
];

const SIZE_MULTIPLIER: Record<PizzaSize, number> = {
  Small: 1,
  Medium: 1.25,
  Large: 1.5,
};

function readSavedSession(): LoginSuccessResponse | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as LoginSuccessResponse;
    if (!parsed.token || !parsed.user?.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function createItemId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const App: React.FC = () => {
  const { t } = useLocalization();
  const { location: userLocation, status: locationStatus } = useUserLocation();
  const [session, setSession] = useState<LoginSuccessResponse | null>(() =>
    readSavedSession()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("menu");
  const [fulfillmentMode, setFulfillmentMode] =
    useState<FulfillmentMode>("Delivery");
  const [showAuthDrawer, setShowAuthDrawer] = useState(false);
  const [showAllBestSellers, setShowAllBestSellers] = useState(true);
  const [isScrollingUp, setIsScrollingUp] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [cardConfig, setCardConfig] = useState<
    Record<string, { size: PizzaSize; crust: PizzaCrust; qty: number }>
  >({});

  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isCatalogLoading, setIsCatalogLoading] = useState(false);
  const [isCatalogPreview, setIsCatalogPreview] = useState(false);
  const [cartItems, setCartItems] = useState<CartSummaryItem[]>([]);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const headerMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let previousScrollY = window.scrollY;
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollingUp = currentScrollY > 12 && currentScrollY < previousScrollY;
      setIsScrollingUp((previous) =>
        previous === scrollingUp ? previous : scrollingUp
      );
      previousScrollY = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isHeaderMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !headerMenuRef.current?.contains(event.target)
      ) {
        setIsHeaderMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsHeaderMenuOpen(false);
        headerMenuButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isHeaderMenuOpen]);

  useLayoutEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            entry.target.classList.remove("reveal-pending");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    );

    const observeRevealElements = (node: ParentNode) => {
      if (
        node instanceof Element &&
        node.matches("[data-reveal]") &&
        !node.classList.contains("is-visible")
      ) {
        node.classList.add("reveal-pending");
        revealObserver.observe(node);
      }

      node.querySelectorAll("[data-reveal]").forEach((element) => {
        if (!element.classList.contains("is-visible")) {
          element.classList.add("reveal-pending");
          revealObserver.observe(element);
        }
      });
    };

    observeRevealElements(document);
    const mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            observeRevealElements(node);
          }
        });
      });
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      revealObserver.disconnect();
    };
  }, []);

  const authToken = session?.token ?? null;
  const isAdmin = session?.user.role === "admin";

  const inventoryClient = useMemo(
    () => new InventoryApiClient(API_BASE_URL, authToken),
    [authToken]
  );

  const {
    orders,
    isLoading: isTrackerLoading,
    error: trackerError,
    connectionMode,
    refreshOrders,
  } = useOrderTracker({
    apiBaseUrl: API_BASE_URL,
    wsBaseUrl: WS_BASE_URL,
    authToken,
  });

  const loadIngredients = useCallback(async () => {
    setIsCatalogLoading(true);
    try {
      setCatalogError(null);
      const items = await inventoryClient.getIngredients();
      const mapped: IngredientOption[] = items.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        unitPrice: item.unitPrice,
        quantityAvailable: item.inStock ? 25 : 0,
      }));
      setIngredients(mapped);
      setIsCatalogPreview(false);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : "Could not fetch pizza catalog."
      );
      setIsCatalogPreview(true);
    } finally {
      setIsCatalogLoading(false);
    }
  }, [inventoryClient]);

  useEffect(() => {
    void loadIngredients();
  }, [loadIngredients]);

  useEffect(() => {
    if (!isAdmin && activeTab === "admin") {
      setActiveTab("menu");
    }
  }, [isAdmin, activeTab]);

  const bases = useMemo(
    () => ingredients.filter((item) => item.category === "base"),
    [ingredients]
  );
  const sauces = useMemo(
    () => ingredients.filter((item) => item.category === "sauce"),
    [ingredients]
  );
  const cheeses = useMemo(
    () => ingredients.filter((item) => item.category === "cheese"),
    [ingredients]
  );
  const vegetables = useMemo(
    () => ingredients.filter((item) => item.category === "vegetable"),
    [ingredients]
  );
  const builderIngredients = isCatalogPreview
    ? PREVIEW_INGREDIENTS
    : ingredients;
  const builderBases = useMemo(
    () => builderIngredients.filter((item) => item.category === "base"),
    [builderIngredients]
  );
  const builderSauces = useMemo(
    () => builderIngredients.filter((item) => item.category === "sauce"),
    [builderIngredients]
  );
  const builderCheeses = useMemo(
    () => builderIngredients.filter((item) => item.category === "cheese"),
    [builderIngredients]
  );
  const builderVegetables = useMemo(
    () => builderIngredients.filter((item) => item.category === "vegetable"),
    [builderIngredients]
  );

  const handleAuthenticated = (nextSession: LoginSuccessResponse) => {
    setSession(nextSession);
    setShowAuthDrawer(false);
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(nextSession)
    );
  };

  const handleLogout = () => {
    setSession(null);
    setActiveTab("menu");
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const getCardState = (cardId: string) =>
    cardConfig[cardId] ?? {
      size: "Small" as PizzaSize,
      crust: "Pan" as PizzaCrust,
      qty: 1,
    };

  const updateCardState = (
    cardId: string,
    patch: Partial<{ size: PizzaSize; crust: PizzaCrust; qty: number }>
  ) => {
    setCardConfig((prev) => ({
      ...prev,
      [cardId]: { ...getCardState(cardId), ...patch },
    }));
  };

  const handleAddStorefrontCard = (card: StorefrontPizzaCard) => {
    const state = getCardState(card.id);
    const unitPrice = Number(
      (card.basePriceEtb * SIZE_MULTIPLIER[state.size]).toFixed(2)
    );

    const defaultIngredientIds = [
      bases[0]?.id,
      sauces[0]?.id,
      cheeses[0]?.id,
    ].filter((id): id is string => Boolean(id));

    setCartItems((prev) => [
      ...prev,
      {
        id: createItemId("menu"),
        itemType: "preset",
        title: `${card.title} (${state.size}, ${state.crust})`,
        quantity: state.qty,
        unitPrice,
        ingredientIds: defaultIngredientIds,
      },
    ]);
  };

  const handleAddCustomPizza = (payload: {
    selection: CustomPizzaSelection;
    unitPrice: number;
    ingredientIds: string[];
  }) => {
    setCartItems((prev) => [
      ...prev,
      {
        id: createItemId("custom"),
        itemType: "custom",
        title: `Custom Pizza (${payload.selection.vegetableIds.length} veggie(s))`,
        quantity: 1,
        unitPrice: payload.unitPrice,
        ingredientIds: payload.ingredientIds,
        customSelection: payload.selection,
      },
    ]);
  };

  const handleAddPresetTemplate = (template: PresetPizzaTemplate) => {
    const cloned = template.cloneSelection();
    const chosenBase = bases.find((b) => b.id === cloned.baseId) ?? bases[0];
    const chosenSauce = sauces.find((s) => s.id === cloned.sauceId) ?? sauces[0];
    const chosenCheese =
      cheeses.find((c) => c.id === cloned.cheeseId) ?? cheeses[0];

    if (!chosenBase || !chosenSauce || !chosenCheese) {
      return;
    }

    const matchedVegs = cloned.vegetableIds
      .map((vegId) => vegetables.find((v) => v.id === vegId))
      .filter((v): v is IngredientOption => Boolean(v));

    const unitPrice = Number(
      (
        chosenBase.unitPrice +
        chosenSauce.unitPrice +
        chosenCheese.unitPrice +
        matchedVegs.reduce((sum, v) => sum + v.unitPrice, 0)
      ).toFixed(2)
    );

    setCartItems((prev) => [
      ...prev,
      {
        id: createItemId("preset"),
        itemType: "preset",
        title: template.title,
        quantity: 1,
        unitPrice,
        ingredientIds: [
          chosenBase.id,
          chosenSauce.id,
          chosenCheese.id,
          ...matchedVegs.map((v) => v.id),
        ],
      },
    ]);
  };

  const handleUpdateQuantity = (itemId: string, nextQuantity: number) => {
    if (nextQuantity < 1) {
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, quantity: nextQuantity } : item
      )
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleOrderConfirmed = (_orderId: string) => {
    setCartItems([]);
    void loadIngredients();
    void refreshOrders();
    setActiveTab("tracker");
  };

  const visibleBestSellers = showAllBestSellers
    ? BEST_SELLER_PIZZAS
    : BEST_SELLER_PIZZAS.slice(0, 4);

  const toggleAuthDrawer = () => {
    setShowAuthDrawer((previous) => !previous);
    setIsHeaderMenuOpen(false);
  };

  const chooseFulfillmentMode = (mode: FulfillmentMode) => {
    setFulfillmentMode(mode);
    setIsHeaderMenuOpen(false);
  };

  return (
    <div>
      {/* Top Storefront Navbar */}
      <header
        className={`pp-header${isScrollingUp ? " pp-header--scrolled" : ""}`}
      >
        <div className="pp-header__top">
          <div className="pp-header__brand-group">
            <button
              type="button"
              className="pp-logo"
              onClick={() => {
                setActiveTab("menu");
                setIsHeaderMenuOpen(false);
              }}
            >
              PizzaPulse
            </button>
          </div>

          <div
            className="pp-mode-switch pp-mode-switch--desktop"
            role="group"
            aria-label={t("Order Mode")}
          >
            <button
              type="button"
              aria-pressed={fulfillmentMode === "Delivery"}
              onClick={() => chooseFulfillmentMode("Delivery")}
            >
              {t("Delivery")}
            </button>
            <button
              type="button"
              aria-pressed={fulfillmentMode === "Pickup"}
              onClick={() => chooseFulfillmentMode("Pickup")}
            >
              {t("Pickup")}
            </button>
          </div>

          <div className="pp-header__actions">
            <div className="pp-header__language">
              <LanguageSelector />
            </div>
            <button
              type="button"
              className="pp-cart-btn"
              onClick={() => {
                setActiveTab("menu");
                document
                  .getElementById("pp-checkout-section")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              {t("Cart ({count})").replace(
                "{count}",
                String(
                  cartItems.reduce((sum, item) => sum + item.quantity, 0)
                )
              )}
            </button>

            <button
              type="button"
              className="pp-header__account-btn"
              onClick={toggleAuthDrawer}
            >
              {session ? session.user.name : t("Login")}
            </button>

            <div className="pp-header-overflow" ref={headerMenuRef}>
              <button
                type="button"
                className="pp-header-overflow__trigger"
                aria-label={t("More account and order options")}
                aria-expanded={isHeaderMenuOpen}
                aria-controls="pp-header-overflow-menu"
                onClick={() => setIsHeaderMenuOpen((open) => !open)}
                ref={headerMenuButtonRef}
              >
                <span aria-hidden="true">⋯</span>
              </button>
              <div
                id="pp-header-overflow-menu"
                className="pp-header-overflow__menu"
                hidden={!isHeaderMenuOpen}
              >
                <div className="pp-header-overflow__mode">
                  <span className="pp-header-overflow__label">
                    {t("Order mode")}
                  </span>
                  <div
                    className="pp-mode-switch pp-mode-switch--compact"
                    role="group"
                    aria-label={t("Order Mode")}
                  >
                    <button
                      type="button"
                      aria-pressed={fulfillmentMode === "Delivery"}
                      onClick={() => chooseFulfillmentMode("Delivery")}
                    >
                      {t("Delivery")}
                    </button>
                    <button
                      type="button"
                      aria-pressed={fulfillmentMode === "Pickup"}
                      onClick={() => chooseFulfillmentMode("Pickup")}
                    >
                      {t("Pickup")}
                    </button>
                  </div>
                </div>
                <div className="pp-header-overflow__language">
                  <LanguageSelector compact />
                </div>
                <button
                  type="button"
                  className="pp-header-overflow__account"
                  onClick={toggleAuthDrawer}
                >
                  {session ? session.user.name : t("Login")}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pp-header__subnav">
          <nav
            aria-label={t("Primary Navigation")}
            className="pp-subnav__links"
          >
            <button
              type="button"
              aria-pressed={activeTab === "menu"}
              onClick={() => setActiveTab("menu")}
            >
              {t("Our Menu")}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "builder"}
              onClick={() => setActiveTab("builder")}
            >
              {t("Custom Pizza Builder")}
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "tracker"}
              onClick={() => {
                setActiveTab("tracker");
                void refreshOrders();
              }}
            >
              {t("Live Orders ({count})").replace(
                "{count}",
                String(orders.length)
              )}
            </button>
            {isAdmin && (
              <button
                type="button"
                aria-pressed={activeTab === "admin"}
                onClick={() => setActiveTab("admin")}
              >
                {t("Admin Dashboard")}
              </button>
            )}
          </nav>

          <a
            className="pp-location-tag"
            href={
              userLocation
                ? `https://www.google.com/maps/search/?api=1&query=PizzaPulse&center=${userLocation.latitude},${userLocation.longitude}&zoom=15`
                : "https://www.google.com/maps/search/?api=1&query=PizzaPulse"
            }
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(
              "Search PizzaPulse near your live location on Google Maps. Order mode: {mode}."
            ).replace("{mode}", t(fulfillmentMode))}
          >
            <span className="pp-location-tag__icon" aria-hidden="true">
              ⌖
            </span>
            <span className="pp-location-tag__label">
              {locationStatus === "located"
                ? t("Your Live Location")
                : locationStatus === "locating"
                  ? t("Finding Your Location")
                  : t("Location Unavailable")}
            </span>
            <span className="pp-location-tag__mode">
              {t(fulfillmentMode)}
            </span>
            <span className="pp-location-tag__arrow" aria-hidden="true">
              ↗
            </span>
          </a>
        </div>
      </header>

      {/* Hero Banner */}
      {activeTab === "menu" && (
        <div className="pp-hero-wrap">
          <section
            className="pp-hero"
            aria-label={t("Featured Promotion")}
            data-reveal
          >
            <div className="pp-hero__left">
              <a
                className="pp-hero__call-pill"
                href="tel:+251929184371"
                aria-label={t("Call PizzaPulse at +251 929 184 371")}
              >
                <span className="pp-hero__call-label">{t("CALL US")}</span>
                <span className="pp-hero__call-number" aria-hidden="true">
                  6545
                </span>
              </a>
              <h1 className="pp-hero__headline">{t("ORDER NOW!")}</h1>
            </div>

            <div className="pp-hero__right">
              <a
                className="pp-hero__payment-badge"
                href="#pp-checkout-section"
                aria-label={t("Continue to order checkout")}
              >
                <span>{t("Fast Digital & Razorpay Checkout")}</span>
                <span className="pp-hero__payment-action">
                  {t("View checkout")} <span aria-hidden="true">↘</span>
                </span>
              </a>
              <p className="pp-hero__subcopy">
                {t("HOT FRESH PIZZAS DELIVERED TO YOUR DOOR")}
              </p>
            </div>
          </section>

          <div className="pp-reorder-bar">
            <button
              type="button"
              className="pp-reorder-btn"
              data-reveal
              onClick={() => setActiveTab("builder")}
            >
              {t("Build Your Custom Pizza")}
            </button>
          </div>
        </div>
      )}

      <div className="app-shell">
        {showAuthDrawer && (
          <div style={{ marginBottom: "1.25rem" }} data-reveal>
            <AuthPanel
              apiBaseUrl={API_BASE_URL}
              currentSession={session}
              onAuthenticated={handleAuthenticated}
              onLogout={handleLogout}
            />
          </div>
        )}

        {catalogError && activeTab !== "builder" && (
          <p role="alert" className="app-error">
            {catalogError}
          </p>
        )}

        <main className="app-main">
          {activeTab === "menu" && (
            <>
              {/* Explore Categories */}
              <section aria-label={t("Explore Categories")} data-reveal>
                <div className="pp-section-head">
                  <h2 className="pp-section-title">
                    {t("Explore Categories")}
                  </h2>
                  <button
                    type="button"
                    className="pp-section-link"
                    onClick={() => setActiveTab("builder")}
                  >
                    {t("View All")}
                  </button>
                </div>

                <div className="pp-categories">
                  {EXPLORE_CATEGORIES.map((cat) => (
                    <div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      className="pp-category-card"
                      data-reveal
                      onClick={() => {
                        if (cat.id === "custom") {
                          setActiveTab("builder");
                        } else {
                          document
                            .getElementById("pp-bestsellers-section")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (cat.id === "custom") {
                            setActiveTab("builder");
                          }
                        }
                      }}
                    >
                      <div className="pp-category-card__banner">
                        {t(cat.tag)}
                      </div>
                      <div className="pp-category-card__label">
                        {t(cat.label)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Best Seller Grid */}
              <section
                id="pp-bestsellers-section"
                aria-label={t("Best Seller Pizzas")}
                data-reveal
              >
                <div className="pp-section-head">
                  <h2 className="pp-section-title">{t("Best Seller")}</h2>
                  <button
                    type="button"
                    className="pp-section-link"
                    onClick={() => setShowAllBestSellers((prev) => !prev)}
                  >
                    {showAllBestSellers
                      ? t("Show Top 4")
                      : t("View All Menu")}
                  </button>
                </div>

                <div className="pp-bestseller-grid">
                  {visibleBestSellers.map((card) => {
                    const state = getCardState(card.id);
                    const computedPrice = (
                      card.basePriceEtb * SIZE_MULTIPLIER[state.size]
                    ).toFixed(2);
                    const isFav = Boolean(favorites[card.id]);

                    return (
                      <article
                        key={card.id}
                        className="pp-product-card"
                        data-reveal
                      >
                        <div>
                          <div className="pp-product-card__top">
                            <img
                              src={card.imageUrl}
                              alt={t(card.title)}
                              loading="lazy"
                              className="pp-product-card__img"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.src !== FALLBACK_PIZZA_IMAGE) {
                                  img.src = FALLBACK_PIZZA_IMAGE;
                                }
                              }}
                            />
                            <button
                              type="button"
                              aria-label={t("Favorite {name}").replace(
                                "{name}",
                                t(card.title)
                              )}
                              className="pp-product-card__fav"
                              onClick={() =>
                                setFavorites((prev) => ({
                                  ...prev,
                                  [card.id]: !prev[card.id],
                                }))
                              }
                            >
                              {isFav ? "♥" : "♡"}
                            </button>
                          </div>

                          <h3 className="pp-product-card__title">
                            {t(card.title)}
                          </h3>
                          <p className="pp-product-card__price">
                            ETB {computedPrice}
                          </p>
                          <p className="pp-product-card__desc">
                            {t(card.description)}
                          </p>
                        </div>

                        <div>
                          <div className="pp-product-card__selects">
                            <select
                              aria-label={t("{name} size").replace(
                                "{name}",
                                t(card.title)
                              )}
                              value={state.size}
                              onChange={(e) =>
                                updateCardState(card.id, {
                                  size: e.target.value as PizzaSize,
                                })
                              }
                            >
                              <option value="Small">{t("Small")}</option>
                              <option value="Medium">{t("Medium")}</option>
                              <option value="Large">{t("Large")}</option>
                            </select>

                            <select
                              aria-label={t("{name} crust").replace(
                                "{name}",
                                t(card.title)
                              )}
                              value={state.crust}
                              onChange={(e) =>
                                updateCardState(card.id, {
                                  crust: e.target.value as PizzaCrust,
                                })
                              }
                            >
                              <option value="Pan">{t("Pan")}</option>
                              <option value="Thin Crust">{t("Thin Crust")}</option>
                              <option value="Stuffed Crust">
                                {t("Stuffed Crust")}
                              </option>
                            </select>
                          </div>

                          <div className="pp-product-card__controls">
                            <div className="pp-stepper">
                              <button
                                type="button"
                                aria-label={t("Decrease {name} quantity").replace(
                                  "{name}",
                                  t(card.title)
                                )}
                                className="pp-stepper__btn"
                                onClick={() =>
                                  updateCardState(card.id, {
                                    qty: Math.max(1, state.qty - 1),
                                  })
                                }
                              >
                                −
                              </button>
                              <span className="pp-stepper__val">
                                {state.qty}
                              </span>
                              <button
                                type="button"
                                aria-label={t("Increase {name} quantity").replace(
                                  "{name}",
                                  t(card.title)
                                )}
                                className="pp-stepper__btn"
                                onClick={() =>
                                  updateCardState(card.id, {
                                    qty: state.qty + 1,
                                  })
                                }
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              className="pp-add-btn"
                              onClick={() => handleAddStorefrontCard(card)}
                            >
                              {t("+ Add")}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Checkout Section */}
              <div id="pp-checkout-section" data-reveal>
                <CheckoutPage
                  apiBaseUrl={API_BASE_URL}
                  authToken={authToken}
                  razorpayKeyId={RAZORPAY_KEY_ID}
                  customerName={session?.user.name}
                  customerEmail={session?.user.email}
                  items={cartItems}
                  onUpdateQuantity={handleUpdateQuantity}
                  onRemoveItem={handleRemoveItem}
                  onOrderConfirmed={handleOrderConfirmed}
                />
              </div>
            </>
          )}

          {activeTab === "builder" && (
            <>
              <section
                aria-label={t("Quick-Start Specialty Pizzas")}
                data-reveal
              >
                <div className="pp-section-head">
                  <h2 className="pp-section-title">
                    {t("Quick-Start Presets")}
                  </h2>
                </div>
                <div className="pp-categories">
                  {PRESET_PIZZA_TEMPLATES.map((template) => (
                    <div
                      key={template.id}
                      className="pp-product-card"
                      data-reveal
                    >
                      <div>
                        <h3 className="pp-product-card__title">
                          {t(template.title)}
                        </h3>
                        <p className="pp-product-card__desc">
                          {t(template.description)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={
                          !bases.length || !sauces.length || !cheeses.length
                        }
                        onClick={() => handleAddPresetTemplate(template)}
                      >
                        {t("+ Add Preset")}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <CustomPizzaBuilder
                bases={builderBases}
                sauces={builderSauces}
                cheeses={builderCheeses}
                vegetables={builderVegetables}
                isCatalogLoading={isCatalogLoading}
                isCatalogPreview={isCatalogPreview}
                catalogError={catalogError}
                onRetryCatalog={() => void loadIngredients()}
                onConfirmSelection={handleAddCustomPizza}
              />

              <CheckoutPage
                apiBaseUrl={API_BASE_URL}
                authToken={authToken}
                razorpayKeyId={RAZORPAY_KEY_ID}
                customerName={session?.user.name}
                customerEmail={session?.user.email}
                items={cartItems}
                onUpdateQuantity={handleUpdateQuantity}
                onRemoveItem={handleRemoveItem}
                onOrderConfirmed={handleOrderConfirmed}
              />
            </>
          )}

          {activeTab === "tracker" && (
            <LiveOrderTracker
              orders={orders}
              isLoading={isTrackerLoading}
              error={trackerError}
              connectionMode={connectionMode}
              onRefresh={() => void refreshOrders()}
            />
          )}

          {activeTab === "admin" && isAdmin && (
            <AdminDashboard apiBaseUrl={API_BASE_URL} authToken={authToken} />
          )}
        </main>
      </div>

      <StorefrontFooter
        location={userLocation}
        locationStatus={locationStatus}
      />
      <AssistantWidget apiBaseUrl={API_BASE_URL} />
    </div>
  );
};

export default App;
