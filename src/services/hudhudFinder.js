/**
 * hudhudFinder.js
 * ──────────────────────────────────────────────────────────────────
 * "Hudhud: Find a cheaper 90+ Match"
 * Uses Gemini 2.0 Flash with Google Search grounding to discover
 * affordable dupe products that score 90+ for the user's skin profile.
 */
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * @param {string} productName  - Original product the user wants a dupe for
 * @param {string[]} avoidList  - Ingredients this user must avoid
 * @param {object} skinProfile  - User's skin profile for context
 * @returns {Promise<{ dupes: Array }>}
 */
export async function findHudHudDupes(productName, avoidList, skinProfile) {
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    tools: [{ googleSearch: {} }],
  });

  const avoidStr = avoidList?.length
    ? avoidList.slice(0, 12).join(", ")
    : "none listed";

  const skinContext = skinProfile
    ? `Skin Score: ${skinProfile.overallScore}/100. Key vulnerabilities: ${
        skinProfile.vulnerabilities
          ?.slice(0, 3)
          .map((v) => v.label)
          .join(", ") || "none"
      }.`
    : "";

  const prompt = `You are a skincare product expert. A user wants a more affordable "dupe" for "${productName}".

User skin context: ${skinContext}
Ingredients to STRICTLY AVOID (must not appear in the dupe): ${avoidStr}

Search for 1-3 real, currently available skincare products that:
1. Serve the same purpose/function as "${productName}"
2. Cost significantly less (budget-friendly or mid-range price)
3. DO NOT contain any of the listed avoid ingredients
4. Would score 90+ compatibility for this user's skin type
5. Are from reputable brands available on major retailers (Amazon, Sephora, ULTA, Walmart, etc.)

Return ONLY valid JSON in this exact format (no markdown):
{
  "dupes": [
    {
      "name": "Product Name",
      "brand": "Brand Name",
      "estimatedScore": 94,
      "averagePrice": "$18",
      "whyItsADupe": "One sentence explaining why this is a great dupe",
      "keyIngredients": ["niacinamide", "hyaluronic acid"],
      "searchUrl": "https://www.google.com/search?q=brand+product+name+buy"
    }
  ]
}`;

  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const text = result.response.text().trim();

      // Strip potential markdown fences
      const clean = text
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(clean);

      if (Array.isArray(parsed.dupes)) {
        return parsed;
      }
      return { dupes: [] };
    } catch (err) {
      lastErr = err;
      if (err.message?.includes("429")) {
        await new Promise((r) => setTimeout(r, (attempt + 1) * 2000));
      } else {
        break;
      }
    }
  }

  console.error("[HUDHUD] Failed to find dupes:", lastErr?.message);
  return { dupes: [] };
}
