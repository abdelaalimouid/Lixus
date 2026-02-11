import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";

const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
export const BASE =
  process.env.EXPO_PUBLIC_API_URL || `http://${devHost || "localhost"}:3000`;

let _token = null;

export async function loadToken() {
  _token = await AsyncStorage.getItem("lixus_token");
}

export function setToken(token) {
  _token = token;
  if (token) {
    AsyncStorage.setItem("lixus_token", token);
  } else {
    AsyncStorage.removeItem("lixus_token");
  }
}

function authHeaders() {
  const h = {};
  if (_token) h["Authorization"] = `Bearer ${_token}`;
  return h;
}

async function request(path, options = {}, timeoutMs = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = { ...authHeaders(), ...options.headers };
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        ok: false,
        error: {
          code: data.code || "UNKNOWN",
          message: data.message || "Something went wrong.",
          detail: data.detail,
        },
      };
    }
    return { ok: true, data };
  } catch (err) {
    clearTimeout(timer);
    if (err.name === "AbortError") {
      return {
        ok: false,
        error: {
          code: "TIMEOUT",
          message: "Request timed out. Please try again.",
        },
      };
    }
    return {
      ok: false,
      error: {
        code: "NETWORK",
        message: "Cannot reach the server. Check your connection.",
      },
    };
  }
}

export async function googleSignIn(idToken) {
  return request("/api/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
}
export async function googleAndroidSignIn(code, codeVerifier, redirectUri) {
  return request("/api/auth/google/android", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, codeVerifier, redirectUri }),
  });
}
export async function scanSkin(photoUri) {
  const form = new FormData();
  form.append("photo", {
    uri: photoUri,
    name: "selfie.jpg",
    type: "image/jpeg",
  });
  return request("/api/scan-skin", { method: "POST", body: form }, 90000);
}

export async function analyzeProduct(productUrl) {
  const form = new FormData();
  form.append("productUrl", productUrl);
  return request("/api/analyze", { method: "POST", body: form }, 90000);
}

export async function analyzeWithPhoto(photoUri, productUrl) {
  const form = new FormData();
  form.append("photo", {
    uri: photoUri,
    name: "selfie.jpg",
    type: "image/jpeg",
  });
  form.append("productUrl", productUrl);
  return request("/api/analyze", { method: "POST", body: form }, 90000);
}

export async function compareProducts(productUrls) {
  return request(
    "/api/compare",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productUrls }),
    },
    120000,
  );
}

export async function getTrackerHistory() {
  return request("/api/tracker");
}

export async function recordTrackerScan(photoUri) {
  const form = new FormData();
  form.append("photo", {
    uri: photoUri,
    name: "selfie.jpg",
    type: "image/jpeg",
  });
  return request("/api/tracker/record", { method: "POST", body: form }, 90000);
}

export async function askAdvisor(question) {
  return request("/api/advisor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
}

export async function askAdvisorWithContext(question, productContext) {
  return request("/api/advisor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, productContext }),
  });
}

export async function findAlternative(productName, conflicts, avoidList) {
  return request(
    "/api/find-alternative",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productName, conflicts, avoidList }),
    },
    90000,
  );
}

export async function getProfile() {
  return request("/api/profile");
}

export async function analyzeBarcode(barcode, productName, ingredients) {
  return request(
    "/api/analyze-barcode",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ barcode, productName, ingredients }),
    },
    90000,
  );
}

// ── AgenticInsight: 3-point Scientific Verdict ─────────────────────
export async function getScientificVerdict(productContext) {
  return request(
    "/api/scientific-verdict",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productContext }),
    },
    60000,
  );
}

// ── Hudhud: Find a cheaper 90+ dupe ───────────────────────────────
export async function findHudhudDupe(productName, currentScore) {
  return request(
    "/api/hudhud",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productName, currentScore }),
    },
    90000,
  );
}
