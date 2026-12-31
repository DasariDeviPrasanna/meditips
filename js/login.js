import {
  auth
} from "./firebase-config.js";

import {
  translatePage,
  t
} from "./translator.js";

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { toast } from "./toast.js";

translatePage();

const loginBtn =
document.getElementById(
  "loginBtn"
);

loginBtn?.addEventListener(
  "click",
  async () => {

    const email =
      document
      .getElementById(
        "email"
      )
      .value
      .trim();

    const password =
      document
      .getElementById(
        "password"
      )
      .value;

    if (!email || !password) {

      toast(
        t("enterEmailPassword"),
        "error"
      );

      return;

    }

    try {

      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      toast(
        t("loginSuccessful"),
        "success"
      );

      window.location.href =
        "dashboard.html";

    }

    catch(error){

      console.error(error);

      switch(error.code){

        case "auth/user-not-found":
          toast(
            t("userNotFound"),
            "error"
          );
          break;

        case "auth/wrong-password":
          toast(
            t("incorrectPassword"),
            "error"
          );
          break;

        case "auth/invalid-email":
          toast(
            t("invalidEmail"),
            "error"
          );
          break;

        case "auth/invalid-credential":
          toast(
            t("invalidCredentials"),
            "error"
          );
          break;

        default:
          toast(
            error.message,
            "error"
          );

      }

    }

  }
);