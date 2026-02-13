import { Text, StyleSheet } from 'react-native';
import { colors, verdictColor, verdictBg } from '../theme';
import GlassCard from './GlassCard';

const LABELS = {
  SAFE: 'Security Clearance: GRANTED',
  CAUTION: 'Security Clearance: REVIEW',
  DANGER: 'Security Clearance: DENIED',
};

export default function VerdictBadge({ clearance, score, productName }) {
  const c = verdictColor(clearance);

  return (
    <GlassCard style={s.outer} accentBorder={c}>
      <Text style={[s.label, { color: c }]}>{LABELS[clearance] || clearance}</Text>
      <Text style={s.score}>{score}/100</Text>
      {productName && <Text style={s.product}>{productName}</Text>}
    </GlassCard>
  );
}

const s = StyleSheet.create({
  outer: { marginBottom: 16, alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8, textAlign: 'center' },
  score: { fontSize: 48, fontWeight: '800', color: colors.text, lineHeight: 52, textAlign: 'center' },
  product: { fontSize: 14, color: colors.textDim, fontWeight: '500', marginTop: 4, textAlign: 'center' },
});
