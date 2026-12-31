/** @type {(k: string) => string|undefined} */
const env = (k) => /** @type {Record<string,string|undefined>} */ (globalThis.process ? globalThis.process.env : {})[k];

const LANGUAGE_NAMES = { en: "English", te: "Telugu", hi: "Hindi" };

// Localised fallback replies when the AI provider fails.
const FALLBACK_REPLIES = {
  en: {
    retry: "Sorry, try again.",
    failed: "Something went wrong. Please try again."
  },
  te: {
    retry: "క్షమించండి, మళ్లీ ప్రయత్నించండి.",
    failed: "ఏదో తప్పు జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి."
  },
  hi: {
    retry: "क्षमा करें, पुनः प्रयास करें।",
    failed: "कुछ गलत हो गया। कृपया पुनः प्रयास करें।"
  }
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { userMessage, medicineName, conversationHistory, language } = req.body || {};

  // Reply in the language selected in the app.
  const replyLanguage =
    typeof language === "string" && LANGUAGE_NAMES[language]
      ? LANGUAGE_NAMES[language]
      : "English";

  const fallback =
    typeof language === "string" && FALLBACK_REPLIES[language]
      ? FALLBACK_REPLIES[language]
      : FALLBACK_REPLIES.en;

  try {
    if (typeof userMessage !== "string" || typeof medicineName !== "string" || !userMessage.trim() || !medicineName.trim()) {
      return res.status(400).json({ error: "Missing fields" });
    }
    if (userMessage.length > 2000) {
      return res.status(400).json({ error: "Message too long" });
    }

    if (!userMessage || !medicineName) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const messages = [];

    messages.push({
      role: "system",
      content: `You are Meditips AI.

Never reveal your reasoning, thinking process, chain of thought, or internal analysis.

Respond ONLY with the final answer.

Keep answers short (3-5 lines).

Use bullet points where helpful.

Answer in ${replyLanguage}.`
    });

    if (conversationHistory && Array.isArray(conversationHistory)) {
      for (const turn of conversationHistory) {
        messages.push({ role: turn.role, content: turn.text });
      }
    }

    messages.push({ role: "user", content: userMessage });

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env("GROQ_API_KEY")}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          messages,
          max_tokens: 512,
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    if (data.error) {
      return res.status(200).json({ reply: fallback.retry });
    }

    const reply = data?.choices?.[0]?.message?.content?.trim() || fallback.retry;
    return res.status(200).json({ reply });

  } catch (error) {
    return res.status(200).json({ reply: fallback.failed });
  }
}
