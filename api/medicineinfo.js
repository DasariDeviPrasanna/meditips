// `process` exists on Vercel but is not typed here (the project does not
// depend on @types/node), so read it through the real global object.
const env = /** @type {any} */ (globalThis).process?.env ?? {};

const FALLBACK_INFO = {
  uses: "Medicine information unavailable.",
  teluguExplanation: "ఈ మందు గురించి సమాచారం ప్రస్తుతం అందుబాటులో లేదు.",
  sideEffects: "Not Available",
  diet: "Not Available",
  dosage: "Consult your doctor.",
  warnings: "Always follow your doctor's advice.",
};

const DISCLAIMER =
  "Educational information only — not a diagnosis or prescription. Ask your doctor or pharmacist about your specific medicine.";

/** @param {any} req @param {any} res */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { medicineName, language } = req.body ?? {};

    const name =
      typeof medicineName === "string" ? medicineName.trim().slice(0, 120) : "";

    if (!name) {
      return res.status(400).json({ error: "Missing medicine name" });
    }

    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) {
      console.error("GROQ_API_KEY is not configured");
      return res.status(503).json({
        ...FALLBACK_INFO,
        error: "Information service is not configured",
      });
    }

    const locale =
      ["en", "te", "hi"].includes(String(language)) ? String(language) : "en";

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
          messages: [
            {
              role: "system",
              content:
                "You are a professional medical information assistant. Always reply ONLY with valid JSON. No markdown, no explanations, no backticks. This is educational information, never a personalized prescription.",
            },
            {
              role: "user",
              content: `Medicine Name: ${name}
Preferred reply language code: ${locale}

Provide accurate general medicine information.

Reply ONLY in this JSON format:
{
  "uses":"2-3 lines",
  "teluguExplanation":"2-3 lines in Telugu",
  "sideEffects":"Common side effects",
  "diet":"Diet recommendations while taking this medicine",
  "dosage":"General adult dosage information. Mention that a doctor or pharmacist must confirm it.",
  "warnings":"Important precautions and warnings"
}

Return ONLY JSON.`,
            },
          ],
          max_tokens: 700,
          temperature: 0.3,
        }),
      }
    );

    if (!response.ok) {
      console.error(`Groq medicine request failed with status ${response.status}`);
      return res.status(200).json(FALLBACK_INFO);
    }

    const data = await response.json();

    if (data.error) {
      console.error("Groq medicine error:", data.error.message);
      return res.status(200).json(FALLBACK_INFO);
    }

    const text = data?.choices?.[0]?.message?.content?.trim() || "{}";
    const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();

    try {
      const parsed = JSON.parse(cleaned);
      return res.status(200).json({ ...parsed, disclaimer: DISCLAIMER });
    } catch {
      console.error("Invalid JSON from AI");
      return res.status(200).json(FALLBACK_INFO);
    }
  } catch (error) {
    console.error("Medicine info error:", error);
    return res.status(200).json(FALLBACK_INFO);
  }
}