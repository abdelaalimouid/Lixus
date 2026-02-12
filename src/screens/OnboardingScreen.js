import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  ActivityIndicator,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { scanSkin } from "../api";
import { useAuth } from "../AuthContext";
import ErrorModal from "../components/ErrorModal";

const STEPS = [
  "Uploading selfie...",
  "Analyzing your skin...",
  "Building biological profile...",
];

export default function OnboardingScreen({ navigation }) {
  const { profile, setProfile } = useAuth();
  const isRescan = !!profile; // true when accessed after initial onboarding
  const insets = useSafeAreaInsets();
  const [photoUri, setPhotoUri] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (scanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      pulseAnim.stopAnimation();
    }
  }, [scanning]);

  async function pickImage() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError({
        code: "PERMISSION",
        message: "Camera permission is required to scan your face.",
      });
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (!result.canceled && result.assets?.[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (!result.canceled && result.assets?.[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  }

  async function startScan() {
    setScanning(true);
    setStep(0);
    const stepTimer = setInterval(() => {
      setStep((prev) => (prev < STEPS.length - 1 ? prev + 1 : prev));
    }, 3000);

    // Preprocess: ensure portrait crop + minimum resolution
    let uri = photoUri;
    try {
      const info = await ImageManipulator.manipulateAsync(uri, [], {
        format: ImageManipulator.SaveFormat.JPEG,
        compress: 1,
      });
      const w = info.width;
      const h = info.height;
      const actions = [];
      const targetAspect = 3 / 4;
      const currentAspect = w / h;
      if (currentAspect > targetAspect) {
        const cropW = Math.floor(h * targetAspect);
        actions.push({ crop: { originX: Math.floor((w - cropW) / 2), originY: 0, width: cropW, height: h } });
      } else if (currentAspect < targetAspect * 0.6) {
        const cropH = Math.floor(h * 0.65);
        actions.push({ crop: { originX: 0, originY: Math.floor(h * 0.05), width: w, height: cropH } });
      }
      const maxEdge = Math.max(w, h);
      if (maxEdge < 1080) actions.push({ resize: { width: 1080 } });
      else if (maxEdge > 2048) actions.push({ resize: { width: Math.round(w * (2048 / maxEdge)) } });
      if (actions.length) {
        const processed = await ImageManipulator.manipulateAsync(uri, actions, {
          compress: 0.95,
          format: ImageManipulator.SaveFormat.JPEG,
        });
        uri = processed.uri;
      }
    } catch (_) {}

    const res = await scanSkin(uri);
    clearInterval(stepTimer);

    if (!res.ok) {
      setScanning(false);
      setError(res.error);
      return;
    }

    const prof = res.data.skin || res.data;
    prof.avoidList = res.data.avoidList;
    await setProfile(prof);
    setScanning(false);
    if (isRescan && navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  }

  const opacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
  });

  return (
    <View style={[s.container, { paddingTop: Math.max(insets.top, 40) }]}>
      <ErrorModal
        visible={!!error}
        error={error}
        onDismiss={() => setError(null)}
        onRetry={() => {
          setError(null);
          if (photoUri) startScan();
        }}
      />

      {isRescan && (
        <TouchableOpacity
          style={s.closeBtn}
          onPress={() => navigation?.goBack()}
          hitSlop={10}
        >
          <Ionicons name="close" size={22} color={colors.textDim} />
        </TouchableOpacity>
      )}

      <View style={s.brand}>
        <Text style={s.logo}>LIXUS</Text>
        <Text style={s.tagline}>
          {isRescan ? "Update Skin Profile" : "Cognitive Skincare Intelligence"}
        </Text>
      </View>

      {!scanning ? (
        <View style={s.body}>
          {photoUri ? (
            <View style={s.preview}>
              <Image source={{ uri: photoUri }} style={s.previewImage} />
              <TouchableOpacity style={s.changeBtn} onPress={pickImage}>
                <Text style={s.changeBtnText}>Retake</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={s.tipsCard}>
              <Text style={s.tipsTitle}>Photo Requirements</Text>
              {[
                ["👤", "Front-facing, face centered in frame"],
                ["💡", "Good, even lighting — no harsh shadows"],
                ["📏", "Arm's length distance from camera"],
                ["🚫", "No sunglasses, masks, or filters"],
                ["📷", "High resolution (1080px or higher)"],
              ].map(([icon, tip], i) => (
                <View key={i} style={s.tipRow}>
                  <Text style={s.tipIcon}>{icon}</Text>
                  <Text style={s.tipText}>{tip}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={s.actions}>
            {!photoUri ? (
              <>
                <TouchableOpacity style={s.primaryBtn} onPress={pickImage}>
                  <Text style={s.primaryBtnText}>Take Selfie</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.secondaryBtn}
                  onPress={pickFromGallery}
                >
                  <Text style={s.secondaryBtnText}>Choose from Gallery</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity style={s.primaryBtn} onPress={startScan}>
                <Text style={s.primaryBtnText}>Scan My Face</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : (
        <View style={s.scanningBody}>
          <Animated.View style={[s.scanCircle, { opacity }]}>
            <Image source={{ uri: photoUri }} style={s.scanImage} />
          </Animated.View>
          <ActivityIndicator
            color={colors.accent}
            size="small"
            style={{ marginTop: 20 }}
          />
          <Text style={s.stepText}>{STEPS[step]}</Text>
          <View style={s.dots}>
            {STEPS.map((_, i) => (
              <View key={i} style={[s.dot, i <= step && s.dotActive]} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg },
  closeBtn: {
    position: "absolute",
    top: 0,
    right: 0,
    zIndex: 10,
    padding: 4,
  },
  brand: { alignItems: "center", marginBottom: 40 },
  logo: {
    fontSize: 32,
    fontWeight: "900",
    color: colors.accent,
    letterSpacing: 6,
  },
  tagline: { fontSize: 13, color: colors.textDim, marginTop: 4 },
  body: { flex: 1, justifyContent: "center", alignItems: "center" },
  tipsCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    width: "100%",
    marginBottom: 28,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tipsTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 14,
    textAlign: "center",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  tipText: { fontSize: 13, color: colors.textDim, flex: 1 },
  preview: { alignItems: "center", marginBottom: 32 },
  previewImage: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  changeBtn: { marginTop: 12 },
  changeBtnText: { color: colors.accent, fontWeight: "600", fontSize: 14 },
  actions: { width: "100%", gap: 12, paddingHorizontal: 20 },
  primaryBtn: {
    backgroundColor: colors.accent,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  secondaryBtn: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.text, fontWeight: "600", fontSize: 15 },
  scanningBody: { flex: 1, justifyContent: "center", alignItems: "center" },
  scanCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 3,
    borderColor: colors.accent,
    overflow: "hidden",
  },
  scanImage: { width: "100%", height: "100%" },
  stepText: {
    fontSize: 15,
    color: colors.text,
    marginTop: 16,
    fontWeight: "600",
  },
  dots: { flexDirection: "row", gap: 8, marginTop: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.accent },
});
