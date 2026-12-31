import { translatePage } from "./translator.js";
import { showToast } from "./ui.js";
import {
  auth,
  provider,
  db
} from "./firebase-config.js";

import {
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

const googleBtn = /** @type {HTMLButtonElement|null} */ (
  document.getElementById("googleLoginBtn")
);

googleBtn?.addEventListener("click", async () => {
  googleBtn.disabled = true;

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        name: user.displayName,
        email: user.email,
        photo: user.photoURL,
        provider: "Google",
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    );

    showToast("Welcome back!", "success");
    window.location.href = "dashboard.html";
  } catch (error) {
    console.error("Google sign-in failed:", /** @type {any} */ (error)?.code);

    const code = /** @type {any} */ (error)?.code;

    if (code === "auth/popup-closed-by-user") {
      showToast("Sign-in was cancelled.", "info");
    } else if (code === "auth/network-request-failed") {
      showToast("Network error. Check your connection.", "error");
    } else {
      showToast("Google sign-in failed. Please try again.", "error");
    }
  } finally {
    googleBtn.disabled = false;
  }
});