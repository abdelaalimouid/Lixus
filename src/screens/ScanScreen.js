import { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, Camera, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { colors, spacing } from "../theme";
import { analyzeProduct, analyzeBarcode } from "../api";
import { useVibe } from "../SkinVibeContext";
import ErrorModal from "../components/ErrorModal";
import GlassCard from "../components/GlassCard";
import ScanBeam from "../components/ScanBeam";

const STEPS = [
  "Auditing product with Lixus AI...",
  "Cross-verifying with skin profile...",
  "Generating verdict...",
];

function BarcodeScanModal({ visible, onCode, onClose, vibeColor }) {
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);

  function handleBarcode({ data }) {
    if (scanned.current) return;
    scanned.current = true;
    onCode(data);
  }

  if (!visible) return null;

  if (!permission?.granted) {
    return (
      <Modal visible transparent animationType="fade">
        <View style={bm.overlay}>
          <View style={bm.permCard}>
            <Ionicons
              name="camera-outline"
              size={40}
              color={vibeColor}
              style={{ marginBottom: 16 }}
            />
            <Text style={bm.permTitle}>Camera Required</Text>
            <Text style={bm.permText}>
              Allow camera access to scan product barcodes.
            </Text>
            <TouchableOpacity
              style={[bm.permBtn, { backgroundColor: vibeColor }]}
              onPress={requestPermission}
            >
              <Text style={bm.permBtnText}>Allow Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ marginTop: 12 }}>
              <Text style={{ color: colors.textDim, fontWeight: "600" }}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible animationType="slide">
      <View style={bm.container}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{
            barcodeTypes: [
              "ean13",
              "ean8",
              "upc_a",
              "upc_e",
              "qr",
              "code128",
              "code39",
            ],
          }}
          onBarcodeScanned={handleBarcode}
        />
        {/* Overlay */}
        <View style={bm.topBar}>
          <TouchableOpacity style={bm.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={bm.topTitle}>Scan Barcode</Text>
          <View style={{ width: 44 }} />
        </View>
        {/* Finder */}
        <View style={bm.finderWrapper}>
          <View style={[bm.finder, { borderColor: vibeColor }]}>
            <View
              style={[bm.corner, bm.cornerTL, { borderColor: vibeColor }]}
            />
            <View
              style={[bm.corner, bm.cornerTR, { borderColor: vibeColor }]}
            />
            <View
              style={[bm.corner, bm.cornerBL, { borderColor: vibeColor }]}
            />
            <View
              style={[bm.corner, bm.cornerBR, { borderColor: vibeColor }]}
            />
          </View>
          <Text style={bm.hint}>Hold barcode within the frame</Text>
        </View>
      </View>
    </Modal>
  );
}

const bm = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  permCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    width: "100%",
    borderWidth: 1,
    borderColor: colors.border,
  },
  permTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 8,
  },
  permText: {
    fontSize: 14,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  permBtn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28 },
  permBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  topBar: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  topTitle: { fontSize: 16, fontWeight: "700", color: "#fff" },
  finderWrapper: { flex: 1, justifyContent: "center", alignItems: "center" },
  finder: {
    width: 260,
    height: 160,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fff",
    position: "relative",
  },
  hint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    marginTop: 16,
    fontWeight: "500",
  },
  corner: { position: "absolute", width: 20, height: 20, borderWidth: 3 },
  cornerTL: {
    top: -2,
    left: -2,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 6,
  },
});

