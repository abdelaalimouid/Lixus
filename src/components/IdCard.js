import { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  TouchableOpacity,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, severityColor } from "../theme";
import { useVibe } from "../SkinVibeContext";
import GlassCard from "./GlassCard";

// ── Liquid Glass 2026 — Breathing Glow Tag ────────────────────────
// Each matched "Always Avoid" ingredient gets an independent #FF5A5A
// breathing-glow animation using shadow interpolation.
const GLOW_COLOR = "#FF5A5A";

function BreathingGlowTag({ label }) {
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 700,
          useNativeDriver: false,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: 700,
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const shadowOpacity = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.95],
  });
  const shadowRadius = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 20],
  });

  return (
    <Animated.View
      style={[
        s.avoidTagHit,
        {
          shadowColor: GLOW_COLOR,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity,
          shadowRadius,
          elevation: 8,
        },
      ]}
    >
      <Ionicons
        name="alert-circle"
        size={12}
        color="#fff"
        style={{ marginRight: 4 }}
      />
      <Text style={s.avoidTagTextHit}>{label}</Text>
    </Animated.View>
  );
}

// ── IdCard ─────────────────────────────────────────────────────────
export default function IdCard({ profile, flaggedIngredients, onPress }) {
  const { vibeColor } = useVibe();
  const pulseAnim = useRef(new Animated.Value(0.6)).current;
  const hapticFiredRef = useRef(false);

  useEffect(() => {
    if (!profile?.avoidList?.length) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.6,
          duration: 1200,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [profile?.avoidList?.length]);

  if (!profile) return null;

  const flagSet = new Set(
    (flaggedIngredients || []).map((f) => f.toLowerCase()),
  );
  const hitCount = [...flagSet].filter((f) =>
    profile.avoidList?.some((a) => a.toLowerCase() === f),
  ).length;

  // Fire haptic notification once when an avoid-list hit is first detected
  if (hitCount > 0 && !hapticFiredRef.current) {
    hapticFiredRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {},
    );
  }
  if (hitCount === 0) hapticFiredRef.current = false;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={onPress ? 0.82 : 1}>
      <GlassCard
        style={s.outer}
        accentBorder={hitCount > 0 ? GLOW_COLOR : vibeColor}
      >
        <View style={s.header}>
          <View style={s.badgeRow}>
            <MaterialCommunityIcons name="dna" size={14} color={vibeColor} />
            <View style={[s.badge, { backgroundColor: vibeColor + "25" }]}>
              <Text style={[s.badgeText, { color: vibeColor }]}>
                BIOLOGICAL ID
              </Text>
            </View>
          </View>
          {onPress && (
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          )}
        </View>

        <View style={s.body}>
          <Text style={s.score}>{profile.overallScore ?? "--"}</Text>
          <View style={s.meta}>
            <Text style={s.metaTitle}>Skin Health</Text>
            <Text style={s.metaLabel}>Skin Age: {profile.skinAge ?? "--"}</Text>
            {profile.vulnerabilities?.length > 0 && (
              <Text style={s.metaLabel}>
                {profile.vulnerabilities.length} concern
                {profile.vulnerabilities.length !== 1 ? "s" : ""}
              </Text>
            )}
          </View>
        </View>

        {profile.vulnerabilities?.length > 0 && (
          <View style={s.vulns}>
            {profile.vulnerabilities.map((v, i) => (
              <View
                key={i}
                style={[
                  s.vulnTag,
                  { backgroundColor: severityColor(v.severity) + "22" },
                ]}
              >
                <Text
                  style={[s.vulnText, { color: severityColor(v.severity) }]}
                >
                  {v.concern} {v.score}/100
                </Text>
              </View>
            ))}
          </View>
        )}

        {profile.avoidList?.length > 0 && (
          <Animated.View style={[s.avoidSection, { opacity: pulseAnim }]}>
            <View
              style={[
                s.avoidGlow,
                hitCount > 0 && {
                  borderLeftColor: GLOW_COLOR,
                  backgroundColor: "rgba(255,90,90,0.10)",
                  shadowColor: GLOW_COLOR,
                  shadowOpacity: 0.6,
                },
              ]}
            >
              <View style={s.avoidHeader}>
                <Ionicons
                  name="warning"
                  size={14}
                  color={hitCount > 0 ? GLOW_COLOR : colors.danger}
                />
                <Text
                  style={[s.avoidLabel, hitCount > 0 && { color: GLOW_COLOR }]}
                >
                  ALWAYS AVOID
                </Text>
                {hitCount > 0 && (
                  <View style={s.hitBadge}>
                    <Text style={s.hitBadgeText}>
                      {hitCount} hit{hitCount > 1 ? "s" : ""}!
                    </Text>
                  </View>
                )}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={s.avoidTags}>
                  {profile.avoidList.map((a, i) => {
                    const isHit = flagSet.has(a.toLowerCase());
                    // Hit ingredients: breathing glow animation
                    if (isHit) return <BreathingGlowTag key={i} label={a} />;
                    // Normal ingredients
                    return (
                      <View key={i} style={s.avoidTag}>
                        <Text style={s.avoidTagText}>{a}</Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </Animated.View>
        )}
      </GlassCard>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  outer: { marginBottom: spacing.md },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  body: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 14,
  },
  score: {
    fontSize: 52,
    fontWeight: "800",
    fontFamily: "monospace",
    color: colors.text,
    lineHeight: 56,
  },
  meta: { gap: 3, flex: 1 },
  metaTitle: { fontSize: 13, color: colors.text, fontWeight: "700" },
  metaLabel: { fontSize: 12, color: colors.textDim, fontWeight: "500" },
  vulns: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 14 },
  vulnTag: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  vulnText: { fontSize: 12, fontWeight: "600" },
  avoidSection: { marginTop: 4 },
  avoidGlow: {
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.danger,
    backgroundColor: "rgba(225, 112, 85, 0.08)",
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 4,
  },
  avoidHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  avoidLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.danger,
    letterSpacing: 1.2,
    flex: 1,
  },
  hitBadge: {
    backgroundColor: colors.danger,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  hitBadgeText: { fontSize: 10, color: "#fff", fontWeight: "800" },
  avoidTags: { flexDirection: "row", gap: 6 },
  avoidTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.dangerBg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.danger + "30",
  },
  avoidTagHit: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: GLOW_COLOR,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: GLOW_COLOR,
    transform: [{ scale: 1.05 }],
  },
  avoidTagText: { fontSize: 12, color: colors.danger, fontWeight: "600" },
  avoidTagTextHit: { fontSize: 12, color: "#fff", fontWeight: "800" },
});
