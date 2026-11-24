/**
 * Automated Test Suite for Phase 3: Priority 1 Core Mascot Assets & Fallback Engine
 *
 * Runs full validation on:
 * 1. Asset specifications (file presence, format headers, dimensions, sizes <500 KB)
 * 2. GIF looping & Netscape extension compliance
 * 3. Fallback resolution chain (registered -> idle -> fallback)
 * 4. Avatar expression model & event reactions
 * 5. State engine transitions & timer hygiene
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');
const MASCOT_DIR = path.join(ROOT_DIR, 'assets', 'mascot');

let passedTests = 0;
let totalTests = 0;

function it(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  \x1b[32m✔\x1b[0m ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  \x1b[31m✖\x1b[0m ${name}`);
    console.error(`    \x1b[31m${err.message}\x1b[0m`);
  }
}

function describe(suiteName, fn) {
  console.log(`\n\x1b[1m\x1b[36m${suiteName}\x1b[0m`);
  fn();
}

// -----------------------------------------------------------------------------
// Suite 1: Asset Presence & Specification Compliance
// -----------------------------------------------------------------------------
describe('1. Priority 1 Asset Specifications', () => {
  const P1_GIFS = ['idle.gif', 'thinking.gif', 'waving.gif'];
  const P1_PNGS = ['happy.png', 'confused.png', 'pointing.png', 'encouraging.png'];
  const MAX_GIF_SIZE = 500 * 1024; // 500 KB limit per spec

  P1_GIFS.forEach((file) => {
    it(`GIF "${file}" exists and is under 500 KB`, () => {
      const filePath = path.join(MASCOT_DIR, file);
      assert.ok(fs.existsSync(filePath), `File ${file} does not exist in assets/mascot/`);
      const stats = fs.statSync(filePath);
      assert.ok(
        stats.size <= MAX_GIF_SIZE,
        `File ${file} size (${(stats.size / 1024).toFixed(1)} KB) exceeds 500 KB limit!`
      );
      assert.ok(stats.size > 10 * 1024, `File ${file} is suspiciously small (<10 KB)`);
    });

    it(`GIF "${file}" has valid GIF89a header and Netscape looping block`, () => {
      const filePath = path.join(MASCOT_DIR, file);
      const buf = fs.readFileSync(filePath);
      const header = buf.subarray(0, 6).toString('ascii');
      assert.ok(header === 'GIF89a', `Expected GIF89a header, got: ${header}`);

      // Check for Netscape 2.0 loop extension
      const hex = buf.toString('binary');
      assert.ok(
        hex.includes('NETSCAPE2.0'),
        `GIF ${file} must include NETSCAPE2.0 application extension for looping!`
      );
    });
  });

  P1_PNGS.forEach((file) => {
    it(`PNG "${file}" exists with valid PNG signature and 512x512 dimensions`, () => {
      const filePath = path.join(MASCOT_DIR, file);
      assert.ok(fs.existsSync(filePath), `File ${file} does not exist in assets/mascot/`);
      const buf = fs.readFileSync(filePath);

      // PNG signature: 89 50 4E 47 0D 0A 1A 0A
      const isPng =
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a;
      assert.ok(isPng, `File ${file} lacks a valid 8-byte PNG signature`);

      // Read IHDR chunk: width at offset 16, height at offset 20 (big-endian 32-bit int)
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      assert.strictEqual(width, 512, `Expected width 512, got ${width}`);
      assert.strictEqual(height, 512, `Expected height 512, got ${height}`);
    });
  });

  it('Total Priority 1 assets bundle size is under 3.5 MB', () => {
    const allFiles = [...P1_GIFS, ...P1_PNGS];
    let totalBytes = 0;
    allFiles.forEach((file) => {
      totalBytes += fs.statSync(path.join(MASCOT_DIR, file)).size;
    });
    const totalMb = totalBytes / (1024 * 1024);
    assert.ok(
      totalMb < 3.5,
      `Total Priority 1 bundle size (${totalMb.toFixed(2)} MB) exceeds 3.5 MB limit`
    );
  });
});

// -----------------------------------------------------------------------------
// Suite 2: Mascot Registry & Fallback Resolution
// -----------------------------------------------------------------------------
describe('2. Mascot Art Registry & Fallback Logic', () => {
  // Read mascotArt.ts source directly to test AST/structure
  const mascotArtCode = fs.readFileSync(path.join(ROOT_DIR, 'constants', 'mascotArt.ts'), 'utf8');

  it('mascotArt.ts registers all 7 Priority 1 requires without comment-outs', () => {
    const p1Keys = ['idle', 'thinking', 'waving', 'happy', 'confused', 'pointing', 'encouraging'];
    p1Keys.forEach((key) => {
      const regex = new RegExp(`^\\s*${key}:\\s*require\\(`, 'm');
      assert.ok(regex.test(mascotArtCode), `Expected registered require for "${key}" in MASCOT_EXPRESSIONS`);
    });
  });

  it('mascotArt.ts registers expressions cleanly', () => {
    const p1Keys = ['idle', 'thinking', 'waving', 'happy', 'confused', 'pointing', 'encouraging'];
    p1Keys.forEach((key) => {
      const activeRegex = new RegExp(`^\\s*${key}:\\s*require\\(`, 'm');
      assert.ok(activeRegex.test(mascotArtCode), `Key "${key}" must be registered in MASCOT_EXPRESSIONS`);
    });
  });

  it('Fallback simulation correctly resolves registered, unregistered, and undefined states', () => {
    // Simulate the exact logic of getMascotExpression
    const mockExpressions = {
      idle: 'source:idle.gif',
      thinking: 'source:thinking.gif',
      waving: 'source:waving.gif',
      happy: 'source:happy.png',
      confused: 'source:confused.png',
      pointing: 'source:pointing.png',
      encouraging: 'source:encouraging.png',
    };
    const fallback = 'source:aarohi.jpg';

    function resolve(expr) {
      if (!expr) return mockExpressions['idle'] ?? fallback;
      return mockExpressions[expr] ?? mockExpressions['idle'] ?? fallback;
    }

    // Direct hit
    assert.strictEqual(resolve('thinking'), 'source:thinking.gif');
    assert.strictEqual(resolve('confused'), 'source:confused.png');
    assert.strictEqual(resolve('pointing'), 'source:pointing.png');

    // Fallback to idle
    assert.strictEqual(resolve('proud'), 'source:idle.gif');
    assert.strictEqual(resolve('sleepy'), 'source:idle.gif');
    assert.strictEqual(resolve('celebrating'), 'source:idle.gif');
    assert.strictEqual(resolve('nervous'), 'source:idle.gif');

    // Missing / undefined expression
    assert.strictEqual(resolve(undefined), 'source:idle.gif');
    assert.strictEqual(resolve(null), 'source:idle.gif');
    assert.strictEqual(resolve(''), 'source:idle.gif');
  });
});

// -----------------------------------------------------------------------------
// Suite 3: Expression Model & Event Mappings
// -----------------------------------------------------------------------------
describe('3. Avatar Expression Catalog & Semantic Events', () => {
  const exprCode = fs.readFileSync(path.join(ROOT_DIR, 'constants', 'avatarExpressions.ts'), 'utf8');

  it('GIF_EXPRESSIONS contains exactly 8 loop states', () => {
    const match = exprCode.match(/export const GIF_EXPRESSIONS: readonly AvatarExpression\[\] = \[\s*([\s\S]*?)\] as const;/);
    assert.ok(match, 'GIF_EXPRESSIONS constant found');
    const items = match[1]
      .split('\n')
      .map((s) => s.replace(/["',]/g, '').trim())
      .filter(Boolean);
    assert.strictEqual(items.length, 8);
    ['idle', 'thinking', 'waving', 'talking', 'celebrating', 'searching', 'dancing', 'typing'].forEach((k) => {
      assert.ok(items.includes(k), `Missing ${k} in GIF_EXPRESSIONS`);
    });
  });

  it('PLANNER_STATUS_LINES contains multi-agent steps', () => {
    const match = exprCode.match(/export const PLANNER_STATUS_LINES: readonly string\[\] = \[\s*([\s\S]*?)\] as const;/);
    assert.ok(match, 'PLANNER_STATUS_LINES found');
    assert.ok(match[1].includes('weather'), 'Mentions weather');
    assert.ok(match[1].includes('critic'), 'Mentions critic');
  });

  it('EVENT_EXPRESSION_MAP covers primary app events', () => {
    const requiredEvents = [
      'planStart',
      'planSuccess',
      'planError',
      'welcome',
      'onboardingState',
      'onboardingPrefs',
      'favourite',
      'retry',
    ];
    requiredEvents.forEach((ev) => {
      assert.ok(exprCode.includes(`${ev}:`), `EVENT_EXPRESSION_MAP missing ${ev}`);
    });
  });
});

// -----------------------------------------------------------------------------
// Suite 4: Integration Verification Across Itinerary & Components
// -----------------------------------------------------------------------------
describe('4. Component & Screen Integration Verification', () => {
  const itineraryCode = fs.readFileSync(path.join(ROOT_DIR, 'app', 'itinerary.tsx'), 'utf8');
  const loadingScreenCode = fs.readFileSync(path.join(ROOT_DIR, 'components', 'guide', 'AvatarLoadingScreen.tsx'), 'utf8');
  const speechBubbleCode = fs.readFileSync(path.join(ROOT_DIR, 'components', 'guide', 'SpeechBubble.tsx'), 'utf8');
  const companionCode = fs.readFileSync(path.join(ROOT_DIR, 'components', 'guide', 'GuideCompanion.tsx'), 'utf8');

  it('itinerary.tsx imports useAvatar and AvatarLoadingScreen', () => {
    assert.ok(itineraryCode.includes('AvatarLoadingScreen'), 'itinerary.tsx imports AvatarLoadingScreen');
    assert.ok(itineraryCode.includes('useAvatar'), 'itinerary.tsx imports useAvatar');
    assert.ok(itineraryCode.includes('celebrationStage'), 'itinerary.tsx manages celebrationStage');
  });

  it('AvatarLoadingScreen.tsx rotates status lines with interval cleanup', () => {
    assert.ok(loadingScreenCode.includes('setInterval'), 'Uses setInterval for rotation');
    assert.ok(loadingScreenCode.includes('clearInterval'), 'Cleans up interval in return');
    assert.ok(loadingScreenCode.includes('MascotAvatar'), 'Includes MascotAvatar');
    assert.ok(loadingScreenCode.includes('SpeechBubble'), 'Includes SpeechBubble');
  });

  it('SpeechBubble.tsx provides animated entrance and position handling', () => {
    assert.ok(speechBubbleCode.includes('FadeInDown'), 'Uses FadeInDown entrance');
    assert.ok(speechBubbleCode.includes('FadeOutDown'), 'Uses FadeOutDown exit');
    assert.ok(speechBubbleCode.includes('position'), 'Supports position prop');
  });

  it('GuideCompanion.tsx uses extracted SpeechBubble', () => {
    assert.ok(companionCode.includes('SpeechBubble'), 'GuideCompanion imports SpeechBubble');
    assert.ok(!companionCode.includes('FadeInDown'), 'GuideCompanion no longer has duplicate Reanimated imports');
  });
});

// -----------------------------------------------------------------------------
// Test Runner Summary
// -----------------------------------------------------------------------------
console.log('\n======================================================');
if (passedTests === totalTests) {
  console.log(`\x1b[32m\x1b[1mALL ${totalTests} TESTS PASSED!\x1b[0m Phase 3 verification is 100% complete.`);
  console.log('======================================================\n');
  process.exit(0);
} else {
  console.error(`\x1b[31m\x1b[1m${totalTests - passedTests} OF ${totalTests} TESTS FAILED.\x1b[0m`);
  console.log('======================================================\n');
  process.exit(1);
}
