import { showToast } from "./ui.js";
import { auth, db } from "./firebase-config.js";

import {
    doc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const buttons = document.querySelectorAll(".lang-btn");

let currentLanguage = localStorage.getItem("language") || "en";

highlightButton();

buttons.forEach((btn) => {
    btn.addEventListener("click", async () => {
        const lang = btn.getAttribute("data-lang");
        if (!lang) return;

        buttons.forEach((button) => {
            /** @type {HTMLButtonElement} */ (button).disabled = true;
        });

        localStorage.setItem("language", lang);
        currentLanguage = lang;
        highlightButton();

        if (auth.currentUser) {
            try {
                await updateDoc(doc(db, "users", auth.currentUser.uid), { language: lang });
            } catch (error) {
                // The preference is already saved locally — a missing profile
                // document or offline connection should not block the choice.
                console.error("Could not sync language preference:", error);
            }
        }

        buttons.forEach((button) => {
            /** @type {HTMLButtonElement} */ (button).disabled = false;
        });

        showToast("Language updated — pages and the AI assistant will use it.", "success");
    });
});

function highlightButton() {
    buttons.forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-lang") === currentLanguage);
    });
}