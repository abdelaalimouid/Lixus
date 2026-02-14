import Svg, {
  Circle,
  Ellipse,
  Text,
  Line,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";

/**
 * Lixus brand SVG logo.
 *
 * Atom-orbital mark (two crossed ellipses + glowing core) above the
 * LIXUS wordmark.  Pass `glowPulse` (0–1 Animated interpolated value)
 * to drive the pulsing outer glow ring from the parent.
 */
export default function LixusLogo({ size = 240, glowOpacity = 0.18 }) {
  // ── Geometry ─────────────────────────────────────────────────────────
  const cx = 120;
  const cy = 96;
  const orbitRx = 54;
  const orbitRy = 17;
  const cos35 = 0.8192;
  const sin35 = 0.5736;

  // Tip positions of the two rotated ellipses (±35°), used for accent dots
  const dots = [
    // Ellipse -35°, left tip
    { x: cx - orbitRx * cos35, y: cy + orbitRx * sin35 },
    // Ellipse -35°, right tip
    { x: cx + orbitRx * cos35, y: cy - orbitRx * sin35 },
    // Ellipse +35°, left tip
    { x: cx - orbitRx * cos35, y: cy - orbitRx * sin35 },
    // Ellipse +35°, right tip
    { x: cx + orbitRx * cos35, y: cy + orbitRx * sin35 },
  ];

  const ACCENT = "#6c5ce7";
  const BG_DIM  = "#2a2a3a";
  const TEXT    = "#e8e8f0";
  const DIM     = "#8888a0";

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
    >
      <Defs>
        <RadialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%"   stopColor={ACCENT} stopOpacity="1" />
          <Stop offset="60%"  stopColor={ACCENT} stopOpacity="0.4" />
          <Stop offset="100%" stopColor={ACCENT} stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* ── Outer guide ring ────────────────────────────────────────── */}
      <Circle
        cx={cx} cy={cy} r={56}
        stroke={BG_DIM} strokeWidth={1}
        fill="none" opacity={0.6}
      />

      {/* ── Orbital ellipses ────────────────────────────────────────── */}
      <Ellipse
        cx={cx} cy={cy}
        rx={orbitRx} ry={orbitRy}
        stroke={ACCENT} strokeWidth={1.4}
        fill="none" opacity={0.85}
        rotation={-35} originX={cx} originY={cy}
      />
      <Ellipse
        cx={cx} cy={cy}
        rx={orbitRx} ry={orbitRy}
        stroke={ACCENT} strokeWidth={1.4}
        fill="none" opacity={0.85}
        rotation={35} originX={cx} originY={cy}
      />

      {/* ── Accent dots at orbit tips ────────────────────────────────── */}
      {dots.map((d, i) => (
        <Circle
          key={i}
          cx={d.x} cy={d.y}
          r={2.8}
          fill={ACCENT}
          opacity={0.9}
        />
      ))}

      {/* ── Centre glow halo ────────────────────────────────────────── */}
      <Circle
        cx={cx} cy={cy} r={22}
        fill={ACCENT}
        opacity={glowOpacity * 0.5}
      />

      {/* ── Centre glow (radial gradient) ───────────────────────────── */}
      <Circle
        cx={cx} cy={cy} r={18}
        fill="url(#coreGlow)"
        opacity={glowOpacity * 1.6}
      />

      {/* ── Core dot ────────────────────────────────────────────────── */}
      <Circle cx={cx} cy={cy} r={13} fill={ACCENT} opacity={0.12} />
      <Circle cx={cx} cy={cy} r={7.5} fill={ACCENT} opacity={0.5} />
      <Circle cx={cx} cy={cy} r={4.5} fill={ACCENT} opacity={1} />

      {/* ── Wordmark ────────────────────────────────────────────────── */}
      <Text
        x={cx} y={168}
        textAnchor="middle"
        fontSize={27}
        fontWeight="900"
        fill={TEXT}
        letterSpacing={10}
      >
        LIXUS
      </Text>

      {/* ── Accent separator ────────────────────────────────────────── */}
      <Line
        x1={cx - 18} y1={178} x2={cx + 18} y2={178}
        stroke={ACCENT} strokeWidth={1} opacity={0.4}
      />

      {/* ── Tagline ─────────────────────────────────────────────────── */}
      <Text
        x={cx} y={192}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight="600"
        fill={DIM}
        letterSpacing={2.8}
      >
        SKINCARE INTELLIGENCE
      </Text>
    </Svg>
  );
}
