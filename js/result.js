import {
    translatePage,
    t,
    getLanguage,
    LANGUAGE_EVENT
}
from "./translator.js";
import { auth, db } from "./firebase-config.js";
import {
    addDoc,
    collection,
    serverTimestamp,
    query,
    where,
    getDocs,
    deleteDoc,
    doc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

async function loadMedicine() {

    const medicineName =
    localStorage.getItem("medicineName");

    if (!medicineName) {

        alert(t("medicineNotFound"));

        window.location.href = "scan.html";

        return;

    }

    try {

        const response =
        await fetch("/api/medicineinfo", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                medicineName,

                language: getLanguage()

            })

        });

        const data =
        await response.json();

        document.getElementById("medicineName").textContent =
        medicineName;

        document.getElementById("uses").textContent =
        data.uses || t("notAvailable");

        document.getElementById("telugu").textContent =
        data.teluguExplanation || t("notAvailable");

        document.getElementById("sideEffects").textContent =
        data.sideEffects || t("notAvailable");

        document.getElementById("diet").textContent =
        data.diet || t("notAvailable");

        document.getElementById("dosage").textContent =
        data.dosage || t("consultDoctor");

        document.getElementById("warnings").textContent =
        data.warnings || t("followDoctorAdvice");

    }

    catch(error){

        console.error(error);

        alert(t("unableToLoadInfo"));

    }

}

loadMedicine();

// ❤️ Favorite

const favoriteBtn = document.getElementById("favoriteBtn");

async function checkFavorite() {

    if (!auth.currentUser) return;

    const medicineName = localStorage.getItem("medicineName");

    const q = query(
        collection(db, "favorites"),
        where("uid", "==", auth.currentUser.uid),
        where("medicineName", "==", medicineName)
    );

    const snap = await getDocs(q);

    if (!snap.empty) {

        favoriteBtn.innerHTML = t("favoriteRemove");
        favoriteBtn.dataset.docId = snap.docs[0].id;

    } else {

        favoriteBtn.innerHTML = t("favoriteSave");

    }

}

auth.onAuthStateChanged(async (user) => {

    if (user) {

        await checkFavorite();

    }

});

favoriteBtn?.addEventListener("click", async () => {

    if (!auth.currentUser) {

        alert(t("pleaseLoginFirst"));

        return;

    }

    const medicineName = localStorage.getItem("medicineName");

    try {

        if (favoriteBtn.dataset.docId) {

            await deleteDoc(
                doc(db, "favorites", favoriteBtn.dataset.docId)
            );

            favoriteBtn.innerHTML = t("favoriteSave");

            delete favoriteBtn.dataset.docId;

            alert(t("removedFromFavorites"));

        } else {

            const ref = await addDoc(
                collection(db, "favorites"),
                {
                    uid: auth.currentUser.uid,
                    medicineName,
                    savedAt: serverTimestamp()
                }
            );

            favoriteBtn.dataset.docId = ref.id;

            favoriteBtn.innerHTML = t("favoriteRemove");

            alert(t("addedToFavorites"));

        }

    } catch (error) {

        console.error(error);

        alert(t("unableToUpdateFavorites"));

    }

});


// 🤖 AI

const askAiBtn =
document.getElementById("askAiBtn");

askAiBtn?.addEventListener("click",()=>{

    window.location.href="assistant.html";

});
const shareBtn =
document.getElementById("shareBtn");

shareBtn?.addEventListener("click",async()=>{

const medicineName =
localStorage.getItem("medicineName");

if(navigator.share){

await navigator.share({

title:"Meditips",

text:`${t("shareText")} ${medicineName}`

});

}else{

navigator.clipboard.writeText(medicineName);

alert(t("copiedToClipboard"));

}

});

// ===========================
// Re-render when the language changes
// ===========================

window.addEventListener(LANGUAGE_EVENT, () => {

    loadMedicine();

    if (auth.currentUser) {

        checkFavorite();

    }

});
