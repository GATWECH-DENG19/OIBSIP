import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminDashboard } from "./components/AdminDashboard";
import { AuthPanel } from "./components/AuthPanel";
import { CustomPizzaBuilder } from "./components/CustomPizzaBuilder";
import { LiveOrderTracker } from "./components/LiveOrderTracker";
import { PRESET_PIZZA_TEMPLATES } from "./data/presetPizzas";
import { useOrderTracker } from "./hooks/useOrderTracker";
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

const API_BASE_URL = resolveApiBaseUrl();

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
  const [session, setSession] = useState<LoginSuccessResponse | null>(() =>
    readSavedSession()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("menu");
  const [fulfillmentMode, setFulfillmentMode] =
    useState<FulfillmentMode>("Delivery");
  const [showAuthDrawer, setShowAuthDrawer] = useState(false);
  const [showAllBestSellers, setShowAllBestSellers] = useState(true);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [cardConfig, setCardConfig] = useState<
    Record<string, { size: PizzaSize; crust: PizzaCrust; qty: number }>
  >({});

  const [ingredients, setIngredients] = useState<IngredientOption[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartSummaryItem[]>([]);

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
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : "Could not fetch pizza catalog."
      );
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

  return (
    <div>
      {/* Top Storefront Navbar */}
      <header className="pp-header">
        <div className="pp-header__top">
          <div className="pp-header__brand-group">
            <button
              type="button"
              className="pp-logo"
              onClick={() => setActiveTab("menu")}
            >
              PizzaPulse
            </button>

            <div
              className="pp-mode-switch"
              role="group"
              aria-label="Order Mode"
            >
              <button
                type="button"
                aria-pressed={fulfillmentMode === "Delivery"}
                onClick={() => setFulfillmentMode("Delivery")}
              >
                Delivery
              </button>
              <button
                type="button"
                aria-pressed={fulfillmentMode === "Pickup"}
                onClick={() => setFulfillmentMode("Pickup")}
              >
                Pickup
              </button>
            </div>
          </div>

          <div className="pp-header__actions">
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
              Cart ({cartItems.reduce((sum, item) => sum + item.quantity, 0)})
            </button>

            {session ? (
              <button
                type="button"
                onClick={() => setShowAuthDrawer((prev) => !prev)}
              >
                {session.user.name}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthDrawer((prev) => !prev)}
              >
                Login
              </button>
            )}
          </div>
        </div>

        <div className="pp-header__subnav">
          <nav aria-label="Primary Navigation" className="pp-subnav__links">
            <button
              type="button"
              aria-pressed={activeTab === "menu"}
              onClick={() => setActiveTab("menu")}
            >
              Our Menu
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "builder"}
              onClick={() => setActiveTab("builder")}
            >
              Custom Pizza Builder
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "tracker"}
              onClick={() => {
                setActiveTab("tracker");
                void refreshOrders();
              }}
            >
              Live Orders ({orders.length})
            </button>
            {isAdmin && (
              <button
                type="button"
                aria-pressed={activeTab === "admin"}
                onClick={() => setActiveTab("admin")}
              >
                Admin Dashboard
              </button>
            )}
          </nav>

          <span className="pp-location-tag">
            Find Your Restaurant • {fulfillmentMode}
          </span>
        </div>
      </header>

      {/* Hero Banner */}
      {activeTab === "menu" && (
        <div className="pp-hero-wrap">
          <section className="pp-hero" aria-label="Featured Promotion">
            <div className="pp-hero__left">
              <div className="pp-hero__call-pill">
                <span className="pp-hero__call-label">CALL US</span>
                <span className="pp-hero__call-number">6545</span>
              </div>
              <h1 className="pp-hero__headline">ORDER NOW !</h1>
            </div>

            <div className="pp-hero__right">
              <div className="pp-hero__payment-badge">
                Fast Digital & Razorpay Checkout
              </div>
              <p className="pp-hero__subcopy">
                HOT FRESH PIZZAS DELIVERED TO YOUR DOOR
              </p>
            </div>
          </section>

          <div className="pp-reorder-bar">
            <button
              type="button"
              className="pp-reorder-btn"
              onClick={() => setActiveTab("builder")}
            >
              Build Your Custom Pizza
            </button>
          </div>
        </div>
      )}

      <div className="app-shell">
        {showAuthDrawer && (
          <div style={{ marginBottom: "1.25rem" }}>
            <AuthPanel
              apiBaseUrl={API_BASE_URL}
              currentSession={session}
              onAuthenticated={handleAuthenticated}
              onLogout={handleLogout}
            />
          </div>
        )}

        {catalogError && (
          <p role="alert" className="app-error">
            {catalogError}
          </p>
        )}

        <main className="app-main">
          {activeTab === "menu" && (
            <>
              {/* Explore Categories */}
              <section aria-label="Explore Categories">
                <div className="pp-section-head">
                  <h2 className="pp-section-title">Explore Categories</h2>
                  <button
                    type="button"
                    className="pp-section-link"
                    onClick={() => setActiveTab("builder")}
                  >
                    View All
                  </button>
                </div>

                <div className="pp-categories">
                  {EXPLORE_CATEGORIES.map((cat) => (
                    <div
                      key={cat.id}
                      role="button"
                      tabIndex={0}
                      className="pp-category-card"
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
                      <div className="pp-category-card__banner">{cat.tag}</div>
                      <div className="pp-category-card__label">
                        {cat.label}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Best Seller Grid */}
              <section
                id="pp-bestsellers-section"
                aria-label="Best Seller Pizzas"
              >
                <div className="pp-section-head">
                  <h2 className="pp-section-title">Best Seller</h2>
                  <button
                    type="button"
                    className="pp-section-link"
                    onClick={() => setShowAllBestSellers((prev) => !prev)}
                  >
                    {showAllBestSellers ? "Show Top 4" : "View All Menu"}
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
                      <article key={card.id} className="pp-product-card">
                        <div>
                          <div className="pp-product-card__top">
                            <img
                              src={card.imageUrl}
                              alt={card.title}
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
                              aria-label={`Favorite ${card.title}`}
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
                            {card.title}
                          </h3>
                          <p className="pp-product-card__price">
                            ETB {computedPrice}
                          </p>
                          <p className="pp-product-card__desc">
                            {card.description}
                          </p>
                        </div>

                        <div>
                          <div className="pp-product-card__selects">
                            <select
                              aria-label={`${card.title} size`}
                              value={state.size}
                              onChange={(e) =>
                                updateCardState(card.id, {
                                  size: e.target.value as PizzaSize,
                                })
                              }
                            >
                              <option value="Small">Small</option>
                              <option value="Medium">Medium</option>
                              <option value="Large">Large</option>
                            </select>

                            <select
                              aria-label={`${card.title} crust`}
                              value={state.crust}
                              onChange={(e) =>
                                updateCardState(card.id, {
                                  crust: e.target.value as PizzaCrust,
                                })
                              }
                            >
                              <option value="Pan">Pan</option>
                              <option value="Thin Crust">Thin Crust</option>
                              <option value="Stuffed Crust">
                                Stuffed Crust
                              </option>
                            </select>
                          </div>

                          <div className="pp-product-card__controls">
                            <div className="pp-stepper">
                              <button
                                type="button"
                                aria-label={`Decrease ${card.title} quantity`}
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
                                aria-label={`Increase ${card.title} quantity`}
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
                              + Add
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Checkout Section */}
              <div id="pp-checkout-section">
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
              <section aria-label="Quick-Start Specialty Pizzas">
                <div className="pp-section-head">
                  <h2 className="pp-section-title">Quick-Start Presets</h2>
                </div>
                <div className="pp-categories">
                  {PRESET_PIZZA_TEMPLATES.map((template) => (
                    <div key={template.id} className="pp-product-card">
                      <div>
                        <h3 className="pp-product-card__title">
                          {template.title}
                        </h3>
                        <p className="pp-product-card__desc">
                          {template.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={
                          !bases.length || !sauces.length || !cheeses.length
                        }
                        onClick={() => handleAddPresetTemplate(template)}
                      >
                        + Add Preset
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <CustomPizzaBuilder
                bases={bases}
                sauces={sauces}
                cheeses={cheeses}
                vegetables={vegetables}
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

      {/* Storefront Footer */}
      <footer className="pp-footer">
        <div className="pp-footer__inner">
          <div className="pp-footer__grid">
            <div className="pp-footer__col">
              <h3>About Us</h3>
              <ul className="pp-footer__list">
                <li>About PizzaPulse</li>
                <li>PizzaPulse Near Me</li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>Policies</h3>
              <ul className="pp-footer__list">
                <li>Privacy Center</li>
                <li>Terms of Use</li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>Customer Service</h3>
              <ul className="pp-footer__list">
                <li>FAQs</li>
                <li>Contact PizzaPulse</li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>Download our app from App Stores</h3>
              <div className="pp-footer__badges">
                <span className="pp-store-badge">App Store</span>
                <span className="pp-store-badge">Google Play</span>
              </div>
            </div>
          </div>

          <div className="pp-footer__bottom">
            <span className="pp-footer__copy">
              © 2026 PizzaPulse (Pvt) Limited. All rights reserved
            </span>
            <div className="pp-footer__powered">
              <span>Powered by</span>
              PizzaPulse Technology Solutions
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
