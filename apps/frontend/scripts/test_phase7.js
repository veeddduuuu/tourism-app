const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== Running Phase 7 Verification Tests ===\n');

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

// Test 1: MascotAvatar integrates useReducedMotion and static fallback mapping
test('MascotAvatar.tsx implements useReducedMotion and REDUCED_MOTION_MAP', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'MascotAvatar.tsx');
  assert(fs.existsSync(filePath), 'MascotAvatar.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('useReducedMotion'), 'Must import and use useReducedMotion');
  assert(content.includes('REDUCED_MOTION_MAP'), 'Must export REDUCED_MOTION_MAP');
  assert(content.includes('effectiveExpression'), 'Must compute effectiveExpression for reduced motion');
  assert(content.includes('idle: "happy"'), 'Reduced motion map must map idle to happy');
  assert(content.includes('thinking: "curious"'), 'Reduced motion map must map thinking to curious');
});

// Test 2: MascotAvatar implements dynamic accessibility labels and roles
test('MascotAvatar.tsx implements dynamic accessibility labels and image role', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'MascotAvatar.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('EXPRESSION_DESCRIPTIONS'), 'Must define EXPRESSION_DESCRIPTIONS');
  assert(content.includes('accessibilityRole="image"'), 'Must set accessibilityRole to image');
  assert(content.includes('accessibilityLabel='), 'Must set accessibilityLabel');
  assert(content.includes('accessible={true}'), 'Must be accessible');
});

// Test 3: MascotAvatar is wrapped in React.memo
test('MascotAvatar.tsx is memoized to prevent unnecessary re-renders', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'MascotAvatar.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('export const MascotAvatar = memo(MascotAvatarComponent)'), 'Must export memoized MascotAvatar');
});

// Test 4: SpeechBubble implements accessibility attributes
test('SpeechBubble.tsx implements accessible, text role, and polite live region', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'SpeechBubble.tsx');
  assert(fs.existsSync(filePath), 'SpeechBubble.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('accessible={true}'), 'Must set accessible');
  assert(content.includes('accessibilityRole="text"'), 'Must set accessibilityRole to text');
  assert(content.includes('accessibilityLiveRegion="polite"'), 'Must set live region to polite for screen readers');
  assert(content.includes('accessibilityLabel='), 'Must provide comprehensive accessibilityLabel');
});

// Test 5: Timer hygiene and cleanup across all avatar components
test('All avatar components and stores perform timer cleanup on unmount', () => {
  const storePath = path.join(frontendDir, 'stores', 'avatarStore.ts');
  const storeContent = fs.readFileSync(storePath, 'utf8');
  assert(storeContent.includes('clearTimeout(messageTimer)'), 'avatarStore must clean up messageTimer');

  const loadingPath = path.join(frontendDir, 'components', 'guide', 'AvatarLoadingScreen.tsx');
  const loadingContent = fs.readFileSync(loadingPath, 'utf8');
  assert(loadingContent.includes('clearInterval(timer)'), 'AvatarLoadingScreen must clear ticker interval');

  const itineraryPath = path.join(frontendDir, 'app', 'itinerary.tsx');
  const itineraryContent = fs.readFileSync(itineraryPath, 'utf8');
  assert(itineraryContent.includes('clearTimeout(timeout10s)'), 'itinerary must clean up 10s timeout');
  assert(itineraryContent.includes('clearTimeout(timer1)'), 'itinerary must clean up timer1');
  assert(itineraryContent.includes('clearTimeout(timer2)'), 'itinerary must clean up timer2');

  const companionPath = path.join(frontendDir, 'components', 'guide', 'GuideCompanion.tsx');
  const companionContent = fs.readFileSync(companionPath, 'utf8');
  assert(companionContent.includes('clearTimeout(timer)'), 'GuideCompanion must clean up auto-dismiss timer');
});

// Test 6: Section 12.8 exit criteria and Section 13 Phase 7 checklist in implementation plan
test('docs/Animated Presence Avatars implementation plan.md Phase 7 items marked complete', () => {
  const docPath = path.resolve(repoDir, 'docs', 'Animated Presence Avatars implementation plan.md');
  assert(fs.existsSync(docPath), 'Doc plan file must exist');
  const content = fs.readFileSync(docPath, 'utf8');
  assert(content.includes('- [x] Implement `useReducedMotion()` in `MascotAvatar.tsx` to swap GIFs with static PNGs'), 'Task 1 must be checked');
  assert(content.includes('- [x] Add dynamic, descriptive `accessibilityLabel` attributes to avatar components'), 'Task 2 must be checked');
  assert(content.includes('- [x] Optimize GIF compression (all files <500 KB, total asset footprint <5 MB)'), 'Task 3 must be checked');
  assert(content.includes('- [x] Audit timer lifecycles to prevent memory leaks on component unmount'), 'Task 4 must be checked');
  assert(content.includes('- [x] Wrap `MascotAvatar` with `React.memo`'), 'Task 5 must be checked');
  assert(content.includes('- [x] Perform full manual QA across iOS, Android, and Web platforms'), 'Task 6 must be checked');
  assert(content.includes('- [x] Enabling "Reduce Motion" in device settings replaces all GIF animations with static PNG alternatives.'), 'Exit criteria 1 must be checked');
  assert(content.includes('- [x] Screen readers announce avatar states and speech bubble contents accurately.'), 'Exit criteria 2 must be checked');
  assert(content.includes('- [x] Zero memory leaks or runaway timers detected after repeated navigation cycles.'), 'Exit criteria 3 must be checked');
  assert(content.includes('- [x] Stable 60fps animations across all tested screen transitions.'), 'Exit criteria 4 must be checked');
});

console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) {
  process.exit(1);
} else {
  console.log('All Phase 7 tests passed successfully!\n');
}
