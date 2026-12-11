import React, { useEffect, useRef, useState } from "react";
import {
  UserLocation,
  UserLocationStatus,
} from "../hooks/useUserLocation";
import { useLocalization } from "../localization/LocalizationProvider";

type FooterPanel = "map" | "privacy" | "terms" | "faq";

const PANEL_TITLES: Record<FooterPanel, string> = {
  map: "PizzaPulse Around the World",
  privacy: "Privacy Center",
  terms: "Terms of Use",
  faq: "Frequently Asked Questions",
};

const APP_STORE_SEARCH_URL = "https://apps.apple.com/search?term=PizzaPulse";
const GOOGLE_PLAY_SEARCH_URL =
  "https://play.google.com/store/search?q=PizzaPulse&c=apps";

interface StorefrontFooterProps {
  location: UserLocation | null;
  locationStatus: UserLocationStatus;
}

export const StorefrontFooter: React.FC<StorefrontFooterProps> = ({
  location,
  locationStatus,
}) => {
  const { t } = useLocalization();
  const [activePanel, setActivePanel] = useState<FooterPanel | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (activePanel && !dialog.open) {
      dialog.showModal();
    } else if (!activePanel && dialog.open) {
      dialog.close();
    }
  }, [activePanel]);

  const openPanel = (panel: FooterPanel) => {
    setActivePanel(panel);
  };

  const closePanel = () => {
    dialogRef.current?.close();
    setActivePanel(null);
  };

  const mapEmbedUrl = location
    ? `https://www.google.com/maps?q=PizzaPulse&ll=${location.latitude},${location.longitude}&z=15&output=embed`
    : "https://www.google.com/maps?q=PizzaPulse&output=embed";
  const mapSearchUrl = location
    ? `https://www.google.com/maps/search/?api=1&query=PizzaPulse&center=${location.latitude},${location.longitude}&zoom=15`
    : "https://www.google.com/maps/search/?api=1&query=PizzaPulse";
  const locationMessage =
    locationStatus === "located"
      ? "The map follows your live location. Move to update the map automatically."
      : locationStatus === "locating"
        ? "Finding your current location..."
        : locationStatus === "denied"
          ? "Location permission was denied. Enable location access in your browser to use the live map."
          : "Your location is unavailable. Check your device location settings and try again.";

  return (
    <>
      <footer className="pp-footer" data-reveal>
        <div className="pp-footer__inner">
          <div className="pp-footer__grid">
            <div className="pp-footer__col">
              <h3>{t("About Us")}</h3>
              <p className="pp-footer__description">
                {t(
                  "Explore our menu, build a pizza your way, and follow your order from checkout."
                )}
              </p>
              <ul className="pp-footer__list">
                <li>
                  <button
                    type="button"
                    className="pp-footer__link"
                    onClick={() => openPanel("map")}
                  >
                    {t("PizzaPulse Near Me")}
                  </button>
                </li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>{t("Policies")}</h3>
              <ul className="pp-footer__list">
                <li>
                  <button
                    type="button"
                    className="pp-footer__link"
                    onClick={() => openPanel("privacy")}
                  >
                    {t("Privacy Center")}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="pp-footer__link"
                    onClick={() => openPanel("terms")}
                  >
                    {t("Terms of Use")}
                  </button>
                </li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>{t("Customer Service")}</h3>
              <ul className="pp-footer__list">
                <li>
                  <button
                    type="button"
                    className="pp-footer__link"
                    onClick={() => openPanel("faq")}
                  >
                    {t("FAQs")}
                  </button>
                </li>
                <li>
                  <a className="pp-footer__link" href="tel:+251929184371">
                    {t("Contact PizzaPulse:")} +251 929 184 371
                  </a>
                </li>
              </ul>
            </div>

            <div className="pp-footer__col">
              <h3>{t("Find PizzaPulse in the app stores")}</h3>
              <p className="pp-footer__description">
                {t("Search for PizzaPulse in your device's app store.")}
              </p>
              <div className="pp-footer__badges">
                <a
                  className="pp-store-badge"
                  href={APP_STORE_SEARCH_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("Search PizzaPulse in the Apple App Store")}
                >
                  {t("App Store")}
                </a>
                <a
                  className="pp-store-badge"
                  href={GOOGLE_PLAY_SEARCH_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("Search PizzaPulse in Google Play")}
                >
                  {t("Google Play")}
                </a>
              </div>
              <p className="pp-footer__store-note">
                {t(
                  "Store search only; an install is available if an official listing exists in your region."
                )}
              </p>
            </div>
          </div>

          <div className="pp-footer__bottom">
            <span className="pp-footer__copy">
              © 2026 PizzaPulse (Pvt) Limited. All rights reserved
            </span>
            <div className="pp-footer__powered">
              <span>{t("Powered by")}</span>
              PizzaPulse Technology Solutions
            </div>
          </div>
        </div>
      </footer>

      <dialog
        ref={dialogRef}
        className="pp-info-dialog"
        aria-labelledby="pp-info-dialog-title"
        onClose={() => setActivePanel(null)}
      >
        {activePanel && (
          <>
            <header className="pp-info-dialog__header">
              <h2 id="pp-info-dialog-title">
                {t(PANEL_TITLES[activePanel])}
              </h2>
              <button
                type="button"
                className="btn-secondary pp-info-dialog__close"
                onClick={closePanel}
                aria-label={t("Close dialog")}
              >
                {t("Close")}
              </button>
            </header>

            <div className="pp-info-dialog__body">
              {activePanel === "map" && (
                <section aria-label={t("Live PizzaPulse map")}>
                  <p>
                    {t(
                      "Explore PizzaPulse search results around your current location. Search results depend on places currently listed by Google."
                    )}
                  </p>
                  <p className="pp-map-status" role="status">
                    {t(locationMessage)}
                  </p>
                  <div className="pp-map-frame">
                    <iframe
                      title={t("Live Google Maps search for PizzaPulse")}
                      src={mapEmbedUrl}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                  <a
                    className="pp-info-dialog__action"
                    href={mapSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("Open PizzaPulse search in Google Maps")}
                  </a>
                  <p className="pp-info-dialog__note">
                    {t(
                      "Google Maps is an external service. Opening the map shares connection information with Google; its own privacy terms apply."
                    )}
                  </p>
                </section>
              )}

              {activePanel === "privacy" && (
                <article className="pp-policy-copy">
                  <p className="pp-policy-copy__notice">
                    {t(
                      "This privacy notice is a practical draft for the OIBSIP PizzaPulse demonstration. It is not legal advice and should be reviewed for local requirements before commercial use. Use test information while this demo is being evaluated."
                    )}
                  </p>
                  <h3>{t("Information used by the app")}</h3>
                  <p>
                    {t(
                      "If you create an account, the app receives your name, email address, and password. The server stores a password hash, not the plain-text password. A sign-in token is saved in this browser's local storage until you sign out or clear it."
                    )}
                  </p>
                  <p>
                    {t(
                      "To place an order, the app sends your delivery address and selected items, quantities, ingredient selections, and prices to its service. The order record includes its status, timestamps, and payment status."
                    )}
                  </p>
                  <h3>{t("Payments and service providers")}</h3>
                  <p>
                    {t(
                      "Checkout uses Razorpay. Razorpay handles payment checkout; PizzaPulse records payment status and gateway order and payment identifiers for order verification. The PizzaPulse order record does not contain full card numbers. Review Razorpay's privacy information before using its checkout."
                    )}
                  </p>
                  <p>
                    {t(
                      "Google Maps is loaded only when you open the map panel. Google Fonts and the Razorpay checkout script are also third-party services used by this site. Those providers may receive connection or device information when their resources load; their privacy terms apply."
                    )}
                  </p>
                  <p>
                    {t(
                      "With your permission, the browser uses your device location to center the restaurant search and keep it updated while the page remains open. Location data is used in the browser and is not sent to the PizzaPulse server."
                    )}
                  </p>
                  <h3>{t("Access, retention, and questions")}</h3>
                  <p>
                    {t(
                      "Account and order records are held by the service operator in its application database. This demo does not provide a self-service data deletion feature or define a production retention schedule. Contact PizzaPulse at +251 929 184 371 with privacy questions or requests. Do not include passwords or payment details in your message."
                    )}
                  </p>
                </article>
              )}

              {activePanel === "terms" && (
                <article className="pp-policy-copy">
                  <p className="pp-policy-copy__notice">
                    {t(
                      "These proposed terms are for the OIBSIP PizzaPulse demo. They need review and approval by the business and local counsel before the service is used commercially."
                    )}
                  </p>
                  <h3>{t("Using PizzaPulse")}</h3>
                  <p>
                    {t(
                      "Use the site lawfully and provide accurate account and delivery details. You are responsible for keeping your sign-in credentials private and for activity performed through your account."
                    )}
                  </p>
                  <h3>{t("Orders, prices, and delivery")}</h3>
                  <p>
                    {t(
                      "Menu availability, prices, inventory, service areas, and delivery timing may change and are confirmed by the operating restaurant. Submitting an order request does not guarantee acceptance; an order is confirmed only when the app reports successful order and payment verification. Contact the restaurant to ask about changes or cancellations because this demo does not offer a self-service cancel control."
                    )}
                  </p>
                  <h3>{t("Payments")}</h3>
                  <p>
                    {t(
                      "Payments are processed through Razorpay and are subject to its terms. The checkout shown in this project is a demonstration integration. Do not make a real payment unless the operator confirms that the deployed service and payment configuration are live."
                    )}
                  </p>
                  <h3>{t("Service availability and contact")}</h3>
                  <p>
                    {t(
                      "The site may be changed, interrupted, or unavailable while it is maintained. Nothing in this demo replaces consumer rights that apply under local law. For help, call +251 929 184 371."
                    )}
                  </p>
                </article>
              )}

              {activePanel === "faq" && (
                <div className="pp-faq-list">
                  <details>
                    <summary>{t("How do I build and order a pizza?")}</summary>
                    <p>
                      {t(
                        "Choose a menu pizza or open Custom Pizza Builder, select your ingredients, and add it to your cart. Sign in, enter a delivery address, and follow the checkout steps shown on screen."
                      )}
                    </p>
                  </details>
                  <details>
                    <summary>{t("Where does PizzaPulse deliver?")}</summary>
                    <p>
                      {t(
                        "The site does not yet publish verified restaurant locations or delivery zones. Call +251 929 184 371 to confirm current availability before ordering."
                      )}
                    </p>
                  </details>
                  <details>
                    <summary>{t("How can I track an order?")}</summary>
                    <p>
                      {t(
                        "Sign in and open Live Orders to view order status when the order service is connected and available."
                      )}
                    </p>
                  </details>
                  <details>
                    <summary>{t("Can I cancel or change an order?")}</summary>
                    <p>
                      {t(
                        "The demo does not include self-service cancellation or editing after checkout. Contact the restaurant promptly with your order details to ask for help."
                      )}
                    </p>
                  </details>
                  <details>
                    <summary>
                      {t("Are App Store and Google Play installs available?")}
                    </summary>
                    <p>
                      {t(
                        "The buttons open store search results for PizzaPulse. Install is possible only if an official app listing is published in your region. The website itself remains available in your browser."
                      )}
                    </p>
                  </details>
                  <details>
                    <summary>{t("Is checkout ready for real payments?")}</summary>
                    <p>
                      {t(
                        "This project uses a Razorpay demonstration integration. Confirm with the operator that the service is live before entering payment information."
                      )}
                    </p>
                  </details>
                </div>
              )}
            </div>
          </>
        )}
      </dialog>
    </>
  );
};
