/** @type {(k: string) => string|undefined} */
const env = (k) => /** @type {Record<string,string|undefined>} */ (globalThis.process ? globalThis.process.env : {})[k];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed", medicineName: "" });
  }
  try {
    const { image, mimeType } = req.body || {};

    if (typeof image !== "string" || !image) {
      return res.status(400).json({ error: "No image provided", medicineName: "" });
    }
    if (typeof mimeType !== "string" || mimeType.length > 100) {
      return res.status(400).json({ error: "Invalid image type", medicineName: "" });
    }
    if (image.length > 12_000_000) {
      return res.status(413).json({ error: "Image too large", medicineName: "" });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env("GEMINI_API_KEY")}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inline_data: {
                  mime_type: mimeType,
                  data: image
                }
              },
              {
                text: "This is a medicine strip or packaging image. Read the medicine name printed on it carefully. Reply with ONLY the medicine name — nothing else, no explanation. Example: Dolo 650"
              }
            ]
          }],
          generationConfig: {
            maxOutputTokens: 500,
  temperature: 0.1,
  thinkingConfig: {
    thinkingBudget: 0
  }
          }
        })
      }
    );

    const data = await response.json();
    console.log("Gemini Scan Response:", JSON.stringify(data));

    if (data.error) {
      return res.status(200).json({ medicineName: "", error: data.error.message });
    }

    const medicineName = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    if (!medicineName) {
      return res.status(200).json({ medicineName: "", error: "No medicine name detected" });
    }

    return res.status(200).json({ medicineName });

  } catch (error) {
    console.error("Scan error:", error);
    return res.status(500).json({ error: "Scan failed", medicineName: "" });
  }
}
