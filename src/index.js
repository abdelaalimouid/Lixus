import express from "express";
import multer from "multer";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { OAuth2Client } from "google-auth-library";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  runLixusVault,
  runProductOnly,
  runSkinOnly,
} from "./services/lixusEngine.js";
import { crossVerify } from "./services/crossVerifier.js";
import {
  saveProfile,
  getProfile,
  hasProfile,
} from "./services/profileStore.js";
import { SkinAnalysisError } from "./services/perfectService.js";
import { recordScan, getHistory } from "./services/trackerStore.js";
import { findSafeAlternatives } from "./services/alternativeFinder.js";
import { findHudHudDupes } from "./services/hudhudFinder.js";
import db from "./services/db.js";
import { signToken, authMiddleware } from "./middleware/auth.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const googleClient = new OAuth2Client();

const upload = multer({
  dest: path.join(__dirname, "..", "uploads"),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/webp"].includes(
      file.mimetype,
    );
    cb(ok ? null : new Error("Only JPEG/PNG/WebP images are accepted."), ok);
  },
});

app.use(cors());
app.use(express.json());

function sendError(res, status, code, message, detail) {
  return res
    .status(status)
    .json({ error: true, code, message, detail: detail || null });
}

// ── Auth ────────────────────────────────────────────
const findOrCreateUser = db.prepare(`
  INSERT INTO users (google_id, email, name, avatar_url)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(google_id) DO UPDATE SET
    name = excluded.name,
    avatar_url = excluded.avatar_url
  RETURNING id, google_id, email, name, avatar_url
`);

// ── Android PKCE code exchange ───────────────────────
app.post("/api/auth/google/android", async (req, res) => {
  const { code, codeVerifier, redirectUri } = req.body;
  if (!code || !codeVerifier || !redirectUri) {
    return sendError(
      res,
      400,
      "MISSING_PARAMS",
      "code, codeVerifier and redirectUri are required.",
    );
  }

  try {
    // Exchange auth code for tokens (PKCE — no client secret needed for native Android clients)
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        code_verifier: codeVerifier,
        client_id: process.env.GOOGLE_ANDROID_CLIENT_ID,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    const tokens = await tokenRes.json();
    if (tokens.error) {
      console.error("[AUTH] Token exchange error:", tokens);
      return sendError(
        res,
        401,
        "AUTH_FAILED",
        tokens.error_description || tokens.error,
      );
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_ANDROID_CLIENT_ID,
    });
    const { sub: googleId, email, name, picture } = ticket.getPayload();

    const user = findOrCreateUser.get(
      googleId,
      email,
      name || "",
      picture || "",
    );
    const jwt = signToken(user.id);
    const profile = getProfile(user.id);

    res.json({
      token: jwt,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar_url,
      },
      hasProfile: !!profile,
    });
  } catch (err) {
    console.error("[AUTH] Android sign-in failed:", err.message);
    sendError(
      res,
      401,
      "AUTH_FAILED",
      "Sign-in failed. Please try again.",
      err.message,
    );
  }
});

app.post("/api/auth/google", async (req, res) => {
  const { idToken } = req.body;
  if (!idToken)
    return sendError(res, 400, "MISSING_TOKEN", "Google ID token is required.");

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    const user = findOrCreateUser.get(
      googleId,
      email,
      name || "",
      picture || "",
    );
    const token = signToken(user.id);
    const profile = getProfile(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar_url,
      },
      hasProfile: !!profile,
    });
  } catch (err) {
    console.error("[AUTH] Google verification failed:", err.message);
    sendError(
      res,
      401,
      "AUTH_FAILED",
      "Google sign-in failed. Please try again.",
      err.message,
    );
  }
});

// ── Server-side OAuth flow (browser-based) ───────────
const SERVER_URL = process.env.SERVER_URL || `http://localhost:${PORT}`;
const GOOGLE_OAUTH_CALLBACK = `${SERVER_URL}/api/auth/google/callback`;

app.get("/api/auth/google/start", (req, res) => {
  const appRedirect = req.query.redirect || "lixus://auth";
  const state = Buffer.from(JSON.stringify({ r: appRedirect })).toString(
    "base64url",
  );

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", GOOGLE_OAUTH_CALLBACK);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  res.redirect(url.toString());
});

