import {
    translatePage,
    t,
    LANGUAGE_EVENT
}
from "./translator.js";
import { db, auth } from "./firebase-config.js";
import { toast } from "./toast.js";

import {
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

// Elements

const imageInput =
document.getElementById("imageInput");

const previewImage =
document.getElementById("previewImage");

const statusIcon =
document.getElementById("statusIcon");

const imageStatus =
document.getElementById("imageStatus");

const cameraBtn =
document.getElementById("cameraBtn");

const galleryBtn =
document.getElementById("galleryBtn");

const scanBtn =
document.getElementById("scanBtn");

const loadingOverlay =
document.getElementById("loadingOverlay");

const loadingText =
document.getElementById("loadingText");

translatePage();

// Tracks the current selection so the UI can be re-translated live.
let hasImage = false;
let isScanning = false;
let loadingKey = "detectingMedicine";

function renderStatus(){

    imageStatus.textContent =
        hasImage ? t("readyToScan") : t("noImageSelected");

    if (!isScanning) {

        scanBtn.textContent =
            t("scanAction");

    }

}

renderStatus();

// Camera

cameraBtn.addEventListener("click",()=>{

    imageInput.setAttribute(
        "capture",
        "environment"
    );

    imageInput.click();

});

// Gallery

galleryBtn.addEventListener("click",()=>{

    imageInput.removeAttribute(
        "capture"
    );

    imageInput.click();

});

// Preview

imageInput.addEventListener("change",(event)=>{

    const file =
    event.target.files[0];

    if(!file) return;

    previewImage.src =
    URL.createObjectURL(file);

    hasImage = true;

    statusIcon.textContent =
    "✅";

    imageStatus.textContent =
    t("readyToScan");

});

// Convert Image

function fileToBase64(file){

    return new Promise((resolve)=>{

        const reader =
        new FileReader();

        reader.onload=()=>{

            resolve(
                reader.result.split(",")[1]
            );

        };

        reader.readAsDataURL(file);

    });

}

// Scan

scanBtn.addEventListener("click",async()=>{

    const file =
    imageInput.files[0];

    if(!file){

        toast(t("selectImagePrompt"), "error");

        return;

    }

    try{

        scanBtn.disabled = true;
        isScanning = true;
        scanBtn.textContent = t("scanning");

        loadingOverlay.style.display =
        "flex";

        loadingKey =
        "detectingMedicine";

        loadingText.textContent =
        t(loadingKey);

        const base64 =
        await fileToBase64(file);

        const response =
        await fetch("/api/scan",{

            method:"POST",

            headers:{
                "Content-Type":"application/json"
            },

            body:JSON.stringify({

                image:base64,

                mimeType:file.type

            })

        });

        const data =
        await response.json();

        if(!data.medicineName){

            loadingOverlay.style.display =
            "none";
            scanBtn.disabled = false;
            isScanning = false;
            scanBtn.textContent = t("scanAction");

            toast(data.error || t("medicineNotDetected"), "error");

            return;

        }

        loadingKey =
        "preparingReport";

        loadingText.textContent =
        t(loadingKey);

        localStorage.setItem(
            "medicineName",
            data.medicineName
        );

        if(auth.currentUser){

            await addDoc(

                collection(db,"history"),

                {

                    uid:
                    auth.currentUser.uid,

                    medicineName:
                    data.medicineName,

                    scannedAt:
                    serverTimestamp()

                }

            );

        }

        loadingKey =
        "openingResult";

        loadingText.textContent =
        t(loadingKey);

        setTimeout(()=>{

            window.location.href =
            "result.html";

        },700);

    }

    catch(error){

        console.error(error);

        loadingOverlay.style.display =
        "none";
        scanBtn.disabled = false;
        isScanning = false;
        scanBtn.textContent = t("scanAction");

        toast(t("scanFailed"), "error");

    }

});

// ==============================
// Re-render when the language changes
// ==============================

window.addEventListener(LANGUAGE_EVENT,()=>{

    renderStatus();

    if(isScanning){

        loadingText.textContent =
        t(loadingKey);

    }

});
