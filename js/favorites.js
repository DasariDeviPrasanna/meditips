import { translatePage } from "./translator.js";
import { showToast } from "./ui.js";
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

auth.onAuthStateChanged((/** @type {any} */ user) => {
    if (!user) {
        if (favoritesList) {
            favoritesList.innerHTML = `
                <div class="empty">
                    <div class="empty-state">
                        <span class="empty-icon" aria-hidden="true">🔒</span>
                        <h3>Please sign in</h3>
                        <p>Sign in to see the medicines you saved.</p>
                        <a class="btn btn-primary" href="login.html">Sign in</a>
                    </div>
                </div>`;
        }
        return;
    }

    loadFavorites(user.uid);
});

/**
 * Loads the signed-in user's saved medicines.
 * Falls back to an unordered query if the composite index for
 * `orderBy("savedAt")` has not been created yet.
 * @param {string} uid
 * @param {{ordered?: boolean}} [options]
 */
async function loadFavorites(uid, options = {}) {
    if (!favoritesList) return;

    const ordered = options.ordered !== false;

    favoritesList.innerHTML = `
        <div class="skeleton" style="height:86px"></div>
        <div class="skeleton" style="height:86px"></div>`;

    try {
        const favoritesQuery = ordered
            ? query(
                  collection(db, "favorites"),
                  where("uid", "==", uid),
                  orderBy("savedAt", "desc")
              )
            : query(collection(db, "favorites"), where("uid", "==", uid));

        const snapshot = await getDocs(favoritesQuery);

        if (snapshot.empty) {
            favoritesList.innerHTML = `
                <div class="empty">
                    <div class="empty-state">
                        <span class="empty-icon" aria-hidden="true">❤️</span>
                        <h3>No Favorites Yet</h3>
                        <p>Save medicines from a result page to see them here.</p>
                        <a class="btn btn-primary" href="scan.html">Scan a medicine</a>
                    </div>
                </div>`;
            return;
        }

        favoritesList.innerHTML = "";

        snapshot.forEach((/** @type {any} */ docSnap) => {
            const data = docSnap.data();
            const name = data.medicineName || "Medicine";

            const card = document.createElement("div");
            card.className = "favorite-card";

            const title = document.createElement("h3");
            title.textContent = `💊 ${name}`;

            const buttons = document.createElement("div");
            buttons.className = "buttons";

            const viewBtn = document.createElement("button");
            viewBtn.type = "button";
            viewBtn.className = "view-btn";
            viewBtn.textContent = "View";

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "delete-btn";
            deleteBtn.textContent = "Remove";

            buttons.append(viewBtn, deleteBtn);
            card.append(title, buttons);

            viewBtn.addEventListener("click", () => {
                localStorage.setItem("medicineName", name);
                window.location.href = "result.html";
            });

            deleteBtn.addEventListener("click", async () => {
                if (!confirm(`Remove ${name} from favorites?`)) return;

                deleteBtn.disabled = true;

                try {
                    await deleteDoc(doc(db, "favorites", docSnap.id));
                    showToast("Removed from favorites", "success");
                    loadFavorites(uid, { ordered });
                } catch (error) {
                    console.error("Remove favorite failed:", error);
                    showToast("Unable to remove this favorite.", "error");
                    deleteBtn.disabled = false;
                }
            });

            favoritesList.appendChild(card);
        });
    } catch (error) {
        console.error("Favorites load failed:", error);

        if (ordered) {
            loadFavorites(uid, { ordered: false });
            return;
        }

        favoritesList.innerHTML = `
            <div class="empty">
                <div class="empty-state">
                    <span class="empty-icon" aria-hidden="true">⚠️</span>
                    <h3>Unable to load favorites</h3>
                    <p>Please check your connection and try again.</p>
                    <button type="button" class="btn btn-primary" id="retryFavorites">Retry</button>
                </div>
            </div>`;

        document.getElementById("retryFavorites")?.addEventListener("click", () => {
            loadFavorites(uid, { ordered: false });
        });
    }
}