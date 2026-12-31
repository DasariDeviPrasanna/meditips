import { translatePage } from "./translator.js";
import { showToast } from "./ui.js";
import { auth, db } from "./firebase-config.js";

import {
updateProfile,
onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
doc,
updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

const photo = /** @type {HTMLImageElement|null} */ (
document.getElementById("editPhoto")
);

const nameInput = /** @type {HTMLInputElement|null} */ (
document.getElementById("editName")
);

const emailInput = /** @type {HTMLInputElement|null} */ (
document.getElementById("editEmail")
);

const photoInput = /** @type {HTMLInputElement|null} */ (
document.getElementById("photoInput")
);

const changePhotoBtn = document.getElementById("changePhotoBtn");
const saveBtn = /** @type {HTMLButtonElement|null} */ (
document.getElementById("saveProfileBtn")
);
const nameError = document.getElementById("editNameError");

/** @type {File|null} */
let selectedFile = null;

onAuthStateChanged(auth, (/** @type {any} */ user) => {
if (!user) {
    window.location.href = "login.html";
    return;
}

if (photo) {
    photo.src =
    user.photoURL ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || "User")}`;
}

if (nameInput) nameInput.value = user.displayName || "";
if (emailInput) emailInput.value = user.email || "";
});

changePhotoBtn?.addEventListener("click", () => photoInput?.click());

photoInput?.addEventListener("change", (event) => {
const input = /** @type {HTMLInputElement} */ (event.target);
const file = input.files?.[0];

if (!file) return;

if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file.", "error");
    input.value = "";
    return;
}

if (file.size > 5 * 1024 * 1024) {
    showToast("Please choose an image under 5 MB.", "error");
    input.value = "";
    return;
}

selectedFile = file;
if (photo) photo.src = URL.createObjectURL(file);
});

/**
 * Uploads the avatar to Cloudinary (unsigned preset).
 * Requires the `meditips_profile` upload preset to be configured in the
 * Cloudinary account; otherwise the caller keeps the existing photo.
 * @param {File} file
 * @returns {Promise<string>}
 */
async function uploadToCloudinary(file) {
const formData = new FormData();
formData.append("file", file);
formData.append("upload_preset", "meditips_profile");

const response = await fetch(
    "https://api.cloudinary.com/v1_1/dbndj5bud/image/upload",
    { method: "POST", body: formData }
);

if (!response.ok) {
    throw new Error("Upload service rejected the image");
}

const data = await response.json().catch(() => ({}));

if (!data.secure_url) {
    throw new Error(data.error?.message || "Photo upload is not configured");
}

return data.secure_url;
}

saveBtn?.addEventListener("click", async () => {
const user = auth.currentUser;

if (!user) {
    showToast("Please sign in first.", "error");
    window.location.href = "login.html";
    return;
}

const name = nameInput ? nameInput.value.trim() : "";

if (nameError) nameError.textContent = "";

if (name.length < 2) {
    if (nameError) nameError.textContent = "Please enter at least 2 characters.";
    nameInput?.focus();
    return;
}

saveBtn.disabled = true;
const originalLabel = saveBtn.textContent;
saveBtn.textContent = "Saving...";

let finalPhotoURL = user.photoURL || "";
let photoWarning = "";

try {
    if (selectedFile) {
    try {
        finalPhotoURL = await uploadToCloudinary(selectedFile);
    } catch (uploadError) {
        console.error("Avatar upload failed:", uploadError);
        finalPhotoURL = user.photoURL || "";
        photoWarning = " Your photo could not be uploaded, so the old one was kept.";
    }
    }

    await updateProfile(user, { displayName: name, photoURL: finalPhotoURL });

    await updateDoc(doc(db, "users", user.uid), {
    name,
    email: user.email,
    photo: finalPhotoURL,
    });

    showToast(`Profile updated.${photoWarning}`, photoWarning ? "info" : "success");
    window.location.href = "profile.html";
} catch (error) {
    console.error("Profile update failed:", error);
    showToast("Could not update your profile. Please try again.", "error");
    saveBtn.disabled = false;
    saveBtn.textContent = originalLabel;
}
});