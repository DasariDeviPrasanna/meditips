import { translatePage } from "./translator.js";
import { escapeHtml, openModal, showToast, getPreference, setPreference } from "./ui.js";
import { auth, db } from "./firebase-config.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
    collection,
    query,
    where,
    getDocs,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

// ===========================
// DOM Elements
// ===========================

const photo = /** @type {HTMLImageElement|null} */ (
    document.getElementById("userPhoto")
);
const welcome = document.getElementById("welcomeText");
const scanCount = document.getElementById("scanCount");
const chatCount = document.getElementById("chatCount");
const favoriteCount = document.getElementById("favoriteCount");
const recentActivity = document.getElementById("recentActivity");
const tipElement = document.getElementById("healthTip");
const searchForm = /** @type {HTMLFormElement|null} */ (
    document.getElementById("searchForm")
);
const searchInput = /** @type {HTMLInputElement|null} */ (
    document.getElementById("searchInput")
);
const searchResults = document.getElementById("searchResults");
const notificationsBtn = document.getElementById("notificationsBtn");
const notifBadge = document.getElementById("notifBadge");

/** @type {{id: string, medicineName: string, at: any}[]} */
let scanHistory = [];
/** @type {string[]} */
let favoriteNames = [];

// ===========================
// Helpers
// ===========================

/** @param {any} value @returns {Date|null} */
function toDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate();
    if (value instanceof Date) return value;
    return null;
}

/** @param {any} value */
function formatTime(value) {
    const date = toDate(value);
    return date ? date.toLocaleString() : "Recently";
}

/** @param {string} name */
function openMedicine(name) {
    localStorage.setItem("medicineName", name);
    window.location.href = "result.html";
}

// ===========================
// Health tip of the day
// ===========================

const tips = [
    "💧 Drink water regularly through the day — thirst is a late signal.",
    "🥗 Add a fruit or vegetable to at least one meal today.",
    "🚶 Aim for a short walk — even 20 minutes of movement helps.",
    "😴 Keep a consistent sleep schedule, including on weekends.",
    "💊 Never self-medicate or change a dose without consulting a doctor.",
    "🩺 Finish the full course of any medicine your doctor prescribed.",
    "❤️ Move a little every hour if you sit for long periods.",
    "🍎 Balance your plate: half vegetables, a quarter protein, a quarter grains.",
    "🧼 Wash your hands before meals and after coming home.",
    "🧘 Take a few minutes of slow breathing when you feel stressed."
];

function dayIndex() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return day;
}

let tipOffset = 0;

function renderTip() {
    if (!tipElement) return;
    const index = (dayIndex() + tipOffset) % tips.length;
    tipElement.textContent = tips[index];
}

document.getElementById("newTipBtn")?.addEventListener("click", () => {
    tipOffset += 1;
    renderTip();
});

renderTip();

// ===========================
// Search over personal data
// ===========================

function allMedicineNames() {
    const names = new Set();
    scanHistory.forEach((item) => item.medicineName && names.add(item.medicineName));
    favoriteNames.forEach((name) => name && names.add(name));
    return [...names];
}

/** @param {string} term */
function renderSearchResults(term) {
    if (!searchResults) return;

    const q = term.trim().toLowerCase();

    if (!q) {
        searchResults.hidden = true;
        searchResults.innerHTML = "";
        return;
    }

    const matches = allMedicineNames()
        .filter((name) => name.toLowerCase().includes(q))
        .slice(0, 6);

    if (matches.length === 0) {
        searchResults.hidden = false;
        searchResults.innerHTML = `
            <button type="button" class="search-result search-hint" data-ask="1">
                <span aria-hidden="true">🤖</span>
                Ask the AI assistant about “${escapeHtml(term.trim())}”
            </button>`;
    } else {
        searchResults.hidden = false;
        searchResults.innerHTML = matches
            .map(
                (name) => `
            <button type="button" class="search-result" data-name="${escapeHtml(name)}">
                <span aria-hidden="true">💊</span>
                <span>${escapeHtml(name)}</span>
            </button>`
            )
            .join("");
    }

    searchResults.querySelectorAll("button").forEach((btn) => {
        btn.addEventListener("click", () => {
            const name = btn.getAttribute("data-name");
            if (name) {
                openMedicine(name);
            } else {
                window.location.href = `assistant.html?q=${encodeURIComponent(term.trim())}`;
            }
        });
    });
}

searchInput?.addEventListener("input", () => {
    if (searchInput) renderSearchResults(searchInput.value);
});

searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const term = (searchInput ? searchInput.value : "").trim();
    if (!term) return;

    const first = allMedicineNames().find((name) =>
        name.toLowerCase().includes(term.toLowerCase())
    );

    if (first) {
        openMedicine(first);
    } else {
        window.location.href = `assistant.html?q=${encodeURIComponent(term)}`;
    }
});

document.addEventListener("click", (event) => {
    const target = event.target;
    if (searchForm && target instanceof Node && !searchForm.contains(target)) {
        if (searchResults) searchResults.hidden = true;
    }
});

// ===========================
// Notifications
// ===========================

function buildNotifications() {
    const items = [];

    scanHistory.slice(0, 3).forEach((item) => {
        items.push({
            id: `scan-${item.id}`,
            icon: "📷",
            title: `Scanned ${item.medicineName}`,
            body: formatTime(item.at)
        });
    });

    if (favoriteNames.length > 0) {
        items.push({
            id: "favorites",
            icon: "❤️",
            title: `${favoriteNames.length} saved medicine${favoriteNames.length > 1 ? "s" : ""}`,
            body: "Open your favorites to revisit them.",
        });
    }

    items.push({
        id: `tip-${new Date().toDateString()}`,
        icon: "💡",
        title: "New health tip today",
        body: tipElement ? tipElement.textContent : "",
    });

    return items;
}

