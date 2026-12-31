import { translations } from "./translations.js";

export function translatePage() {

    const language =
        localStorage.getItem("language") || "en";

    /** @type {NodeListOf<HTMLElement>} */
    const elements =
        document.querySelectorAll("[data-i18n]");

    elements.forEach(element => {

        const key =
            element.dataset.i18n;

        const dict =
            /** @type {Record<string, string> | undefined} */
            (translations[language]);

        if (
            dict &&
            dict[key]
        ) {

            element.textContent =
                dict[key];

        }

    });

}