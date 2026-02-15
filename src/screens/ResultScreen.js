import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Modal,
  ActivityIndicator,
  Linking,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, spacing } from "../theme";
import { useAuth } from "../AuthContext";
import { useVibe } from "../SkinVibeContext";
import { findAlternative, findHudhudDupe } from "../api";
import VerdictBadge from "../components/VerdictBadge";
import ConflictCard from "../components/ConflictCard";
import GlassCard from "../components/GlassCard";
import AdvisorChat from "../components/AdvisorChat";
import { useSafeShelf } from "../hooks/useSafeShelf";

export default function ResultScreen({ navigation, route }) {
  const { user } = useAuth();
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const { report, readOnly } = route.params || {};
  const v = report?.verdict || {};
  const p = report?.product || {};
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const [chatVisible, setChatVisible] = useState(false);
  const [altVisible, setAltVisible] = useState(false);
  const [altLoading, setAltLoading] = useState(false);
  const [alternatives, setAlternatives] = useState(null);
  const [altError, setAltError] = useState(null);
  // Hudhud dupe finder state
  const [hudhudVisible, setHudhudVisible] = useState(false);
  const [hudhudLoading, setHudhudLoading] = useState(false);
  const [hudhudDupes, setHudhudDupes] = useState(null);
  const [hudhudError, setHudhudError] = useState(null);
  const [savedDupes, setSavedDupes] = useState(new Set());

  // Safety Shelf hook (replaces inline AsyncStorage logic)
  const { addToShelf, autoSave, isOnShelf } = useSafeShelf(user?.id);
  const [savedToShelf, setSavedToShelf] = useState(false);
  const isAutoSaved = v.compatibilityScore != null && v.compatibilityScore > 85;

  useEffect(() => {
    if (!readOnly) {
      saveToVault();
      // Auto-save products scoring > 85 to Safety Shelf
      if (isAutoSaved && report) {
        autoSave({
          productName: p.name,
          verdict: v.clearance,
          score: v.compatibilityScore,
          timestamp: report.meta?.timestamp || new Date().toISOString(),
          conflicts: v.conflicts?.length || 0,
          conflictIngredients: v.conflicts?.map((c) => c.ingredient) || [],
        });
        setSavedToShelf(true);
      }
      try {
        const hapticType =
          v.clearance === "SAFE"
            ? Haptics.NotificationFeedbackType.Success
            : v.clearance === "CAUTION"
              ? Haptics.NotificationFeedbackType.Warning
              : Haptics.NotificationFeedbackType.Error;
        Haptics.notificationAsync(hapticType);
      } catch {}
    }
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  async function saveToVault() {
    if (!user?.id || !report) return;
    try {
      const key = `vault_${user.id}`;
      const stored = await AsyncStorage.getItem(key);
      const vault = stored ? JSON.parse(stored) : [];
      vault.push({
        productName: p.name,
        url: "",
        verdict: v.clearance,
        score: v.compatibilityScore,
        timestamp: report.meta?.timestamp || new Date().toISOString(),
        conflicts: v.conflicts?.length || 0,
        conflictIngredients: v.conflicts?.map((c) => c.ingredient) || [],
        report, // full analysis — used by Vault Log detail view
      });
      await AsyncStorage.setItem(key, JSON.stringify(vault));
    } catch {}
  }

  async function saveToShelf() {
    if (!user?.id || !report) return;
    const item = {
      productName: p.name,
      verdict: v.clearance,
      score: v.compatibilityScore,
      timestamp: report.meta?.timestamp || new Date().toISOString(),
      conflicts: v.conflicts?.length || 0,
      conflictIngredients: v.conflicts?.map((c) => c.ingredient) || [],
    };
    const added = addToShelf(item);
    if (!added) {
      Alert.alert("Already Saved", "This product is already on your shelf.");
      return;
    }
    setSavedToShelf(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
  }

  async function handleFindAlternative() {
    setAltVisible(true);
    if (alternatives) return;
    setAltLoading(true);
    setAltError(null);
    const res = await findAlternative(p.name, v.conflicts, null);
    setAltLoading(false);
    if (res.ok) {
      setAlternatives(res.data.alternatives || []);
    } else {
      setAltError(res.error?.message || "Failed to find alternatives.");
    }
  }

  async function handleHudhud() {
    setHudhudVisible(true);
    if (hudhudDupes) return;
    setHudhudLoading(true);
    setHudhudError(null);
    const res = await findHudhudDupe(p.name, v.compatibilityScore);
    setHudhudLoading(false);
    if (res.ok) {
      setHudhudDupes(res.data.dupes || []);
    } else {
      setHudhudError(res.error?.message || "Failed to find dupes.");
    }
  }

  if (!report) {
    return (
      <View
        style={[
          s.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <Text style={{ color: colors.textDim }}>No report data</Text>
      </View>
    );
  }

  const showAlternativeBtn =
    v.compatibilityScore != null && v.compatibilityScore < 70;

  return (
    <View style={[s.wrapper, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.topHeader}>
        <TouchableOpacity
          style={s.headerBackBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <View style={s.topHeaderCenter}>
          <Text style={s.topHeaderTitle} numberOfLines={1}>
            {p.name || "Result"}
          </Text>
          {readOnly ? (
            <View style={s.autoSavedBadge}>
              <Ionicons name="time-outline" size={9} color={colors.textDim} />
              <Text style={[s.autoSavedText, { color: colors.textDim }]}>Vault Record</Text>
            </View>
          ) : isAutoSaved ? (
            <View style={s.autoSavedBadge}>
              <Ionicons name="shield-checkmark" size={9} color={colors.safe} />
              <Text style={s.autoSavedText}>Auto-saved to Safety Shelf</Text>
            </View>
          ) : null}
        </View>
        <TouchableOpacity
          style={[s.shelfBtn, savedToShelf && s.shelfBtnSaved]}
          onPress={saveToShelf}
        >
          <Ionicons
            name={savedToShelf ? "bookmark" : "bookmark-outline"}
            size={22}
            color={savedToShelf ? colors.accent : colors.textDim}
          />
        </TouchableOpacity>
      </View>

      <ScrollView style={s.container} contentContainerStyle={s.content}>
        <AdvisorChat
          visible={chatVisible}
          onClose={() => setChatVisible(false)}
          report={report}
        />

        {/* ── Safe Alternatives Modal ── */}
        <Modal visible={altVisible} animationType="slide" transparent>
          <View style={s.altOverlay}>
            <View style={s.altSheet}>
              <BlurView
                intensity={60}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
              <View style={s.altInner}>
                <View style={s.altHandle} />
                <View style={s.altHeader}>
                  <Text style={s.altTitle}>Safe Alternatives</Text>
                  <TouchableOpacity onPress={() => setAltVisible(false)}>
                    <Text style={s.altClose}>Done</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView
                  style={s.altScroll}
                  contentContainerStyle={s.altScrollContent}
                >
                  {altLoading && (
                    <View style={s.altCenter}>
                      <ActivityIndicator color={vibeColor} size="large" />
                      <Text style={s.altSearching}>
                        Searching for safe alternatives...
                      </Text>
                    </View>
                  )}
                  {altError && (
                    <View style={s.altCenter}>
                      <Text style={s.altErrorText}>{altError}</Text>
                      <TouchableOpacity
                        style={[s.retryBtn, { borderColor: vibeColor }]}
                        onPress={() => {
                          setAlternatives(null);
                          handleFindAlternative();
                        }}
                      >
                        <Text style={[s.retryBtnText, { color: vibeColor }]}>
                          Retry
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {alternatives?.map((alt, i) => (
                    <GlassCard
                      key={i}
                      style={s.altCard}
                      accentBorder={colors.safe}
                    >
                      <View style={s.altCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.altBrand}>{alt.brand}</Text>
                          <Text style={s.altName}>{alt.name}</Text>
                        </View>
                        <View style={s.altScoreBadge}>
                          <Text style={s.altScoreText}>
                            {alt.estimatedScore}
                          </Text>
                        </View>
                      </View>
                      <Text style={s.altWhy}>{alt.whySafe}</Text>
                      {alt.keyIngredients?.length > 0 && (
                        <View style={s.altIngredients}>
                          {alt.keyIngredients.map((ing, j) => (
                            <View key={j} style={s.altIngTag}>
                              <Text style={s.altIngText}>{ing}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {alt.searchUrl && (
                        <TouchableOpacity
                          style={[
                            s.viewProductBtn,
                            { backgroundColor: vibeColor },
                          ]}
                          onPress={() =>
                            Linking.openURL(alt.searchUrl).catch(() => {})
                          }
                        >
                          <Text style={s.viewProductText}>View Product</Text>
                        </TouchableOpacity>
                      )}
                    </GlassCard>
                  ))}
                  {alternatives?.length === 0 && !altLoading && (
                    <Text style={s.altEmpty}>
                      No alternatives found. Try again later.
                    </Text>
                  )}
                </ScrollView>
              </View>
            </View>
          </View>
        </Modal>

        {/* ── Hudhud: Find Cheaper 90+ Match Modal ── */}
        <Modal visible={hudhudVisible} animationType="slide" transparent>
          <View style={s.altOverlay}>
            <View style={s.altSheet}>
              <BlurView
                intensity={60}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
              <View style={s.altInner}>
                <View style={s.altHandle} />
                <View style={s.altHeader}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="bird"
                      size={18}
                      color={colors.gold}
                    />
                    <Text style={[s.altTitle, { color: colors.gold }]}>
                      Hudhud Dupes
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setHudhudVisible(false)}>
                    <Text style={s.altClose}>Done</Text>
                  </TouchableOpacity>
                </View>
                <Text style={s.hudhudSubtitle}>
                  Affordable 90+ scoring matches for your skin profile
                </Text>
                <ScrollView
                  style={s.altScroll}
                  contentContainerStyle={s.altScrollContent}
                >
                  {hudhudLoading && (
                    <View style={s.altCenter}>
                      <ActivityIndicator color={colors.gold} size="large" />
                      <Text style={s.altSearching}>
                        Searching for budget dupes...
                      </Text>
                    </View>
                  )}
                  {hudhudError && (
                    <View style={s.altCenter}>
                      <Text style={s.altErrorText}>{hudhudError}</Text>
                      <TouchableOpacity
                        style={[s.retryBtn, { borderColor: colors.gold }]}
                        onPress={() => {
                          setHudhudDupes(null);
                          handleHudhud();
                        }}
                      >
                        <Text style={[s.retryBtnText, { color: colors.gold }]}>
                          Retry
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {hudhudDupes?.map((dupe, i) => {
                    const isSavedDupe = savedDupes.has(i);
                    return (
                      <GlassCard
                        key={i}
                        style={s.altCard}
                        accentBorder={colors.gold + "80"}
                      >
                        <View style={s.altCardHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.altBrand}>{dupe.brand}</Text>
                            <Text style={s.altName}>{dupe.name}</Text>
                          </View>
                          <View
                            style={[
                              s.altScoreBadge,
                              { borderColor: colors.gold },
                            ]}
                          >
                            <Text
                              style={[s.altScoreText, { color: colors.gold }]}
                            >
                              {dupe.estimatedScore}
                            </Text>
                          </View>
                        </View>
                        {dupe.averagePrice && (
                          <View style={s.hudhudPriceBadge}>
                            <Ionicons
                              name="pricetag-outline"
                              size={11}
                              color={colors.safe}
                            />
                            <Text style={s.hudhudPriceText}>
                              {dupe.averagePrice}
                            </Text>
                          </View>
                        )}
                        <Text style={s.altWhy}>{dupe.whyItsADupe}</Text>
                        {dupe.keyIngredients?.length > 0 && (
                          <View style={s.altIngredients}>
                            {dupe.keyIngredients.map((ing, j) => (
                              <View key={j} style={s.altIngTag}>
                                <Text style={s.altIngText}>{ing}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                        <View style={s.dupeBtnRow}>
                          {dupe.searchUrl && (
                            <TouchableOpacity
                              style={[
                                s.viewProductBtn,
                                s.dupeBtnFlex,
                                { backgroundColor: colors.gold },
                              ]}
                              onPress={() =>
                                Linking.openURL(dupe.searchUrl).catch(() => {})
                              }
                            >
                              <Text style={[s.viewProductText, { color: "#000" }]}>
                                View Product
                              </Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={[
                              s.viewProductBtn,
                              s.dupeSaveBtn,
                              isSavedDupe && s.dupeSaveBtnSaved,
                            ]}
                            onPress={() => {
                              if (isSavedDupe) return;
                              addToShelf({
                                productName: dupe.name
                                  ? `${dupe.brand ? dupe.brand + " " : ""}${dupe.name}`
                                  : dupe.brand || "Hudhud Dupe",
                                verdict: "SAFE",
                                score: dupe.estimatedScore ?? 90,
                                timestamp: new Date().toISOString(),
                                conflicts: 0,
                                conflictIngredients: [],
                              });
                              setSavedDupes((prev) => new Set([...prev, i]));
                              Haptics.notificationAsync(
                                Haptics.NotificationFeedbackType.Success,
                              ).catch(() => {});
                            }}
                          >
                            <Ionicons
                              name={isSavedDupe ? "bookmark" : "bookmark-outline"}
                              size={14}
                              color={isSavedDupe ? colors.safe : colors.textDim}
                            />
                            <Text
                              style={[
                                s.viewProductText,
                                { color: isSavedDupe ? colors.safe : colors.textDim },
                              ]}
                            >
                              {isSavedDupe ? "Saved" : "Save to Shelf"}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </GlassCard>
                    );
                  })}
                  {hudhudDupes?.length === 0 && !hudhudLoading && (
                    <Text style={s.altEmpty}>
                      No dupes found. Try again later.
                    </Text>
                  )}
                </ScrollView>
              </View>
            </View>
          </View>
        </Modal>

        <Animated.View
          style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }] }}
        >
          <VerdictBadge
            clearance={v.clearance}
            score={v.compatibilityScore}
            productName={p.name}
          />
        </Animated.View>

        <TouchableOpacity
          style={[s.whyBtn, { borderColor: vibeColor + "60" }]}
          onPress={() => setChatVisible(true)}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={15}
            color={vibeColor}
          />
          <Text style={[s.whyBtnText, { color: vibeColor }]}>
            Why this score?
          </Text>
        </TouchableOpacity>

        {v.conflicts?.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>BIOLOGICAL CONFLICTS</Text>
            {v.conflicts.map((c, i) => (
              <ConflictCard key={i} conflict={c} />
            ))}
          </View>
        )}

        <View style={s.section}>
          <Text style={s.sectionLabel}>FRAUD ASSESSMENT</Text>
          <GlassCard>
            <View style={s.fraudRow}>
              <Text style={s.infoLabel}>Risk Level</Text>
              <Text
                style={[
                  s.infoValue,
                  {
                    color:
                      p.fraudRisk === "Low"
                        ? colors.safe
                        : p.fraudRisk === "Medium"
                          ? colors.caution
                          : colors.danger,
                  },
                ]}
              >
                {p.fraudRisk}
              </Text>
            </View>
            {p.fraudReasoning ? (
              <Text style={s.reasoning}>{p.fraudReasoning}</Text>
            ) : null}
          </GlassCard>
        </View>

        {v.safeIngredients?.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>BENEFICIAL INGREDIENTS</Text>
            <View style={s.tags}>
              {v.safeIngredients.map((ing, i) => (
                <View key={i} style={s.safeTag}>
                  <Text style={s.safeTagText}>
                    {typeof ing === "string"
                      ? ing
                      : ing.ingredient || ing.name || ""}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {v.recommendation ? (
          <View style={s.section}>
            <Text style={s.sectionLabel}>RECOMMENDATION</Text>
            <GlassCard accentBorder={colors.accent}>
              <Text style={s.recoText}>{v.recommendation}</Text>
            </GlassCard>
          </View>
        ) : null}

        {/* Find Safe Alternative (shown when score < 70) */}
        {showAlternativeBtn && (
          <TouchableOpacity
            style={[s.altBtn, { backgroundColor: colors.safe }]}
            onPress={handleFindAlternative}
          >
            <Ionicons name="shield-checkmark-outline" size={16} color="#fff" />
            <Text style={s.altBtnText}>Find Safe Alternative</Text>
          </TouchableOpacity>
        )}

        {/* Hudhud: Find a cheaper 90+ Match (always visible) */}
        <TouchableOpacity style={[s.hudhudBtn]} onPress={handleHudhud}>
          <MaterialCommunityIcons name="bird" size={16} color={colors.gold} />
          <Text style={s.hudhudBtnText}>Hudhud: Find a cheaper 90+ Match</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: colors.bg },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  headerBackBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  topHeaderCenter: {
    flex: 1,
    alignItems: "center",
    marginHorizontal: 4,
  },
  topHeaderTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  shelfBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  shelfBtnSaved: {},
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, paddingTop: 20, paddingBottom: 40 },
  section: { marginBottom: 20 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textDim,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  whyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 20,
    backgroundColor: "rgba(108, 92, 231, 0.08)",
  },
  whyBtnText: { fontSize: 14, fontWeight: "700" },
  fraudRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoLabel: { fontSize: 14, color: colors.text, fontWeight: "500" },
  infoValue: { fontSize: 16, fontWeight: "700" },
  reasoning: {
    fontSize: 13,
    color: colors.textDim,
    lineHeight: 19,
    marginTop: 8,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  safeTag: {
    backgroundColor: colors.safeBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  safeTagText: { fontSize: 12, color: colors.safe, fontWeight: "600" },
  recoText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  altBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  altBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  altOverlay: { flex: 1, justifyContent: "flex-end" },
  altSheet: {
    height: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    backgroundColor: "rgba(10, 10, 15, 0.92)",
  },
  altInner: { flex: 1, padding: spacing.md },
  altHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: 16,
  },
  altHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  altTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  altClose: { fontSize: 15, fontWeight: "600", color: colors.textDim },
  altScroll: { flex: 1 },
  altScrollContent: { paddingBottom: 20 },
  altCenter: { alignItems: "center", paddingTop: 40 },
  altSearching: { color: colors.textDim, marginTop: 16, fontSize: 14 },
  altErrorText: {
    color: colors.danger,
    fontSize: 14,
    textAlign: "center",
    marginBottom: 16,
  },
  retryBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  retryBtnText: { fontWeight: "600", fontSize: 14 },
  altCard: { marginBottom: 16 },
  altCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  altBrand: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textDim,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  altName: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginTop: 2,
  },
  altScoreBadge: {
    backgroundColor: colors.safeBg,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  altScoreText: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.safe,
    fontFamily: "monospace",
  },
  altWhy: {
    fontSize: 13,
    color: colors.textDim,
    lineHeight: 19,
    marginBottom: 10,
  },
  altIngredients: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginBottom: 12,
  },
  altIngTag: {
    backgroundColor: colors.safeBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  altIngText: { fontSize: 10, color: colors.safe, fontWeight: "600" },
  viewProductBtn: { borderRadius: 10, padding: 12, alignItems: "center" },
  viewProductText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  dupeBtnRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  dupeBtnFlex: { flex: 1 },
  dupeSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.textDim + "50",
    backgroundColor: "transparent",
  },
  dupeSaveBtnSaved: { borderColor: colors.safe + "60" },
  altEmpty: {
    color: colors.textDim,
    textAlign: "center",
    marginTop: 40,
    fontSize: 14,
  },
  autoSavedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 2,
  },
  autoSavedText: {
    fontSize: 9,
    color: colors.safe,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  hudhudBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.gold + "80",
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 18,
    marginTop: 12,
    marginBottom: 32,
  },
  hudhudBtnText: {
    color: colors.gold,
    fontWeight: "700",
    fontSize: 14,
    letterSpacing: 0.2,
  },
  hudhudSubtitle: {
    color: colors.textDim,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 12,
    marginTop: -4,
    paddingHorizontal: 20,
  },
  hudhudPriceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  hudhudPriceText: {
    fontSize: 11,
    color: colors.safe,
    fontWeight: "700",
  },
});
