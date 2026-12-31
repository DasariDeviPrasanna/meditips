/** @type {(k: string) => string|undefined} */
const env = (k) => /** @type {Record<string,string|undefined>} */ (globalThis.process ? globalThis.process.env : {})[k];

// Localised fallback copy used when the AI provider is unavailable.
function fallbackInfo(language) {
  const copy = {
    en: {
      uses: "Medicine information unavailable.",
      teluguExplanation: "Information about this medicine is currently unavailable.",
      sideEffects: "Not Available",
      diet: "Not Available",
      dosage: "Consult your doctor.",
      warnings: "Always follow your doctor's advice."
    },
    te: {
      uses: "మందు సమాచారం అందుబాటులో లేదు.",
      teluguExplanation: "ఈ మందు గురించి సమాచారం ప్రస్తుతం అందుబాటులో లేదు.",
      sideEffects: "అందుబాటులో లేదు",
      diet: "అందుబాటులో లేదు",
      dosage: "మీ వైద్యుడిని సంప్రదించండి.",
      warnings: "ఎల్లప్పుడూ మీ వైద్యుడి సలహాను పాటించండి."
    },
    hi: {
      uses: "दवा की जानकारी उपलब्ध नहीं है।",
      teluguExplanation: "इस दवा के बारे में जानकारी अभी उपलब्ध नहीं है।",
      sideEffects: "उपलब्ध नहीं है",
      diet: "उपलब्ध नहीं है",
      dosage: "अपने डॉक्टर से परामर्श लें।",
      warnings: "हमेशा अपने डॉक्टर की सलाह मानें।"
    }
  };

  return copy[language] || copy.en;
}

export default async function handler(req, res) {

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { medicineName, language } = req.body || {};

  try {

    if (typeof medicineName !== "string" || !medicineName.trim()) {
      return res.status(400).json({ error: "medicineName is required" });
    }
    if (medicineName.length > 120) {
      return res.status(400).json({ error: "medicineName too long" });
    }

    // Reply in the language the user selected in the app.
    const languageNames = { en: "English", te: "Telugu", hi: "Hindi" };
    const replyLanguage =
      typeof language === "string" && languageNames[language]
        ? languageNames[language]
        : "English";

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
          messages: [
            {
              role: "system",
              content:
                "You are a professional medical assistant. Always reply ONLY with valid JSON. No markdown, no explanations, no backticks."
            },
            {
              role: "user",
              content: `

Medicine Name: ${medicineName}

Provide accurate medicine information.

Write EVERY value below in ${replyLanguage}. Keep the JSON keys exactly as shown.

Reply ONLY in this JSON format:

{
  "uses":"2-3 lines",
  "teluguExplanation":"2-3 lines of explanation",
  "sideEffects":"Common side effects",
  "diet":"Diet recommendations while taking this medicine",
  "dosage":"General adult dosage. Mention consult doctor if necessary.",
  "warnings":"Important precautions and warnings"
}

Return ONLY JSON.

`
            }
          ],
          max_tokens: 700,
          temperature: 0.3
        })
      }
    );

    const data = await response.json();

    if (data.error) {

      console.error(data.error);

      return res.status(200).json(fallbackInfo(language));

    }

    const text =
      data?.choices?.[0]?.message?.content?.trim() || "{}";

    const cleaned =
      text
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

    try {

      const parsed =
        JSON.parse(cleaned);

      return res.status(200).json(parsed);

    }

    catch {

      console.error("Invalid JSON from AI:", cleaned);

      return res.status(200).json(fallbackInfo(language));

    }

  }

  catch (error) {

    console.error(error);

    return res.status(200).json(fallbackInfo(language));

  }

}


