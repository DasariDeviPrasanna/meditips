import { translatePage } from "./translator.js";
import { escapeHtml, openModal, showToast, getPreference, setPreference } from "./ui.js";
import {
    auth,
    db
} from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
    collection,
    query,
    where,
    getDocs,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

// Elements

const profilePhoto = /** @type {HTMLImageElement|null} */ (
    document.getElementById("profilePhoto")
);
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const totalScans = document.getElementById("totalScans");
const totalChats = document.getElementById("totalChats");
const totalFavorites = document.getElementById("totalFavorites");
const logoutBtn = document.getElementById("logoutBtn");
const editProfileBtn = document.getElementById("editProfileBtn");
const darkModeSwitch = /** @type {HTMLInputElement|null} */ (
    document.getElementById("darkModeSwitch")
);

const REPO_URL = "https://github.com/DasariDeviPrasanna/meditips";

// ======================
// Load Profile
// ======================

onAuthStateChanged(auth, async (/** @type {any} */ user) => {
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);

        const data = userSnap.exists() ? userSnap.data() : null;
        const name = data?.name || user.displayName || "User";
        const avatar = data?.photo || user.photoURL;

        if (profileName) profileName.textContent = name;
        if (profileEmail) profileEmail.textContent = data?.email || user.email || "";
        if (profilePhoto) {
            profilePhoto.src =
                avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;
        }
    } catch (error) {
        console.error("Profile load failed:", error);
        showToast("Could not load your profile.", "error");
    }

    await Promise.all([
        countDocs("history", user.uid, totalScans),
        countDocs("chatHistory", user.uid, totalChats),
        countDocs("favorites", user.uid, totalFavorites),
    ]);
});

/**
 * Counts the documents of a collection that belong to the signed-in user.
 * @param {string} collectionName
 * @param {string} uid
 * @param {HTMLElement|null} target
 */
async function countDocs(collectionName, uid, target) {
    if (!target) return;

    try {
        const snapshot = await getDocs(
            query(collection(db, collectionName), where("uid", "==", uid))
        );
        target.textContent = String(snapshot.size);
    } catch (error) {
        console.error(`Profile: counting ${collectionName} failed`, error);
    }
}

// ======================
// Navigation rows
// ======================

document.querySelectorAll("[data-nav]").forEach((element) => {
    element.addEventListener("click", () => {
        const destination = element.getAttribute("data-nav");
        if (destination) window.location.href = destination;
    });
});

// ======================
// Settings actions
// ======================

document.querySelectorAll("[data-action]").forEach((element) => {
    element.addEventListener("click", () => {
        const action = element.getAttribute("data-action");
        if (!action) return;

        switch (action) {
            case "notifications":
                showNotifications();
                break;
            case "ai-preferences":
                showAiPreferences();
                break;
            case "about":
                showAbout();
                break;
            case "privacy":
                showPrivacy();
                break;
            case "contact":
                showContact();
                break;
            case "rate":
                showRate();
                break;
        }
    });
});

async function showNotifications() {
    const user = auth.currentUser;

    if (!user) {
        showToast("Please sign in to see notifications.", "error");
        return;
    }

    let items = '<p>Loading notifications…</p>';
    openModal({ title: "Notifications", bodyHtml: items });

    try {
        const snapshot = await getDocs(
            query(collection(db, "history"), where("uid", "==", user.uid))
        );

        /** @type {{id: string, name: string, date: Date|null}[]} */
        const recent = [];
        snapshot.forEach((/** @type {any} */ snap) => {
            const data = snap.data();
            const date =
                typeof data.scannedAt?.toDate === "function"
                    ? data.scannedAt.toDate()
                    : null;
            recent.push({ id: snap.id, name: data.medicineName || "Medicine", date });
        });

        recent.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));

        const read = getPreference("notificationsRead", []) || [];
        const tip = {
            id: `tip-${new Date().toDateString()}`,
            // Keep in sync with the dashboard's daily-tip notification id.
            icon: "💡",
            title: "Daily health tip",
            body: "A new educational health tip is waiting on your dashboard.",
        };

        const scans = recent.slice(0, 3).map((item) => ({
            id: `scan-${item.id}`,
            icon: "📷",
            title: `Scanned ${item.name}`,
            body: item.date ? item.date.toLocaleString() : "Recently",
        }));

        const all = [...scans, tip];

        openModal({
            title: "Notifications",
            bodyHtml: all
                .map(
                    (item) => `
                <div class="notif-item ${read.includes(item.id) ? "" : "unread"}">
                    <span class="notif-icon" aria-hidden="true">${item.icon}</span>
                    <div>
                        <strong>${escapeHtml(item.title)}</strong>
                        <p>${escapeHtml(item.body)}</p>
                    </div>
                </div>`
                )
                .join(""),
            footerHtml:
                '<button type="button" class="btn btn-ghost" id="markReadBtn">Mark all as read</button>',
        });

        document.getElementById("markReadBtn")?.addEventListener("click", () => {
            setPreference("notificationsRead", all.map((item) => item.id));
            document.getElementById("appModal")?.remove();
            showToast("Notifications marked as read", "success");
        });
    } catch (error) {
        console.error("Notifications failed:", error);
        openModal({
            title: "Notifications",
            bodyHtml: "<p>Unable to load notifications right now.</p>",
        });
    }
}

