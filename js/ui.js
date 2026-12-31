/**
 * Shared UI helpers: escaping, toast notifications and modal dialogs.
 * Used by the dashboard, profile and other pages so feedback looks and
 * behaves the same everywhere.
 */

// Entities are assembled from escapes so the source itself never contains
// raw entity sequences.
/** @type {Record<string, string>} */
const HTML_ESCAPES = {
  "&": "amp",
  "<": "lt",
  ">": "gt",
  '"': "quot",
  "'": "#39",
};

/**
 * Escapes a value before it is inserted into HTML.
 * @param {any} value
 */
export function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) => `${String.fromCharCode(38)}${HTML_ESCAPES[char]};`
  );
}

let toastTimer = 0;

/**
 * Shows a transient message at the bottom of the viewport.
 * @param {string} message
 * @param {"success"|"error"|"info"} [type]
 */
export function showToast(message, type = "info") {
  let toast = document.getElementById("appToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "appToast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.className = `toast show toast-${type}`;

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

/**
 * Opens a modal dialog with the given content.
 * The dialog closes via its close button, the backdrop or Escape.
 * @param {{title: string, bodyHtml: string, footerHtml?: string}} options
 */
export function openModal({ title, bodyHtml, footerHtml = "" }) {
  closeModal();

  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.id = "appModal";

  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="appModalTitle">
      <div class="modal-header">
        <h3 id="appModalTitle">${escapeHtml(title)}</h3>
        <button type="button" class="modal-close" aria-label="Close dialog">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
    </div>
  `;

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal();
  });

  backdrop.querySelector(".modal-close")?.addEventListener("click", closeModal);

  document.body.appendChild(backdrop);
  document.addEventListener("keydown", onModalEscape);

  /** @type {HTMLButtonElement|null} */ (
    backdrop.querySelector(".modal-close")
  )?.focus();

  return backdrop;
}

/** @param {KeyboardEvent} event */
function onModalEscape(event) {
  if (event.key === "Escape") closeModal();
}

/** Closes the active modal dialog, if any. */
export function closeModal() {
  document.getElementById("appModal")?.remove();
  document.removeEventListener("keydown", onModalEscape);
}

/**
 * Simple persisted key/value preferences stored in localStorage.
 * @param {string} key
 * @param {any} [fallback]
 */
export function getPreference(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** @param {string} key @param {unknown} value */
export function setPreference(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — preferences are non-critical */
  }
}