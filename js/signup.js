import {
  auth,
  provider,
  db
} from "./firebase-config.js";

import {
  translatePage,
  t
} from "./translator.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { toast } from "./toast.js";

translatePage();

const signupBtn =
document.getElementById(
  "signupBtn"
);

const googleBtn =
document.getElementById(
  "googleLoginBtn"
);

// ------------------------
// Email Sign Up
// ------------------------

signupBtn?.addEventListener(
  "click",
  async () => {

    const name =
      document
      .getElementById("name")
      .value.trim();

    const email =
      document
      .getElementById("email")
      .value.trim();

    const password =
      document
      .getElementById("password")
      .value;

    const confirmPassword =
      document
      .getElementById("confirmPassword")
      .value;

    if(
      !name ||
      !email ||
      !password ||
      !confirmPassword
    ){
      toast(
        t("fillAllFields"),
        "error"
      );
      return;
    }

    if(password.length < 6){
      toast(
        t("passwordTooShort"),
        "error"
      );
      return;
    }

    if(password !== confirmPassword){
      toast(
        t("passwordsMismatch"),
        "error"
      );
      return;
    }

    try{

      const result =
        await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

      const user =
        result.user;

      await updateProfile(
        user,
        {
          displayName:name
        }
      );

      await setDoc(
        doc(
          db,
          "users",
          user.uid
        ),
        {

          uid:user.uid,

          name:name,

          email:user.email,

          photo:user.photoURL || "",

          provider:"Email",

          createdAt:
            serverTimestamp(),

          lastLogin:
            serverTimestamp()

        }
      );

      toast(
        t("accountCreated"),
        "success"
      );

      window.location.href =
        "dashboard.html";

    }

    catch(error){

      console.error(error);

      switch(error.code){

        case "auth/email-already-in-use":

          toast(
            t("emailExists"),
            "error"
          );

          break;

        case "auth/invalid-email":

          toast(
            t("invalidEmail"),
            "error"
          );

          break;

        case "auth/weak-password":

          toast(
            t("weakPassword"),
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

// ------------------------
// Google Sign Up
// ------------------------

googleBtn?.addEventListener(
  "click",
  async()=>{

    try{

      const result =
        await signInWithPopup(
          auth,
          provider
        );

      const user =
        result.user;

      await setDoc(
        doc(
          db,
          "users",
          user.uid
        ),
        {

          uid:user.uid,

          name:user.displayName,

          email:user.email,

          photo:user.photoURL,

          provider:"Google",

          createdAt:
            serverTimestamp(),

          lastLogin:
            serverTimestamp()

        },
        {
          merge:true
        }
      );

      window.location.href =
        "dashboard.html";

    }

    catch(error){

      console.error(error);

      toast(
        error.message,
        "error"
      );

    }

  }
);