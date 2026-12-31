import { translatePage } from "./translator.js";
import { escapeHtml, showToast } from "./ui.js";
import { db, auth } from "./firebase-config.js";

import {
    collection,
    query,
    where,
    orderBy,
    getDocs
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

translatePage();

const historyList = document.getElementById("historyList");
const totalScans = document.getElementById("totalScans");
const totalChats = document.getElementById("totalChats");
const mostMedicine = document.getElementById("mostMedicine");
const lastScan = document.getElementById("lastScan");
const searchInput = /** @type {HTMLInputElement|null} */ (
    document.getElementById("historySearch")
);
const filterButtons = document.querySelectorAll(".filter-btn");

let currentFilter = "all";
let searchTerm = "";
let visibleLimit = 20;

const PAGE_SIZE = 20;

/** @type {{id: string, medicineName: string, at: any}[]} */
let allScans = [];

/** @param {any} value @returns {Date|null} */
function toDate(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate();
    if (value instanceof Date) return value;
    return null;
}

// ==============================
// Rendering
// ==============================

function renderList() {
    if (!historyList) return;

    const today = new Date();

    const visible = allScans.filter((item) => {
        const date = toDate(item.at);

        if (searchTerm && !item.medicineName.toLowerCase().includes(searchTerm)) {
            return false;
        }

        if (currentFilter === "today") {
            return date !== null && date.toDateString() === today.toDateString();
        }

        if (currentFilter === "week") {
            if (!date) return false;
            const diff = (today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
            return diff <= 7;
        }

        return true;
    });

    if (visible.length === 0) {
        const filtering = Boolean(searchTerm) || currentFilter !== "all";

        historyList.innerHTML = `
            <div class="empty-history">
                <span class="empty-icon" aria-hidden="true">📭</span>
                <h3>${filtering ? "No matching scans" : "No Scan History"}</h3>
                <p>${
                    filtering
                        ? "Try another filter or clear your search."
                        : "Scan your first medicine to build your history."
                }</p>
                ${
                    filtering
                        ? '<button type="button" class="btn btn-ghost" id="clearFiltersBtn">Clear filters</button>'
                        : '<a class="btn btn-primary" href="scan.html">Scan a medicine</a>'
                }
            </div>`;

        document.getElementById("clearFiltersBtn")?.addEventListener("click", () => {
            searchTerm = "";
            currentFilter = "all";
            if (searchInput) searchInput.value = "";
            filterButtons.forEach((btn) =>
                btn.classList.toggle("active", btn.getAttribute("data-filter") === "all")
            );
            renderList();
        });

        return;
    }

    const shown = visible.slice(0, visibleLimit);

    historyList.innerHTML =
        shown
            .map((item) => {
                const date = toDate(item.at);
                const time = date ? date.toLocaleString() : "Recently";

                return `
            <div class="history-card" role="button" tabindex="0" data-name="${escapeHtml(
                item.medicineName
            )}">
                <h3>💊 ${escapeHtml(item.medicineName)}</h3>
                <p>🕒 ${escapeHtml(time)}</p>
            </div>`;
            })
            .join("") +
        (visible.length > shown.length
            ? `<div class="load-more-wrap">
                <p class="load-more-info">Showing ${shown.length} of ${visible.length} scans</p>
                <button type="button" class="btn btn-ghost" id="loadMoreBtn">Show more</button>
               </div>`
            : "");

    document.getElementById("loadMoreBtn")?.addEventListener("click", () => {
        visibleLimit += PAGE_SIZE;
        renderList();
    });

    /** @type {NodeListOf<HTMLElement>} */ (
        historyList.querySelectorAll(".history-card")
    ).forEach((card) => {
        const open = () => {
            const name = card.getAttribute("data-name");
            if (!name) return;
            localStorage.setItem("medicineName", name);
            localStorage.setItem("medicineId", "unknown");
            window.location.href = "result.html";
        };

        card.addEventListener("click", open);
        card.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open();
            }
        });
    });
}

function renderAnalytics() {
    if (!totalScans) return;

    totalScans.textContent = String(allScans.length);

    const counts = new Map();

    allScans.forEach((item) => {
        counts.set(item.medicineName, (counts.get(item.medicineName) || 0) + 1);
    });

    let medicine = "-";
    let highest = 0;

    counts.forEach((count, name) => {
        if (count > highest) {
            highest = count;
            medicine = name;
        }
    });

    if (mostMedicine) mostMedicine.textContent = medicine;

    const latestDate = toDate(allScans[0]?.at);
    if (lastScan) lastScan.textContent = latestDate ? latestDate.toLocaleString() : "-";
}

// ==============================
// Load History
// ==============================

/** @param {any} user */
async function loadHistory(user) {
    if (historyList) {
        historyList.innerHTML = `
            <div class="skeleton" style="height:76px"></div>
            <div class="skeleton" style="height:76px"></div>`;
    }

    try {
        const historySnap = await getDocs(
            query(
                collection(db, "history"),
                where("uid", "==", user.uid),
                orderBy("scannedAt", "desc")
            )
        );

        allScans = [];
        historySnap.forEach((/** @type {any} */ snap) => {
            const data = snap.data();
            allScans.push({
                id: snap.id,
                medicineName: data.medicineName || "Unknown medicine",
                at: data.scannedAt ?? null,
            });
        });
    } catch (error) {
        console.error("History load failed:", error);
        allScans = [];
        if (historyList) {
            historyList.innerHTML = `
                <div class="empty-history">
                    <span class="empty-icon" aria-hidden="true">⚠️</span>
                    <h3>Could not load history</h3>
                    <p>Please check your connection and try again.</p>
                    <button type="button" class="btn btn-primary" id="retryHistory">Retry</button>
                </div>`;
            document.getElementById("retryHistory")?.addEventListener("click", () => {
                loadHistory(user);
            });
        }
        showToast("Could not load your scan history.", "error");
    }

    renderAnalytics();
    renderList();

    try {
        const chatSnap = await getDocs(
            query(collection(db, "chatHistory"), where("uid", "==", user.uid))
        );
        if (totalChats) totalChats.textContent = String(chatSnap.size);
    } catch (error) {
        console.error("Chat count failed:", error);
    }
}

// ==============================
// Auth
// ==============================

onAuthStateChanged(auth, (/** @type {any} */ user) => {
    if (user) {
        loadHistory(user);
    } else {
        window.location.href = "login.html";
    }
});

// ==============================
// Filters & search
// ==============================

filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        filterButtons.forEach((button) => button.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.getAttribute("data-filter") || "all";
        renderList();
    });
});

searchInput?.addEventListener("input", () => {
    searchTerm = searchInput.value.trim().toLowerCase();
    renderList();
});