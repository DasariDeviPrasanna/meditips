import { showToast } from "./ui.js";
import {
  auth
} from "./firebase-config.js";

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

const loginForm = /** @type {HTMLFormElement|null} */ (
  document.getElementById("loginForm")
);
const loginBtn = /** @type {HTMLButtonElement|null} */ (
  document.getElementById("loginBtn")
);
const errorBox = document.getElementById("loginError");
const emailInput = /** @type {HTMLInputElement|null} */ (
  document.getElementById("email")
);
const passwordInput = /** @type {HTMLInputElement|null} */ (
  document.getElementById("password")
);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {string} message */
function setError(message) {
  if (errorBox) errorBox.textContent = message;
}

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("");

  if (!emailInput || !passwordInput) {
    setError("Form is missing. Please reload the page.");
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    setError("Please enter your email and password.");
    return;
  }

  if (!EMAIL_PATTERN.test(email)) {
    setError("Please enter a valid email address.");
    return;
  }

  if (loginBtn) loginBtn.disabled = true;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showToast("Login successful!", "success");
    window.location.href = "dashboard.html";
  } catch (error) {
    console.error(error);

    const code = /** @type {any} */ (error)?.code;

    switch (code) {
      case "auth/user-not-found":
        setError("No account found with this email.");
        break;
      case "auth/wrong-password":
      case "auth/invalid-credential":
        setError("Incorrect email or password.");
        break;
      case "auth/invalid-email":
        setError("Invalid email address.");
        break;
      case "auth/too-many-requests":
        setError("Too many attempts. Please wait a moment and try again.");
        break;
      case "auth/network-request-failed":
        setError("Network error. Check your connection and try again.");
        break;
      default:
        setError("Could not sign in. Please try again.");
    }
  } finally {
    if (loginBtn) loginBtn.disabled = false;
  }
});