import { translatePage } from "./translator.js";
import { showToast } from "./ui.js";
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

const FALLBACK_DISCLAIMER =
    "Educational information only — not a diagnosis or prescription. Ask your doctor or pharmacist about your specific medicine.";

/** @param {string} id @param {string} text */
function setText(id, text) {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
}

async function loadMedicine() {
    const medicineName = localStorage.getItem("medicineName");

    if (!medicineName) {
        showToast("Choose a medicine first.", "error");
        window.location.href = "scan.html";
        return;
    }

    setText("medicineName", medicineName);

    try {
        const response = await fetch("/api/medicineinfo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                medicineName,
                language: localStorage.getItem("language") || "en",
            }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok && !data.uses) {
            throw new Error(data.error || `Request failed (${response.status})`);
        }

        setText("uses", data.uses || "Not Available");
        setText("telugu", data.teluguExplanation || "అందుబాటులో లేదు");
        setText("sideEffects", data.sideEffects || "Not Available");
        setText("diet", data.diet || "Not Available");
        setText("dosage", data.dosage || "Consult your doctor.");
        setText("warnings", data.warnings || "Follow your doctor's advice.");
        setText("medicineDisclaimer", data.disclaimer || FALLBACK_DISCLAIMER);
    } catch (error) {
        console.error(error);
        ["uses", "telugu", "sideEffects", "diet", "dosage", "warnings"].forEach(
            (id) => setText(id, "Information could not be loaded right now.")
        );
        showToast("Unable to load medicine information.", "error");
    }
}

loadMedicine();

// ❤️ Favorite

const favoriteBtn = /** @type {HTMLButtonElement|null} */ (
    document.getElementById("favoriteBtn")
);

async function checkFavorite() {
    if (!auth.currentUser || !favoriteBtn) return;

    const medicineName = localStorage.getItem("medicineName");

    try {
        const snap = await getDocs(
            query(
                collection(db, "favorites"),
                where("uid", "==", auth.currentUser.uid),
                where("medicineName", "==", medicineName)
            )
        );

        if (!snap.empty) {
            favoriteBtn.textContent = "💔 Remove Favorite";
            favoriteBtn.dataset.docId = snap.docs[0].id;
        } else {
            favoriteBtn.textContent = "❤️ Save to Favorites";
        }
    } catch (error) {
        console.error("Favorite check failed:", error);
    }
}

auth.onAuthStateChanged((/** @type {any} */ user) => {
    if (user) {
        checkFavorite();
    } else if (favoriteBtn) {
        favoriteBtn.textContent = "❤️ Sign in to save";
    }
});

favoriteBtn?.addEventListener("click", async () => {
    if (!auth.currentUser) {
        showToast("Please sign in to save favorites.", "error");
        window.location.href = "login.html";
        return;
    }

    const medicineName = localStorage.getItem("medicineName");
    if (!medicineName) return;

    favoriteBtn.disabled = true;

    try {
        if (favoriteBtn.dataset.docId) {
            await deleteDoc(doc(db, "favorites", favoriteBtn.dataset.docId));
            delete favoriteBtn.dataset.docId;
            favoriteBtn.textContent = "❤️ Save to Favorites";
            showToast("Removed from favorites", "success");
        } else {
            const ref = await addDoc(collection(db, "favorites"), {
                uid: auth.currentUser.uid,
                medicineName,
                savedAt: serverTimestamp(),
            });

            favoriteBtn.dataset.docId = ref.id;
            favoriteBtn.textContent = "💔 Remove Favorite";
            showToast("Saved to favorites", "success");
        }
    } catch (error) {
        console.error("Favorite update failed:", error);
        showToast("Unable to update favorites.", "error");
    } finally {
        favoriteBtn.disabled = false;
    }
});

// 🤖 AI

const askAiBtn = document.getElementById("askAiBtn");

askAiBtn?.addEventListener("click", () => {
    window.location.href = "assistant.html";
});

// 📤 Share

const shareBtn = document.getElementById("shareBtn");

shareBtn?.addEventListener("click", async () => {
    const medicineName = localStorage.getItem("medicineName");
    if (!medicineName) return;

    const text = `Check this medicine on Meditips: ${medicineName}`;

    if (navigator.share) {
        try {
            await navigator.share({ title: "Meditips", text });
            return;
        } catch {
            // User dismissed the share sheet — fall back to copying.
        }
    }

    try {
        await navigator.clipboard.writeText(medicineName);
        showToast("Medicine name copied to clipboard", "success");
    } catch {
        showToast(`Medicine: ${medicineName}`, "info");
    }
});