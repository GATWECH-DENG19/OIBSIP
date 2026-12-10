import React, { useEffect, useRef, useState } from "react";
import { useLocalization } from "../localization/LocalizationProvider";

interface ChatMessage {
  role: "user" | "model";
  text: string;
}

interface AssistantWidgetProps {
  apiBaseUrl: string;
}

async function getErrorMessage(
  response: Response,
  translate: (sourceText: string) => string
): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    ) {
      return translate(body.message);
    }
  } catch {
    return translate("Request failed (HTTP {status}).").replace(
      "{status}",
      String(response.status)
    );
  }

  return translate("Request failed (HTTP {status}).").replace(
    "{status}",
    String(response.status)
  );
}

export const AssistantWidget: React.FC<AssistantWidgetProps> = ({
  apiBaseUrl,
}) => {
  const { assistantStatus, language, t } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (assistantStatus === "ready") {
        inputRef.current?.focus();
      } else {
        closeButtonRef.current?.focus();
      }
    }
  }, [assistantStatus, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || isSending || assistantStatus !== "ready") {
      return;
    }

    const previousMessages = messages.slice(-10);
    setMessages((current) => [...current, { role: "user", text: message }]);
    setInput("");
    setErrorMessage(null);
    setIsSending(true);

    try {
      const response = await fetch(`${apiBaseUrl}/api/assistant/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: language.name,
          message,
          history: previousMessages,
        }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response, t));
      }

      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("reply" in payload) ||
        typeof payload.reply !== "string"
      ) {
        throw new Error(t("The assistant returned an empty reply."));
      }

      const reply = payload.reply.trim();
      if (!reply) {
        throw new Error(t("The assistant returned an empty reply."));
      }

      setMessages((current) => [
        ...current,
        { role: "model", text: reply },
      ]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? t(error.message)
          : t("The assistant could not complete that request. Please try again.")
      );
    } finally {
      setIsSending(false);
    }
  };

  const isConfigured = assistantStatus === "ready";

  return (
    <div className="pp-assistant">
      {isOpen && (
        <section
          id="pp-assistant-panel"
          className="pp-assistant__panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="pp-assistant-title"
        >
          <header className="pp-assistant__header">
            <div>
              <p>{t("Ask PizzaPulse")}</p>
              <h2 id="pp-assistant-title">{t("PizzaPulse Assistant")}</h2>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              className="btn-secondary pp-assistant__close"
              aria-label={t("Close chat")}
              onClick={() => {
                setIsOpen(false);
                launcherRef.current?.focus();
              }}
            >
              ×
            </button>
          </header>

          <div className="pp-assistant__messages" aria-live="polite">
            <p className="pp-assistant__welcome">
              {t("Ask about the menu, building a pizza, ordering, or tracking.")}
            </p>
            {messages.map((entry, index) => (
              <p
                key={`${entry.role}-${index}`}
                className={`pp-assistant__message pp-assistant__message--${entry.role}`}
              >
                {entry.text}
              </p>
            ))}
            {isSending && (
              <p className="pp-assistant__message pp-assistant__message--model">
                {t("Thinking...")}
              </p>
            )}
          </div>

          {!isConfigured && (
            <p role="status" className="pp-assistant__notice">
              {assistantStatus === "checking"
                ? t("The assistant is checking its availability...")
                : assistantStatus === "unreachable"
                  ? t(
                      "The assistant server is unreachable. Please try again later."
                    )
                  : t(
                      "AI chat is not configured on this server yet. Configure GEMINI_API_KEY in the server environment to enable it."
                    )}
            </p>
          )}

          <p className="pp-assistant__privacy">
            {t(
              "When configured, messages are sent to Gemini to generate replies. Avoid passwords, payment details, and other sensitive information."
            )}
          </p>

          {errorMessage && (
            <p role="alert" className="pp-assistant__error">
              {errorMessage}
            </p>
          )}

          <form className="pp-assistant__form" onSubmit={sendMessage}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t("Type your message...")}
              aria-label={t("Type your message...")}
              maxLength={2_000}
              rows={2}
              disabled={!isConfigured || isSending}
            />
            <button
              type="submit"
              disabled={!isConfigured || isSending || !input.trim()}
            >
              {isSending ? t("Thinking...") : t("Send")}
            </button>
          </form>
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        className="pp-assistant__launcher"
        aria-label={t("AI chat")}
        aria-expanded={isOpen}
        aria-controls={isOpen ? "pp-assistant-panel" : undefined}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span aria-hidden="true">✦</span>
        <span>{t("AI chat")}</span>
      </button>
    </div>
  );
};
