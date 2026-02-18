import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { colors, spacing, verdictColor, verdictBg } from "../theme";
import { useAuth } from "../AuthContext";
import { useVibe } from "../SkinVibeContext";
import GlassCard from "../components/GlassCard";
import { findHudhudDupe } from "../api";
import { useSafeShelf } from "../hooks/useSafeShelf";

const FILTERS = ["ALL", "SAFE 85+", "SAFE", "CAUTION", "DANGER"];

export default function ShelfScreen({ navigation }) {
  const { user } = useAuth();
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const { shelf, safeProducts, loaded, load, removeFromShelf } = useSafeShelf(
    user?.id,
  );
  const [filter, setFilter] = useState("ALL");

  // Hudhud state
  const [hudhudVisible, setHudhudVisible] = useState(false);
  const [hudhudLoading, setHudhudLoading] = useState(false);
  const [hudhudDupes, setHudhudDupes] = useState(null);
  const [hudhudError, setHudhudError] = useState(null);
  const [hudhudProduct, setHudhudProduct] = useState(null);

  useEffect(() => {
    const unsub = navigation.addListener("focus", load);
    return unsub;
  }, [navigation, load]);

  async function handleRemove(item) {
    Alert.alert("Remove from Shelf", "Remove this product from your shelf?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          removeFromShelf(
            (i) =>
              i.productName === item.productName &&
              i.timestamp === item.timestamp,
          ),
      },
    ]);
  }

  async function handleHudhud(item) {
    setHudhudProduct(item);
    setHudhudDupes(null);
    setHudhudError(null);
    setHudhudVisible(true);
    setHudhudLoading(true);
    try {
      const data = await findHudhudDupe(item.productName, item.score);
      setHudhudDupes(data?.dupes ?? []);
    } catch (e) {
      setHudhudError("Could not fetch dupes. Please try again.");
    } finally {
      setHudhudLoading(false);
    }
  }

  function timeAgo(ts) {
    const diff = (Date.now() - new Date(ts).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  }

  const filteredShelf = (() => {
    if (filter === "SAFE 85+")
      return [...shelf].filter((i) => (i.score ?? 0) > 85).reverse();
    if (filter === "ALL") return [...shelf].reverse();
    return [...shelf].filter((i) => i.verdict === filter).reverse();
  })();

  if (!loaded) {
    return (
      <View style={[s.container, { paddingTop: insets.top + 8 }]}>
        <ActivityIndicator color={vibeColor} size="large" style={{ flex: 1 }} />
      </View>
    );
  }

  return (
    <View style={[s.container, { paddingTop: insets.top + 8 }]}>
      {/* ── Header ── */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <Ionicons name="bookmarks" size={20} color={vibeColor} />
          <Text style={[s.headerTitle, { color: vibeColor }]}>My Shelf</Text>
        </View>
        <View style={s.headerRight}>
          {safeProducts.length > 0 && (
            <View style={s.safeBadge}>
              <Ionicons name="shield-checkmark" size={10} color={colors.safe} />
              <Text style={s.safeBadgeText}>
                {safeProducts.length} safe 85+
              </Text>
            </View>
          )}
          <Text style={s.headerCount}>{shelf.length} saved</Text>
        </View>
      </View>

      {/* ── Filter Pills ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.filterScroll}
        contentContainerStyle={s.filterRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f;
          const fc =
            f === "ALL"
              ? vibeColor
              : f === "SAFE 85+"
                ? colors.safe
                : verdictColor(f);
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              style={[
                s.filterPill,
                active && { backgroundColor: fc + "20", borderColor: fc },
              ]}
            >
              {f === "SAFE 85+" && (
                <Ionicons
                  name="shield-checkmark"
                  size={10}
                  color={active ? colors.safe : colors.textDim}
                />
              )}
              {f !== "ALL" && f !== "SAFE 85+" && (
                <View style={[s.filterDot, { backgroundColor: fc }]} />
              )}
              <Text
                style={[
                  s.filterText,
                  active && { color: fc, fontWeight: "700" },
                ]}
              >
                {f}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── Hudhud Bottom Sheet Modal ── */}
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
              {hudhudProduct && (
                <Text style={s.hudhudSubtitle}>
                  Budget 90+ matches for "{hudhudProduct.productName}"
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
                    <TouchableOpacity
                      style={[s.retryBtn, { borderColor: colors.gold }]}
                      onPress={() =>
                        hudhudProduct && handleHudhud(hudhudProduct)
                      }
                    >
                      <Text style={[s.retryBtnText, { color: colors.gold }]}>
                        Retry
                      </Text>
                    </TouchableOpacity>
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

      {/* ── Empty State ── */}
      {filteredShelf.length === 0 ? (
        <View style={s.empty}>
          <Ionicons
            name="bookmarks-outline"
            size={48}
            color={colors.textDim + "60"}
          />
          <Text style={s.emptyTitle}>
            {filter === "ALL"
              ? "Your shelf is empty"
              : filter === "SAFE 85+"
                ? "No SAFE 85+ products yet"
                : `No ${filter} products saved`}
          </Text>
          <Text style={s.emptyText}>
            {filter === "SAFE 85+"
              ? "Products scoring above 85 are auto-saved here."
              : "Save products from your scan results to track your approved and avoided items."}
          </Text>
          <TouchableOpacity
            style={[s.emptyBtn, { borderColor: vibeColor + "60" }]}
            onPress={() => navigation.navigate("ScanTab")}
          >
            <Ionicons name="scan" size={15} color={vibeColor} />
            <Text style={[s.emptyBtnText, { color: vibeColor }]}>
              Scan a Product
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={s.list}
          contentContainerStyle={[
            s.listContent,
            { paddingBottom: insets.bottom + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {filteredShelf.map((item, i) => {
            const vc = verdictColor(item.verdict);
            const vbg = verdictBg(item.verdict);
            const isSafe85 = (item.score ?? 0) > 85;

            return (
              <GlassCard key={i} style={s.card} accentBorder={vc + "40"}>
                <View style={s.cardTop}>
                  {/* Score circle */}
                  <View style={[s.scoreBall, { borderColor: vc }]}>
                    <Text style={[s.scoreNum, { color: vc }]}>
                      {item.score ?? "--"}
                    </Text>
                  </View>

                  <View style={s.cardMid}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Text style={s.productName} numberOfLines={2}>
                        {item.productName || "Unknown Product"}
                      </Text>
                      {isSafe85 && (
                        <Ionicons
                          name="shield-checkmark"
                          size={13}
                          color={colors.safe}
                        />
                      )}
                    </View>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <View style={[s.verdictPill, { backgroundColor: vbg }]}>
                        <Text style={[s.verdictPillText, { color: vc }]}>
                          {item.verdict || "UNKNOWN"}
                        </Text>
                      </View>
                      <Text style={s.timeText}>{timeAgo(item.timestamp)}</Text>
                    </View>
                    {item.conflicts != null && (
                      <Text style={s.conflictsText}>
                        {item.conflicts === 0
                          ? "No conflicts"
                          : `${item.conflicts} conflict${item.conflicts > 1 ? "s" : ""} detected`}
                      </Text>
                    )}
                  </View>

                  <TouchableOpacity
                    style={s.removeBtn}
                    onPress={() => handleRemove(item)}
                    hitSlop={8}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={colors.danger}
                    />
                  </TouchableOpacity>
                </View>

                {item.brand && <Text style={s.brandText}>{item.brand}</Text>}

                {/* Hudhud: Find cheaper dupe */}
                <TouchableOpacity
                  style={s.hudhudCardBtn}
                  onPress={() => handleHudhud(item)}
                >
                  <MaterialCommunityIcons
                    name="bird"
                    size={12}
                    color={colors.gold}
                  />
                  <Text style={s.hudhudCardBtnText}>Find Dupe</Text>
                </TouchableOpacity>
              </GlassCard>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 20, fontWeight: "800", letterSpacing: 1 },
  headerCount: { fontSize: 13, color: colors.textDim, fontWeight: "600" },
  safeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.safe + "20",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  safeBadgeText: { fontSize: 10, color: colors.safe, fontWeight: "700" },

  filterScroll: { maxHeight: 52 },
  filterRow: {
    paddingHorizontal: spacing.md,
    gap: 8,
    paddingVertical: 6,
    alignItems: "center",
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "transparent",
  },
  filterDot: { width: 7, height: 7, borderRadius: 3.5 },
  filterText: { fontSize: 12, fontWeight: "600", color: colors.textDim },

  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textDim,
    textAlign: "center",
    lineHeight: 20,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyBtnText: { fontWeight: "600", fontSize: 14 },

  list: { flex: 1 },
  listContent: { padding: spacing.md, gap: 10 },

  card: { marginBottom: 0 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  scoreBall: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  scoreNum: { fontSize: 18, fontWeight: "800", fontFamily: "monospace" },
  cardMid: { flex: 1 },
  productName: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
    lineHeight: 20,
    flex: 1,
  },
  verdictPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  verdictPillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  timeText: { fontSize: 11, color: colors.textDim },
  conflictsText: { fontSize: 11, color: colors.textDim, marginTop: 3 },
  brandText: {
    fontSize: 11,
    color: colors.textDim,
    marginTop: 6,
    fontWeight: "500",
  },
  removeBtn: { padding: 4 },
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

  // Hudhud modal styles
  altOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  altSheet: {
    height: "78%",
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
  hudhudSubtitle: {
    color: colors.textDim,
    fontSize: 12,
    marginBottom: 12,
  },
  altScroll: { flex: 1 },
  altScrollContent: { gap: 10, paddingBottom: 20 },
  altCenter: { alignItems: "center", paddingVertical: 40, gap: 12 },
  altSearching: { color: colors.textDim, fontSize: 14 },
  altErrorText: { color: colors.danger, fontSize: 14, textAlign: "center" },
  retryBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryBtnText: { fontWeight: "600", fontSize: 14 },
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
  hudhudPriceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  hudhudPriceText: { fontSize: 11, color: colors.safe, fontWeight: "700" },
  altWhy: {
    fontSize: 13,
    color: colors.textDim,
    lineHeight: 18,
    marginBottom: 8,
  },
  altIngredients: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  altIngTag: {
    borderWidth: 1,
    borderColor: colors.safe + "60",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  altIngText: { fontSize: 10, color: colors.safe, fontWeight: "600" },
  viewProductBtn: { borderRadius: 10, padding: 12, alignItems: "center" },
  viewProductText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  altEmpty: {
    color: colors.textDim,
    textAlign: "center",
    marginTop: 40,
    fontSize: 14,
  },
});
