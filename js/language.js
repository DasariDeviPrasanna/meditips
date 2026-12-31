import { auth, db } from "./firebase-config.js";

import {
    doc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

import {
    getLanguage,
    setLanguage,
    t
} from "./translator.js";

const buttons = document.querySelectorAll(".lang-btn");

let currentLanguage = getLanguage();

highlightButton();

buttons.forEach(btn => {

    btn.addEventListener("click", async () => {

        const lang = btn.dataset.lang;

        // Store the choice and re-translate the whole app immediately.
        setLanguage(lang);

        currentLanguage = lang;

        highlightButton();

        if(auth.currentUser){

            await updateDoc(

                doc(db,"users",auth.currentUser.uid),
                {

                    language:lang

                }

            );

        }

        alert(t("languageUpdated"));

    });

});

function highlightButton(){

    buttons.forEach(btn=>{

        btn.classList.remove("active");

        if(btn.dataset.lang===currentLanguage){

            btn.classList.add("active");

        }

    });

}
