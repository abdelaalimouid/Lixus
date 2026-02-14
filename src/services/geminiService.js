import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function auditProduct(productUrl) {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `You are the Lixus Sentry, an AI fraud investigator for e-commerce.

Analyze this product URL: ${productUrl}

Perform TWO tasks:
1. INGREDIENT EXTRACTION: Extract every ingredient (INCI names) from the product page or its linked data. If the URL is inaccessible, state that clearly.
2. FRAUD AUDIT: Evaluate the listing for "Ghost Shop" indicators — fake reviews, pricing anomalies, newly registered domains, stock-photo usage, missing return policies, suspicious seller history.

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "productName": "string",
  "ingredients": ["string"],
  "fraudRisk": "Low | Medium | High",
  "fraudReasoning": "string",
  "dataSource": "scraped | inferred | inaccessible"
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
        console.log(`[SENTRY] Rate limited. Retrying in ${wait / 1000}s (attempt ${attempt}/${maxRetries})...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Gemini Vision skin analysis fallback — used when Perfect Corp rejects the image.
 * Analyzes the photo using Gemini's vision model and returns data in the same
 * shape as Perfect Corp so buildSkinProfile() can consume it.
 */
export async function geminiSkinAnalysis(imagePath) {
  console.log('[GEMINI-SKIN] Running vision-based skin analysis fallback...');
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const imageBuffer = fs.readFileSync(imagePath);
  const ext = path.extname(imagePath).slice(1).toLowerCase();
  const mimeType = `image/${ext === 'jpg' ? 'jpeg' : ext || 'jpeg'}`;
  const base64Image = imageBuffer.toString('base64');

  const prompt = `You are a professional dermatological AI skin analyzer. Analyze this face/selfie photo carefully.

Evaluate each of the following skin concerns and provide a ui_score from 0-100 where:
- 90-100 = healthy (no issues)
- 75-89 = mild concern
- 60-74 = moderate concern  
- 0-59 = severe concern

Also estimate:
- overall skin health score (0-100)
- apparent skin age (number)

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "results": {
    "output": [
      {"type": "all", "score": <overall_score>},
      {"type": "skin_age", "score": <estimated_skin_age>},
      {"type": "pore", "ui_score": <score>, "raw_score": <score>},
      {"type": "moisture", "ui_score": <score>, "raw_score": <score>},
      {"type": "redness", "ui_score": <score>, "raw_score": <score>},
      {"type": "oiliness", "ui_score": <score>, "raw_score": <score>},
      {"type": "texture", "ui_score": <score>, "raw_score": <score>},
      {"type": "acne", "ui_score": <score>, "raw_score": <score>},
      {"type": "firmness", "ui_score": <score>, "raw_score": <score>},
      {"type": "wrinkle", "ui_score": <score>, "raw_score": <score>},
      {"type": "dark_circle_v2", "ui_score": <score>, "raw_score": <score>},
      {"type": "radiance", "ui_score": <score>, "raw_score": <score>}
    ]
  }
}

Be realistic and accurate. Analyze visible skin texture, pores, redness, oiliness, acne, wrinkles, dark circles, and overall radiance from the photo. If a concern is not visible, give it a high score (healthy).`;

  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await model.generateContent([
        { text: prompt },
        { inlineData: { mimeType, data: base64Image } }
      ]);
      const response = await result.response;
      const raw = response.text().replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(raw);

      // Validate structure
      if (!parsed?.results?.output || !Array.isArray(parsed.results.output)) {
        throw new Error('Invalid response structure from Gemini skin analysis');
      }

      console.log('[GEMINI-SKIN] Vision analysis complete.');
      return parsed;
    } catch (err) {
      const isRateLimit = err.message?.includes('429') || err.message?.includes('Resource exhausted');
      if (isRateLimit && attempt < maxRetries) {
        const wait = attempt * 5000;
        console.log(`[GEMINI-SKIN] Rate limited. Retrying in ${wait / 1000}s (attempt ${attempt}/${maxRetries})...`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      if (attempt < maxRetries) {
        console.warn(`[GEMINI-SKIN] Attempt ${attempt} failed: ${err.message}. Retrying...`);
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }
      throw err;
    }
  }
}
