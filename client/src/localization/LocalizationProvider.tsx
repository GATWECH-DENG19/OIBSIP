import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_LANGUAGE, LANGUAGE_OPTIONS, LanguageOption } from "./languages";
import { UI_TRANSLATION_TEXTS } from "./messages";

type AssistantStatus = "checking" | "ready" | "unconfigured" | "unreachable";

interface LocalizationContextValue {
  language: LanguageOption;
  assistantStatus: AssistantStatus;
  isTranslating: boolean;
  translationError: string | null;
  t: (sourceText: string) => string;
  selectLanguage: (languageId: string) => Promise<void>;
}

const LocalizationContext = createContext<LocalizationContextValue | null>(
  null
);
const TRANSLATION_BATCH_SIZE = 60;
const TRANSLATION_BATCH_CHARACTER_LIMIT = 3_500;

async function readResponseMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
    ) {
      return body.message;
    }
  } catch {
    return `Request failed (HTTP ${response.status}).`;
  }

  return `Request failed (HTTP ${response.status}).`;
}

async function requestTranslations(
  apiBaseUrl: string,
  languageName: string
): Promise<Record<string, string>> {
  const translations: Record<string, string> = {};
  const batches: string[][] = [];
  let batch: string[] = [];
  let batchCharacters = 0;

  for (const sourceText of UI_TRANSLATION_TEXTS) {
    if (
      batch.length >= TRANSLATION_BATCH_SIZE ||
      batchCharacters + sourceText.length > TRANSLATION_BATCH_CHARACTER_LIMIT
    ) {
      batches.push(batch);
      batch = [];
      batchCharacters = 0;
    }

    batch.push(sourceText);
    batchCharacters += sourceText.length;
  }
  if (batch.length) {
    batches.push(batch);
  }

  for (const sourceTexts of batches) {
    const response = await fetch(`${apiBaseUrl}/api/assistant/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: languageName, texts: sourceTexts }),
    });

    if (!response.ok) {
      throw new Error(await readResponseMessage(response));
    }

    const payload: unknown = await response.json();
    const translatedTexts =
      typeof payload === "object" && payload !== null && "translations" in payload
        ? payload.translations
        : null;
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("translations" in payload) ||
      !Array.isArray(translatedTexts) ||
      translatedTexts.length !== sourceTexts.length ||
      !translatedTexts.every(
        (translation): translation is string =>
          typeof translation === "string" && Boolean(translation.trim())
      )
    ) {
      throw new Error("The translation service returned an incomplete result.");
    }

    const preservesPlaceholders = (sourceText: string, translatedText: string) => {
      const sourcePlaceholders = sourceText.match(/\{[^{}]+\}/g) ?? [];
      const translatedPlaceholders = translatedText.match(/\{[^{}]+\}/g) ?? [];
      return (
        sourcePlaceholders.sort().join("\0") ===
        translatedPlaceholders.sort().join("\0")
      );
    };
    if (
      !sourceTexts.every((sourceText, index) =>
        preservesPlaceholders(sourceText, translatedTexts[index])
      )
    ) {
      throw new Error("The translation service changed a required placeholder.");
    }

    sourceTexts.forEach((sourceText, index) => {
      translations[sourceText] = translatedTexts[index];
    });
  }

  return translations;
}

export const LocalizationProvider: React.FC<{
  apiBaseUrl: string;
  children: React.ReactNode;
}> = ({ apiBaseUrl, children }) => {
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [assistantStatus, setAssistantStatus] =
    useState<AssistantStatus>("checking");
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const translationCache = React.useRef(
    new Map<string, Record<string, string>>()
  );

  useEffect(() => {
    let active = true;

    const checkAssistantStatus = async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/api/assistant/status`);
        if (!response.ok) {
          throw new Error(`AI service status failed (HTTP ${response.status}).`);
        }

        const payload: unknown = await response.json();
        if (
          typeof payload !== "object" ||
          payload === null ||
          !("configured" in payload) ||
          typeof payload.configured !== "boolean"
        ) {
          throw new Error("AI service status response was invalid.");
        }

        if (active) {
          setAssistantStatus(
            payload.configured ? "ready" : "unconfigured"
          );
        }
      } catch {
        if (active) {
          setAssistantStatus("unreachable");
        }
      }
    };

    void checkAssistantStatus();
    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  useEffect(() => {
    const selectedTag = language.languageTag ?? "und";
    document.documentElement.lang = selectedTag;
    document.documentElement.dir = language.id === "ar" ? "rtl" : "ltr";
  }, [language]);

  const selectLanguage = useCallback(
    async (languageId: string) => {
      const nextLanguage = LANGUAGE_OPTIONS.find(
        (option) => option.id === languageId
      );
      if (!nextLanguage || nextLanguage.id === language.id || isTranslating) {
        return;
      }

      setTranslationError(null);
      if (nextLanguage.id === DEFAULT_LANGUAGE.id) {
        setLanguage(nextLanguage);
        setTranslations({});
        return;
      }

      if (assistantStatus !== "ready") {
        setTranslationError(
          assistantStatus === "checking"
            ? "AI assistant availability is still being checked. Please try again."
            : assistantStatus === "unreachable"
              ? "The assistant server is unreachable. Please try again later."
              : "Translation is not configured yet. Configure GEMINI_API_KEY on the server to change the page language."
        );
        return;
      }

      setIsTranslating(true);
      try {
        let nextTranslations = translationCache.current.get(nextLanguage.id);
        if (!nextTranslations) {
          nextTranslations = await requestTranslations(
            apiBaseUrl,
            nextLanguage.name
          );
          translationCache.current.set(nextLanguage.id, nextTranslations);
        }
        setTranslations(nextTranslations);
        setLanguage(nextLanguage);
      } catch (error) {
        setTranslationError(
          error instanceof Error
            ? error.message
            : "The selected language could not be loaded. Please try again."
        );
      } finally {
        setIsTranslating(false);
      }
    },
    [apiBaseUrl, assistantStatus, isTranslating, language]
  );

  const t = useCallback(
    (sourceText: string) => translations[sourceText] ?? sourceText,
    [translations]
  );

  const value = useMemo(
    () => ({
      language,
      assistantStatus,
      isTranslating,
      translationError,
      t,
      selectLanguage,
    }),
    [
      assistantStatus,
      isTranslating,
      language,
      selectLanguage,
      t,
      translationError,
    ]
  );

  return (
    <LocalizationContext.Provider value={value}>
      {children}
    </LocalizationContext.Provider>
  );
};

export function useLocalization(): LocalizationContextValue {
  const context = useContext(LocalizationContext);
  if (!context) {
    throw new Error(
      "useLocalization must be used within a LocalizationProvider."
    );
  }
  return context;
}
