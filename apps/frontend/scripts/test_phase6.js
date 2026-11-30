const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== Running Phase 6 Verification Tests ===\n');

let passCount = 0;
let failCount = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  FAIL: ${name}`);
    console.error(`        ${err.message}`);
    failCount++;
  }
}

const frontendDir = path.resolve(__dirname, '..');
const repoDir = path.resolve(frontendDir, '..', '..');
const mascotDir = path.join(frontendDir, 'assets', 'mascot');

const ALL_23_EXPRESSIONS = [
  // 8 GIFs
  'idle', 'thinking', 'waving', 'talking', 'celebrating', 'searching', 'dancing', 'typing',
  // 15 PNGs
  'happy', 'confused', 'pointing', 'encouraging', 'proud', 'curious', 'sad', 'love',
  'cool', 'mindblown', 'grateful', 'nervous', 'determined', 'sleepy', 'surprised',
];

const GIF_EXPRESSIONS = [
  'idle', 'thinking', 'waving', 'talking', 'celebrating', 'searching', 'dancing', 'typing',
];

const PNG_EXPRESSIONS = [
  'happy', 'confused', 'pointing', 'encouraging', 'proud', 'curious', 'sad', 'love',
  'cool', 'mindblown', 'grateful', 'nervous', 'determined', 'sleepy', 'surprised',
];

// Test 1: Check that all 23 asset files exist on disk
test('All 23 mascot assets exist on disk in assets/mascot/', () => {
  for (const expr of GIF_EXPRESSIONS) {
    const filename = `${expr}.gif`;
    const filePath = path.join(mascotDir, filename);
    assert(fs.existsSync(filePath), `Missing GIF: ${filename}`);
  }
  for (const expr of PNG_EXPRESSIONS) {
    const filename = `${expr}.png`;
    const filePath = path.join(mascotDir, filename);
    assert(fs.existsSync(filePath), `Missing PNG: ${filename}`);
  }
});

// Test 2: Check that all 8 GIFs are ≤ 500 KB and have valid GIF89a headers
test('All 8 GIF loops are ≤ 500 KB with valid GIF89a header and Netscape looping block', () => {
  for (const expr of GIF_EXPRESSIONS) {
    const filePath = path.join(mascotDir, `${expr}.gif`);
    const stat = fs.statSync(filePath);
    const sizeKB = stat.size / 1024;
    assert(sizeKB <= 500, `GIF ${expr}.gif is ${sizeKB.toFixed(1)} KB, which exceeds 500 KB limit`);

    const buf = fs.readFileSync(filePath);
    const header = buf.slice(0, 6).toString('ascii');
    assert.strictEqual(header, 'GIF89a', `${expr}.gif must have GIF89a header`);

    const hasLoopBlock = buf.includes(Buffer.from('NETSCAPE2.0'));
    assert(hasLoopBlock, `${expr}.gif must contain NETSCAPE2.0 looping extension block`);
  }
});

// Test 3: Check that all 15 PNGs have valid PNG signature and 512x512 dimensions
test('All 15 PNG snapshots have valid PNG signature and 512x512 dimensions', () => {
  for (const expr of PNG_EXPRESSIONS) {
    const filePath = path.join(mascotDir, `${expr}.png`);
    const buf = fs.readFileSync(filePath);
    // PNG signature: 89 50 4E 47 0D 0A 1A 0A
    assert.strictEqual(buf[0], 0x89, `${expr}.png invalid PNG byte 0`);
    assert.strictEqual(buf[1], 0x50, `${expr}.png invalid PNG byte 1`);
    assert.strictEqual(buf[2], 0x4e, `${expr}.png invalid PNG byte 2`);
    assert.strictEqual(buf[3], 0x47, `${expr}.png invalid PNG byte 3`);

    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.strictEqual(width, 512, `${expr}.png width must be 512, got ${width}`);
    assert.strictEqual(height, 512, `${expr}.png height must be 512, got ${height}`);
  }
});

// Test 4: Check constants/mascotArt.ts registers all 23 expressions
test('constants/mascotArt.ts registers all 23 expressions in MASCOT_EXPRESSIONS', () => {
  const filePath = path.join(frontendDir, 'constants', 'mascotArt.ts');
  const content = fs.readFileSync(filePath, 'utf8');
  for (const expr of ALL_23_EXPRESSIONS) {
    const ext = GIF_EXPRESSIONS.includes(expr) ? 'gif' : 'png';
    assert(content.includes(`${expr}: require("../assets/mascot/${expr}.${ext}")`), `Must register ${expr}`);
  }
  assert(!content.includes('// talking:'), 'No Priority 2/3 items should remain commented out');
});

// Test 5: Check itinerary.tsx wires >10s timeout, retry, and celebration transitions
test('app/itinerary.tsx wires >10s nervous timeout and retry reaction', () => {
  const filePath = path.join(frontendDir, 'app', 'itinerary.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('timeout10s'), 'Must declare 10-second timeout');
  assert(content.includes('nervous'), 'Must transition to nervous expression on long wait');
  assert(content.includes('avatar.react("retry")'), 'Must fire retry reaction');
  assert(content.includes('celebrationStage'), 'Must manage celebration sequence');
});

// Test 6: Check destination card wires favourite reaction (love.png)
test('components/cards/DestinationCard.tsx wires avatar.react("favourite")', () => {
  const filePath = path.join(frontendDir, 'components', 'cards', 'DestinationCard.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('avatar.react("favourite"'), 'Must fire favourite reaction on wishlist toggle');
  assert(content.includes('useAvatar'), 'Must import useAvatar');
});

// Test 7: Check FestivalCard wires festivalContent reaction (dancing.gif)
test('components/cards/FestivalCard.tsx wires avatar.react("festivalContent")', () => {
  const filePath = path.join(frontendDir, 'components', 'cards', 'FestivalCard.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('avatar.react("festivalContent"'), 'Must fire festivalContent reaction');
  assert(content.includes('useAvatar'), 'Must import useAvatar');
});

// Test 8: Check GlassSearch wires emptyResults reaction (sad.png)
test('components/home/GlassSearch.tsx wires avatar.react("emptyResults")', () => {
  const filePath = path.join(frontendDir, 'components', 'home', 'GlassSearch.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('avatar.react("emptyResults"'), 'Must fire emptyResults on query submit');
});

// Test 9: Check GuideCompanion wires late-night check (sleepy.png)
test('components/guide/GuideCompanion.tsx wires ambient late-night check', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'GuideCompanion.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('getHours()'), 'Must check current hour');
  assert(content.includes('sleepy'), 'Must set sleepy expression for late night');
});

// Test 10: Check Section 12.7 exit criteria and Section 13 Phase 6 items in implementation plan
test('docs/Animated Presence Avatars implementation plan.md Phase 6 items marked complete', () => {
  const docPath = path.resolve(repoDir, 'docs', 'Animated Presence Avatars implementation plan.md');
  assert(fs.existsSync(docPath), 'Doc plan file must exist');
  const content = fs.readFileSync(docPath, 'utf8');
  assert(content.includes('- [x] Add 7 Priority 2 assets (`celebrating.gif`, `proud.png`, `curious.png`, `sad.png`, `determined.png`, `love.png`, `surprised.png`)'), 'Task 1 must be checked');
  assert(content.includes('- [x] Add 8 Priority 3 assets (`talking.gif`, `searching.gif`, `dancing.gif`, `typing.gif`, `sleepy.png`, `cool.png`, `mindblown.png`, `grateful.png`, `nervous.png`)'), 'Task 2 must be checked');
  assert(content.includes('- [x] Register all remaining expressions in `constants/mascotArt.ts`'), 'Task 3 must be checked');
  assert(content.includes('- [x] Wire `love.png` to destination wishlist/favorite button'), 'Task 4 must be checked');
  assert(content.includes('- [x] Wire `sad.png` to zero search results state'), 'Task 5 must be checked');
  assert(content.includes('- [x] Wire `determined.png` to error retry actions'), 'Task 6 must be checked');
  assert(content.includes('- [x] Wire `nervous.png` to long generation timeouts (>10s)'), 'Task 7 must be checked');
  assert(content.includes('- [x] Wire `sleepy.png` to late-night time check (>11:00 PM)'), 'Task 8 must be checked');
  assert(content.includes('- [x] Wire `dancing.gif` to festival content cards'), 'Task 9 must be checked');
  assert(content.includes('- [x] All 22 expressions registered and renderable.'), 'Exit criteria 1 must be checked');
});

console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) {
  process.exit(1);
} else {
  console.log('All Phase 6 tests passed successfully!\n');
}
