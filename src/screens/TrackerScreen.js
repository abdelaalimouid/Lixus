import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Svg, {
  Polyline,
  Circle as SvgCircle,
  Line as SvgLine,
  Text as SvgText,
  G,
} from "react-native-svg";
import { colors, spacing } from "../theme";
import { getTrackerHistory, recordTrackerScan } from "../api";
import { useVibe } from "../SkinVibeContext";
import ErrorModal from "../components/ErrorModal";
import GlassCard from "../components/GlassCard";

export default function TrackerScreen() {
  const { vibeColor } = useVibe();
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [tooltip, setTooltip] = useState(null); // { score, skinAge, x, y }

  const load = useCallback(async () => {
    const res = await getTrackerHistory();
    if (res.ok) setHistory(res.data.history);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function newScan() {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (result.canceled) return;

    setScanning(true);
    const res = await recordTrackerScan(result.assets[0].uri);
    setScanning(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    load();
  }

  // Transform history into victory-native data format
  // x = index (1-based), score = overallScore, skinAge stored separately for tooltip
  const chartData = history.map((h, i) => ({
    x: i + 1,
    score: h.overallScore ?? 0,
  }));

  // Keep skinAge map by x index for tooltip
  const skinAgeMap = {};
  history.forEach((h, i) => {
    skinAgeMap[i + 1] = h.skinAge ?? "--";
  });

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={[s.content, { paddingTop: insets.top + 16 }]}
    >
      <ErrorModal
        visible={!!error}
        error={error}
        onDismiss={() => setError(null)}
        onRetry={() => {
          setError(null);
          newScan();
        }}
      />

      <Text style={s.title}>Skin Tracker</Text>
      <Text style={s.subtitle}>Track how your skin changes over time</Text>

      {loading ? (
        <ActivityIndicator
          color={vibeColor}
          size="large"
          style={{ marginTop: 60 }}
        />
      ) : history.length === 0 ? (
        <View style={s.empty}>
          <Ionicons
            name="stats-chart-outline"
            size={48}
            color={colors.textDim}
            style={{ marginBottom: 12 }}
          />
          <Text style={s.emptyText}>
            No history yet. Take your first tracking scan!
          </Text>
        </View>
      ) : (
        <>
          {/* ── VictoryLine Chart ──────────────────────────────────────────── */}
          <GlassCard style={s.chartOuter}>
            <Text style={s.chartLabel}>SCORE HISTORY — TAP TO INSPECT</Text>

            {/* Tooltip overlay (above chart) */}
            {tooltip && (
              <View
                style={[
                  s.tooltipBox,
                  { left: tooltip.x - 56, top: tooltip.y - 64 },
                ]}
              >
                <Text style={s.tooltipScore}>{tooltip.score}/100</Text>
                <Text style={s.tooltipAge}>Skin Age: {tooltip.skinAge}</Text>
              </View>
            )}

            <View style={{ height: 160 }}>
              <EvolutionChart
                data={chartData}
                vibeColor={vibeColor}
                skinAgeMap={skinAgeMap}
                onPointPress={(score, skinAge, xPx, yPx) =>
                  setTooltip(
                    tooltip?.score === score && tooltip?.skinAge === skinAge
                      ? null
                      : { score, skinAge, x: xPx, y: yPx },
                  )
                }
              />
            </View>
          </GlassCard>

          {/* ── History Entries ───────────────────────────────────────────── */}
          {history
            .slice()
            .reverse()
            .map((entry, i) => {
              const fmt = new Date(entry.timestamp).toLocaleDateString(
                "en-US",
                {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                },
              );
              const deltaColor =
                entry.delta > 0
                  ? colors.safe
                  : entry.delta < 0
                    ? colors.danger
                    : colors.textDim;
              const arrow = entry.delta > 0 ? "↑" : entry.delta < 0 ? "↓" : "—";

              return (
                <GlassCard key={i} style={s.entryOuter}>
                  <View style={s.entryRow}>
                    <View>
                      <Text style={s.entryDate}>{fmt}</Text>
                      <Text style={s.entryAge}>Skin Age: {entry.skinAge}</Text>
                    </View>
                    <View style={s.entryScoreBox}>
                      <Text style={s.entryScore}>{entry.overallScore}</Text>
                      <Text style={[s.entryDelta, { color: deltaColor }]}>
                        {arrow}{" "}
                        {entry.delta !== 0
                          ? Math.abs(entry.delta).toFixed(1)
                          : ""}
                      </Text>
                    </View>
                  </View>
                </GlassCard>
              );
            })}
        </>
      )}

      <TouchableOpacity
        style={[
          s.scanBtn,
          { backgroundColor: vibeColor },
          scanning && { opacity: 0.5 },
        ]}
        onPress={newScan}
        disabled={scanning}
      >
        {scanning ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.scanBtnText}>New Tracking Scan</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── EvolutionChart subcomponent ────────────────────────────────────
// Pure react-native-svg line chart — no Skia/native rebuild needed.
const CHART_H = 140;
const PAD = { top: 18, bottom: 24, left: 28, right: 12 };

function EvolutionChart({ data, vibeColor, skinAgeMap, onPointPress }) {
  const [chartWidth, setChartWidth] = useState(300);

  if (!data.length) return null;

  const scores = data.map((d) => d.score);
  const rawMin = Math.min(...scores);
  const rawMax = Math.max(...scores);
  const minS = Math.max(0, rawMin - 10);
  const maxS = Math.min(100, rawMax === rawMin ? rawMax + 10 : rawMax + 5);
  const range = maxS - minS || 1;

  const innerW = chartWidth - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;

  const xOf = (i) =>
    PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const yOf = (score) => PAD.top + (1 - (score - minS) / range) * innerH;

  const points = data.map((d, i) => ({
    x: xOf(i),
    y: yOf(d.score),
    score: d.score,
    skinAge: skinAgeMap[d.x] ?? "--",
    px: xOf(i),
    py: yOf(d.score),
  }));

  const polylineStr = points.map((p) => `${p.x},${p.y}`).join(" ");

  // Y-axis ticks (3 labels)
  const yTicks = [
    Math.round(minS),
    Math.round((minS + maxS) / 2),
    Math.round(maxS),
  ];

  return (
    <View
      style={{ height: CHART_H }}
      onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}
    >
      <Svg width={chartWidth} height={CHART_H}>
        {/* Grid lines + y-axis labels */}
        {yTicks.map((tick, i) => {
          const yPos = yOf(tick);
          return (
            <G key={i}>
              <SvgLine
                x1={PAD.left}
                y1={yPos}
                x2={chartWidth - PAD.right}
                y2={yPos}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={1}
              />
              <SvgText
                x={PAD.left - 4}
                y={yPos + 4}
                fontSize={9}
                fill={colors.textDim}
                textAnchor="end"
              >
                {tick}
              </SvgText>
            </G>
          );
        })}

        {/* Connecting line */}
        {points.length > 1 && (
          <Polyline
            points={polylineStr}
            fill="none"
            stroke={vibeColor}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Tappable data point dots */}
        {points.map((p, i) => (
          <SvgCircle
            key={i}
            cx={p.x}
            cy={p.y}
            r={6}
            fill={vibeColor}
            stroke="rgba(0,0,0,0.4)"
            strokeWidth={1.5}
            onPress={() => onPointPress(p.score, p.skinAge, p.px, p.py)}
          />
        ))}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text },
  subtitle: {
    fontSize: 14,
    color: colors.textDim,
    marginTop: 4,
    marginBottom: 20,
  },
  chartOuter: { marginBottom: 20 },
  chartLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.textDim,
    letterSpacing: 1,
    marginBottom: 12,
  },
  // Tooltip overlay box (positioned absolutely within GlassCard)
  tooltipBox: {
    position: "absolute",
    backgroundColor: "rgba(18,18,26,0.95)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    zIndex: 10,
    minWidth: 112,
    alignItems: "center",
  },
  tooltipScore: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.text,
    fontFamily: "monospace",
  },
  tooltipAge: { fontSize: 11, color: colors.textDim, marginTop: 2 },
  empty: { alignItems: "center", paddingVertical: 60 },
  emptyText: { color: colors.textDim, fontSize: 14, textAlign: "center" },
  entryOuter: { marginBottom: 8 },
  entryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  entryDate: { fontSize: 14, fontWeight: "600", color: colors.text },
  entryAge: { fontSize: 12, color: colors.textDim, marginTop: 2 },
  entryScoreBox: { alignItems: "flex-end" },
  entryScore: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
    fontFamily: "monospace",
  },
  entryDelta: { fontSize: 13, fontWeight: "700" },
  scanBtn: {
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginTop: 16,
  },
  scanBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
