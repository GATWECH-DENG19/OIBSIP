import React from "react";
import { LANGUAGE_OPTIONS } from "../localization/languages";
import { useLocalization } from "../localization/LocalizationProvider";

interface LanguageSelectorProps {
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  compact = false,
}) => {
  const {
    language,
    isTranslating,
    selectLanguage,
    t,
    translationError,
  } = useLocalization();

  return (
    <div
      className={`pp-language-selector${
        compact ? " pp-language-selector--compact" : ""
      }`}
    >
      <label className="pp-language-selector__control">
        <span className="pp-language-selector__icon" aria-hidden="true">
          🌐
        </span>
        <span className="pp-language-selector__label">{t("Language")}</span>
        <select
          aria-label={t("Choose a language")}
          value={language.id}
          disabled={isTranslating}
          onChange={(event) => {
            void selectLanguage(event.target.value);
          }}
        >
          <optgroup label={t("Interface language")}>
            {LANGUAGE_OPTIONS.filter((option) => option.id === "en").map((option) => (
              <option key={option.id} value={option.id}>
                {option.nativeName && option.nativeName !== option.name
                  ? `${option.nativeName} — ${option.name}`
                  : option.name}
              </option>
            ))}
          </optgroup>
          <optgroup label={t("Languages of Ethiopia")}>
            {LANGUAGE_OPTIONS.filter((option) =>
              option.id.startsWith("et-")
            ).map((option) => (
              <option key={option.id} value={option.id}>
                {option.nativeName && option.nativeName !== option.name
                  ? `${option.nativeName} — ${option.name}`
                  : option.name}
              </option>
            ))}
          </optgroup>
          <optgroup label={t("Additional languages")}>
            {LANGUAGE_OPTIONS.filter(
              (option) => ["ar", "fr", "es"].includes(option.id)
            ).map((option) => (
              <option key={option.id} value={option.id}>
                {option.nativeName} — {option.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {isTranslating && (
        <span className="pp-language-selector__status" role="status">
          {t("Translating page...")}
        </span>
      )}
      {translationError && (
        <span className="pp-language-selector__error" role="alert">
          {t(translationError)}
        </span>
      )}
      {language.id !== "en" && (
        <span className="pp-language-selector__note">
          {t(
            "AI-generated translations may be inaccurate, especially for less-resourced languages."
          )}
        </span>
      )}
    </div>
  );
};
