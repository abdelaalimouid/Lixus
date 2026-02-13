import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme';
import GlassCard from './GlassCard';

const SEV_COLORS = {
  High: colors.danger,
  Medium: colors.caution,
  Low: colors.textDim,
};

export default function ConflictCard({ conflict }) {
  const c = SEV_COLORS[conflict.severity] || colors.textDim;

  return (
    <GlassCard style={[s.outer, { borderLeftWidth: 3, borderLeftColor: c }]}>
      <View style={s.header}>
        <Text style={s.ingredient}>{conflict.ingredient}</Text>
        <View style={[s.sevBadge, { backgroundColor: c + '22' }]}>
          <Text style={[s.sevText, { color: c }]}>{conflict.severity}</Text>
        </View>
      </View>
      <Text style={s.concern}>{conflict.skinConcern} (score: {conflict.skinScore})</Text>
      <Text style={s.mechanism}>{conflict.mechanism}</Text>
    </GlassCard>
  );
}

const s = StyleSheet.create({
  outer: { marginBottom: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ingredient: { fontWeight: '700', fontSize: 14, color: colors.text, flex: 1 },
  sevBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sevText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  concern: { fontSize: 12, color: colors.accent, fontWeight: '600', marginBottom: 4 },
  mechanism: { fontSize: 13, color: colors.textDim, lineHeight: 18 },
});
