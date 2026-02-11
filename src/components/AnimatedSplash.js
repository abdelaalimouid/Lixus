import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View, Dimensions } from "react-native";
import LixusLogo from "./LixusLogo";

const { width: W } = Dimensions.get("window");
const LOGO_SIZE = Math.min(W * 0.68, 280);

/**
 * Full-screen animated splash that renders over the app on first mount.
 *
 * The BACKGROUND stays fully opaque `#0a0a0f` from frame 0 — no white flash
 * ever peeks through.  Only the LOGO fades + scales in/out.
 *
 * Timeline (≈1.9 s total):
 *   0 ms         → logo opacity 0, scale 0.82  (background already solid black)
 *   0–500 ms     → logo fades + springs in
 *   500–1350 ms  → hold; glow pulses
 *   1350–1750 ms → logo fades + scales out
 *   1750 ms      → onDone()
 */
export default function AnimatedSplash({ onDone }) {
  const logoOpacity = useRef(new Animated.Value(0)).current;  // logo only
  const scale       = useRef(new Animated.Value(0.82)).current;
  const pulse       = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 850, useNativeDriver: true }),
      ]),
    );
    pulseLoop.start();

    Animated.sequence([
      // Fade + scale in
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, speed: 10, bounciness: 6, useNativeDriver: true }),
      ]),
      Animated.delay(850),
      // Fade + scale out
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 0, duration: 380, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.06, duration: 380, useNativeDriver: true }),
      ]),
    ]).start(() => {
      pulseLoop.stop();
      onDone?.();
    });

    return () => pulseLoop.stop();
  }, []);

  const glowOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.12, 0.32],
  });

  return (
    // Background is always opaque — covers any white flash from the app loading behind it
    <View style={[StyleSheet.absoluteFillObject, s.container]}>
      {/* Decorative grid */}
      <View style={s.gridH1} />
      <View style={s.gridH2} />
      <View style={s.gridV1} />
      <View style={s.gridV2} />

      {/* Logo animates independently; background stays fully opaque */}
      <Animated.View style={{ transform: [{ scale }], opacity: logoOpacity }}>
        {/* Base logo */}
        <LixusLogo size={LOGO_SIZE} glowOpacity={0.12} />

        {/* Pulsing glow layer */}
        <Animated.View
          style={[StyleSheet.absoluteFillObject, { opacity: glowOpacity }]}
          pointerEvents="none"
        >
          <LixusLogo size={LOGO_SIZE} glowOpacity={1} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const LINE = "rgba(255,255,255,0.035)";

const s = StyleSheet.create({
  container: {
    backgroundColor: "#0a0a0f",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },

  // Decorative grid lines
  gridH1: {
    position: "absolute",
    top: "33%",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: LINE,
  },
  gridH2: {
    position: "absolute",
    top: "66%",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: LINE,
  },
  gridV1: {
    position: "absolute",
    left: "33%",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: LINE,
  },
  gridV2: {
    position: "absolute",
    left: "66%",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: LINE,
  },
});
