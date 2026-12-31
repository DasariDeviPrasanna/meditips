# Meditips 💊

**Know your medicines, instantly.** Meditips is a healthcare web app that scans
medicine strips with AI and explains uses, side effects, diet guidance and
warnings in English, Telugu or Hindi.

> ⚠️ **Educational information only.** Meditips does not diagnose, prescribe or
> replace a doctor or pharmacist, and it never recommends changing a medicine or
> dosage. Always consult a qualified healthcare professional.

## Features

- 📷 **Medicine scanner** – photo of a strip → medicine name (Gemini API)
- 📖 **Medicine information** – uses, side effects, diet, dosage notes, warnings (Groq API)
- 🤖 **AI assistant** – conversational follow-up questions, voice input/output, optional spoken replies
- ❤️ **Favorites** – save, view and remove medicines
- 📜 **History + analytics** – filters (today/week), in-page search, totals
- 📊 **Dashboard** – greeting, quick access, activity stats, live search over your
  own scans and favorites, notifications, health tip of the day
- 🌐 **i18n** – English / Telugu / Hindi UI strings and assistant replies
- 🌙 **Dark mode** – applied without a flash of light theme
- 🔐 **Auth** – email/password and Google sign-in, profile editing, password reset

## Architecture

| Path        | Purpose                                                        |
| ----------- | -------------------------------------------------------------- |
| `index.html`| Marketing / entry page                                          |
| `pages/`    | Application screens (dashboard, scan, result, assistant, …)      |
| `js/`       | ES modules — one module per feature + shared `ui.js`, `translator.js` |
| `css/`      | `common.css` design system + one stylesheet per page             |
| `api/`      | Vercel serverless functions (`/api/chatbot`, `/api/scan`, `/api/medicineinfo`, `/api/test`) |
| `scripts/`  | `check.mjs` — project checks (run with `npm test`)               |

## Configuration

Client keys live in `js/firebase-config.js` (Firebase web config — public by
design, protected by Firestore security rules).

Server-side environment variables (never exposed to the browser):

| Variable        | Used by                     |
| --------------- | --------------------------- |
| `GROQ_API_KEY`  | `/api/chatbot`, `/api/medicineinfo` |
| `GEMINI_API_KEY`| `/api/scan`                 |

Profile photo upload uses an unsigned Cloudinary preset
(`meditips_profile`); if it is not configured the profile still saves and the
user is told the photo was kept.

## Checks

```bash
npm test          # runs three offline suites:
                  #  1. scripts/check.mjs        – link/asset integrity, unique ids,
                  #      HTML structure, JS syntax, getElementById targets,
                  #      API handlers, CSS braces
                  #  2. scripts/frontend-smoke.mjs – i18n, HTML escaping, preferences
                  #  3. scripts/api-smoke.mjs     – serverless handler behaviour
                  #      (no network, no secrets required)
```

Editor type checking (JavaScript with JSDoc types):

```bash
npx -p typescript tsc -p jsconfig.json
```