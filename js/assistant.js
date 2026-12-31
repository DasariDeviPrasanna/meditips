import { translatePage } from "./translator.js";
import { showToast, getPreference } from "./ui.js";
import {
    db,
    auth
} from "./firebase-config.js";

import {
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

translatePage();

// Elements

const chatBox = /** @type {HTMLDivElement|null} */ (
    document.getElementById("chatBox")
);
const questionInput = /** @type {HTMLInputElement|null} */ (
    document.getElementById("questionInput")
);
const sendBtn = /** @type {HTMLButtonElement|null} */ (
    document.getElementById("sendBtn")
);
const micBtn = /** @type {HTMLButtonElement|null} */ (
    document.getElementById("micBtn")
);
const newChatBtn = document.getElementById("newChatBtn");

/** @type {{role: string, text: string}[]} */
let conversationHistory = [];
let isSending = false;

const MAX_TURNS = 20;

const WELCOME_HTML = `
    <div class="ai-message">
        <div class="avatar" aria-hidden="true">🤖</div>
        <div class="bubble">
            <strong>Meditips AI</strong>
            <p>👋 Hello! I'm your AI health assistant. Ask me anything about medicines.</p>
        </div>
    </div>`;

// ---------------------------------------------------------------
// Message rendering (text is inserted as text, never as HTML)
// ---------------------------------------------------------------

/** @param {string} text */
function addUserMessage(text) {
    if (!chatBox) return;

    const wrapper = document.createElement("div");
    wrapper.className = "user-message";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = text;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "👤";

    wrapper.append(bubble, avatar);
    chatBox.appendChild(wrapper);
    scrollChat();
}

/**
 * @param {string} text
 * @returns {HTMLElement} the bubble so a listen button can be attached
 */
function addAIMessage(text) {
    if (!chatBox) return document.createElement("div");

    const wrapper = document.createElement("div");
    wrapper.className = "ai-message";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "🤖";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    const name = document.createElement("strong");
    name.textContent = "Meditips AI";

    const body = document.createElement("p");
    body.textContent = text;

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "speakBtn";
    speakBtn.textContent = "🔊 Listen";
    speakBtn.addEventListener("click", () => speakReply(text));

    bubble.append(name, body, speakBtn);
    wrapper.append(avatar, bubble);
    chatBox.appendChild(wrapper);
    scrollChat();

    return bubble;
}

/** @returns {HTMLElement} the pending “typing” bubble */
function addTypingBubble() {
    if (!chatBox) return document.createElement("div");

    const wrapper = document.createElement("div");
    wrapper.className = "ai-message";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "🤖";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.setAttribute("aria-label", "Meditips AI is typing");

    const dots = document.createElement("span");
    dots.className = "typing";
    dots.innerHTML = "<i></i><i></i><i></i>";

    bubble.appendChild(dots);
    wrapper.append(avatar, bubble);
    chatBox.appendChild(wrapper);
    scrollChat();

    return wrapper;
}

function scrollChat() {
    if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
}

// ---------------------------------------------------------------
// Sending
// ---------------------------------------------------------------

/** @param {boolean} value */
function setSending(value) {
    isSending = value;
    if (sendBtn) sendBtn.disabled = value;
    if (micBtn) micBtn.disabled = value;
}

function currentMedicine() {
    return localStorage.getItem("medicineName") || "General";
}

async function sendMessage() {
    if (isSending || !questionInput) return;

    const question = questionInput.value.trim();
    if (!question) return;

    questionInput.value = "";
    addUserMessage(question);
    const typing = addTypingBubble();
    setSending(true);

    try {
        const response = await fetch("/api/chatbot", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                userMessage: question,
                medicineName: currentMedicine(),
                conversationHistory: conversationHistory.slice(-MAX_TURNS),
                language: localStorage.getItem("language") || "en",
            }),
        });

        const data = await response.json().catch(() => ({}));
        typing.remove();

        const reply =
            (typeof data.reply === "string" && data.reply) ||
            "Sorry, I couldn't answer that. Please try again.";

        if (!response.ok && !data.reply) {
            showToast("The assistant is unavailable right now.", "error");
        }

        addAIMessage(reply);

        if (getPreference("aiAutoSpeak", false) === true) {
            speakReply(reply);
        }

        conversationHistory.push({ role: "user", text: question });
        conversationHistory.push({ role: "assistant", text: reply });

        if (conversationHistory.length > MAX_TURNS * 2) {
            conversationHistory = conversationHistory.slice(-MAX_TURNS * 2);
        }

        if (auth.currentUser) {
            try {
                await addDoc(collection(db, "chatHistory"), {
                    uid: auth.currentUser.uid,
                    medicineName: currentMedicine(),
                    userMessage: question,
                    aiReply: reply,
                    createdAt: serverTimestamp(),
                });
            } catch (error) {
                console.error("Could not save chat:", error);
            }
        }
    } catch (error) {
        typing.remove();
        addAIMessage("❌ Unable to connect. Please try again.");
        console.error(error);
    } finally {
        setSending(false);
        questionInput.focus();
        scrollChat();
    }
}

// ---------------------------------------------------------------
// Controls
// ---------------------------------------------------------------

sendBtn?.addEventListener("click", sendMessage);

questionInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") sendMessage();
});

document.querySelectorAll(".suggestion").forEach((button) => {
    button.addEventListener("click", () => {
        if (!questionInput) return;
        questionInput.value = button.textContent || "";
        sendMessage();
    });
});

newChatBtn?.addEventListener("click", () => {
    conversationHistory = [];
    if (chatBox) chatBox.innerHTML = WELCOME_HTML;
    if (questionInput) questionInput.value = "";
    showToast("Started a new chat", "success");
});

// Prefill the composer from a link such as assistant.html?q=...
const initialQuestion = new URLSearchParams(window.location.search).get("q");
if (initialQuestion && questionInput) {
    questionInput.value = initialQuestion.slice(0, 500);
    questionInput.focus();
}

// ---------------------------------------------------------------
// Voice input
// ---------------------------------------------------------------

const SpeechRecognition =
    /** @type {any} */ (window).SpeechRecognition ||
    /** @type {any} */ (window).webkitSpeechRecognition;

if (SpeechRecognition && micBtn && questionInput) {
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    micBtn.addEventListener("click", () => {
        try {
            recognition.start();
            micBtn.classList.add("listening");
        } catch {
            /* already listening */
        }
    });

    recognition.onresult = (/** @type {any} */ event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
            questionInput.value = transcript;
            sendMessage();
        }
    };

    recognition.onerror = () => {
        micBtn.classList.remove("listening");
    };

    recognition.onend = () => {
        micBtn.classList.remove("listening");
    };
} else if (micBtn) {
    micBtn.style.display = "none";
}

// ---------------------------------------------------------------
// Voice output
// ---------------------------------------------------------------

/** @param {string} text */
function speakReply(text) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-IN";
    speech.rate = 1;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);
}