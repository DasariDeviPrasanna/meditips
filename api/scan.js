// `process` exists on Vercel but is not typed here (the project does not
// depend on @types/node), so read it through the real global object.
const env = /** @type {any} */ (globalThis).process?.env ?? {};

const MAX_IMAGE_CHARS = 12_000_000; // ~9 MB of base64

const EMPTY_RESULT = { medicineName: "", error: "Scan failed" };

/** @param {any} req @param {any} res */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { image, mimeType } = req.body ?? {};

    if (typeof image !== "string" || !image) {
      return res.status(400).json({ error: "No image provided", medicineName: "" });
    }

    if (image.length > MAX_IMAGE_CHARS) {
      return res.status(413).json({
        error: "Image is too large",
        medicineName: "",
      });
    }

    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not configured");
      return res.status(503).json({
        error: "Scanning is not configured",
        medicineName: "",
      });
    }

    const mime =
      typeof mimeType === "string" && /^image\/[\w.+-]+$/.test(mimeType)
        ? mimeType
        : "image/jpeg";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { inline_data: { mime_type: mime, data: image } },
                {
                  text: "This is a medicine strip or packaging image. Read the medicine name printed on it carefully. Reply with ONLY the medicine name — nothing else, no explanation. Example: Dolo 650",
                },
              ],
            },
          ],
          generationConfig: {
            maxOutputTokens: 500,
            temperature: 0.1,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );

    if (!response.ok) {
      console.error(`Gemini scan request failed with status ${response.status}`);
      return res.status(502).json({ ...EMPTY_RESULT, error: "Scan service error" });
    }

    const data = await response.json();

    if (data.error) {
      console.error("Gemini scan error:", data.error.message);
      return res.status(502).json({
        medicineName: "",
        error: data.error.message || "Scan failed",
      });
    }

    const medicineName =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    if (!medicineName) {
      return res.status(200).json({
        medicineName: "",
        error: "No medicine name detected",
      });
    }

    return res.status(200).json({ medicineName });
  } catch (error) {
    console.error("Scan error:", error);
    return res.status(500).json(EMPTY_RESULT);
  }
}