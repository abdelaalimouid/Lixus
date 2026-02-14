import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";

const ICON_MAP = {
  IMAGE_TOO_SMALL: { name: "image-outline", color: colors.caution },
  FACE_OUT_OF_FRAME: { name: "person-outline", color: colors.caution },
  FACE_TOO_SMALL: { name: "person-outline", color: colors.caution },
  NO_FACE: { name: "person-outline", color: colors.caution },
  MULTIPLE_FACES: { name: "people-outline", color: colors.caution },
  NETWORK: { name: "wifi-outline", color: colors.danger },
  TIMEOUT: { name: "time-outline", color: colors.caution },
  RATE_LIMIT: { name: "time-outline", color: colors.caution },
  AUTH_FAILED: { name: "lock-closed-outline", color: colors.danger },
  PERMISSION: { name: "ban-outline", color: colors.danger },
};

const TIPS = {
  FACE_OUT_OF_FRAME:
    "Center your face fully within the frame and make sure nothing is cropped.",
  FACE_TOO_SMALL: "Hold the phone closer — about arm's length away.",
  NO_FACE:
    "Use a clear, front-facing photo with even lighting. Remove sunglasses or masks.",
  IMAGE_TOO_SMALL: "Use a higher resolution photo — at least 1080px wide.",
  MULTIPLE_FACES: "Only one person should be in the photo.",
  ANALYSIS_FAILED:
    "Try a well-lit, front-facing selfie with your full face visible.",
  SCAN_FAILED:
    "Try a well-lit, front-facing selfie with your full face visible.",
};

export default function ErrorModal({ visible, error, onDismiss, onRetry }) {
  if (!error) return null;
  const iconDef = ICON_MAP[error.code] || {
    name: "warning-outline",
    color: colors.caution,
  };
  const tip = TIPS[error.code];

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={s.overlay}>
        <View style={s.card}>
          <View
            style={[
              s.iconCircle,
              {
                backgroundColor: iconDef.color + "20",
                borderColor: iconDef.color + "40",
                borderWidth: 1,
              },
            ]}
          >
            <Ionicons name={iconDef.name} size={30} color={iconDef.color} />
          </View>
          <Text style={s.title}>
            {error.code?.replace(/_/g, " ") || "Error"}
          </Text>
          <Text style={s.message}>{error.message}</Text>
          {tip && (
            <View style={s.tipBox}>
              <Text style={s.tipLabel}>TIP</Text>
              <Text style={s.tipText}>{tip}</Text>
            </View>
          )}
          <View style={s.buttons}>
            {onRetry && (
              <TouchableOpacity style={s.retryBtn} onPress={onRetry}>
                <Text style={s.retryText}>Try Again</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.dismissBtn} onPress={onDismiss}>
              <Text style={s.dismissText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: spacing.lg,
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: spacing.sm,
    textTransform: "capitalize",
  },
  message: {
    fontSize: 14,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  tipBox: {
    backgroundColor: colors.accentGlow,
    borderRadius: 10,
    padding: 12,
    width: "100%",
    marginBottom: spacing.lg,
  },
  tipLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.accent,
    letterSpacing: 1,
    marginBottom: 4,
  },
  tipText: { fontSize: 13, color: colors.text, lineHeight: 18 },
  buttons: { flexDirection: "row", gap: 10, width: "100%" },
  retryBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  dismissBtn: {
    flex: 1,
    backgroundColor: colors.surface2,
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  dismissText: { color: colors.text, fontWeight: "600", fontSize: 15 },
});