export default function ScanScreen({ navigation }) {
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState("url"); // 'url' | 'barcode'
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const [barcodeModalVisible, setBarcodeModalVisible] = useState(false);
  const [barcodePreview, setBarcodePreview] = useState(null); // { barcode, name, brand }
  const [lookingUp, setLookingUp] = useState(false);

  async function handlePickImageForBarcode() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (result.canceled || !result.assets?.length) return;
    const uri = result.assets[0].uri;
    setLookingUp(true);
    setBarcodePreview(null);
    try {
      const scanned = await Camera.scanFromURLAsync(uri, [
        "ean13",
        "ean8",
        "upc_a",
        "upc_e",
        "code128",
        "code39",
        "qr",
      ]);
      if (!scanned?.length) {
        setLookingUp(false);
        Alert.alert(
          "No Barcode Found",
          "Couldn't detect a barcode in that image. Try a clearer photo with the barcode fully in frame.",
        );
        return;
      }
      await handleBarcodeScanned(scanned[0].data);
    } catch {
      setLookingUp(false);
      Alert.alert("Error", "Failed to scan the image. Please try again.");
    }
  }

  async function handleScan() {
    if (!url.trim()) return;
    setScanning(true);
    setStep(0);
    const stepTimer = setInterval(
      () => setStep((p) => (p < STEPS.length - 1 ? p + 1 : p)),
      3000,
    );
    const res = await analyzeProduct(url.trim());
    clearInterval(stepTimer);
    setScanning(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigation.navigate("Result", { report: res.data });
  }

  async function handleBarcodeScanned(barcode) {
    setBarcodeModalVisible(false);
    setLookingUp(true);
    setBarcodePreview(null);

    // Look up on Open Beauty Facts
    try {
      const res = await fetch(
        `https://world.openbeautyfacts.org/api/v3/product/${barcode}.json`,
      );
      const json = await res.json();
      const product = json?.product;
      if (product) {
        setBarcodePreview({
          barcode,
          name:
            product.product_name ||
            product.product_name_en ||
            "Unknown Product",
          brand: product.brands || "",
          ingredients:
            product.ingredients_text || product.ingredients_text_en || "",
          imageUrl: product.image_front_url || null,
        });
      } else {
        setError({
          code: "NOT_FOUND",
          message: `Barcode ${barcode} not found in Open Beauty Facts database.`,
        });
      }
    } catch {
      setError({
        code: "NETWORK",
        message: "Could not reach Open Beauty Facts. Check your connection.",
      });
    }
    setLookingUp(false);
  }

  async function handleAnalyzeBarcode() {
    if (!barcodePreview) return;
    setScanning(true);
    setStep(0);
    const stepTimer = setInterval(
      () => setStep((p) => (p < STEPS.length - 1 ? p + 1 : p)),
      3000,
    );
    const res = await analyzeBarcode(
      barcodePreview.barcode,
      barcodePreview.name,
      barcodePreview.ingredients,
    );
    clearInterval(stepTimer);
    setScanning(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigation.navigate("Result", { report: res.data });
  }

  return (
    <View style={[s.container, { paddingTop: insets.top + 12 }]}>
      <ErrorModal
        visible={!!error}
        error={error}
        onDismiss={() => setError(null)}
        onRetry={() => {
          setError(null);
          mode === "url" ? handleScan() : null;
        }}
      />

      <BarcodeScanModal
        visible={barcodeModalVisible}
        vibeColor={vibeColor}
        onCode={handleBarcodeScanned}
        onClose={() => setBarcodeModalVisible(false)}
      />

      {/* Header */}
      <View style={s.headerRow}>
        <View>
          <Text style={s.title}>Scan Product</Text>
          <Text style={s.subtitle}>Check compatibility with your skin</Text>
        </View>
      </View>

      {/* Mode Toggle */}
      <View style={[s.modeToggle, { borderColor: vibeColor + "40" }]}>
        <TouchableOpacity
          style={[s.modeBtn, mode === "url" && { backgroundColor: vibeColor }]}
          onPress={() => {
            setMode("url");
            setBarcodePreview(null);
          }}
        >
          <Ionicons
            name="link-outline"
            size={15}
            color={mode === "url" ? "#fff" : colors.textDim}
          />
          <Text style={[s.modeBtnText, mode === "url" && { color: "#fff" }]}>
            URL
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            s.modeBtn,
            mode === "barcode" && { backgroundColor: vibeColor },
          ]}
          onPress={() => setMode("barcode")}
        >
          <Ionicons
            name="barcode-outline"
            size={15}
            color={mode === "barcode" ? "#fff" : colors.textDim}
          />
          <Text
            style={[s.modeBtnText, mode === "barcode" && { color: "#fff" }]}
          >
            Barcode
          </Text>
        </TouchableOpacity>
      </View>

      {scanning ? (
        <ScanBeam step={step} steps={STEPS} />
      ) : lookingUp ? (
        <View style={s.lookupState}>
          <ActivityIndicator color={vibeColor} size="large" />
          <Text style={s.lookupText}>Looking up product...</Text>
        </View>
      ) : mode === "url" ? (
        <>
          <View style={s.inputGroup}>
            <TextInput
              style={s.input}
              placeholder="https://example.com/product..."
              placeholderTextColor={colors.textDim}
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <TouchableOpacity
              style={[
                s.scanBtn,
                { backgroundColor: vibeColor },
                !url.trim() && s.scanBtnDisabled,
              ]}
              onPress={handleScan}
              disabled={!url.trim()}
            >
              <Text style={s.scanBtnText}>Analyze</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[s.liveSentryBtn, { borderColor: vibeColor + "50" }]}
            onPress={() => navigation.navigate("LiveSentry")}
          >
            <MaterialCommunityIcons name="radar" size={28} color={vibeColor} />
            <View style={{ flex: 1 }}>
              <Text style={[s.liveSentryTitle, { color: vibeColor }]}>
                Live Sentry Mode
              </Text>
              <Text style={s.liveSentryDesc}>
                Scan your face with live camera
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </TouchableOpacity>

          <GlassCard style={s.hintOuter}>
            <Text style={s.hintTitle}>How it works</Text>
            <Text style={s.hintText}>
              <Text style={{ color: vibeColor }}>1. </Text>Lixus AI extracts
              ingredients & checks for fraud
            </Text>
            <Text style={s.hintText}>
              <Text style={{ color: vibeColor }}>2. </Text>Your skin profile is
              cross-referenced
            </Text>
            <Text style={s.hintText}>
              <Text style={{ color: vibeColor }}>3. </Text>Biological conflicts
              are identified
            </Text>
          </GlassCard>
        </>
      ) : (
        /* Barcode Mode */
        <>
          {barcodePreview ? (
            <GlassCard style={s.previewCard} accentBorder={vibeColor + "60"}>
              <View style={s.previewHeader}>
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={colors.safe}
                />
                <Text style={s.previewFound}>Product Found!</Text>
              </View>
              <Text style={s.previewName}>{barcodePreview.name}</Text>
              {barcodePreview.brand ? (
                <Text style={s.previewBrand}>{barcodePreview.brand}</Text>
              ) : null}
              <Text style={s.previewBarcode}>
                Barcode: {barcodePreview.barcode}
              </Text>
              {barcodePreview.ingredients ? (
                <Text style={s.previewIngredients} numberOfLines={3}>
                  {barcodePreview.ingredients.substring(0, 120)}...
                </Text>
              ) : (
                <Text style={[s.previewIngredients, { color: colors.caution }]}>
                  No ingredient list found — analysis may be limited.
                </Text>
              )}
              <TouchableOpacity
                style={[
                  s.scanBtn,
                  { backgroundColor: vibeColor, marginTop: 14 },
                ]}
                onPress={handleAnalyzeBarcode}
              >
                <Text style={s.scanBtnText}>Analyze for My Skin</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.rescanBtn}
                onPress={() => {
                  setBarcodePreview(null);
                }}
              >
                <Ionicons name="refresh" size={15} color={colors.textDim} />
                <Text style={s.rescanText}>Scan a different product</Text>
              </TouchableOpacity>
            </GlassCard>
          ) : (
            <View style={s.barcodeActions}>
              <TouchableOpacity
                style={[
                  s.barcodeActionBtn,
                  { borderColor: vibeColor + "50", backgroundColor: vibeColor + "10" },
                ]}
                onPress={() => setBarcodeModalVisible(true)}
              >
                <View
                  style={[
                    s.barcodeIconCircle,
                    { backgroundColor: vibeColor + "15", borderColor: vibeColor + "40" },
                  ]}
                >
                  <Ionicons name="camera" size={28} color={vibeColor} />
                </View>
                <Text style={[s.barcodeActionTitle, { color: vibeColor }]}>Camera</Text>
                <Text style={s.barcodeActionDesc}>Point at barcode</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  s.barcodeActionBtn,
                  { borderColor: vibeColor + "50", backgroundColor: vibeColor + "10" },
                ]}
                onPress={handlePickImageForBarcode}
              >
                <View
                  style={[
                    s.barcodeIconCircle,
                    { backgroundColor: vibeColor + "15", borderColor: vibeColor + "40" },
                  ]}
                >
                  <Ionicons name="image-outline" size={28} color={vibeColor} />
                </View>
                <Text style={[s.barcodeActionTitle, { color: vibeColor }]}>Upload</Text>
                <Text style={s.barcodeActionDesc}>Pick from gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          <GlassCard style={s.hintOuter}>
            <Text style={s.hintTitle}>Powered by Open Beauty Facts</Text>
            <Text style={s.hintText}>
              Free, open-source database with 3M+ cosmetic products worldwide.
            </Text>
          </GlassCard>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  headerRow: { marginBottom: 16 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text },
  subtitle: { fontSize: 14, color: colors.textDim, marginTop: 4 },
  modeToggle: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    gap: 4,
    borderWidth: 1,
  },
  modeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  modeBtnText: { fontSize: 13, fontWeight: "700", color: colors.textDim },
  inputGroup: { gap: 12 },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scanBtn: { borderRadius: 12, padding: 16, alignItems: "center" },
  scanBtnDisabled: { opacity: 0.4 },
  scanBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  liveSentryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 20,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: "rgba(108, 92, 231, 0.06)",
  },
  liveSentryTitle: { fontSize: 15, fontWeight: "700" },
  liveSentryDesc: { fontSize: 12, color: colors.textDim, marginTop: 2 },
  hintOuter: { marginTop: 20 },
  hintTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 10,
  },
  hintText: { fontSize: 13, color: colors.textDim, lineHeight: 22 },
  lookupState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  lookupText: { fontSize: 15, color: colors.textDim, fontWeight: "500" },
  barcodeScanTrigger: { display: "none" }, // unused — kept for safety
  barcodeActions: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 0,
  },
  barcodeActionBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 20,
    borderStyle: "dashed",
    paddingVertical: 28,
    paddingHorizontal: 12,
    gap: 8,
  },
  barcodeIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  barcodeActionTitle: { fontSize: 15, fontWeight: "700" },
  barcodeActionDesc: {
    fontSize: 12,
    color: colors.textDim,
    textAlign: "center",
  },
  barcodeTriggerTitle: { fontSize: 18, fontWeight: "700" },
  barcodeTriggerDesc: {
    fontSize: 13,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 20,
  },
  barcodeTriggerBtn: { display: "none" }, // unused
  barcodeTriggerBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  previewCard: { marginBottom: 0 },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  previewFound: { fontSize: 13, fontWeight: "700", color: colors.safe },
  previewName: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  previewBrand: {
    fontSize: 12,
    color: colors.textDim,
    fontWeight: "600",
    marginBottom: 4,
  },
  previewBarcode: { fontSize: 11, color: colors.textDim, marginBottom: 8 },
  previewIngredients: { fontSize: 12, color: colors.textDim, lineHeight: 18 },
  rescanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    alignSelf: "center",
  },
  rescanText: { fontSize: 13, color: colors.textDim, fontWeight: "500" },
});
