/**
 * Transforms raw Perfect Corp API output into a structured
 * Biological Safe State — the user's skin vulnerability map.
 */

const CONCERN_META = {
  pore:           { label: 'Pore Visibility',   triggers: ['comedogenic oils', 'coconut oil', 'isopropyl myristate', 'lanolin', 'mineral oil'] },
  moisture:       { label: 'Hydration Level',   triggers: ['denatured alcohol', 'SD alcohol', 'retinoids', 'benzoyl peroxide', 'salicylic acid'] },
  redness:        { label: 'Redness/Irritation', triggers: ['fragrance', 'essential oils', 'AHA', 'glycolic acid', 'lactic acid', 'retinol'] },
  oiliness:       { label: 'Oil Balance',       triggers: ['heavy emollients', 'petrolatum', 'shea butter (excess)', 'silicones'] },
  texture:        { label: 'Skin Texture',      triggers: ['harsh surfactants', 'SLS', 'SLES', 'physical exfoliants'] },
  acne:           { label: 'Acne Susceptibility', triggers: ['comedogenic ingredients', 'isopropyl palmitate', 'algae extract', 'carrageenan'] },
  firmness:       { label: 'Skin Firmness',     triggers: ['alcohol denat', 'astringents', 'witch hazel'] },
  wrinkle:        { label: 'Wrinkle Depth',     triggers: ['UV exposure', 'drying agents', 'high-pH cleansers'] },
  dark_circle_v2: { label: 'Dark Circles',      triggers: ['vasoconstrictors', 'caffeine (excess)', 'hydroquinone'] },
  radiance:       { label: 'Skin Radiance',     triggers: ['heavy occlusives', 'dimethicone (excess)', 'talc'] },
};

function classifySeverity(uiScore) {
  if (uiScore >= 90) return 'healthy';
  if (uiScore >= 75) return 'mild';
  if (uiScore >= 60) return 'moderate';
  return 'severe';
}

export function buildSkinProfile(rawPerfectCorpData) {
  const { results } = rawPerfectCorpData;
  const output = results.output;

  const allEntry = output.find(o => o.type === 'all');
  const ageEntry = output.find(o => o.type === 'skin_age');

  const concerns = output
    .filter(o => o.ui_score !== null && o.ui_score !== undefined && CONCERN_META[o.type])
    .map(o => {
      const meta = CONCERN_META[o.type];
      const severity = classifySeverity(o.ui_score);
      return {
        type: o.type,
        label: meta.label,
        uiScore: o.ui_score,
        rawScore: o.raw_score,
        severity,
        knownTriggers: meta.triggers
      };
    })
    .sort((a, b) => a.uiScore - b.uiScore);

  const vulnerabilities = concerns.filter(c => c.severity !== 'healthy');
  const strengths = concerns.filter(c => c.severity === 'healthy');

  return {
    overallScore: allEntry?.score ?? null,
    skinAge: ageEntry?.score ?? null,
    vulnerabilities,
    strengths,
    summary: vulnerabilities.length === 0
      ? 'No significant skin vulnerabilities detected.'
      : `${vulnerabilities.length} concern(s) detected: ${vulnerabilities.map(v => `${v.label} (${v.uiScore}/100, ${v.severity})`).join(', ')}.`
  };
}
