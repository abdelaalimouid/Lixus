import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, glass } from "../theme";
import { useVibe } from "../SkinVibeContext";
import { askAdvisorWithContext, getScientificVerdict } from "../api";

// ── AgenticInsight: Scientific Verdict Card ───────────────────────
function ScientificVerdictCard({ verdict, vibeColor }) {
  if (!verdict) return null;
  const { scientificVerdict, morningRoutine, eveningRoutine } = verdict;

  return (
    <View style={sv.card}>
      <View style={sv.header}>
        <MaterialCommunityIcons name="flask" size={14} color={vibeColor} />
        <Text style={[sv.title, { color: vibeColor }]}>SCIENTIFIC VERDICT</Text>
      </View>

      {/* 3-point evidence */}
      {Array.isArray(scientificVerdict) &&
        scientificVerdict.map((point, i) => (
          <View key={i} style={sv.point}>
            <View style={[sv.pointNum, { backgroundColor: vibeColor + "22" }]}>
              <Text style={[sv.pointNumText, { color: vibeColor }]}>
                {i + 1}
              </Text>
            </View>
            <Text style={sv.pointText}>{point}</Text>
          </View>
        ))}

      {/* Morning / Evening routines */}
      <View style={sv.routines}>
        {morningRoutine ? (
          <View style={sv.routineRow}>
            <Ionicons name="sunny-outline" size={14} color={colors.caution} />
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={sv.routineLabel}>MORNING</Text>
              <Text style={sv.routineText}>{morningRoutine}</Text>
            </View>
          </View>
        ) : null}
        {eveningRoutine ? (
          <View style={sv.routineRow}>
            <Ionicons name="moon-outline" size={14} color={colors.accent} />
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={sv.routineLabel}>EVENING</Text>
              <Text style={sv.routineText}>{eveningRoutine}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const sv = StyleSheet.create({
  card: {
    backgroundColor: "rgba(108,92,231,0.07)",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(108,92,231,0.2)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  title: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  point: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  pointNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  pointNumText: { fontSize: 11, fontWeight: "800" },
  pointText: { fontSize: 13, color: colors.text, lineHeight: 19, flex: 1 },
  routines: {
    marginTop: 4,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.07)",
    paddingTop: 12,
  },
  routineRow: { flexDirection: "row", alignItems: "flex-start" },
  routineLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.textDim,
    letterSpacing: 1,
    marginBottom: 3,
  },
  routineText: { fontSize: 12, color: colors.text, lineHeight: 18 },
});

// ── AdvisorChat ────────────────────────────────────────────────────
export default function AdvisorChat({
  visible,
  onClose,
  report,
  initialQuestion,
}) {
  const { vibeColor } = useVibe();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [verdictLoading, setVerdictLoading] = useState(false);
  const [scientificVerdict, setScientificVerdict] = useState(null);
  const scrollRef = useRef(null);
  const didAutoAsk = useRef(false);

  const v = report?.verdict || {};
  const p = report?.product || {};

  useEffect(() => {
    if (visible && !didAutoAsk.current) {
      didAutoAsk.current = true;
      // Fetch the scientific verdict first; only after it resolves fire the
      // initial question so the two requests don't race each other.
      fetchScientificVerdict().then(() => {
        if (initialQuestion) sendQuestion(initialQuestion);
      });
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      didAutoAsk.current = false;
      setMessages([]);
      setInput("");
      setScientificVerdict(null);
    }
  }, [visible]);

  async function fetchScientificVerdict() {
    setVerdictLoading(true);
    const res = await getScientificVerdict(report);
    setVerdictLoading(false);
    if (res.ok) {
      setScientificVerdict(res.data);
    }
    // always resolves so .then() chaining works even on error
  }

  async function sendQuestion(q) {
    const question = q || input.trim();
    if (!question || loading || verdictLoading) return;

    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setInput("");
    setLoading(true);

    const res = await askAdvisorWithContext(question, report);
    setLoading(false);

    if (res.ok) {
      setMessages((prev) => [
        ...prev,
        { role: "advisor", text: res.data.answer },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: "advisor",
          text: "Sorry, I could not generate a response right now.",
        },
      ]);
    }

    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.sheet}>
          <BlurView
            intensity={60}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
          <View style={s.sheetInner}>
            <View style={s.handle} />

            <View style={s.headerRow}>
              <View style={s.headerLeft}>
                <Text style={s.title}>Lixus AI</Text>
                <Text style={s.subtitle}>Why this score?</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={s.closeBtn}>
                <Ionicons name="close" size={22} color={colors.textDim} />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={scrollRef}
              style={s.messages}
              contentContainerStyle={s.messagesContent}
              onContentSizeChange={() =>
                scrollRef.current?.scrollToEnd({ animated: true })
              }
            >
              {/* ── Scientific Verdict (replaces hardcoded text) ── */}
              {verdictLoading ? (
                <View style={s.verdictLoading}>
                  <ActivityIndicator color={vibeColor} size="small" />
                  <Text style={s.verdictLoadingText}>
                    Generating scientific verdict...
                  </Text>
                </View>
              ) : (
                <ScientificVerdictCard
                  verdict={scientificVerdict}
                  vibeColor={vibeColor}
                />
              )}

              {/* ── Chat messages ── */}
              {messages.map((msg, i) => (
                <View
                  key={i}
                  style={[
                    s.bubble,
                    msg.role === "user"
                      ? [s.bubbleUser, { backgroundColor: vibeColor + "25" }]
                      : s.bubbleAdvisor,
                  ]}
                >
                  {msg.role === "advisor" && (
                    <Text style={[s.bubbleLabel, { color: vibeColor }]}>
                      LIXUS AI
                    </Text>
                  )}
                  <Text style={s.bubbleText}>{msg.text}</Text>
                </View>
              ))}
              {loading && (
                <View style={s.bubbleAdvisor}>
                  <ActivityIndicator color={vibeColor} size="small" />
                  <Text style={s.thinkingText}>Analyzing...</Text>
                </View>
              )}
            </ScrollView>

            <View style={s.inputRow}>
              <TextInput
                style={s.input}
                placeholder={
                  verdictLoading
                    ? "Waiting for verdict..."
                    : "Ask a follow-up..."
                }
                placeholderTextColor={colors.textDim}
                value={input}
                onChangeText={setInput}
                editable={!verdictLoading}
                multiline
                maxLength={300}
              />
              <TouchableOpacity
                style={[
                  s.sendBtn,
                  { backgroundColor: vibeColor },
                  (!input.trim() || loading || verdictLoading) && { opacity: 0.4 },
                ]}
                onPress={() => sendQuestion()}
                disabled={!input.trim() || loading || verdictLoading}
              >
                <Ionicons name="send" size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    height: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    backgroundColor: "rgba(10, 10, 15, 0.9)",
  },
  sheetInner: { flex: 1, padding: spacing.md },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: "800", color: colors.text, letterSpacing: 0.3 },
  subtitle: { fontSize: 12, color: colors.textDim, marginTop: 1 },
  headerLeft: { flex: 1 },
  closeBtn: { paddingVertical: 4, paddingHorizontal: 12 },
  messages: { flex: 1 },
  messagesContent: { paddingBottom: 8 },
  verdictLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 4,
  },
  verdictLoadingText: { fontSize: 13, color: colors.textDim },
  bubble: { borderRadius: 14, padding: 14, marginBottom: 10, maxWidth: "92%" },
  bubbleUser: { alignSelf: "flex-end", borderBottomRightRadius: 4 },
  bubbleAdvisor: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
    flexDirection: "column",
    gap: 4,
  },
  bubbleLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  bubbleText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  thinkingText: { fontSize: 13, color: colors.textDim, marginLeft: 4 },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-end",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    color: colors.text,
    fontSize: 14,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});