function renderNotifications() {
    const items = buildNotifications();
    const read = getPreference("notificationsRead", []) || [];
    const unread = items.filter((item) => !read.includes(item.id));

    if (notifBadge) {
        notifBadge.hidden = unread.length === 0;
        notifBadge.textContent = String(unread.length);
    }
}

function openNotifications() {
    const items = buildNotifications();
    const read = getPreference("notificationsRead", []) || [];

    const body =
        items.length === 0
            ? "<p>No notifications yet.</p>"
            : items
                  .map(
                      (item) => `
                  <div class="notif-item ${read.includes(item.id) ? "" : "unread"}">
                      <span class="notif-icon" aria-hidden="true">${item.icon}</span>
                      <div>
                          <strong>${escapeHtml(item.title)}</strong>
                          <p>${escapeHtml(item.body || "")}</p>
                      </div>
                  </div>`
                  )
                  .join("");

    openModal({
        title: "Notifications",
        bodyHtml: body,
        footerHtml: '<button type="button" class="btn btn-ghost" id="markReadBtn">Mark all as read</button>',
    });

    document.getElementById("markReadBtn")?.addEventListener("click", () => {
        setPreference("notificationsRead", items.map((item) => item.id));
        renderNotifications();
        showToast("Notifications marked as read", "success");
        document.getElementById("appModal")?.remove();
    });
}

notificationsBtn?.addEventListener("click", openNotifications);

// ===========================
// Health topic shortcuts
// ===========================

document.querySelectorAll(".chip[data-topic]").forEach((chip) => {
    chip.addEventListener("click", () => {
        const topic = chip.getAttribute("data-topic");
        if (!topic) return;

        const question = `Give me general educational health tips about ${topic}.`;
        window.location.href = `assistant.html?q=${encodeURIComponent(question)}`;
    });
});

// ===========================
// Load dashboard data
// ===========================

/** @param {any} user */
async function loadDashboardData(user) {
    try {
        const historySnapshot = await getDocs(
            query(collection(db, "history"), where("uid", "==", user.uid))
        );

        scanHistory = [];
        historySnapshot.forEach((/** @type {any} */ snap) => {
            const data = snap.data();
            scanHistory.push({
                id: snap.id,
                medicineName: data.medicineName || "Unknown medicine",
                at: data.scannedAt ?? null,
            });
        });

        scanHistory.sort((a, b) => {
            const left = toDate(a.at)?.getTime() ?? 0;
            const right = toDate(b.at)?.getTime() ?? 0;
            return right - left;
        });

        if (scanCount) scanCount.textContent = String(scanHistory.length);
    } catch (error) {
        console.error("Dashboard: history load failed", error);
        showToast("Could not load your scan history.", "error");
    }

    try {
        const chatSnapshot = await getDocs(
            query(collection(db, "chatHistory"), where("uid", "==", user.uid))
        );
        if (chatCount) chatCount.textContent = String(chatSnapshot.size);
    } catch (error) {
        console.error("Dashboard: chat count failed", error);
    }

    try {
        const favoritesSnapshot = await getDocs(
            query(collection(db, "favorites"), where("uid", "==", user.uid))
        );

        favoriteNames = [];
        favoritesSnapshot.forEach((/** @type {any} */ snap) => {
            const data = snap.data();
            if (data.medicineName) favoriteNames.push(data.medicineName);
        });

        if (favoriteCount) favoriteCount.textContent = String(favoriteNames.length);
    } catch (error) {
        console.error("Dashboard: favorites load failed", error);
    }

    renderRecentActivity();
    renderNotifications();
    renderSearchResults(searchInput ? searchInput.value : "");
}

function renderRecentActivity() {
    if (!recentActivity) return;

    const recent = scanHistory.slice(0, 3);

    if (recent.length === 0) {
        recentActivity.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon" aria-hidden="true">📭</span>
                <h3>No scans yet</h3>
                <p>Scan your first medicine to see it here.</p>
                <a class="btn btn-primary" href="scan.html">Scan a medicine</a>
            </div>`;
        return;
    }

    recentActivity.innerHTML = recent
        .map(
            (item) => `
        <button type="button" class="activity" data-name="${escapeHtml(item.medicineName)}">
            <strong>💊 ${escapeHtml(item.medicineName)}</strong>
            <small>${escapeHtml(formatTime(item.at))}</small>
        </button>`
        )
        .join("");

    recentActivity.querySelectorAll(".activity").forEach((card) => {
        card.addEventListener("click", () => {
            const name = card.getAttribute("data-name");
            if (name) openMedicine(name);
        });
    });
}

// ===========================
// Authentication
// ===========================

onAuthStateChanged(auth, async (/** @type {any} */ user) => {
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    const hour = new Date().getHours();
    let greeting = "Good Evening 🌙";
    if (hour < 12) greeting = "Good Morning ☀️";
    else if (hour < 17) greeting = "Good Afternoon 🌤️";

    try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);

        const data = userSnap.exists() ? userSnap.data() : null;
        const name = data?.name || user.displayName || "User";
        const avatar = data?.photo || user.photoURL;

        if (welcome) welcome.textContent = `👋 ${greeting}, ${name}`;
        if (photo) {
            photo.src =
                avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;
        }
    } catch (error) {
        console.error("Dashboard: profile load failed", error);
    }

    await loadDashboardData(user);
});

photo?.addEventListener("click", () => {
    window.location.href = "profile.html";
});

photo?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        window.location.href = "profile.html";
    }
});