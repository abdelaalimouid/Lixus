import { useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Share,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { colors, spacing, severityColor } from "../theme";
import { useAuth } from "../AuthContext";
import { useVibe } from "../SkinVibeContext";
import GlassCard from "../components/GlassCard";
import AdvisorChat from "../components/AdvisorChat";

// Circular arc gauge using simple view technique
function ArcGauge({ value, max = 100, color, size = 72 }) {
  const pct = Math.min(value / max, 1);
  const radius = size / 2;
  // We fake the arc with a rotated border trick
  const fillAngle = pct * 270; // 270 degree sweep

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Background ring */}
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: 5,
          borderColor: color + "25",
        }}
      />
      {/* Filled portion — overlay two half-discs */}
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: 5,
          borderColor: color,
          borderRightColor: pct < 0.5 ? "transparent" : color,
          borderBottomColor: pct < 0.75 ? "transparent" : color,
          transform: [{ rotate: `${fillAngle - 135}deg` }],
          opacity: pct > 0 ? 1 : 0,
        }}
      />
      <Text
        style={{
          fontSize: size * 0.22,
          fontWeight: "800",
          color,
          fontFamily: "monospace",
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function SeverityBar({ severity }) {
  const col = severityColor(severity);
  const levels = ["mild", "moderate", "severe"];
  const idx = levels.indexOf(severity);
  return (
    <View style={{ flexDirection: "row", gap: 3, alignItems: "center" }}>
      {levels.map((_, i) => (
        <View
          key={i}
          style={{
            width: 16,
            height: 4,
            borderRadius: 2,
            backgroundColor: i <= idx ? col : col + "25",
          }}
        />
      ))}
    </View>
  );
}

export default function BiologicalIdScreen({ navigation }) {
  const { profile } = useAuth();
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scoreScale = useRef(new Animated.Value(0.5)).current;
  const [routineVisible, setRoutineVisible] = useState(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.spring(scoreScale, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  if (!profile) {
    return (
      <View style={[s.container, { paddingTop: insets.top }]}>
        <View style={s.header}>
          <TouchableOpacity
            style={s.backBtn}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="chevron-back" size={28} color={colors.text} />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Biological ID</Text>
          <View style={{ width: 44 }} />
        </View>
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator color={vibeColor} size="large" />
        </View>
      </View>
    );
  }

  const score = profile.overallScore ?? 0;
  const scoreColor =
    score >= 80 ? colors.safe : score >= 60 ? colors.caution : colors.danger;
  const top3Concerns = (profile.vulnerabilities || []).slice(0, 3);
  const createdDate = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "Unknown";

  async function handleShare() {
    try {
      await Share.share({
        message: `My LIXUS Biological ID\nSkin Health Score: ${score}/100\nSkin Age: ${profile.skinAge}\nTop concerns: ${(profile.vulnerabilities || []).map((v) => v.concern).join(", ") || "None detected"}`,
        title: "My Skin Profile",
      });
    } catch {}
  }

  // Build routine report proxy for AdvisorChat
  const routineContext = {
    product: { name: "My Personalized Routine" },
    verdict: {
      clearance: "SAFE",
      compatibilityScore: score,
      conflicts:
        profile.vulnerabilities?.map((v) => ({
          ingredient: v.concern,
          severity: v.severity,
          skinConcern: v.concern,
          mechanism: v.summary || "",
        })) || [],
      recommendation: `Build a routine addressing: ${(profile.vulnerabilities || []).map((v) => v.concern).join(", ") || "general skin health"}.`,
      safeIngredients: profile.strengths?.map((s) => s.concern) || [],
    },
    meta: { timestamp: profile.createdAt },
  };

  return (
    <View style={[s.container, { paddingTop: insets.top }]}>
      {/* Routine Chat Modal */}
      <AdvisorChat
        visible={routineVisible}
        onClose={() => setRoutineVisible(false)}
        report={routineContext}
        initialQuestion={`Based on my skin profile — score ${score}/100, vulnerabilities: ${(profile.vulnerabilities || []).map((v) => v.concern).join(", ") || "none"} — please suggest a detailed morning and evening skincare routine with specific product types and key ingredients to look for and avoid.`}
      />

      {/* Custom Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <MaterialCommunityIcons name="dna" size={18} color={vibeColor} />
          <Text style={s.headerTitle}>Biological ID</Text>
        </View>
        <TouchableOpacity style={s.backBtn} onPress={handleShare}>
          <Ionicons name="share-outline" size={22} color={colors.textDim} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Score Section */}
        <Animated.View
          style={[
            s.heroCard,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <BlurView
            intensity={40}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
          <View style={[s.heroGlow, { backgroundColor: scoreColor + "18" }]} />

          <Animated.View
            style={{ alignItems: "center", transform: [{ scale: scoreScale }] }}
          >
            <Text style={s.heroScoreLabel}>SKIN HEALTH SCORE</Text>
            <Text style={[s.heroScore, { color: scoreColor }]}>{score}</Text>
            <View
              style={[s.scoreBarOuter, { backgroundColor: scoreColor + "25" }]}
            >
              <View
                style={[
                  s.scoreBarFill,
                  { width: `${score}%`, backgroundColor: scoreColor },
                ]}
              />
            </View>
          </Animated.View>

          <View style={s.heroBadgeRow}>
            <View
              style={[
                s.heroBadge,
                {
                  backgroundColor: vibeColor + "20",
                  borderColor: vibeColor + "40",
                },
              ]}
            >
              <Ionicons name="person" size={13} color={vibeColor} />
              <Text style={[s.heroBadgeText, { color: vibeColor }]}>
                Skin Age: {profile.skinAge ?? "--"}
              </Text>
            </View>
            <View
              style={[
                s.heroBadge,
                {
                  backgroundColor: scoreColor + "20",
                  borderColor: scoreColor + "40",
                },
              ]}
            >
              <Ionicons name="shield-checkmark" size={13} color={scoreColor} />
              <Text style={[s.heroBadgeText, { color: scoreColor }]}>
                {score >= 80
                  ? "Excellent"
                  : score >= 60
                    ? "Good"
                    : "Needs Attention"}
              </Text>
            </View>
          </View>

          <Text style={s.lastUpdated}>Last updated {createdDate}</Text>
        </Animated.View>

        {/* Skin Condition Matrix */}
        {top3Concerns.length > 0 && (
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            <Text style={s.sectionLabel}>SKIN CONDITION MATRIX</Text>
            <GlassCard style={s.matrixCard}>
              <View style={s.matrixRow}>
                {top3Concerns.map((v, i) => {
                  const col = severityColor(v.severity);
                  return (
                    <View key={i} style={s.matrixItem}>
                      <ArcGauge value={v.score} color={col} size={76} />
                      <Text
                        style={[s.matrixLabel, { color: col }]}
                        numberOfLines={2}
                      >
                        {v.concern}
                      </Text>
                      <SeverityBar severity={v.severity} />
                    </View>
                  );
                })}
              </View>
            </GlassCard>
          </Animated.View>
        )}

        {/* Strengths */}
        {profile.strengths?.length > 0 && (
          <Animated.View style={{ opacity: fadeAnim }}>
            <Text style={s.sectionLabel}>SKIN STRENGTHS</Text>
            <GlassCard
              style={s.strengthsCard}
              accentBorder={colors.safe + "60"}
            >
              <View style={s.strengthsRow}>
                {profile.strengths.map((str, i) => (
                  <View key={i} style={s.strengthTag}>
                    <Ionicons
                      name="checkmark-circle"
                      size={12}
                      color={colors.safe}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={s.strengthText}>{str.concern}</Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          </Animated.View>
        )}

        {/* Detailed Vulnerability Cards */}
        {profile.vulnerabilities?.length > 0 && (
          <Animated.View style={{ opacity: fadeAnim }}>
            <Text style={s.sectionLabel}>VULNERABILITIES & TRIGGERS</Text>
            {profile.vulnerabilities.map((v, i) => {
              const col = severityColor(v.severity);
              return (
                <GlassCard
                  key={i}
                  style={[s.vulnCard, { borderLeftColor: col }]}
                >
                  <View style={s.vulnCardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.vulnCardName}>{v.concern}</Text>
                      <Text style={[s.vulnCardScore, { color: col }]}>
                        Score: {v.score}/100
                      </Text>
                    </View>
                    <View>
                      <View
                        style={[
                          s.severityBadge,
                          { backgroundColor: col + "20" },
                        ]}
                      >
                        <Text style={[s.severityBadgeText, { color: col }]}>
                          {v.severity?.charAt(0).toUpperCase() +
                            v.severity?.slice(1)}
                        </Text>
                      </View>
                      <SeverityBar severity={v.severity} />
                    </View>
                  </View>

                  {v.summary && <Text style={s.vulnSummary}>{v.summary}</Text>}

                  {v.knownTriggers?.length > 0 && (
                    <View style={s.triggersSection}>
                      <Text style={s.triggersLabel}>Known Triggers</Text>
                      <View style={s.triggerTags}>
                        {v.knownTriggers.map((t, j) => (
                          <View
                            key={j}
                            style={[
                              s.triggerTag,
                              { backgroundColor: col + "15" },
                            ]}
                          >
                            <Text style={[s.triggerTagText, { color: col }]}>
                              {t}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </GlassCard>
              );
            })}
          </Animated.View>
        )}

        {/* ALWAYS AVOID — full expanded section */}
        {profile.avoidList?.length > 0 && (
          <Animated.View style={{ opacity: fadeAnim }}>
            <Text style={s.sectionLabel}>ALWAYS AVOID</Text>
            <GlassCard style={s.avoidCard} accentBorder={colors.danger + "60"}>
              <View style={s.avoidCardHeader}>
                <View style={s.avoidIconCircle}>
                  <Ionicons name="warning" size={18} color={colors.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.avoidCardTitle}>Incompatible Ingredients</Text>
                  <Text style={s.avoidCardSub}>
                    These ingredients conflict with your skin biology
                  </Text>
                </View>
              </View>
              <View style={s.avoidTagsFull}>
                {profile.avoidList.map((a, i) => (
                  <View key={i} style={s.avoidTagFull}>
                    <Ionicons
                      name="close-circle"
                      size={13}
                      color={colors.danger}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={s.avoidTagFullText}>{a}</Text>
                  </View>
                ))}
              </View>
              <View style={s.avoidTip}>
                <Ionicons
                  name="information-circle-outline"
                  size={14}
                  color={colors.textDim}
                />
                <Text style={s.avoidTipText}>
                  Check product labels and use the Scan feature to detect
                  conflicts automatically.
                </Text>
              </View>
            </GlassCard>
          </Animated.View>
        )}

        {/* Profile Summary */}
        {profile.summary && (
          <Animated.View style={{ opacity: fadeAnim }}>
            <Text style={s.sectionLabel}>AI SKIN SUMMARY</Text>
            <GlassCard accentBorder={vibeColor + "40"}>
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
                <MaterialCommunityIcons
                  name="brain"
                  size={18}
                  color={vibeColor}
                />
                <Text style={[s.sectionLabel, { marginBottom: 0 }]}>
                  LIXUS ANALYSIS
                </Text>
              </View>
              <Text style={s.summaryText}>{profile.summary}</Text>
            </GlassCard>
          </Animated.View>
        )}

        {/* Routine Builder CTA */}
        <TouchableOpacity
          style={[s.routineBtn, { backgroundColor: vibeColor }]}
          onPress={() => setRoutineVisible(true)}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons
            name="clipboard-list-outline"
            size={20}
            color="#fff"
          />
          <Text style={s.routineBtnText}>Build My Skincare Routine</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: 0.3,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.md, gap: 0 },

  // Hero
  heroCard: {
    borderRadius: 24,
    overflow: "hidden",
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 24,
    alignItems: "center",
    backgroundColor: "rgba(18,18,26,0.4)",
  },
  heroGlow: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  heroScoreLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.textDim,
    letterSpacing: 2.5,
    marginBottom: 8,
  },
  heroScore: {
    fontSize: 80,
    fontWeight: "900",
    fontFamily: "monospace",
    lineHeight: 90,
  },
  scoreBarOuter: {
    width: 160,
    height: 6,
    borderRadius: 3,
    marginTop: 12,
    overflow: "hidden",
  },
  scoreBarFill: { height: "100%", borderRadius: 3 },
  heroBadgeRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  heroBadgeText: { fontSize: 12, fontWeight: "700" },
  lastUpdated: { fontSize: 11, color: colors.textDim, marginTop: 12 },

  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textDim,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: 10,
    marginTop: 4,
  },

  // Matrix
  matrixCard: { marginBottom: 20, padding: 20 },
  matrixRow: { flexDirection: "row", justifyContent: "space-around" },
  matrixItem: { alignItems: "center", gap: 6, flex: 1 },
  matrixLabel: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 16,
  },

  // Strengths
  strengthsCard: { marginBottom: 20 },
  strengthsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  strengthTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.safeBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  strengthText: { fontSize: 12, color: colors.safe, fontWeight: "600" },

  // Vulnerability Cards
  vulnCard: {
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
  },
  vulnCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 8,
  },
  vulnCardName: { fontSize: 15, fontWeight: "700", color: colors.text },
  vulnCardScore: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  severityBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 4,
  },
  severityBadgeText: { fontSize: 11, fontWeight: "700" },
  vulnSummary: {
    fontSize: 13,
    color: colors.textDim,
    lineHeight: 19,
    marginBottom: 10,
  },
  triggersSection: { marginTop: 4 },
  triggersLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textDim,
    letterSpacing: 1,
    marginBottom: 6,
  },
  triggerTags: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  triggerTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  triggerTagText: { fontSize: 11, fontWeight: "600" },

  // ALWAYS AVOID
  avoidCard: { marginBottom: 20 },
  avoidCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  avoidIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.dangerBg,
    justifyContent: "center",
    alignItems: "center",
  },
  avoidCardTitle: { fontSize: 15, fontWeight: "700", color: colors.danger },
  avoidCardSub: { fontSize: 12, color: colors.textDim, marginTop: 2 },
  avoidTagsFull: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  avoidTagFull: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.dangerBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.danger + "30",
  },
  avoidTagFullText: { fontSize: 13, color: colors.danger, fontWeight: "600" },
  avoidTip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.03)",
    padding: 10,
    borderRadius: 8,
  },
  avoidTipText: {
    fontSize: 12,
    color: colors.textDim,
    lineHeight: 17,
    flex: 1,
  },

  // Summary
  summaryText: { fontSize: 14, color: colors.text, lineHeight: 22 },

  // Routine CTA
  routineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 16,
    padding: 18,
    marginTop: 12,
  },
  routineBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
