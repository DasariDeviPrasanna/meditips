import {
    translatePage,
    t,
    LANGUAGE_EVENT
}
from "./translator.js";
import {
    auth,
    db
} from "./firebase-config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
    collection,
    query,
    where,
    getDocs,
    orderBy,
    limit,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

// ===========================
// DOM Elements
// ===========================

const photo = document.getElementById("userPhoto");
const welcome = document.getElementById("welcomeText");
const scanCount = document.getElementById("scanCount");
const chatCount = document.getElementById("chatCount");
const recentActivity = document.getElementById("recentActivity");
const tipElement = document.getElementById("healthTip");

// ===========================
// Greeting (language aware)
// ===========================

let userName = "User";
let activeUser = null;

function greetingKey(){

    const hour = new Date().getHours();

    if (hour < 12) return "goodMorning";
    if (hour < 17) return "goodAfternoon";

    return "goodEvening";

}

function renderGreeting(){

    welcome.textContent =
        `👋 ${t(greetingKey())}, ${userName}`;

}

// ===========================
// Health Tips (language aware)
// ===========================

const tipKeys = [
    "tip1",
    "tip2",
    "tip3",
    "tip4",
    "tip5",
    "tip6",
    "tip7",
    "tip8"
];

const tipIndex =
    Math.floor(Math.random() * tipKeys.length);

function renderTip(){

    if (tipElement) {

        tipElement.textContent =
            t(tipKeys[tipIndex]);

    }

}

renderTip();

// ===========================
// Authentication
// ===========================

onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    activeUser = user;

    // ===========================
    // Load User Profile
    // ===========================

    try {

        const userRef = doc(db, "users", user.uid);

        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {

            const data = userSnap.data();

            userName = data.name || "User";

            photo.src =
                data.photo ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}`;

        } else {

            userName = user.displayName || "User";

            photo.src =
                user.photoURL ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}`;

        }

    } catch (error) {

        console.error("User Profile Error:", error);

        userName = user.displayName || "User";

    }

    renderGreeting();

    // ===========================
    // Profile Click
    // ===========================

    photo.addEventListener("click", () => {

        window.location.href = "profile.html";

    });

    await loadDashboardData(user);

});

// ===========================
// Dashboard Data
// ===========================

async function loadDashboardData(user) {

    try {

        // Scan Count

        const historyQuery = query(

            collection(db, "history"),

            where("uid", "==", user.uid)

        );

        const historySnapshot = await getDocs(historyQuery);

        scanCount.textContent = historySnapshot.size;

        // ===========================

        // AI Chat Count

        const chatQuery = query(

            collection(db, "chatHistory"),

            where("uid", "==", user.uid)

        );

        const chatSnapshot = await getDocs(chatQuery);

        chatCount.textContent = chatSnapshot.size;

        // ===========================

        // Recent Activity

        const recentQuery = query(

            collection(db, "history"),

            where("uid", "==", user.uid),

            orderBy("scannedAt", "desc"),

            limit(3)

        );

        const recentSnapshot = await getDocs(recentQuery);

        recentActivity.innerHTML = "";

        if (recentSnapshot.empty) {

            recentActivity.innerHTML = `

                <div class="activity">
                    ${t("noRecentScans")}
                </div>

            `;

        } else {

            recentSnapshot.forEach((docSnap) => {

                const item = docSnap.data();

                const date = item.scannedAt?.toDate();

                const time = date
                    ? date.toLocaleString()
                    : t("recently");

                recentActivity.innerHTML += `

                    <div class="activity">

                        <strong>💊 ${item.medicineName}</strong>

                        <br>

                        <small>${time}</small>

                    </div>

                `;

            });

        }

    } catch (error) {

        console.error("Dashboard Error:", error);

    }

}

// ===========================
// Re-render when the language changes
// ===========================

window.addEventListener(LANGUAGE_EVENT, () => {

    renderGreeting();

    renderTip();

    if (activeUser) {

        loadDashboardData(activeUser);

    }

});