app.get("/api/auth/google/callback", async (req, res) => {
  const { code, state, error: gError } = req.query;

  let appRedirect = "lixus://auth";
  try {
    const parsed = JSON.parse(Buffer.from(state || "", "base64url").toString());
    if (parsed.r) appRedirect = parsed.r;
  } catch {
    /* use default */
  }

  if (gError || !code) {
    return res.redirect(`${appRedirect}?error=cancelled`);
  }

  try {
    const oauth2 = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      GOOGLE_OAUTH_CALLBACK,
    );
    const { tokens } = await oauth2.getToken(code);

    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { sub: googleId, email, name, picture } = ticket.getPayload();

    const user = findOrCreateUser.get(
      googleId,
      email,
      name || "",
      picture || "",
    );
    const jwt = signToken(user.id);
    const hasProf = !!getProfile(user.id);

    const userData = encodeURIComponent(
      JSON.stringify({
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar_url,
      }),
    );

    res.redirect(
      `${appRedirect}?token=${jwt}&user=${userData}&hasProfile=${hasProf}`,
    );
  } catch (err) {
    console.error("[AUTH] OAuth callback error:", err.message);
    res.redirect(`${appRedirect}?error=${encodeURIComponent(err.message)}`);
  }
});

// ── Protected routes (JWT required) ─────────────────
app.use("/api/analyze", authMiddleware);
app.use("/api/scan-skin", authMiddleware);
app.use("/api/profile", authMiddleware);
app.use("/api/compare", authMiddleware);
app.use("/api/tracker", authMiddleware);
app.use("/api/advisor", authMiddleware);
app.use("/api/find-alternative", authMiddleware);
app.use("/api/analyze-barcode", authMiddleware);
app.use("/api/scientific-verdict", authMiddleware);
app.use("/api/hudhud", authMiddleware);

// ── Full analysis: selfie + product URL ─────────────
app.post("/api/analyze", upload.single("photo"), async (req, res) => {
  const { productUrl } = req.body;
  const userId = req.userId;

  if (!productUrl)
    return sendError(res, 400, "MISSING_URL", "No product URL provided.");

  try {
    if (hasProfile(userId)) {
      console.log(`[SERVER] Fast analysis (cached): ${productUrl}`);
      const cached = getProfile(userId);
      const report = await runProductOnly(cached.skinProfile, productUrl);
      return res.json(report);
    }

    if (!req.file)
      return sendError(res, 400, "MISSING_PHOTO", "No photo uploaded.");

    console.log(`[SERVER] Full analysis: ${productUrl}`);
    const { report, skinProfile } = await runLixusVault(
      req.file.path,
      productUrl,
    );
    const { avoidList } = saveProfile(userId, skinProfile);
    recordScan(userId, skinProfile);

    res.json({ ...report, avoidList });
  } catch (err) {
    console.error("[SERVER] Analysis failed:", err.message);
    if (err instanceof SkinAnalysisError) {
      return sendError(res, 422, err.code, err.message, err.detail);
    }
    const isRateLimit = err.message?.includes("429");
    if (isRateLimit)
      return sendError(
        res,
        429,
        "RATE_LIMIT",
        "Too many requests. Please wait a moment and try again.",
      );
    sendError(
      res,
      500,
      "ANALYSIS_FAILED",
      "Analysis failed. Please try again.",
      err.message,
    );
  }
});

// ── Skin-only scan (for onboarding / tracker) ───────
app.post("/api/scan-skin", upload.single("photo"), async (req, res) => {
  if (!req.file)
    return sendError(res, 400, "MISSING_PHOTO", "No photo uploaded.");

  try {
    const skinProfile = await runSkinOnly(req.file.path);
    const { avoidList } = saveProfile(req.userId, skinProfile);
    recordScan(req.userId, skinProfile);

    res.json({
      skin: {
        overallScore: skinProfile.overallScore,
        skinAge: skinProfile.skinAge,
        vulnerabilities: skinProfile.vulnerabilities.map((v) => ({
          concern: v.label,
          score: v.uiScore,
          severity: v.severity,
        })),
        summary: skinProfile.summary,
      },
      avoidList,
    });
  } catch (err) {
    console.error("[SERVER] Skin scan failed:", err.message);
    if (err instanceof SkinAnalysisError) {
      return sendError(res, 422, err.code, err.message, err.detail);
    }
    sendError(
      res,
      500,
      "SCAN_FAILED",
      "Skin scan failed. Please try again.",
      err.message,
    );
  }
});

