import { getSkinAnalysis } from './services/perfectService.js';
import { auditProduct } from './services/geminiService.js';
import path from 'path';

const TEST_IMAGE = path.resolve('test_face_proper.jpg');
const TEST_URL = 'https://www.cerave.com/skincare/moisturizers/moisturizing-cream';

async function testFoundation() {
  console.log('='.repeat(60));
  console.log('  LIXUS — Stage 1: Secure Handshake');
  console.log('='.repeat(60));

  const t0 = Date.now();

  const [skinData, productData] = await Promise.allSettled([
    getSkinAnalysis(TEST_IMAGE),
    auditProduct(TEST_URL)
  ]);

  console.log('\n--- ALCHEMIST LOG (Perfect Corp Skin Metrics) ---');
  if (skinData.status === 'fulfilled') {
    console.dir(skinData.value, { depth: null });
  } else {
    console.error('ALCHEMIST FAILED:', skinData.reason?.message || skinData.reason);
  }

  console.log('\n--- SENTRY LOG (Gemini Product Audit) ---');
  if (productData.status === 'fulfilled') {
    console.dir(productData.value, { depth: null });
  } else {
    console.error('SENTRY FAILED:', productData.reason?.message || productData.reason);
  }

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n${'='.repeat(60)}`);

  const bothOk = skinData.status === 'fulfilled' && productData.status === 'fulfilled';
  console.log(bothOk
    ? `  Stage 1 PASSED (${elapsed}s) — Both APIs responded.`
    : `  Stage 1 PARTIAL (${elapsed}s) — Review failures above.`
  );
  console.log('='.repeat(60));
}

testFoundation();
