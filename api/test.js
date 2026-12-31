// `process` exists on Vercel but is not typed here (the project does not
// depend on @types/node), so read it through the real global object.
const env = /** @type {any} */ (globalThis).process?.env ?? {};

/**
 * Lightweight health check: reports whether the required environment
 * variables are configured. It never returns secrets or proxies an
 * upstream provider response.
 */
/** @param {any} req @param {any} res */
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  return res.status(200).json({
    ok: true,
    configured: {
      GROQ_API_KEY: Boolean(env.GROQ_API_KEY),
      GEMINI_API_KEY: Boolean(env.GEMINI_API_KEY),
      XAI_API_KEY: Boolean(env.XAI_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
}