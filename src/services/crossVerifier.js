import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Cross-references a user's skin vulnerability profile against
 * a product's ingredient list to identify Biological Conflicts.
 */
export async function crossVerify(skinProfile, productAudit) {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `You are the Lixus Cross-Verification Engine — a dermatological AI that detects "Biological Conflicts" between a user's skin state and a product's chemical composition.

## USER SKIN PROFILE (from Perfect Corp AI Skin Analysis)
Overall Skin Health Score: ${skinProfile.overallScore}/100
Estimated Skin Age: ${skinProfile.skinAge}
Vulnerabilities: ${JSON.stringify(skinProfile.vulnerabilities, null, 2)}
Strengths: ${JSON.stringify(skinProfile.strengths.map(s => ({ type: s.type, label: s.label, score: s.uiScore })), null, 2)}

## PRODUCT DATA
Product: ${productAudit.productName}
Fraud Risk: ${productAudit.fraudRisk}
Ingredients (INCI): ${JSON.stringify(productAudit.ingredients)}

## YOUR TASK
1. For EACH user vulnerability, check if ANY ingredient in this product could aggravate it. Be specific — name the exact ingredient and explain the mechanism.
2. Assign each conflict a severity: "Low", "Medium", or "High".
3. Calculate an overall product compatibility verdict: "SAFE", "CAUTION", or "DANGER".
   - SAFE: No Medium/High conflicts found. Product is compatible with user's skin.
   - CAUTION: 1-2 Medium conflicts OR many Low conflicts. User should patch-test.
   - DANGER: Any High conflict OR 3+ Medium conflicts. Product is biologically incompatible.
4. If the fraud risk from the Sentry is "High", automatically escalate to DANGER regardless of ingredient analysis.

Return ONLY valid JSON (no markdown, no explanation) matching this schema:
{
  "verdict": "SAFE | CAUTION | DANGER",
  "compatibilityScore": <number 0-100>,
  "conflicts": [
    {
      "skinConcern": "string (the vulnerability type)",
      "skinScore": <number>,
      "ingredient": "string (exact INCI name)",
      "severity": "Low | Medium | High",
      "mechanism": "string (1-2 sentence explanation)"
    }
  ],
  "safeIngredients": ["string (ingredients that are beneficial for this skin profile)"],
  "recommendation": "string (2-3 sentence personalized advice)"
}`;

  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const raw = response.text().replace(/```json|```/g, '').trim();
      return JSON.parse(raw);
    } catch (err) {
      const isRateLimit = err.message?.includes('429') || err.message?.includes('Resource exhausted');
      if (isRateLimit && attempt < maxRetries) {
        const wait = attempt * 5000;
        console.log(`[VERIFIER] Rate limited. Retrying in ${wait / 1000}s (attempt ${attempt}/${maxRetries})...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
}
