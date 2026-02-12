import { View, StyleSheet } from "react-native";
import { BlurView } from "expo-blur";
import { glass } from "../theme";

// ── Liquid Glass 2026 ─────────────────────────────────────────────
// Each card stacks:
//   1. BlurView backdrop (frosted glass)
//   2. Semi-transparent surface bg (from glass.background)
//   3. 1px outer glass border (glass.borderColor = rgba(255,255,255,0.08))
//   4. 1px inner glow overlay (rgba(255,255,255,0.10)) — the "liquid" edge
export default function GlassCard({
  children,
  style,
  accentBorder,
  intensity,
}) {
  return (
    <View
      style={[
        s.wrapper,
        accentBorder && {
          borderWidth: glass.borderWidth,
          borderColor: accentBorder,
        },
        style,
      ]}
    >
      {/* Frosted blur backdrop */}
      <BlurView
        intensity={intensity ?? glass.blurIntensity}
        tint={glass.blurTint}
        style={StyleSheet.absoluteFill}
      />
      {/* Outer border + padding */}
      <View style={[s.inner, accentBorder && { borderColor: "transparent" }]}>
        {children}
      </View>
      {/* Inner glow — 1px luminous edge simulating light-catching glass */}
      <View style={s.innerGlow} pointerEvents="none" />
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {
    borderRadius: glass.borderRadius,
    overflow: "hidden",
    backgroundColor: glass.background,
  },
  inner: {
    borderRadius: glass.borderRadius,
    borderWidth: glass.borderWidth,
    borderColor: glass.borderColor,
    padding: 16,
  },
  innerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: glass.borderRadius,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    // Inset by 1px so it sits inside the outer border
    top: 1,
    left: 1,
    right: 1,
    bottom: 1,
    pointerEvents: "none",
  },
});
