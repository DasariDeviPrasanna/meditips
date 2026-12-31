import { translations } from "./translations.js";

/** Translation tables keyed by language code. */
const dictionaries = /** @type {Record<string, Record<string, string>>} */ (
  translations
);

/**
 * Replaces every element marked with `data-i18n` using the language
 * stored in localStorage. Unknown languages/keys are left untouched so a
 * missing translation never blanks out visible text.
 */
export function translatePage() {
  const language = localStorage.getItem("language") || "en";
  const dictionary = dictionaries[language];

  if (!dictionary) return;

  // querySelectorAll returns Element, which has no `dataset`.
  const elements = /** @type {NodeListOf<HTMLElement>} */ (
    document.querySelectorAll("[data-i18n]")
  );

  elements.forEach((element) => {
    const key = element.dataset.i18n;
    const value = key ? dictionary[key] : undefined;

    if (value) {
      element.textContent = value;
    }
  });
}