// ── Get cached skin profile ─────────────────────────
app.get("/api/profile", (req, res) => {
  const data = getProfile(req.userId);
  if (!data)
    return sendError(res, 404, "PROFILE_NOT_FOUND", "Profile not found.");

  const { skinProfile, avoidList, createdAt } = data;
  res.json({
    overallScore: skinProfile.overallScore,
    skinAge: skinProfile.skinAge,
    vulnerabilities: skinProfile.vulnerabilities.map((v) => ({
      concern: v.label,
      type: v.type,
      score: v.uiScore,
      severity: v.severity,
    })),
    strengths: skinProfile.strengths.map((s) => ({
      concern: s.label,
      score: s.uiScore,
    })),
    avoidList,
    summary: skinProfile.summary,
    createdAt,
  });
});

// ── Compare multiple products ───────────────────────
app.post("/api/compare", async (req, res) => {
  const { productUrls } = req.body;
  const userId = req.userId;

  if (!hasProfile(userId)) {
    return sendError(
      res,
      400,
      "NO_PROFILE",
      "Scan your face first to create a skin profile.",
    );
  }
  if (!Array.isArray(productUrls) || productUrls.length < 2) {
    return sendError(
      res,
      400,
      "TOO_FEW_URLS",
      "Provide at least 2 product URLs.",
    );
  }
  if (productUrls.length > 5) {
    return sendError(
      res,
      400,
      "TOO_MANY_URLS",
      "Maximum 5 products per comparison.",
    );
  }

  try {
    const cached = getProfile(userId);
    console.log(`[SERVER] Comparing ${productUrls.length} products...`);

    const results = await Promise.all(
      productUrls.map((url) => runProductOnly(cached.skinProfile, url)),
    );

    const ranked = results
      .map((r, i) => ({ ...r, url: productUrls[i] }))
      .sort(
        (a, b) => b.verdict.compatibilityScore - a.verdict.compatibilityScore,
      );

    res.json({ ranked });
  } catch (err) {
    console.error("[SERVER] Comparison failed:", err.message);
    sendError(
      res,
      500,
      "COMPARE_FAILED",
      "Comparison failed. Please try again.",
      err.message,
    );
  }
});

// ── Skin tracker ────────────────────────────────────
app.post("/api/tracker/record", upload.single("photo"), async (req, res) => {
  if (!req.file)
    return sendError(res, 400, "MISSING_PHOTO", "No photo uploaded.");

  try {
    const skinProfile = await runSkinOnly(req.file.path);
    saveProfile(req.userId, skinProfile);
    const entry = recordScan(req.userId, skinProfile);
    res.json({ entry });
  } catch (err) {
    if (err instanceof SkinAnalysisError) {
      return sendError(res, 422, err.code, err.message, err.detail);
    }
    sendError(res, 500, "TRACKER_FAILED", "Tracker scan failed.", err.message);
  }
});

app.get("/api/tracker", (req, res) => {
  const history = getHistory(req.userId);
  if (history.length === 0)
    return sendError(res, 404, "NO_HISTORY", "No scan history found.");
  res.json({ history });
});

