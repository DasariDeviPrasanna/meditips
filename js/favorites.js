import {
    translatePage,
    t,
    LANGUAGE_EVENT
}
from "./translator.js";
import { auth, db } from "./firebase-config.js";

import {
    collection,
    query,
    where,
    getDocs,
    orderBy,
    deleteDoc,
    doc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

const favoritesList = document.getElementById("favoritesList");

auth.onAuthStateChanged(async (user) => {

    if (!user) {

        favoritesList.innerHTML = `
            <p>${t("pleaseLoginFavorites")}</p>
        `;

        return;
    }

    loadFavorites(user.uid);

});

async function loadFavorites(uid) {

    favoritesList.innerHTML = `<p>${t("loading")}</p>`;

    try {

        const q = query(
            collection(db, "favorites"),
            where("uid", "==", uid),
            orderBy("savedAt", "desc")
        );

        const snapshot = await getDocs(q);

        if (snapshot.empty) {

            favoritesList.innerHTML = `
                <div class="empty">
                    <h3>${t("noFavoritesYet")}</h3>
                    <p>${t("saveMedicinesHint")}</p>
                </div>
            `;

            return;
        }

        favoritesList.innerHTML = "";

        snapshot.forEach((docSnap) => {

            const data = docSnap.data();

            const card = document.createElement("div");

            card.className = "favorite-card";

            card.innerHTML = `
                <h3>💊 ${data.medicineName}</h3>

                <div class="buttons">
                    <button class="view-btn">${t("view")}</button>
                    <button class="delete-btn">${t("remove")}</button>
                </div>
            `;

            // View Medicine
            card.querySelector(".view-btn").onclick = () => {

                localStorage.setItem(
                    "medicineName",
                    data.medicineName
                );

                window.location.href = "result.html";

            };

            // Remove Favorite
            card.querySelector(".delete-btn").onclick = async () => {

                if (!confirm(t("confirmRemove")))
                    return;

                await deleteDoc(
                    doc(db, "favorites", docSnap.id)
                );

                loadFavorites(uid);

            };

            favoritesList.appendChild(card);

        });

    }

    catch (error) {

        console.error(error);

        favoritesList.innerHTML =
            `<p>${t("unableToLoadFavorites")}</p>`;

    }

}

// ==============================
// Re-render when the language changes
// ==============================

window.addEventListener(LANGUAGE_EVENT, () => {

    const user = auth.currentUser;

    if (user) {

        loadFavorites(user.uid);

    } else {

        favoritesList.innerHTML = `
            <p>${t("pleaseLoginFavorites")}</p>
        `;

    }

});