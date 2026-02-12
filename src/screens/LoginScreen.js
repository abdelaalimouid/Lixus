import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AntDesign } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { useAuth } from "../AuthContext";
import { googleAndroidSignIn } from "../api";
import ErrorModal from "../components/ErrorModal";

WebBrowser.maybeCompleteAuthSession();

const ANDROID_CLIENT_ID =
  "591414526528-u0i222br54ogr2lss0350381kaq7a0a2.apps.googleusercontent.com";

// Reverse-DNS redirect URI — the only format Google accepts for Android OAuth clients
const REDIRECT_URI =
  "com.googleusercontent.apps.591414526528-u0i222br54ogr2lss0350381kaq7a0a2:/oauth2redirect/google";

const DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
};

export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: ANDROID_CLIENT_ID,
      redirectUri: REDIRECT_URI,
      responseType: AuthSession.ResponseType.Code,
      scopes: ["openid", "profile", "email"],
      usePKCE: true,
    },
    DISCOVERY
  );

  useEffect(() => {
    if (response?.type === "success") {
      const { code } = response.params;
      // Must pass the exact same redirectUri used in the auth request
      handleAuthCode(code, request?.codeVerifier, REDIRECT_URI);
    } else if (response?.type === "error" || response?.type === "dismiss") {
      setLoading(false);
      if (response?.type === "error") {
        setError({ code: "AUTH_FAILED", message: "Google sign-in failed. Please try again." });
      }
    }
  }, [response]);

  async function handleAuthCode(code, codeVerifier, redirectUri) {
    if (!code) {
      setLoading(false);
      setError({ code: "AUTH_FAILED", message: "No auth code received from Google." });
      return;
    }
    try {
      const res = await googleAndroidSignIn(code, codeVerifier, redirectUri);
      if (!res.ok) {
        setError(res.error);
        setLoading(false);
        return;
      }
      const { token, user, hasProfile } = res.data;
      const r = await signIn(token, user, hasProfile);
      if (!r.ok) {
        setError(r.error);
        setLoading(false);
      }
    } catch (err) {
      console.error("[LOGIN]", err);
      setError({ code: "AUTH_FAILED", message: "Sign-in failed. Please try again." });
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    await promptAsync();
  }

  return (
    <View style={s.container}>
      <ErrorModal
        visible={!!error}
        error={error}
        onDismiss={() => setError(null)}
      />

      <View style={[s.content, { paddingTop: Math.max(insets.top, 40) }]}>
        <View style={s.brand}>
          <Text style={s.logo}>LIXUS</Text>
          <Text style={s.tagline}>Cognitive Skincare Intelligence</Text>
        </View>

        <View style={s.hero}>
          <Text style={s.heroTitle}>Your skin, decoded.</Text>
          <Text style={s.heroText}>
            AI-powered skin analysis meets product intelligence. Know exactly
            what works for your unique biology.
          </Text>
        </View>

        <View style={s.actions}>
          <TouchableOpacity
            style={[s.googleBtn, (loading || !request) && { opacity: 0.5 }]}
            onPress={handleGoogleSignIn}
            disabled={loading || !request}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <AntDesign name="google" size={20} color="#4285F4" />
                <Text style={s.googleText}>Sign in with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={s.disclaimer}>
            By signing in, you agree to Lixus analyzing your skin data to
            provide personalized recommendations.
          </Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: {
    flex: 1,
    padding: spacing.lg,
    paddingBottom: 40,
    justifyContent: "space-between",
  },
  brand: { alignItems: "center" },
  logo: {
    fontSize: 40,
    fontWeight: "900",
    color: colors.accent,
    letterSpacing: 8,
  },
  tagline: { fontSize: 13, color: colors.textDim, marginTop: 6 },
  hero: { alignItems: "center", paddingHorizontal: 10 },
  heroTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 12,
    textAlign: "center",
  },
  heroText: {
    fontSize: 15,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 22,
  },
  actions: { paddingBottom: 40 },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  googleText: { fontSize: 16, fontWeight: "600", color: colors.text },
  disclaimer: {
    fontSize: 11,
    color: colors.textDim,
    textAlign: "center",
    marginTop: 16,
    lineHeight: 16,
  },
});
