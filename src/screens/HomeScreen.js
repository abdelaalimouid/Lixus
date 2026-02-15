import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing, verdictColor } from "../theme";
import { getTrackerHistory, getProfile as fetchProfile } from "../api";
import { useAuth } from "../AuthContext";
import { useVibe } from "../SkinVibeContext";
import IdCard from "../components/IdCard";
import GlassCard from "../components/GlassCard";
import { useSafeShelf } from "../hooks/useSafeShelf";

function timeAgo(ts) {
  const diff = (Date.now() - new Date(ts).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const SKIN_TIPS = {
  acne: "Look for non-comedogenic formulas today and avoid touching your face.",
  redness:
    "Avoid products with fragrance or alcohol — they can trigger flare-ups.",
  moisture:
    "Apply a lightweight hydrating serum before moisturizer for best absorption.",
  oiliness:
    "Use a gentle, foaming cleanser to keep pores clear without over-stripping.",
  texture:
    "Chemical exfoliants (AHA/BHA) help refine texture — use 2-3x per week.",
  pore: "Niacinamide can visibly minimize pores over consistent use.",
  firmness:
    "Retinol and Vitamin C are your best friends for firming and brightening.",
  wrinkle: "SPF 30+ daily is the single most effective anti-aging step.",
  dark_circle:
    "Caffeine eye creams help temporarily — consistent sleep matters most.",
  radiance: "Vitamin C serum in the morning can significantly boost glow.",
};

function getDailyTip(vulnerabilities) {
  if (!vulnerabilities?.length) {
    return {
      icon: "bulb-outline",
      color: colors.safe,
      text: "Your skin looks great! Keep up your current routine and stay consistent.",
    };
  }
  const topConcern = vulnerabilities[0]?.concern?.toLowerCase() || "";
  const match = Object.keys(SKIN_TIPS).find((k) => topConcern.includes(k));
  const tip = match
    ? SKIN_TIPS[match]
    : "Stay hydrated and always apply SPF before going outside.";
  return { icon: "bulb-outline", color: colors.caution, text: tip };
}

export default function HomeScreen({ navigation }) {
  const { user, profile, setProfile, signOut } = useAuth();
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const { safeProducts } = useSafeShelf(user?.id);
  const [vault, setVault] = useState([]);
  const [sparkline, setSparkline] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const profileRes = await fetchProfile();
    if (profileRes.ok) {
      setProfile(profileRes.data);
    }

    const histRes = await getTrackerHistory();
    if (histRes.ok) {
      setSparkline(histRes.data.history.slice(-5).map((h) => h.overallScore));
    }

    try {
      const key = `vault_${user?.id || "default"}`;
      const stored = await AsyncStorage.getItem(key);
      if (stored) setVault(JSON.parse(stored));
    } catch {}
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", loadData);
    return unsub;
  }, [navigation, loadData]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // Get last-scanned product's conflict ingredients to highlight on IdCard
  const lastVaultItem = vault.length > 0 ? vault[vault.length - 1] : null;
  const flaggedIngredients = lastVaultItem?.conflictIngredients || [];

  const maxScore = sparkline.length ? Math.max(...sparkline) : 100;
  const sparkHeight = 40;
  const dailyTip = getDailyTip(profile?.vulnerabilities);

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={[s.content, { paddingTop: insets.top + 16 }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={vibeColor}
        />
      }
    >
      {/* Header */}
      <View style={s.header}>
        <View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[s.logo, { color: vibeColor }]}>LIXUS</Text>
            {safeProducts.length > 0 && (
              <TouchableOpacity
                style={s.safeShelfBadge}
                onPress={() => navigation.navigate("ShelfTab")}
              >
                <Ionicons
                  name="shield-checkmark"
                  size={10}
                  color={colors.safe}
                />
                <Text style={s.safeShelfBadgeText}>
                  {safeProducts.length} safe 85+
                </Text>
              </TouchableOpacity>
            )}
          </View>
          <Text style={s.greeting}>
            {user?.name
              ? `Hi, ${user.name.split(" ")[0]}`
              : "Your Skin Dashboard"}
          </Text>
        </View>
        <TouchableOpacity onPress={signOut} style={s.signOutBtn} hitSlop={8}>
          <Ionicons name="log-out-outline" size={22} color={colors.textDim} />
        </TouchableOpacity>
      </View>

      {/* Biological ID Card — tappable */}
      <IdCard
        profile={profile}
        flaggedIngredients={flaggedIngredients}
        onPress={() => navigation.navigate("BiologicalId")}
      />

      {/* Daily Tip */}
      <GlassCard style={s.tipCard}>
        <View style={s.tipRow}>
          <View
            style={[
              s.tipIconCircle,
              { backgroundColor: dailyTip.color + "20" },
            ]}
          >
            <Ionicons name={dailyTip.icon} size={18} color={dailyTip.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.tipLabel}>TODAY'S TIP</Text>
            <Text style={s.tipText}>{dailyTip.text}</Text>
          </View>
        </View>
      </GlassCard>

      {/* Sparkline */}
      {sparkline.length > 1 && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate("TrackerTab")}
        >
          <GlassCard style={s.sparkOuter}>
            <Text style={s.sparkLabel}>SKIN SCORE TREND</Text>
            <View style={s.sparkRow}>
              {sparkline.map((val, i) => (
                <View key={i} style={s.sparkBarWrapper}>
                  <View
                    style={[
                      s.sparkBar,
                      {
                        height: (val / maxScore) * sparkHeight,
                        backgroundColor:
                          val >= 70
                            ? colors.safe
                            : val >= 40
                              ? colors.caution
                              : colors.danger,
                      },
                    ]}
                  />
                  <Text style={s.sparkVal}>{val}</Text>
                </View>
              ))}
            </View>
          </GlassCard>
        </TouchableOpacity>
      )}

      {/* Quick Actions — Row 1: 4 cards */}
      <Text style={[s.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>Quick Actions</Text>
      <View style={s.quickActions}>
        {[
          { icon: "atom", lib: "mcc", label: "Scan", nav: "ScanTab" },
          { icon: "radar", lib: "mcc", label: "Live Sentry", nav: "LiveSentry", active: true },
          { icon: "git-compare-outline", lib: "ion", label: "Compare", nav: "Compare" },
          { icon: "bar-chart-outline", lib: "ion", label: "Tracker", nav: "TrackerTab" },
        ].map(({ icon, lib, label, nav, active }) => (
          <TouchableOpacity
            key={nav}
            style={s.actionWrap}
            onPress={() => navigation.navigate(nav)}
            activeOpacity={0.7}
          >
            <View
              style={[
                s.actionBtn,
                {
                  borderColor: active ? vibeColor + "80" : vibeColor + "2E",
                  shadowColor: vibeColor,
                },
              ]}
            >
              <View
                style={[
                  s.actionBtnBg,
                  { backgroundColor: active ? vibeColor + "14" : vibeColor + "08" },
                ]}
              />
              <View
                style={[
                  s.actionIconCircle,
                  { backgroundColor: vibeColor + "1A" },
                ]}
              >
                {lib === "mcc" ? (
                  <MaterialCommunityIcons name={icon} size={24} color={vibeColor} />
                ) : (
                  <Ionicons name={icon} size={24} color={vibeColor} />
                )}
              </View>
              <Text
                style={s.actionLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {label}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Quick Actions — Row 2: Safety Shelf (full width) */}
      <TouchableOpacity
        style={{ marginTop: 20 }}
        onPress={() => navigation.navigate("ShelfTab")}
      >
        <GlassCard style={s.shelfActionCard} accentBorder={colors.safe + "60"}>
          <View style={s.shelfActionLeft}>
            <Ionicons name="shield-checkmark" size={22} color={colors.safe} />
            <View>
              <Text style={s.shelfActionTitle}>Safety Shelf</Text>
              <Text style={s.shelfActionSub}>
                {safeProducts.length > 0
                  ? `${safeProducts.length} product${safeProducts.length > 1 ? "s" : ""} scoring 85+`
                  : "Products scoring 85+ auto-saved here"}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
        </GlassCard>
      </TouchableOpacity>

      {/* Vault Log */}
      <View style={s.vaultHeader}>
        <Text style={s.sectionTitle}>Vault Log</Text>
        {vault.length > 5 && (
          <TouchableOpacity onPress={() => navigation.navigate("Vault")}>
            <Text style={[s.seeAll, { color: vibeColor }]}>See all {vault.length} →</Text>
          </TouchableOpacity>
        )}
      </View>
      {vault.length === 0 ? (
        <GlassCard>
          <Text style={s.emptyText}>No scans yet. Start scanning!</Text>
        </GlassCard>
      ) : (
        vault
          .slice()
          .reverse()
          .slice(0, 5)
          .map((item, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={item.report ? 0.7 : 1}
              onPress={() => {
                if (item.report) {
                  navigation.navigate("Result", { report: item.report, readOnly: true });
                }
              }}
            >
              <GlassCard style={s.vaultOuter}>
                <View style={s.vaultRow}>
                  <View
                    style={[
                      s.verdictDot,
                      { backgroundColor: verdictColor(item.verdict) },
                    ]}
                  />
                  <View style={s.vaultInfo}>
                    <Text style={s.vaultProduct} numberOfLines={1}>
                      {item.productName || item.url}
                    </Text>
                    <Text style={s.vaultTime}>{timeAgo(item.timestamp)}</Text>
                  </View>
                  <View style={s.vaultScoreRow}>
                    <Text
                      style={[s.vaultScore, { color: verdictColor(item.verdict) }]}
                    >
                      {item.score}/100
                    </Text>
                    {item.report && (
                      <Ionicons name="chevron-forward" size={14} color={colors.textDim} style={{ marginLeft: 4 }} />
                    )}
                  </View>
                </View>
              </GlassCard>
            </TouchableOpacity>
          ))
      )}
      {vault.length > 5 && (
        <TouchableOpacity
          style={s.seeAllBtn}
          onPress={() => navigation.navigate("Vault")}
          activeOpacity={0.7}
        >
          <Text style={[s.seeAllBtnText, { color: vibeColor }]}>View All {vault.length} Records</Text>
          <Ionicons name="arrow-forward" size={14} color={vibeColor} />
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, paddingBottom: 40 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  logo: { fontSize: 22, fontWeight: "900", letterSpacing: 4 },
  greeting: { fontSize: 14, color: colors.textDim, marginTop: 2 },
  signOutBtn: { padding: 8 },
  safeShelfBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.safe + "20",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  safeShelfBadgeText: { fontSize: 10, color: colors.safe, fontWeight: "700" },
  shelfActionCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  shelfActionLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  shelfActionTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  shelfActionSub: { fontSize: 11, color: colors.textDim, marginTop: 2 },
  tipCard: { marginBottom: 16 },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  tipIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  tipLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: colors.textDim,
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  tipText: { fontSize: 13, color: colors.text, lineHeight: 19 },
  vaultHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textDim,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  seeAll: { fontSize: 12, fontWeight: "700" },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  seeAllBtnText: { fontSize: 13, fontWeight: "700" },
  quickActions: { flexDirection: "row", gap: 10 },
  actionWrap: { flex: 1 },
  actionBtn: {
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: "rgba(10,10,14,0.85)",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  actionBtnBg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    letterSpacing: 0.4,
    lineHeight: 14,
  },
  sparkOuter: { marginBottom: 4 },
  sparkLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textDim,
    letterSpacing: 1,
    marginBottom: 10,
  },
  sparkRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    height: 52,
  },
  sparkBarWrapper: { alignItems: "center", gap: 4 },
  sparkBar: { width: 20, borderRadius: 4 },
  sparkVal: { fontSize: 10, color: colors.textDim, fontWeight: "600" },
  emptyText: { color: colors.textDim, fontSize: 13, textAlign: "center" },
  vaultOuter: { marginBottom: 6 },
  vaultRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  verdictDot: { width: 10, height: 10, borderRadius: 5 },
  vaultInfo: { flex: 1 },
  vaultProduct: { fontSize: 13, fontWeight: "600", color: colors.text },
  vaultTime: { fontSize: 11, color: colors.textDim, marginTop: 2 },
  vaultScore: { fontSize: 16, fontWeight: "800", fontFamily: "monospace" },
  vaultScoreRow: { flexDirection: "row", alignItems: "center" },
});
