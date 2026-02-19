/**
 * Generates all required Expo app-icon PNGs from SVG markup.
 * Run with:  node scripts/generate-icons.mjs
 */

import { Resvg } from "@resvg/resvg-js";
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(__dirname, "..", "assets");

// ─── Brand colours ────────────────────────────────────────────────────────────
const BG      = "#0a0a0f";
const ACCENT  = "#6c5ce7";
const BG_DIM  = "#2a2a3a";
const TEXT    = "#e8e8f0";
const DIM     = "#8888a0";

// ─── SVGs ─────────────────────────────────────────────────────────────────────

/** Square icon – atom mark only (text doesn't scale well at 48 px) */
function iconSvg(sz) {
  const cx = sz / 2, cy = sz / 2;
  const r  = sz * 0.33;       // orbit radius-x
  const ry = sz * 0.105;      // orbit radius-y
  const c35 = 0.8192, s35 = 0.5736;

  const dots = [
    { x: cx - r * c35, y: cy + r * s35 },
    { x: cx + r * c35, y: cy - r * s35 },
    { x: cx - r * c35, y: cy - r * s35 },
    { x: cx + r * c35, y: cy + r * s35 },
  ];

  const dotR  = Math.max(sz * 0.017, 1.8);
  const coreR = sz * 0.028;
  const haloR = sz * 0.08;
  const gHaloR = sz * 0.13;
  const guideR = sz * 0.345;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">
  <!-- Background -->
  <rect width="${sz}" height="${sz}" fill="${BG}"/>

  <!-- Outer guide ring -->
  <circle cx="${cx}" cy="${cy}" r="${guideR}" stroke="${BG_DIM}" stroke-width="${sz * 0.006}" fill="none" opacity="0.6"/>

  <!-- Orbital ellipses — rotated ±35° -->
  <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"
    stroke="${ACCENT}" stroke-width="${sz * 0.009}" fill="none" opacity="0.9"
    transform="rotate(-35 ${cx} ${cy})"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"
    stroke="${ACCENT}" stroke-width="${sz * 0.009}" fill="none" opacity="0.9"
    transform="rotate(35 ${cx} ${cy})"/>

  <!-- Accent dots at orbit tips -->
  ${dots.map(d => `<circle cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${dotR}" fill="${ACCENT}" opacity="0.95"/>`).join("\n  ")}

  <!-- Halo -->
  <circle cx="${cx}" cy="${cy}" r="${gHaloR}" fill="${ACCENT}" opacity="0.09"/>

  <!-- Core glow -->
  <circle cx="${cx}" cy="${cy}" r="${haloR}" fill="${ACCENT}" opacity="0.22"/>
  <circle cx="${cx}" cy="${cy}" r="${haloR * 0.62}" fill="${ACCENT}" opacity="0.45"/>

  <!-- Core dot -->
  <circle cx="${cx}" cy="${cy}" r="${coreR}" fill="${ACCENT}"/>
</svg>`;
}

/** Full splash logo – atom mark + wordmark + tagline (240×240 viewport) */
function splashSvg(sz) {
  const vw = 240, vh = 240;
  const cx = 120, cy = 96;
  const r = 54, ry = 17;
  const c35 = 0.8192, s35 = 0.5736;

  const dots = [
    { x: cx - r * c35, y: cy + r * s35 },
    { x: cx + r * c35, y: cy - r * s35 },
    { x: cx - r * c35, y: cy - r * s35 },
    { x: cx + r * c35, y: cy + r * s35 },
  ];

  // Scale factor from viewport → output px
  const scale = sz / vw;
  const strokeW = 1.4;
  const dotR = 2.8;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 ${vw} ${vh}">
  <!-- Background -->
  <rect width="${vw}" height="${vh}" fill="${BG}"/>

  <!-- Outer guide ring -->
  <circle cx="${cx}" cy="${cy}" r="56" stroke="${BG_DIM}" stroke-width="1" fill="none" opacity="0.6"/>

  <!-- Orbital ellipses ±35° -->
  <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"
    stroke="${ACCENT}" stroke-width="${strokeW}" fill="none" opacity="0.85"
    transform="rotate(-35 ${cx} ${cy})"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${ry}"
    stroke="${ACCENT}" stroke-width="${strokeW}" fill="none" opacity="0.85"
    transform="rotate(35 ${cx} ${cy})"/>

  <!-- Accent dots -->
  ${dots.map(d => `<circle cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${dotR}" fill="${ACCENT}" opacity="0.9"/>`).join("\n  ")}

  <!-- Halo rings -->
  <circle cx="${cx}" cy="${cy}" r="22" fill="${ACCENT}" opacity="0.07"/>
  <circle cx="${cx}" cy="${cy}" r="18" fill="${ACCENT}" opacity="0.18"/>
  <circle cx="${cx}" cy="${cy}" r="11" fill="${ACCENT}" opacity="0.45"/>
  <circle cx="${cx}" cy="${cy}" r="4.5" fill="${ACCENT}"/>

  <!-- Wordmark -->
  <text x="${cx}" y="168" text-anchor="middle"
    font-family="Arial Black, Arial, Helvetica, sans-serif"
    font-size="27" font-weight="900" fill="${TEXT}" letter-spacing="10">LIXUS</text>

  <!-- Separator line -->
  <line x1="${cx - 18}" y1="178" x2="${cx + 18}" y2="178"
    stroke="${ACCENT}" stroke-width="1" opacity="0.4"/>

  <!-- Tagline -->
  <text x="${cx}" y="192" text-anchor="middle"
    font-family="Arial, Helvetica, sans-serif"
    font-size="7.5" font-weight="600" fill="${DIM}" letter-spacing="2.8">SKINCARE INTELLIGENCE</text>
</svg>`;
}

// ─── Generation targets ───────────────────────────────────────────────────────

const targets = [
  // icon.png — 1024×1024, atom mark only (no text; text is illegible at icon sizes)
  { file: "icon.png",          svg: iconSvg(1024), size: 1024 },
  // adaptive-icon.png — 1024×1024 (Android foreground, same mark)
  { file: "adaptive-icon.png", svg: iconSvg(1024), size: 1024 },
  // splash-icon.png — 512×512, full logo with wordmark
  { file: "splash-icon.png",   svg: splashSvg(512), size: 512 },
  // favicon.png — 64×64, atom mark only
  { file: "favicon.png",       svg: iconSvg(64),   size: 64  },
];

// ─── Render ───────────────────────────────────────────────────────────────────

for (const { file, svg, size } of targets) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: size },
  });
  const png = resvg.render().asPng();
  const dest = join(ASSETS, file);
  writeFileSync(dest, png);
  console.log(`✓ ${file}  (${size}×${size})`);
}

console.log("\nAll icons generated in assets/");
