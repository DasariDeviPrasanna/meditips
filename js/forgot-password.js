import { translatePage } from "./translator.js";
import { showToast } from "./ui.js";
import {
  auth
} from "./firebase-config.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

translatePage();

const resetForm = /** @type {HTMLFormElement|null} */ (
  document.getElementById("resetForm")
);
const resetBtn = /** @type {HTMLButtonElement|null} */ (
  document.getElementById("resetBtn")
);
const errorBox = document.getElementById("resetError");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {string} message */
function setError(message) {
  if (errorBox) errorBox.textContent = message;
}

resetForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("");

  const emailInput = /** @type {HTMLInputElement|null} */ (
    document.getElementById("email")
  );
  const email = emailInput ? emailInput.value.trim() : "";

  if (!email) {
    setError("Please enter your email.");
    return;
  }

  if (!EMAIL_PATTERN.test(email)) {
    setError("Please enter a valid email address.");
    return;
  }

  if (resetBtn) resetBtn.disabled = true;

  try {
    await sendPasswordResetEmail(auth, email);
    showToast("Password reset link sent. Check your inbox.", "success");
    window.location.href = "login.html";
  } catch (error) {
    console.error("Password reset failed:", /** @type {any} */ (error)?.code);

    const code = /** @type {any} */ (error)?.code;

    if (code === "auth/user-not-found") {
      setError("No account found with this email.");
    } else if (code === "auth/too-many-requests") {
      setError("Too many attempts. Please wait a moment and try again.");
    } else if (code === "auth/network-request-failed") {
      setError("Network error. Check your connection and try again.");
    } else {
      setError("Could not send the reset link. Please try again.");
    }
  } finally {
    if (resetBtn) resetBtn.disabled = false;
  }
});