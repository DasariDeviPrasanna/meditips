// `process` exists on Vercel but is not typed here (the project does not
// depend on @types/node), so read it through the real global object.
const env = /** @type {any} */ (globalThis).process?.env ?? {};

const ALLOWED_ROLES = new Set(["user", "assistant"]);
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_TURNS = 20;

const FALLBACK_REPLY = "Sorry, try again.";

/** @param {unknown} value @param {number} maxLength */
function asText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/** @param {any} req @param {any} res */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { userMessage, medicineName, conversationHistory, language } =
      req.body ?? {};

    const message = asText(userMessage, MAX_MESSAGE_LENGTH);
    const medicine = asText(medicineName, 200);

    if (!message || !medicine) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) {
      console.error("GROQ_API_KEY is not configured");
      return res.status(503).json({
        error: "Assistant is not configured",
        reply: "The assistant is temporarily unavailable.",
      });
    }

    const locale =
      ["en", "te", "hi"].includes(String(language)) ? String(language) : "en";
    const languageName = { en: "English", te: "Telugu", hi: "Hindi" }[locale];

    const messages = [
      {
        role: "system",
        content: `You are Meditips AI, an educational medicine information assistant.

Never reveal your reasoning, thinking process, chain of thought, or internal analysis.

Respond ONLY with the final answer.

Keep answers short (3-5 lines).

Use bullet points where helpful.

Answer in ${languageName}.

Medicine context: ${medicine}

This is general health education, not a diagnosis or a substitute for a doctor or pharmacist. Never suggest changing, starting or stopping a prescribed medicine — advise the user to consult their doctor or pharmacist for that.`,
      },
    ];

    if (Array.isArray(conversationHistory)) {
      for (const turn of conversationHistory.slice(-MAX_HISTORY_TURNS)) {
        const role = turn && typeof turn.role === "string" ? turn.role : "";
        const text = turn ? asText(turn.text, MAX_MESSAGE_LENGTH) : "";

        if (ALLOWED_ROLES.has(role) && text) {
          messages.push({ role, content: text });
        }
      }
    }

    messages.push({ role: "user", content: message });

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          messages,
          max_tokens: 512,
          temperature: 0.7,
        }),
      }
    );

    if (!response.ok) {
      console.error(`Groq chat request failed with status ${response.status}`);
      return res.status(200).json({ reply: FALLBACK_REPLY });
    }

    const data = await response.json();

    if (data.error) {
      console.error("Groq chat error:", data.error.message);
      return res.status(200).json({ reply: FALLBACK_REPLY });
    }

    const reply =
      data?.choices?.[0]?.message?.content?.trim() || FALLBACK_REPLY;
    return res.status(200).json({ reply });
  } catch (error) {
    console.error("Chatbot error:", error);
    return res.status(200).json({ reply: FALLBACK_REPLY });
  }
}