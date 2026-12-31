import { showToast } from "./ui.js";
import {
  auth,
  db
} from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const signupForm = /** @type {HTMLFormElement|null} */ (
  document.getElementById("signupForm")
);
const signupBtn = /** @type {HTMLButtonElement|null} */ (
  document.getElementById("signupBtn")
);
const errorBox = document.getElementById("signupError");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {string} message */
function setError(message) {
  if (errorBox) errorBox.textContent = message;
}

signupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("");

  const name = /** @type {HTMLInputElement} */ (document.getElementById("name")).value.trim();
  const email = /** @type {HTMLInputElement} */ (document.getElementById("email")).value.trim();
  const password = /** @type {HTMLInputElement} */ (document.getElementById("password")).value;
  const confirmPassword = /** @type {HTMLInputElement} */ (
    document.getElementById("confirmPassword")
  ).value;

  if (!name || !email || !password || !confirmPassword) {
    setError("Please fill in all fields.");
    return;
  }

  if (name.length < 2) {
    setError("Please enter your full name.");
    return;
  }

  if (!EMAIL_PATTERN.test(email)) {
    setError("Please enter a valid email address.");
    return;
  }

  if (password.length < 6) {
    setError("Password must be at least 6 characters.");
    return;
  }

  if (password !== confirmPassword) {
    setError("Passwords do not match.");
    return;
  }

  if (signupBtn) signupBtn.disabled = true;

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const user = result.user;

    await updateProfile(user, { displayName: name });

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name,
      email: user.email,
      photo: user.photoURL || "",
      provider: "Email",
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });

    showToast("Account created successfully!", "success");
    window.location.href = "dashboard.html";
  } catch (error) {
    console.error("Sign-up failed:", /** @type {any} */ (error)?.code);

    const code = /** @type {any} */ (error)?.code;

    switch (code) {
      case "auth/email-already-in-use":
        setError("An account with this email already exists. Try logging in.");
        break;
      case "auth/invalid-email":
        setError("Invalid email address.");
        break;
      case "auth/weak-password":
        setError("Password is too weak — use at least 6 characters.");
        break;
      case "auth/network-request-failed":
        setError("Network error. Check your connection and try again.");
        break;
      default:
        setError("Could not create the account. Please try again.");
    }
  } finally {
    if (signupBtn) signupBtn.disabled = false;
  }
});