// ── Gemini Skincare Advisor ─────────────────────────
app.post("/api/advisor", async (req, res) => {
  const { question, productContext } = req.body;

  if (!question)
    return sendError(
      res,
      400,
      "MISSING_QUESTION",
      "Please provide a question.",
    );
  if (!hasProfile(req.userId)) {
    return sendError(res, 400, "NO_PROFILE", "Scan your face first.");
  }

  try {
    const { skinProfile } = getProfile(req.userId);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    let contextBlock = "";
    if (productContext) {
      const pc = productContext;
      contextBlock = `\n## PRODUCT ANALYSIS CONTEXT
Product: ${pc.product?.name || "Unknown"}
Compatibility Score: ${pc.verdict?.compatibilityScore}/100
Clearance: ${pc.verdict?.clearance}
Conflicts: ${JSON.stringify(pc.verdict?.conflicts || [])}
Safe Ingredients: ${JSON.stringify(pc.verdict?.safeIngredients || [])}
Fraud Risk: ${pc.product?.fraudRisk}
Recommendation: ${pc.verdict?.recommendation || "None"}\n`;
    }

    const prompt = `You are Lixus, a personalized skincare advisor AI acting as a professional dermatologist. The user has the following skin profile from a clinical-grade AI skin analysis:

Overall Score: ${skinProfile.overallScore}/100
Skin Age: ${skinProfile.skinAge}
Vulnerabilities: ${skinProfile.vulnerabilities.map((v) => `${v.label}: ${v.uiScore}/100 (${v.severity})`).join(", ")}
Strengths: ${skinProfile.strengths.map((s) => `${s.label}: ${s.uiScore}/100`).join(", ")}
${contextBlock}
User's question: "${question}"

Provide a helpful, personalized answer based on their specific skin data${productContext ? " and the product analysis" : ""}. Be concise (3-5 sentences). If explaining conflicts, reference the exact ingredient and its mechanism of harm for THIS user's skin profile. Speak with clinical authority.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    res.json({ answer: response.text() });
  } catch (err) {
    console.error("[SERVER] Advisor failed:", err.message);
    sendError(
      res,
      500,
      "ADVISOR_FAILED",
      "Could not get advice right now.",
      err.message,
    );
  }
});

// ── Find Safe Alternative (Affiliate Oracle) ────────
app.post("/api/find-alternative", async (req, res) => {
  const { productName, conflicts, avoidList } = req.body;

  if (!productName)
    return sendError(res, 400, "MISSING_PRODUCT", "Product name is required.");

  try {
    let avoid = avoidList;
    if (!avoid && hasProfile(req.userId)) {
      const profileData = getProfile(req.userId);
      avoid = profileData.avoidList;
    }

    console.log(`[SERVER] Finding alternatives for: ${productName}`);
    const result = await findSafeAlternatives(
      productName,
      conflicts,
      avoid || [],
    );
    res.json(result);
  } catch (err) {
    console.error("[SERVER] Alternative finder failed:", err.message);
    const isRateLimit = err.message?.includes("429");
    if (isRateLimit)
      return sendError(
        res,
        429,
        "RATE_LIMIT",
        "Too many requests. Please wait a moment.",
      );
    sendError(
      res,
      500,
      "ALTERNATIVE_FAILED",
      "Could not find alternatives right now.",
      err.message,
    );
  }
});

// ── Barcode Analysis (Open Beauty Facts) ───────────
app.post("/api/analyze-barcode", async (req, res) => {
  const { barcode, productName, ingredients } = req.body;

  if (!productName && !ingredients) {
    return sendError(
      res,
      400,
      "MISSING_DATA",
      "Product name or ingredients are required.",
    );
  }
  if (!hasProfile(req.userId)) {
    return sendError(
      res,
      400,
      "NO_PROFILE",
      "Scan your face first to create a skin profile.",
    );
  }

  try {
    const { skinProfile } = getProfile(req.userId);

    // Parse ingredients: may be a comma-separated string or already an array
    let parsedIngredients;
    if (Array.isArray(ingredients)) {
      parsedIngredients = ingredients;
    } else if (typeof ingredients === "string" && ingredients.trim()) {
      parsedIngredients = ingredients
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      parsedIngredients = [];
    }

    const productAudit = {
      productName: productName || `Barcode ${barcode}`,
      ingredients: parsedIngredients,
      fraudRisk: "Low",
      fraudReasoning:
        "Ingredient list sourced from Open Beauty Facts community database.",
    };

    console.log(
      `[SERVER] Barcode analysis: ${productAudit.productName} (${parsedIngredients.length} ingredients)`,
    );
    const t = Date.now();
    const verdict = await crossVerify(skinProfile, productAudit);
    const elapsed = ((Date.now() - t) / 1000).toFixed(1);

    res.json({
      meta: {
        elapsed: `${elapsed}s`,
        timestamp: new Date().toISOString(),
        source: "openbeautyfacts",
        barcode: barcode || null,
      },
      product: {
        name: productAudit.productName,
        ingredients: parsedIngredients,
        fraudRisk: productAudit.fraudRisk,
        fraudReasoning: productAudit.fraudReasoning,
      },
      skin: {
        overallScore: skinProfile.overallScore,
        skinAge: skinProfile.skinAge,
        vulnerabilities: skinProfile.vulnerabilities.map((v) => ({
          concern: v.label,
          score: v.uiScore,
          severity: v.severity,
        })),
        summary: skinProfile.summary,
      },
      verdict: {
        clearance: verdict.verdict,
        compatibilityScore: verdict.compatibilityScore,
        conflicts: verdict.conflicts,
        safeIngredients: verdict.safeIngredients,
        recommendation: verdict.recommendation,
      },
    });
  } catch (err) {
    console.error("[SERVER] Barcode analysis failed:", err.message);
    const isRateLimit = err.message?.includes("429");
    if (isRateLimit)
      return sendError(
        res,
        429,
        "RATE_LIMIT",
        "Too many requests. Please wait a moment.",
      );
    sendError(
      res,
      500,
      "BARCODE_ANALYSIS_FAILED",
      "Analysis failed. Please try again.",
      err.message,
    );
  }
});

app.get("/api/health", (_, res) =>
  res.json({ status: "ok", service: "lixus-vault" }),
);

// ── AgenticInsight: Scientific Verdict ─────────────────────────────
// Ingests the full skin profile (14 concerns) + product context and
// returns a 3-point "Scientific Verdict" with morning/evening routines.
app.post("/api/scientific-verdict", async (req, res) => {
  const { productContext } = req.body;

  if (!hasProfile(req.userId)) {
    return sendError(res, 400, "NO_PROFILE", "Scan your face first.");
  }

  try {
    const { skinProfile } = getProfile(req.userId);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: { responseMimeType: "application/json" },
    });

    // Build the concern summary from the full profile (all available concerns)
    const allConcerns = [
      ...(skinProfile.vulnerabilities || []),
      ...(skinProfile.strengths || []),
    ];
    const concernsStr = allConcerns
      .map((c) => `${c.label}: ${c.uiScore}/100 (${c.severity || "healthy"})`)
      .join("; ");

    const conflictsStr = productContext?.verdict?.conflicts?.length
      ? productContext.verdict.conflicts
          .map((c) => `${c.ingredient} → ${c.mechanism} (${c.severity})`)
          .join("; ")
      : "None";

    const prompt = `You are a board-certified dermatologist and cosmetic chemist providing a clinical verdict.

PATIENT SKIN PROFILE (from Perfect Corp AI clinical scan):
Overall Score: ${skinProfile.overallScore}/100
Skin Age: ${skinProfile.skinAge}
All Concerns: ${concernsStr}

PRODUCT ANALYSIS:
Product: ${productContext?.product?.name || "Unknown"}
Compatibility Score: ${productContext?.verdict?.compatibilityScore ?? "N/A"}/100
Clearance: ${productContext?.verdict?.clearance || "N/A"}
Biological Conflicts: ${conflictsStr}
Recommendation: ${productContext?.verdict?.recommendation || "None"}

Generate a JSON response with these exact fields:
{
  "scientificVerdict": [
    "Point 1: Specific clinical mechanism explaining the most critical conflict",
    "Point 2: How this product's interaction affects the user's dominant skin concern",
    "Point 3: Long-term impact on the user's skin age trajectory"
  ],
  "morningRoutine": "Specific morning alternative or usage guidance based on this analysis",
  "eveningRoutine": "Specific evening protocol recommendation personalized to these concerns"
}

Be clinical, specific, and reference the exact skin concern scores. No generic advice.`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    const clean = text
      .replace(/^```json\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    const parsed = JSON.parse(clean);

    res.json(parsed);
  } catch (err) {
    console.error("[SERVER] Scientific verdict failed:", err.message);
    sendError(
      res,
      500,
      "VERDICT_FAILED",
      "Could not generate scientific verdict.",
      err.message,
    );
  }
});

// ── Hudhud: Find a cheaper 90+ Match ───────────────────────────────
app.post("/api/hudhud", async (req, res) => {
  const { productName, currentScore } = req.body;

  if (!productName) {
    return sendError(res, 400, "MISSING_PRODUCT", "Product name is required.");
  }

  try {
    let avoidList = [];
    let skinProfile = null;
    if (hasProfile(req.userId)) {
      const profileData = getProfile(req.userId);
      avoidList = profileData.avoidList || [];
      skinProfile = profileData.skinProfile;
    }

    console.log(`[SERVER] Hudhud dupe search for: ${productName}`);
    const result = await findHudHudDupes(productName, avoidList, skinProfile);
    res.json(result);
  } catch (err) {
    console.error("[SERVER] Hudhud failed:", err.message);
    const isRateLimit = err.message?.includes("429");
    if (isRateLimit) {
      return sendError(
        res,
        429,
        "RATE_LIMIT",
        "Too many requests. Please wait a moment.",
      );
    }
    sendError(
      res,
      500,
      "HUDHUD_FAILED",
      "Could not find dupes right now.",
      err.message,
    );
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  LIXUS VAULT — listening on http://0.0.0.0:${PORT}\n`);
});
