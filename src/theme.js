export const colors = {
  bg: '#0a0a0f',
  surface: '#12121a',
  surfaceGlass: 'rgba(18, 18, 26, 0.55)',
  surface2: '#1a1a26',
  border: '#2a2a3a',
  borderGlass: 'rgba(255, 255, 255, 0.08)',
  text: '#e8e8f0',
  textDim: '#8888a0',
  accent: '#6c5ce7',
  accentGlow: 'rgba(108, 92, 231, 0.3)',
  safe: '#00b894',
  safeBg: 'rgba(0, 184, 148, 0.1)',
  caution: '#fdcb6e',
  cautionBg: 'rgba(253, 203, 110, 0.1)',
  danger: '#e17055',
  dangerBg: 'rgba(225, 112, 85, 0.1)',
  gold: '#f9ca24',
  goldBg: 'rgba(249, 202, 36, 0.1)',
  white: '#ffffff',
};

export const fonts = {
  regular: { fontSize: 14, color: colors.text },
  dim: { fontSize: 13, color: colors.textDim },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  mono: { fontFamily: 'monospace', fontWeight: '700' },
  label: { fontSize: 11, fontWeight: '700', color: colors.textDim, textTransform: 'uppercase', letterSpacing: 0.5 },
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const glass = {
  blurIntensity: 40,
  blurTint: 'dark',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.borderGlass,
  background: colors.surfaceGlass,
};

export function getVibeColor(score) {
  if (score == null) return colors.accent;
  if (score >= 80) return colors.safe;
  if (score >= 60) return colors.caution;
  return colors.danger;
}

export function getVibeGlow(score) {
  if (score == null) return colors.accentGlow;
  if (score >= 80) return 'rgba(0, 184, 148, 0.3)';
  if (score >= 60) return 'rgba(253, 203, 110, 0.3)';
  return 'rgba(225, 112, 85, 0.3)';
}

export function verdictColor(clearance) {
  if (clearance === 'SAFE') return colors.safe;
  if (clearance === 'CAUTION') return colors.caution;
  return colors.danger;
}

export function verdictBg(clearance) {
  if (clearance === 'SAFE') return colors.safeBg;
  if (clearance === 'CAUTION') return colors.cautionBg;
  return colors.dangerBg;
}

export function severityColor(sev) {
  if (sev === 'severe') return colors.danger;
  if (sev === 'moderate') return colors.caution;
  return colors.textDim;
}
