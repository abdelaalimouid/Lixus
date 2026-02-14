import { getSkinAnalysis } from './perfectService.js';
import { auditProduct, geminiSkinAnalysis } from './geminiService.js';
import { buildSkinProfile } from './skinProfiler.js';
import { crossVerify } from './crossVerifier.js';
import { SkinAnalysisError } from './perfectService.js';

/**
 * Tries Perfect Corp first, falls back to Gemini Vision if retryable error.
 */
async function getSkinWithFallback(imagePath) {
  try {
    return await getSkinAnalysis(imagePath);
  } catch (err) {
    if (err instanceof SkinAnalysisError && err.retryable) {
      console.log(`[LIXUS] Perfect Corp failed (${err.code}). Falling back to Gemini Vision...`);
      return await geminiSkinAnalysis(imagePath);
    }
    throw err;
  }
}

function formatReport(skinProfile, productAudit, verdict, elapsed) {
  return {
    meta: { elapsed: `${elapsed}s`, timestamp: new Date().toISOString() },
    product: {
      name: productAudit.productName,
      ingredients: productAudit.ingredients,
      fraudRisk: productAudit.fraudRisk,
      fraudReasoning: productAudit.fraudReasoning
    },
    skin: {
      overallScore: skinProfile.overallScore,
      skinAge: skinProfile.skinAge,
      vulnerabilities: skinProfile.vulnerabilities.map(v => ({
        concern: v.label,
        score: v.uiScore,
        severity: v.severity
      })),
      summary: skinProfile.summary
    },
    verdict: {
      clearance: verdict.verdict,
      compatibilityScore: verdict.compatibilityScore,
      conflicts: verdict.conflicts,
      safeIngredients: verdict.safeIngredients,
      recommendation: verdict.recommendation
    }
  };
}

/**
 * Full pipeline: selfie + product URL -> verdict.
 */
export async function runLixusVault(imagePath, productUrl) {
  const t0 = Date.now();

  console.log('[LIXUS] Phase 1: Parallel Scrutiny — querying both APIs...');
  const [skinRaw, productAudit] = await Promise.all([
    getSkinWithFallback(imagePath),
    auditProduct(productUrl)
  ]);

  console.log('[LIXUS] Phase 2: Building Biological Safe State...');
  const skinProfile = buildSkinProfile(skinRaw);
  console.log(`[LIXUS]   Overall: ${skinProfile.overallScore}/100 | Age: ${skinProfile.skinAge} | Vulnerabilities: ${skinProfile.vulnerabilities.length}`);

  console.log('[LIXUS] Phase 3: Cross-Verification — analyzing biological conflicts...');
  const verdict = await crossVerify(skinProfile, productAudit);

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  return { report: formatReport(skinProfile, productAudit, verdict, elapsed), skinProfile };
}

/**
 * Fast path: reuse cached skin profile, only audit the product.
 */
export async function runProductOnly(skinProfile, productUrl) {
  const t0 = Date.now();
  console.log('[LIXUS] Fast path — using cached skin profile...');
  const productAudit = await auditProduct(productUrl);
  console.log('[LIXUS] Cross-Verification — analyzing biological conflicts...');
  const verdict = await crossVerify(skinProfile, productAudit);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  return formatReport(skinProfile, productAudit, verdict, elapsed);
}

/**
 * Skin-only scan: just the Perfect Corp analysis, no product.
 * Used for onboarding and tracker re-scans.
 */
export async function runSkinOnly(imagePath) {
  console.log('[LIXUS] Skin-only scan...');
  const skinRaw = await getSkinWithFallback(imagePath);
  return buildSkinProfile(skinRaw);
}
