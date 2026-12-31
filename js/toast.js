// Lightweight accessible toast notifications shared across MediTips pages.
// Usage: import { toast } from "./toast.js"; toast("Message"); toast("Saved", "success");

let container = null;

function ensureContainer() {
  if (container && document.body.contains(container)) return container;
  container = document.createElement("div");
  container.setAttribute("aria-live", "polite");
  container.className = "toast-container";
  document.body.appendChild(container);
  return container;
}

/**
 * Show a toast notification.
 * @param {string} message
 * @param {"info"|"success"|"error"} [type]
 * @param {number} [durationMs]
 */
export function toast(message, type = "info", durationMs = 3200) {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const host = ensureContainer();
  const el = document.createElement("div");
  el.className = `toast toast--${type}`;
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.textContent = message;

  host.appendChild(el);

  // Slide in
  requestAnimationFrame(() => el.classList.add("toast--visible"));

  const remove = () => {
    el.classList.remove("toast--visible");
    setTimeout(() => el.remove(), 250);
  };

  el.addEventListener("click", remove);
  setTimeout(remove, durationMs);
}

export default toast;