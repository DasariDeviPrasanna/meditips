/** @type {(k: string) => string|undefined} */
const env = (k) => /** @type {Record<string,string|undefined>} */ (globalThis.process ? globalThis.process.env : {})[k];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Health check: report whether external keys are configured without exposing them.
  const configured = {
    groq: Boolean(env("GROQ_API_KEY")),
    gemini: Boolean(env("GEMINI_API_KEY")),
    xai: Boolean(env("XAI_API_KEY")),
  };

  if (!configured.groq && !configured.gemini && !configured.xai) {
    return res.status(200).json({
      status: "ok",
      message: "MediTips API is running. No AI provider keys are configured.",
      configured,
    });
  }

  return res.status(200).json({ status: "ok", configured });
}