import { translations } from "./translations.js";

/**
 * Event fired on `window` whenever the selected language changes,
 * so pages can re-render content that is built in JavaScript.
 */
export const LANGUAGE_EVENT = "meditips:languagechange";

const SUPPORTED_LANGUAGES = ["en", "te", "hi"];
const FALLBACK_LANGUAGE = "en";

/** Language names understood by the AI backend. */
const AI_LANGUAGE_NAMES = {
    en: "English",
    te: "Telugu",
    hi: "Hindi"
};

/** BCP-47 locales used for speech recognition / synthesis. */
const SPEECH_LOCALES = {
    en: "en-IN",
    te: "te-IN",
    hi: "hi-IN"
};

/** @returns {"en"|"te"|"hi"} The currently selected language. */
export function getLanguage() {
    const stored =
        typeof localStorage !== "undefined"
            ? localStorage.getItem("language")
            : null;

    return SUPPORTED_LANGUAGES.includes(stored)
        ? stored
        : FALLBACK_LANGUAGE;
}

/**
 * Translate a single key in the current language.
 * Falls back to English, then to the key itself.
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
    const language = getLanguage();

    const value =
        translations[language]?.[key] ??
        translations[FALLBACK_LANGUAGE]?.[key];

    return typeof value === "string" ? value : key;
}

/**
 * Human readable language name for AI prompts.
 * @param {string} [language]
 * @returns {string}
 */
export function aiLanguageName(language) {
    const lang = SUPPORTED_LANGUAGES.includes(language)
        ? language
        : getLanguage();

    return AI_LANGUAGE_NAMES[lang];
}

/**
 * Speech recognition / synthesis locale for the current language.
 * @param {string} [language]
 * @returns {string}
 */
export function speechLocale(language) {
    const lang = SUPPORTED_LANGUAGES.includes(language)
        ? language
        : getLanguage();

    return SPEECH_LOCALES[lang];
}

/**
 * Whether a string (e.g. an API response) is one of our languages.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSupportedLanguage(value) {
    return SUPPORTED_LANGUAGES.includes(/** @type {any} */ (value));
}

/**
 * Select a new language: store it, re-translate the DOM immediately
 * and notify the page so JavaScript-rendered content updates too.
 * @param {string} language
 */
export function setLanguage(language) {
    const next = isSupportedLanguage(language)
        ? language
        : FALLBACK_LANGUAGE;

    if (typeof localStorage !== "undefined") {
        localStorage.setItem("language", next);
    }

    translatePage();

    if (typeof window !== "undefined") {
        window.dispatchEvent(
            new CustomEvent(LANGUAGE_EVENT, {
                detail: { language: next }
            })
        );
    }
}

/**
 * Translate every element marked with `data-i18n` / `data-i18n-placeholder`
 * into the selected language and sync `<html lang>` + the document title.
 */
export function translatePage() {
    if (typeof document === "undefined") return;

    const language = getLanguage();
    const dict = translations[language] || translations[FALLBACK_LANGUAGE];
    const fallback = translations[FALLBACK_LANGUAGE];

    document.documentElement.lang = language;

    /** @type {NodeListOf<HTMLElement>} */
    const elements = document.querySelectorAll("[data-i18n]");

    elements.forEach(element => {
        const key = element.dataset.i18n;
        const value = dict?.[key] ?? fallback?.[key];

        if (typeof value === "string") {
            // Works for regular elements and for <title> (updates document.title).
            element.textContent = value;
        }
    });

    /** @type {NodeListOf<HTMLElement>} */
    const placeholders = document.querySelectorAll("[data-i18n-placeholder]");

    placeholders.forEach(element => {
        const key = element.dataset.i18nPlaceholder;
        const value = dict?.[key] ?? fallback?.[key];

        if (typeof value === "string" && "placeholder" in element) {
            element.setAttribute("placeholder", value);
        }
    });

    /** @type {NodeListOf<HTMLElement>} */
    const ariaLabels = document.querySelectorAll("[data-i18n-aria]");

    ariaLabels.forEach(element => {
        const key = element.dataset.i18nAria;
        const value = dict?.[key] ?? fallback?.[key];

        if (typeof value === "string") {
            element.setAttribute("aria-label", value);
        }
    });
}

// ---------------------------------------------------------------------------
// Boot: translate as soon as the module runs (all page scripts are modules,
// so the DOM is parsed by then) and keep the page in sync when the language
// changes — either from this tab or another one.
// ---------------------------------------------------------------------------

if (typeof window !== "undefined" && typeof document !== "undefined") {

    const boot = () => translatePage();

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
        boot();
    }

    window.addEventListener(LANGUAGE_EVENT, translatePage);

    // Language changed in another tab: re-translate and let the page
    // re-render its JavaScript-built content as well.
    window.addEventListener("storage", event => {
        if (event.key === null || event.key === "language") {
            translatePage();
            window.dispatchEvent(
                new CustomEvent(LANGUAGE_EVENT, {
                    detail: { language: getLanguage() }
                })
            );
        }
    });

}
