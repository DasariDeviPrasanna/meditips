import { auth }
from "./firebase-config.js";

import {
  onAuthStateChanged
}
from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

onAuthStateChanged(
  auth,
  (/** @type {any} */ user) => {

    if (!user) {

      window.location.href =
        "login.html";

    }

  }
);