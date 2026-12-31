import {
  auth
} from "./firebase-config.js";

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { toast } from "./toast.js";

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
        "Please enter email and password.",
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
        "Login Successful!",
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
            "User not found.",
            "error"
          );
          break;

        case "auth/wrong-password":
          toast(
            "Incorrect password.",
            "error"
          );
          break;

        case "auth/invalid-email":
          toast(
            "Invalid email.",
            "error"
          );
          break;

        case "auth/invalid-credential":
          toast(
            "Invalid email or password.",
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