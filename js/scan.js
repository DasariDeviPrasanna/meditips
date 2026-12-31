import { showToast } from "./ui.js";
import { db, auth } from "./firebase-config.js";

import {
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// Elements

const imageInput = /** @type {HTMLInputElement|null} */ (
    document.getElementById("imageInput")
);
const previewImage = /** @type {HTMLElement|null} */ (
    document.getElementById("previewImage")
);
const statusIcon = document.getElementById("statusIcon");
const imageStatus = document.getElementById("imageStatus");
const cameraBtn = document.getElementById("cameraBtn");
const galleryBtn = document.getElementById("galleryBtn");
const scanBtn = /** @type {HTMLButtonElement|null} */ (
    document.getElementById("scanBtn")
);
const loadingOverlay = /** @type {HTMLElement|null} */ (
    document.getElementById("loadingOverlay")
);
const loadingText = document.getElementById("loadingText");

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

// Camera

cameraBtn?.addEventListener("click", () => {
    imageInput?.setAttribute("capture", "environment");
    imageInput?.click();
});

// Gallery

galleryBtn?.addEventListener("click", () => {
    imageInput?.removeAttribute("capture");
    imageInput?.click();
});

/** @param {boolean} visible */
function setLoading(visible) {
    if (loadingOverlay) {
        loadingOverlay.style.display = visible ? "flex" : "none";
    }
    if (scanBtn) scanBtn.disabled = visible;
}

/** @param {string} text */
function setLoadingText(text) {
    if (loadingText) loadingText.textContent = text;
}

/** @param {File} file */
function showPreview(file) {
    if (!previewImage) return;

    previewImage.style.backgroundImage = `url(${JSON.stringify(
        URL.createObjectURL(file)
    )})`;
    previewImage.classList.add("has-image");

    if (statusIcon) statusIcon.textContent = "✅";
    if (imageStatus) imageStatus.textContent = "Ready to Scan";
}

// Preview + validation

imageInput?.addEventListener("change", (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    const file = input.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        showToast("Please choose an image file.", "error");
        input.value = "";
        return;
    }

    if (file.size > MAX_FILE_BYTES) {
        showToast("Image is too large — please use a file under 10 MB.", "error");
        input.value = "";
        return;
    }

    showPreview(file);
});

// Convert Image

/**
 * @param {File} file
 * @returns {Promise<string>}
 */
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            const result = String(reader.result || "");
            const payload = result.includes(",") ? result.split(",")[1] : "";
            if (payload) resolve(payload);
            else reject(new Error("Could not read the image"));
        };

        reader.onerror = () => reject(reader.error || new Error("Read failed"));
        reader.readAsDataURL(file);
    });
}

// Scan

scanBtn?.addEventListener("click", async () => {
    const file = imageInput?.files?.[0];

    if (!file) {
        showToast("Please select a medicine image first.", "error");
        return;
    }

    try {
        setLoading(true);
        setLoadingText("🔍 Detecting Medicine...");

        const base64 = await fileToBase64(file);

        const response = await fetch("/api/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                image: base64,
                mimeType: file.type,
            }),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.medicineName) {
            setLoading(false);
            showToast(
                data.error === "No medicine name detected"
                    ? "Couldn't read a medicine name — try a clearer photo."
                    : data.error || "Medicine not detected. Please try again.",
                "error"
            );
            return;
        }

        setLoadingText("🧠 Preparing Medicine Report...");

        localStorage.setItem("medicineName", data.medicineName);

        if (auth.currentUser) {
            try {
                await addDoc(collection(db, "history"), {
                    uid: auth.currentUser.uid,
                    medicineName: data.medicineName,
                    scannedAt: serverTimestamp(),
                });
            } catch (error) {
                // A failed history write should not block the result page.
                console.error("Could not save scan to history:", error);
            }
        }

        setLoadingText("✅ Opening Result...");

        window.setTimeout(() => {
            window.location.href = "result.html";
        }, 700);
    } catch (error) {
        console.error(error);
        setLoading(false);
        showToast("Scan failed. Please try again.", "error");
    }
});