function showAiPreferences() {
    const autoSpeak = getPreference("aiAutoSpeak", false) === true;
    const language = localStorage.getItem("language") || "en";
    const languageName = { en: "English", te: "Telugu", hi: "Hindi" }[language] || "English";

    const backdrop = openModal({
        title: "AI Preferences",
        bodyHtml: `
            <div class="modal-option">
                <div>
                    <strong>Speak replies aloud</strong>
                    <p>The assistant reads each answer using your device voice.</p>
                </div>
                <label class="switch">
                    <input type="checkbox" id="autoSpeakToggle" ${autoSpeak ? "checked" : ""}>
                    <span></span>
                </label>
            </div>
            <div class="modal-option">
                <div>
                    <strong>Assistant language</strong>
                    <p>Answers follow your app language — currently ${languageName}.</p>
                </div>
                <button type="button" class="btn btn-ghost" id="changeLangBtn">Change</button>
            </div>
            <p style="margin-top:14px">The assistant gives general educational information and
            never recommends changing a prescribed medicine. Ask your doctor or pharmacist
            about your own treatment.</p>`,
    });

    backdrop.querySelector("#autoSpeakToggle")?.addEventListener("change", (event) => {
        const checked = /** @type {HTMLInputElement} */ (event.target).checked;
        setPreference("aiAutoSpeak", checked);
        showToast(checked ? "Replies will be spoken aloud" : "Spoken replies turned off", "success");
    });

    backdrop.querySelector("#changeLangBtn")?.addEventListener("click", () => {
        document.getElementById("appModal")?.remove();
        window.location.href = "language.html";
    });
}

function showAbout() {
    openModal({
        title: "About Meditips",
        bodyHtml: `
            <p><strong>Meditips</strong> helps you understand the medicines you look up:
            scan a strip, read general information, save favorites and ask follow-up
            questions in English, Telugu or Hindi.</p>
            <h4>What Meditips is not</h4>
            <p>Meditips does not diagnose conditions, does not prescribe or recommend
            changing any medicine or dosage, and does not replace a doctor, pharmacist
            or emergency service. Always seek professional medical advice for health
            decisions.</p>
            <h4>Data you store</h4>
            <p>Scan history, favorites, chats and your profile are stored in your own
            Firebase project account. Preferences such as theme and language stay in
            this browser.</p>`,
    });
}

function showPrivacy() {
    openModal({
        title: "Privacy Policy",
        bodyHtml: `
            <h4>Information we store</h4>
            <ul>
                <li>Account details: name, email and profile photo.</li>
                <li>Scans: medicine names you scanned and when.</li>
                <li>Favorites: medicines you saved.</li>
                <li>Conversations: messages you send to the AI assistant.</li>
                <li>Device preferences: theme, language and notification settings in
                local storage on this device.</li>
            </ul>
            <h4>How it is used</h4>
            <p>Only to show your own history, favorites and chats. Requests are sent to
            the configured AI providers solely to answer your queries. We do not sell
            your data, and API keys or credentials are never exposed to the browser.</p>
            <h4>Your choices</h4>
            <p>You can remove individual favorites or scans from the app at any time,
            and you can clear local preferences from your browser settings.</p>`,
    });
}

function showContact() {
    openModal({
        title: "Contact Us",
        bodyHtml: `
            <p>Found a bug or have an idea to improve Meditips? Open an issue on the
            project repository — that is the fastest way to reach the team.</p>
            <p style="margin-top:12px">
                <a href="${REPO_URL}/issues" target="_blank" rel="noopener noreferrer">
                    ${REPO_URL}/issues
                </a>
            </p>
            <p style="margin-top:12px"><strong>Medical emergencies:</strong> this app is not
            monitored for urgent help. Contact your local emergency number instead.</p>`,
        footerHtml:
            '<a class="btn btn-primary" href="' +
            REPO_URL +
            '/issues" target="_blank" rel="noopener noreferrer">Open an issue</a>',
    });
}

function showRate() {
    openModal({
        title: "Rate Meditips",
        bodyHtml: `
            <p>If Meditips helped you understand a medicine, the best way to support the
            project is to star it on GitHub — it takes a second and helps others find it.</p>`,
        footerHtml: `
            <button type="button" class="btn btn-ghost" id="rateLaterBtn">Maybe later</button>
            <a class="btn btn-primary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">Star on GitHub</a>`,
    });

    document.getElementById("rateLaterBtn")?.addEventListener("click", () => {
        document.getElementById("appModal")?.remove();
    });
}

// ======================
// Edit Profile
// ======================

editProfileBtn?.addEventListener("click", () => {
    window.location.href = "edit-profile.html";
});

// ======================
// Dark mode switch state
// ======================

function syncDarkModeSwitch() {
    if (darkModeSwitch) {
        darkModeSwitch.checked = document.body.classList.contains("dark");
    }
}

syncDarkModeSwitch();

document.getElementById("darkModeBtn")?.addEventListener("click", () => {
    // The theme toggle runs first (darkmode.js binds earlier), so read the
    // class after the current event loop turn to reflect the new state.
    window.setTimeout(syncDarkModeSwitch, 0);
});

// ======================
// Logout
// ======================

logoutBtn?.addEventListener("click", async () => {
    const button = /** @type {HTMLButtonElement|null} */ (logoutBtn);
    if (button) button.disabled = true;

    try {
        await signOut(auth);
        window.location.href = "login.html";
    } catch (error) {
        console.error("Logout failed:", error);
        showToast("Logout failed. Please try again.", "error");
        if (button) button.disabled = false;
    }
});