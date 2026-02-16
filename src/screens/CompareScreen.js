import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { colors, spacing, verdictColor, verdictBg } from "../theme";
import { compareProducts, findHudhudDupe } from "../api";
import { useVibe } from "../SkinVibeContext";
import ErrorModal from "../components/ErrorModal";
import GlassCard from "../components/GlassCard";

export default function CompareScreen({ navigation }) {
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const [urls, setUrls] = useState(["", ""]);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  // Hudhud state
  const [hudhudVisible, setHudhudVisible] = useState(false);
  const [hudhudLoading, setHudhudLoading] = useState(false);
  const [hudhudDupes, setHudhudDupes] = useState(null);
  const [hudhudError, setHudhudError] = useState(null);
  const [hudhudTarget, setHudhudTarget] = useState(null);

  function updateUrl(i, val) {
    const next = [...urls];
    next[i] = val;
    setUrls(next);
  }

  function addUrl() {
    if (urls.length < 5) setUrls([...urls, ""]);
  }

  function removeUrl(i) {
    if (urls.length <= 2) return;
    setUrls(urls.filter((_, idx) => idx !== i));
  }

  async function handleHudhud(productName, score) {
    setHudhudTarget(productName);
    setHudhudDupes(null);
    setHudhudError(null);
    setHudhudVisible(true);
    setHudhudLoading(true);
    try {
      const data = await findHudhudDupe(productName, score);
      setHudhudDupes(data?.dupes ?? []);
    } catch {
      setHudhudError("Could not fetch dupes. Please try again.");
    } finally {
      setHudhudLoading(false);
    }
  }

  async function handleCompare() {
    const clean = urls.map((u) => u.trim()).filter(Boolean);
    if (clean.length < 2) {
      setError({
        code: "INVALID",
        message: "Enter at least 2 product URLs to compare.",
      });
      return;
    }
    setLoading(true);
    const res = await compareProducts(clean);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setResults(res.data.ranked);
  }

  return (
    <View style={[s.wrapper, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Compare Products</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* Hudhud Modal */}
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
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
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
              {hudhudTarget && (
                <Text style={s.hudhudSubtitle}>
                  Budget 90+ matches for "{hudhudTarget}"
                </Text>
              )}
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
                  </View>
                )}
                {hudhudDupes?.map((dupe, i) => (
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
                        style={[s.altScoreBadge, { borderColor: colors.gold }]}
                      >
                        <Text style={[s.altScoreText, { color: colors.gold }]}>
                          {dupe.estimatedScore}
                        </Text>
                      </View>
                    </View>
                    {dupe.averagePrice && (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                          marginBottom: 4,
                        }}
                      >
                        <Ionicons
                          name="pricetag-outline"
                          size={11}
                          color={colors.safe}
                        />
                        <Text
                          style={{
                            fontSize: 11,
                            color: colors.safe,
                            fontWeight: "700",
                          }}
                        >
                          {dupe.averagePrice}
                        </Text>
                      </View>
                    )}
                    <Text style={s.altWhy}>{dupe.whyItsADupe}</Text>
                    {dupe.searchUrl && (
                      <TouchableOpacity
                        style={[
                          s.viewProductBtn,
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
                  </GlassCard>
                ))}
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

      <ScrollView
        style={s.container}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <ErrorModal
          visible={!!error}
          error={error}
          onDismiss={() => setError(null)}
        />

        <Text style={s.subtitle}>
          Enter 2–5 product URLs to find the safest pick for your skin
        </Text>

        {!results ? (
          <>
            {urls.map((u, i) => (
              <View key={i} style={s.urlRow}>
                <TextInput
                  style={s.input}
                  placeholder={`Product ${i + 1} URL...`}
                  placeholderTextColor={colors.textDim}
                  value={u}
                  onChangeText={(val) => updateUrl(i, val)}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
                {urls.length > 2 && (
                  <TouchableOpacity
                    onPress={() => removeUrl(i)}
                    style={s.removeBtn}
                  >
                    <Ionicons name="close" size={18} color={colors.danger} />
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {urls.length < 5 && (
              <TouchableOpacity onPress={addUrl} style={s.addBtn}>
                <Ionicons
                  name="add-circle-outline"
                  size={16}
                  color={vibeColor}
                />
                <Text style={[s.addBtnText, { color: vibeColor }]}>
                  Add Product
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                s.compareBtn,
                { backgroundColor: vibeColor },
                loading && { opacity: 0.5 },
              ]}
              onPress={handleCompare}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.compareBtnText}>Compare</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            {results.map((r, i) => {
              const vc = verdictColor(r.verdict?.clearance);
              const isFirst = i === 0;
              return (
                <GlassCard
                  key={i}
                  style={s.resultOuter}
                  accentBorder={isFirst ? colors.gold : undefined}
                >
                  {isFirst && (
                    <View style={s.crown}>
                      <Ionicons name="trophy" size={11} color={colors.gold} />
                      <Text style={s.crownText}>SAFEST PICK</Text>
                    </View>
                  )}
                  <View style={s.resultHeader}>
                    <Text style={s.rank}>#{i + 1}</Text>
                    <Text style={s.resultProduct} numberOfLines={1}>
                      {r.product?.name || r.url}
                    </Text>
                  </View>
                  <View style={s.resultScoreRow}>
                    <View style={s.scoreBar}>
                      <View
                        style={[
                          s.scoreBarFill,
                          {
                            width: `${r.verdict?.compatibilityScore || 0}%`,
                            backgroundColor: vc,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[s.resultScore, { color: vc }]}>
                      {r.verdict?.compatibilityScore}/100
                    </Text>
                  </View>
                  <View
                    style={[
                      s.verdictTag,
                      { backgroundColor: verdictBg(r.verdict?.clearance) },
                    ]}
                  >
                    <Text style={[s.verdictTagText, { color: vc }]}>
                      {r.verdict?.clearance}
                    </Text>
                  </View>
                  {r.verdict?.conflicts?.[0] && (
                    <Text style={s.topConflict}>
                      Top conflict: {r.verdict.conflicts[0].ingredient} (
                      {r.verdict.conflicts[0].severity})
                    </Text>
                  )}

                  {/* Hudhud: Find cheaper dupe */}
                  <TouchableOpacity
                    style={s.hudhudCardBtn}
                    onPress={() =>
                      handleHudhud(
                        r.product?.name || r.url,
                        r.verdict?.compatibilityScore,
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name="bird"
                      size={12}
                      color={colors.gold}
                    />
                    <Text style={s.hudhudCardBtnText}>Hudhud: Find Dupe</Text>
                  </TouchableOpacity>
                </GlassCard>
              );
            })}

            <TouchableOpacity
              style={s.resetBtn}
              onPress={() => {
                setResults(null);
                setUrls(["", ""]);
              }}
            >
              <Text style={s.resetBtnText}>Compare More</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: 40 },
  subtitle: { fontSize: 14, color: colors.textDim, marginBottom: 20 },
  urlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 14,
    color: colors.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.dangerBg,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  addBtnText: { fontWeight: "600", fontSize: 14 },
  compareBtn: {
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 16,
  },
  compareBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  resultOuter: { marginBottom: 12 },
  crown: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.goldBg,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  crownText: { fontSize: 11, fontWeight: "800", color: colors.gold },
  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  rank: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.textDim,
    fontFamily: "monospace",
  },
  resultProduct: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
  },
  resultScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  scoreBar: {
    flex: 1,
    height: 8,
    backgroundColor: colors.surface2,
    borderRadius: 4,
    overflow: "hidden",
  },
  scoreBarFill: { height: "100%", borderRadius: 4 },
  resultScore: {
    fontSize: 16,
    fontWeight: "800",
    fontFamily: "monospace",
    width: 65,
    textAlign: "right",
  },
  verdictTag: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 6,
  },
  verdictTagText: { fontSize: 11, fontWeight: "700" },
  topConflict: { fontSize: 12, color: colors.textDim, marginTop: 4 },
  resetBtn: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetBtnText: { color: colors.text, fontWeight: "600", fontSize: 15 },
  hudhudCardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.gold + "60",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  hudhudCardBtnText: { fontSize: 11, color: colors.gold, fontWeight: "700" },
  altOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  altSheet: {
    height: "75%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  altInner: { flex: 1, padding: spacing.md, paddingTop: 12 },
  altHandle: {
    width: 40,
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
    marginBottom: 8,
  },
  altTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  altClose: { fontSize: 15, color: colors.accent, fontWeight: "600" },
  hudhudSubtitle: { color: colors.textDim, fontSize: 12, marginBottom: 12 },
  altScroll: { flex: 1 },
  altScrollContent: { gap: 10, paddingBottom: 20 },
  altCenter: { alignItems: "center", paddingVertical: 40, gap: 12 },
  altSearching: { color: colors.textDim, fontSize: 14 },
  altErrorText: { color: colors.danger, fontSize: 14, textAlign: "center" },
  altCard: { marginBottom: 0 },
  altCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 6,
  },
  altBrand: {
    fontSize: 11,
    color: colors.textDim,
    fontWeight: "600",
    marginBottom: 2,
  },
  altName: { fontSize: 15, fontWeight: "700", color: colors.text },
  altScoreBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  altScoreText: { fontSize: 14, fontWeight: "800" },
  altWhy: {
    fontSize: 13,
    color: colors.textDim,
    lineHeight: 18,
    marginBottom: 8,
  },
  viewProductBtn: { borderRadius: 10, padding: 12, alignItems: "center" },
  viewProductText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  altEmpty: {
    color: colors.textDim,
    textAlign: "center",
    marginTop: 40,
    fontSize: 14,
  },
});
