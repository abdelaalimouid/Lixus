import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function findSafeAlternatives(productName, conflicts, avoidList) {
  const conflictIngredients = (conflicts || []).map(c => c.ingredient).filter(Boolean);
  const avoid = [...new Set([...(avoidList || []), ...conflictIngredients])];

  const model = genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    tools: [{ googleSearch: {} }],
  });

  const prompt = `You are the Lixus Affiliate Oracle — a skincare product recommendation engine.

## CONTEXT
The user scanned "${productName}" and it was flagged as incompatible with their skin.

Ingredients to AVOID (these are harmful for this specific user):
${avoid.map(a => `- ${a}`).join('\n')}

Biological conflicts found:
${(conflicts || []).map(c => `- ${c.ingredient}: ${c.mechanism} (${c.severity} severity)`).join('\n')}

## YOUR TASK
Search for 1-3 real skincare products that:
1. Serve the same purpose as "${productName}" (same product category)
2. Do NOT contain any of the avoided ingredients listed above
3. Are available for purchase online in 2026
4. Have good reviews and are from reputable brands

For each product, provide:
- The exact product name and brand
- Why it's safe for this user's specific skin concerns
- An estimated compatibility score (0-100) based on ingredient safety
- A URL where the product can be purchased or viewed

Return ONLY valid JSON (no markdown, no explanation) matching this schema:
{
  "alternatives": [
    {
      "name": "string (full product name)",
      "brand": "string",
      "whySafe": "string (2-3 sentences explaining why this is safe for the user)",
      "estimatedScore": number,
      "searchUrl": "string (URL to product page or search result)",
      "keyIngredients": ["string (3-5 beneficial ingredients)"]
    }
  ]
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
        console.log(`[ORACLE] Rate limited. Retrying in ${wait / 1000}s (attempt ${attempt}/${maxRetries})...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
}
