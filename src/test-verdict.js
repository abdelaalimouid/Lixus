import { runLixusVault } from './services/lixusEngine.js';
import path from 'path';

const TEST_IMAGE = path.resolve('test_face_proper.jpg');
const TEST_URL = 'https://www.paulaschoice.com/skin-perfecting-2pct-bha-liquid-exfoliant/201.html';

async function testVerdict() {
  console.log('='.repeat(60));
  console.log('  LIXUS — Stage 2: The Reasoning Brain');
  console.log('='.repeat(60));
  console.log(`  Image: ${path.basename(TEST_IMAGE)}`);
  console.log(`  Product: ${TEST_URL}`);
  console.log('='.repeat(60));

  try {
    const report = await runLixusVault(TEST_IMAGE, TEST_URL);

    console.log('\n' + '='.repeat(60));
    console.log('  LIXUS SECURITY REPORT');
    console.log('='.repeat(60));

    console.log(`\n  Product: ${report.product.name}`);
    console.log(`  Fraud Risk: ${report.product.fraudRisk}`);
    console.log(`  Ingredients: ${report.product.ingredients.length} detected`);

    console.log(`\n  Skin Health: ${report.skin.overallScore}/100 | Age: ${report.skin.skinAge}`);
    console.log(`  ${report.skin.summary}`);

    const badge = {
      SAFE: 'CLEARED',
      CAUTION: 'REVIEW NEEDED',
      DANGER: 'BLOCKED'
    };

    console.log(`\n  ${'*'.repeat(40)}`);
    console.log(`  VERDICT: ${report.verdict.clearance} — ${badge[report.verdict.clearance] || 'UNKNOWN'}`);
    console.log(`  Compatibility: ${report.verdict.compatibilityScore}/100`);
    console.log(`  ${'*'.repeat(40)}`);

    if (report.verdict.conflicts.length > 0) {
      console.log('\n  BIOLOGICAL CONFLICTS:');
      report.verdict.conflicts.forEach((c, i) => {
        console.log(`    ${i + 1}. [${c.severity}] ${c.ingredient} vs ${c.skinConcern} (score: ${c.skinScore})`);
        console.log(`       ${c.mechanism}`);
      });
    }

    if (report.verdict.safeIngredients.length > 0) {
      console.log(`\n  BENEFICIAL: ${report.verdict.safeIngredients.join(', ')}`);
    }

    console.log(`\n  RECOMMENDATION: ${report.verdict.recommendation}`);
    console.log(`\n  Completed in ${report.meta.elapsed}`);
    console.log('='.repeat(60));

  } catch (err) {
    console.error('Stage 2 FAILED:', err.message);
  }
}

testVerdict();
