const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== Running Phase 5 Verification Tests ===\n');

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

// Test 1: Check GuideCompanion.tsx integrates MascotAvatar and useAvatar
test('GuideCompanion.tsx integrates MascotAvatar and useAvatar hook', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'GuideCompanion.tsx');
  assert(fs.existsSync(filePath), 'GuideCompanion.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('MascotAvatar'), 'Must use MascotAvatar');
  assert(content.includes('useAvatar'), 'Must use useAvatar hook');
  assert(content.includes('avatar.expression'), 'Must read avatar.expression for idle/reaction motion');
  assert(content.includes('avatar.message'), 'Must read avatar.message for ambient dialogue');
  assert(content.includes('SpeechBubble'), 'Must use SpeechBubble component');
  assert(!content.includes('FadeInDown'), 'Must not have duplicate Reanimated FadeInDown imports');
});

// Test 2: Check GuideCompanion.tsx auto-dismiss timer and tap reactions
test('GuideCompanion.tsx handles auto-dismiss and haptic tap reactions', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'GuideCompanion.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('4000'), 'Must contain 4-second auto-dismiss timeout');
  assert(content.includes('clearTimeout'), 'Must clean up dismissal timer');
  assert(content.includes('handleFabPress'), 'Must handle FAB tap interaction');
  assert(content.includes('totem'), 'Must display companion totem badge');
});

// Test 3: Check GuideAvatar.tsx is a backward-compatible facade forwarding to MascotAvatar
test('GuideAvatar.tsx serves as a deprecated facade forwarding to MascotAvatar', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'GuideAvatar.tsx');
  assert(fs.existsSync(filePath), 'GuideAvatar.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('@deprecated'), 'Must declare @deprecated JSDoc');
  assert(content.includes('MascotAvatar'), 'Must delegate rendering to MascotAvatar');
  assert(content.includes('export default function GuideAvatar'), 'Must retain default export GuideAvatar');
  assert(content.includes('expression'), 'Must accept expression prop');
});

// Test 4: Check constants/guideArt.ts is marked deprecated with forwarders
test('constants/guideArt.ts is marked deprecated and re-exports mascotArt symbols', () => {
  const filePath = path.join(frontendDir, 'constants', 'guideArt.ts');
  assert(fs.existsSync(filePath), 'guideArt.ts must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('@deprecated'), 'Must declare @deprecated tag');
  assert(content.includes('MASCOT_EXPRESSIONS'), 'Must export MASCOT_EXPRESSIONS');
  assert(content.includes('getMascotArt'), 'Must export getMascotArt');
  assert(content.includes('getMascotExpression'), 'Must export getMascotExpression');
});

// Test 5: Check (tabs)/_layout.tsx mounts GuideCompanion persistent across all tabs
test('app/(tabs)/_layout.tsx mounts GuideCompanion overlay', () => {
  const filePath = path.join(frontendDir, 'app', '(tabs)', '_layout.tsx');
  assert(fs.existsSync(filePath), '_layout.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('import GuideCompanion from "../../components/guide/GuideCompanion"'), 'Must import GuideCompanion');
  assert(content.includes('<GuideCompanion />'), 'Must mount GuideCompanion overlay');
});

// Test 6: Check Profile tab links to Meet Aarohi
test('app/(tabs)/profile.tsx links to Meet Aarohi companion screen', () => {
  const filePath = path.join(frontendDir, 'app', '(tabs)', 'profile.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('Meet Aarohi'), 'Profile must include link to Meet Aarohi');
  assert(content.includes('guide-selector'), 'Profile must link to guide-selector route');
});

// Test 7: Check Section 12.6 exit criteria and Section 13 Phase 5 checklist in doc
test('docs/Animated Presence Avatars implementation plan.md Phase 5 items marked complete', () => {
  const docPath = path.resolve(repoDir, 'docs', 'Animated Presence Avatars implementation plan.md');
  assert(fs.existsSync(docPath), 'Doc plan file must exist');
  const content = fs.readFileSync(docPath, 'utf8');
  assert(content.includes('- [x] Update `apps/frontend/components/guide/GuideCompanion.tsx` to use `MascotAvatar` and `avatarStore`'), 'Task 1 must be checked');
  assert(content.includes('- [x] Wire looping `idle.gif` into the floating companion button'), 'Task 2 must be checked');
  assert(content.includes('- [x] Wire `SpeechBubble.tsx` into companion for cycling travel tips on tap'), 'Task 3 must be checked');
  assert(content.includes('- [x] Wrap `apps/frontend/components/guide/GuideAvatar.tsx` as a deprecated facade forwarding to `MascotAvatar`'), 'Task 4 must be checked');
  assert(content.includes('- [x] Verify companion behavior and layout across all tab screens'), 'Task 5 must be checked');
  assert(content.includes('- [x] `GuideCompanion` FAB displays looping `idle.gif` across all home tabs (`app/(tabs)/_layout.tsx`).'), 'Exit criteria 1 must be checked');
});

console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) {
  process.exit(1);
} else {
  console.log('All Phase 5 tests passed successfully!\n');
}
