import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  ActivityIndicator,
  Alert,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { BlurView } from "expo-blur";
import Svg, { Polyline, Circle as SvgCircle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { useVibe } from "../SkinVibeContext";
import { scanSkin } from "../api";
import { useAuth } from "../AuthContext";
import GlassCard from "../components/GlassCard";

// Lazy-load MLKit — only available after a native rebuild that includes it.
// Falls back to null so the mesh overlay degrades gracefully.
let FaceDetector = null;
try {
  FaceDetector = require("@react-native-ml-kit/face-detection").default;
} catch (_) {}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

function FaceMeshOverlay({ cameraRef, vibeColor, analyzing }) {
  const [faceData, setFaceData] = useState(null);
  const [imgW, setImgW] = useState(1);
  const [imgH, setImgH] = useState(1);
  const detectIntervalRef = useRef(null);
  const lockAnim = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const sweepLoopRef = useRef(null);

  // Only run the sweep animation while actively analyzing
  useEffect(() => {
    if (analyzing) {
      sweep.setValue(0);
      sweepLoopRef.current = Animated.loop(
        Animated.timing(sweep, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
      );
      sweepLoopRef.current.start();
    } else {
      sweepLoopRef.current?.stop();
    }
    return () => sweepLoopRef.current?.stop();
  }, [analyzing]);

  // Start / stop detection interval based on analyzing state
  useEffect(() => {
    // Skip expensive capture loop entirely when FaceDetector is unavailable
    if (analyzing || !FaceDetector) {
      clearInterval(detectIntervalRef.current);
      return;
    }
    detectIntervalRef.current = setInterval(captureAndDetect, 1200);
    return () => clearInterval(detectIntervalRef.current);
  }, [analyzing]);

  async function captureAndDetect() {
    if (!cameraRef?.current || !FaceDetector) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.1,
        skipProcessing: true,
      });
      setImgW(photo.width || 1);
      setImgH(photo.height || 1);

      const faces = await FaceDetector.detect(photo.uri, {
        performanceMode: "fast",
        landmarkMode: "all",
        contourMode: "all",
      });

      if (faces.length > 0) {
        setFaceData(faces[0]);
        Animated.spring(lockAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 40,
          friction: 6,
        }).start();
      } else {
        setFaceData(null);
        Animated.timing(lockAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    } catch (_) {}
  }

  function pts(contourArr) {
    if (!contourArr?.length) return "";
    // Front camera mirrors horizontally: flip x
    return contourArr
      .map(
        (p) =>
          `${SCREEN_W - (p.x / imgW) * SCREEN_W},${(p.y / imgH) * SCREEN_H}`,
      )
      .join(" ");
  }

  const sweepY = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [0, SCREEN_H],
  });
  const isLocked = faceData != null;
  const meshColor = isLocked ? vibeColor : "rgba(255,255,255,0.12)";

  // Contour sets to render
  const contourKeys = [
    "face",
    "leftEye",
    "rightEye",
    "leftEyebrowTop",
    "leftEyebrowBottom",
    "rightEyebrowTop",
    "rightEyebrowBottom",
    "noseBridge",
    "noseBottom",
    "leftCheek",
    "rightCheek",
    "upperLipTop",
    "upperLipBottom",
    "lowerLipTop",
    "lowerLipBottom",
  ];

  // Grid lines (kept from original — reduced count for performance)
  const gridLines = [];
  const cols = 3;
  const rows = 4;
  for (let i = 1; i < cols; i++) {
    gridLines.push(
      <View
        key={`v${i}`}
        style={[
          s.gridLine,
          s.gridLineV,
          { left: `${(i / cols) * 100}%`, opacity: 0.5 },
        ]}
      />,
    );
  }
  for (let i = 1; i < rows; i++) {
    gridLines.push(
      <View
        key={`h${i}`}
        style={[
          s.gridLine,
          s.gridLineH,
          { top: `${(i / rows) * 100}%`, opacity: 0.5 },
        ]}
      />,
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Background grid */}
      {gridLines}

      {/* Sweep beam when analyzing */}
      {analyzing && (
        <Animated.View
          style={[
            s.sweepBeam,
            {
              backgroundColor: vibeColor,
              shadowColor: vibeColor,
              transform: [{ translateY: sweepY }],
            },
          ]}
        />
      )}

      {/* Corner marks */}
      <View style={[s.cornerMark, s.cmTL, { borderColor: vibeColor }]} />
      <View style={[s.cornerMark, s.cmTR, { borderColor: vibeColor }]} />
      <View style={[s.cornerMark, s.cmBL, { borderColor: vibeColor }]} />
      <View style={[s.cornerMark, s.cmBR, { borderColor: vibeColor }]} />

      {/* Face guide ellipse (shown only when no face locked) */}
      {!isLocked && (
        <View style={[s.faceGuide, { borderColor: vibeColor + "50" }]} />
      )}

      {/* MLKit face mesh SVG overlay */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { opacity: isLocked ? lockAnim : 0.6 },
        ]}
      >
        <Svg width={SCREEN_W} height={SCREEN_H}>
          {faceData &&
            contourKeys.map((key) => {
              const contour = faceData.contours?.[key];
              const ptsStr = pts(contour);
              if (!ptsStr) return null;
              return (
                <Polyline
                  key={key}
                  points={ptsStr}
                  fill="none"
                  stroke={meshColor}
                  strokeWidth={key === "face" ? 1.5 : 1}
                  strokeOpacity={key === "face" ? 0.9 : 0.7}
                />
              );
            })}

          {/* Landmark dots — eyes, nose tip */}
          {faceData?.landmarks?.map((lm, i) => {
            const x = SCREEN_W - (lm.position.x / imgW) * SCREEN_W;
            const y = (lm.position.y / imgH) * SCREEN_H;
            return (
              <SvgCircle
                key={i}
                cx={x}
                cy={y}
                r={3}
                fill={vibeColor}
                fillOpacity={0.8}
              />
            );
          })}
        </Svg>
      </Animated.View>

      {/* MESH LOCKED badge */}
      {isLocked && (
        <Animated.View
          style={[
            s.meshLockedBadge,
            { borderColor: vibeColor, opacity: lockAnim },
          ]}
        >
          <View style={[s.meshLockedDot, { backgroundColor: vibeColor }]} />
          <Text style={[s.meshLockedText, { color: vibeColor }]}>
            MESH LOCKED
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

function ResultOverlay({ result, vibeColor, onDismiss }) {
  const fadeIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeIn, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  const score = result?.skin?.overallScore;
  const vulns = result?.skin?.vulnerabilities || [];

  return (
    <Animated.View style={[s.resultOverlay, { opacity: fadeIn }]}>
      <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={s.resultContent}>
        <GlassCard accentBorder={vibeColor} style={s.resultCard}>
          <Text style={s.resultBadge}>LIVE SCAN COMPLETE</Text>
          <Text style={s.resultScore}>{score ?? "--"}</Text>
          <Text style={s.resultScoreLabel}>Skin Health Score</Text>
        </GlassCard>

        {vulns.length > 0 && (
          <GlassCard style={s.vulnCard}>
            <Text style={s.vulnTitle}>VULNERABILITIES DETECTED</Text>
            {vulns.slice(0, 4).map((v, i) => (
              <View key={i} style={s.vulnRow}>
                <Text style={s.vulnName}>{v.concern}</Text>
                <Text
                  style={[
                    s.vulnScore,
                    {
                      color:
                        v.severity === "severe"
                          ? colors.danger
                          : v.severity === "moderate"
                            ? colors.caution
                            : colors.textDim,
                    },
                  ]}
                >
                  {v.score}/100
                </Text>
              </View>
            ))}
          </GlassCard>
        )}

        <TouchableOpacity
          style={[s.dismissBtn, { backgroundColor: vibeColor }]}
          onPress={onDismiss}
        >
          <Text style={s.dismissBtnText}>Scan Again</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

export default function LiveSentryScreen({ navigation }) {
  const { vibeColor } = useVibe();
  const { setProfile } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const cameraRef = useRef(null);

  async function handleCapture() {
    if (!cameraRef.current || analyzing) return;

    try {
      setAnalyzing(true);
      setError(null);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: false,
        exif: false,
      });

      const processed = await preprocessSelfie(photo.uri);
      await analyzePhoto(processed);
    } catch (err) {
      setAnalyzing(false);
      setError("Camera capture failed. Try again.");
    }
  }

  async function handlePickImage() {
    if (analyzing) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
        allowsEditing: true,
        aspect: [3, 4],
        exif: false,
      });
      if (result.canceled) return;

      const uri = result.assets[0].uri;
      const { width, height } = result.assets[0];

      // Warn if the picked photo looks too small to have a large face
      if (width && height && Math.min(width, height) < 400) {
        Alert.alert(
          "Low Resolution Photo",
          "This photo may be too small for accurate skin analysis. Try using a higher-resolution selfie.",
          [{ text: "OK" }],
        );
      }

      setAnalyzing(true);
      setError(null);
      const processed = await preprocessSelfie(uri);
      await analyzePhoto(processed);
    } catch (err) {
      setAnalyzing(false);
      setError("Failed to pick image. Try again.");
    }
  }

  async function analyzePhoto(uri) {
    try {
      const res = await scanSkin(uri);
      setAnalyzing(false);

      if (!res.ok) {
        setError(res.error?.message || "Scan failed");
        return;
      }

      if (res.data?.skin) {
        setProfile(res.data.skin);
      }
      setResult(res.data);
    } catch (err) {
      setAnalyzing(false);
      setError("Analysis failed. Try again.");
    }
  }

  /**
   * Client-side preprocessing before sending to backend:
   * - Resize longest edge to 2048px (keeps quality, reduces upload size)
   * - Portrait orientation (3:4) crop — zooms into top-center where face lives
   * - Saves as JPEG
   */
  async function preprocessSelfie(uri) {
    try {
      // Get actual dimensions via ImageManipulator identity transform
      const info = await ImageManipulator.manipulateAsync(uri, [], {
        format: ImageManipulator.SaveFormat.JPEG,
        compress: 1,
      });
      const w = info.width;
      const h = info.height;

      const actions = [];

      // Step 1: if image is wider than portrait, crop to center 3:4
      const targetAspect = 3 / 4;
      const currentAspect = w / h;
      let cropW = w;
      let cropH = h;
      let cropX = 0;
      let cropY = 0;

      if (currentAspect > targetAspect) {
        // Landscape or square — crop sides
        cropW = Math.floor(h * targetAspect);
        cropX = Math.floor((w - cropW) / 2);
        actions.push({ crop: { originX: cropX, originY: 0, width: cropW, height: h } });
        cropH = h;
      } else if (currentAspect < targetAspect * 0.6) {
        // Very tall (9:16, 9:20) — crop to face zone: top 65% of height
        cropH = Math.floor(h * 0.65);
        cropY = Math.floor(h * 0.05);
        actions.push({ crop: { originX: 0, originY: cropY, width: w, height: cropH } });
      }

      // Step 2: resize longest edge to 2048 max
      const afterW = currentAspect > targetAspect ? cropW : w;
      const afterH = currentAspect < targetAspect * 0.6 ? cropH : h;
      const maxEdge = Math.max(afterW, afterH);
      if (maxEdge < 1080) {
        actions.push({ resize: { width: 1080 } });
      } else if (maxEdge > 2048) {
        const scale = 2048 / maxEdge;
        actions.push({ resize: { width: Math.round(afterW * scale) } });
      }

      const result = await ImageManipulator.manipulateAsync(uri, actions, {
        compress: 0.95,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      return result.uri;
    } catch (_) {
      return uri; // fall back to original if anything fails
    }
  }

  if (!permission) {
    return <View style={s.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={s.permissionScreen}>
        <Text style={s.permTitle}>Camera Access Required</Text>
        <Text style={s.permDesc}>
          Live Sentry needs camera access to analyze your skin in real-time.
        </Text>
        <TouchableOpacity
          style={[s.permBtn, { backgroundColor: vibeColor }]}
          onPress={requestPermission}
        >
          <Text style={s.permBtnText}>Grant Access</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.permBack}
          onPress={() => navigation.goBack()}
        >
          <Text style={s.permBackText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="front"
      />

      <FaceMeshOverlay
        cameraRef={cameraRef}
        vibeColor={vibeColor}
        analyzing={analyzing}
      />

      {result && (
        <ResultOverlay
          result={result}
          vibeColor={vibeColor}
          onDismiss={() => setResult(null)}
        />
      )}

      <View style={s.topBar}>
        <TouchableOpacity
          style={s.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="close" size={20} color="#fff" />
        </TouchableOpacity>
        <View style={s.liveTag}>
          <View
            style={[
              s.liveDot,
              { backgroundColor: analyzing ? colors.caution : vibeColor },
            ]}
          />
          <Text style={s.liveText}>
            {analyzing ? "ANALYZING" : "LIVE SENTRY"}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {!result && (
        <View style={s.bottomBar}>
          {error && (
            <GlassCard style={s.errorCard}>
              <Text style={s.errorText}>{error}</Text>
            </GlassCard>
          )}

          <View style={s.captureRow}>
            <TouchableOpacity
              style={[s.galleryBtn, analyzing && { opacity: 0.5 }]}
              onPress={handlePickImage}
              disabled={analyzing}
            >
              <Ionicons name="images-outline" size={22} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                s.captureBtn,
                { borderColor: vibeColor },
                analyzing && { opacity: 0.5 },
              ]}
              onPress={handleCapture}
              disabled={analyzing}
            >
              {analyzing ? (
                <ActivityIndicator color={vibeColor} size="small" />
              ) : (
                <View
                  style={[s.captureBtnInner, { backgroundColor: vibeColor }]}
                />
              )}
            </TouchableOpacity>

            <View style={{ width: 48 }} />
          </View>

          <Text style={s.captureHint}>
            {analyzing
              ? "Scanning your skin..."
              : "Face fills the oval • Good lighting • Look straight ahead"}
          </Text>

          <TouchableOpacity
            style={s.rescanProfileBtn}
            onPress={() => navigation.navigate("RescanFace")}
          >
            <Ionicons name="person-circle-outline" size={14} color="rgba(255,255,255,0.5)" />
            <Text style={s.rescanProfileText}>Update Skin Profile</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },

  gridLine: { position: "absolute" },
  gridLineV: {
    width: 1,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  gridLineH: {
    height: 1,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  sweepBeam: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 16,
    elevation: 6,
  },

  cornerMark: { position: "absolute", width: 30, height: 30 },
  cmTL: {
    top: 100,
    left: 40,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderTopLeftRadius: 8,
  },
  cmTR: {
    top: 100,
    right: 40,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderTopRightRadius: 8,
  },
  cmBL: {
    bottom: 200,
    left: 40,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderBottomLeftRadius: 8,
  },
  cmBR: {
    bottom: 200,
    right: 40,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderBottomRightRadius: 8,
  },

  faceGuide: {
    position: "absolute",
    top: SCREEN_H * 0.18,
    alignSelf: "center",
    left: SCREEN_W * 0.2,
    width: SCREEN_W * 0.6,
    height: SCREEN_H * 0.4,
    borderRadius: SCREEN_W * 0.3,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  meshLockedBadge: {
    position: "absolute",
    bottom: SCREEN_H * 0.22,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  meshLockedDot: { width: 7, height: 7, borderRadius: 3.5 },
  meshLockedText: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },

  topBar: {
    position: "absolute",
    top: 50,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  liveTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  liveText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 2,
  },

  bottomBar: {
    position: "absolute",
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  captureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    paddingHorizontal: 40,
    gap: 24,
  },
  galleryBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  errorCard: { marginBottom: 16, marginHorizontal: 40 },
  errorText: { color: colors.danger, fontSize: 13, textAlign: "center" },
  captureBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  captureBtnInner: { width: 56, height: 56, borderRadius: 28 },
  captureHint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "500",
    marginTop: 12,
  },
  rescanProfileBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  rescanProfileText: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
  },

  resultOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "center" },
  resultContent: { padding: 24 },
  resultCard: { alignItems: "center", marginBottom: 16 },
  resultBadge: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.textDim,
    letterSpacing: 2,
    marginBottom: 8,
  },
  resultScore: {
    fontSize: 64,
    fontWeight: "800",
    color: colors.text,
    fontFamily: "monospace",
  },
  resultScoreLabel: { fontSize: 14, color: colors.textDim, marginTop: 4 },
  vulnCard: { marginBottom: 16 },
  vulnTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textDim,
    letterSpacing: 1,
    marginBottom: 10,
  },
  vulnRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  vulnName: { fontSize: 13, color: colors.text, fontWeight: "500" },
  vulnScore: { fontSize: 13, fontWeight: "700", fontFamily: "monospace" },
  dismissBtn: { borderRadius: 14, padding: 16, alignItems: "center" },
  dismissBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  permissionScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  permTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 12,
    textAlign: "center",
  },
  permDesc: {
    fontSize: 14,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  permBtn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 32 },
  permBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  permBack: { marginTop: 16 },
  permBackText: { color: colors.textDim, fontWeight: "600", fontSize: 14 },
});
