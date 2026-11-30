const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== Running Phase 4 Verification Tests ===\n');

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

// Test 1: Check AvatarGuideOverlay.tsx exists and exports properly
test('AvatarGuideOverlay.tsx exists and exports component', () => {
  const filePath = path.join(frontendDir, 'components', 'guide', 'AvatarGuideOverlay.tsx');
  assert(fs.existsSync(filePath), 'AvatarGuideOverlay.tsx must exist');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('export const AvatarGuideOverlay = memo(AvatarGuideOverlayComponent)'), 'Must export AvatarGuideOverlay');
  assert(content.includes('export default AvatarGuideOverlay'), 'Must default export AvatarGuideOverlay');
  assert(content.includes('MascotAvatar'), 'Must integrate MascotAvatar');
  assert(content.includes('SpeechBubble'), 'Must integrate SpeechBubble');
});

// Test 2: Check constants/guides.ts defines and exports AAROHI_GUIDE_PROFILE
test('guides.ts exports canonical AAROHI_GUIDE_PROFILE with mascot config', () => {
  const filePath = path.join(frontendDir, 'constants', 'guides.ts');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('export const AAROHI_GUIDE_PROFILE'), 'Must export AAROHI_GUIDE_PROFILE');
  assert(content.includes('id: "aarohi"'), 'Guide ID must be "aarohi"');
  assert(content.includes('Aarohi'), 'Guide name must be Aarohi');
  assert(content.includes('color: "#FF6B35"'), 'Guide color must match mascot brand');
});

// Test 3: Check stores/appStore.ts sets initial guide to AAROHI_GUIDE_PROFILE
test('stores/appStore.ts defaults state.guide to AAROHI_GUIDE_PROFILE', () => {
  const filePath = path.join(frontendDir, 'stores', 'appStore.ts');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('import { AAROHI_GUIDE_PROFILE'), 'Must import AAROHI_GUIDE_PROFILE');
  assert(content.includes('guide: AAROHI_GUIDE_PROFILE'), 'Default guide state must be AAROHI_GUIDE_PROFILE');
});

// Test 4: Check welcome.tsx introduces Aarohi and bypasses guide-selector
test('app/welcome.tsx introduces Aarohi with waving GIF and routes directly to state-selector', () => {
  const filePath = path.join(frontendDir, 'app', 'welcome.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('MascotAvatar'), 'Must use MascotAvatar');
  assert(content.includes('expression="waving"'), 'Must render waving expression');
  assert(content.includes('avatar.react("welcome")'), 'Must fire welcome reaction');
  assert(content.includes('router.replace("/state-selector"'), 'Must route directly to state-selector');
  assert(!content.includes('guide-selector'), 'Must not reference guide-selector');
});

// Test 5: Check state-selector.tsx integrates MascotAvatar, pointing on select, and SpeechBubble
test('app/state-selector.tsx integrates MascotAvatar, pointing on select, and SpeechBubble', () => {
  const filePath = path.join(frontendDir, 'app', 'state-selector.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('MascotAvatar'), 'Must use MascotAvatar');
  assert(content.includes('avatar.react("onboardingState")'), 'Must fire onboardingState reaction');
  assert(content.includes('avatar.setExpression("pointing")'), 'Must point to selected state');
  assert(content.includes('SpeechBubble'), 'Must render SpeechBubble for mascot guidance');
});

// Test 6: Check trip-preferences.tsx features Aarohi encouraging expression and reactions
test('app/trip-preferences.tsx features encouraging mascot and onboardingPrefs reaction', () => {
  const filePath = path.join(frontendDir, 'app', 'trip-preferences.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('MascotAvatar'), 'Must use MascotAvatar');
  assert(content.includes('encouraging'), 'Must feature encouraging expression');
  assert(content.includes('avatar.react("onboardingPrefs")'), 'Must fire onboardingPrefs reaction');
  assert(content.includes('SpeechBubble'), 'Must display helpful trip prompt SpeechBubble');
});

// Test 7: Check guide-selector.tsx is repurposed into "Meet Aarohi" companion profile
test('app/guide-selector.tsx repurposed into Meet Aarohi interactive profile', () => {
  const filePath = path.join(frontendDir, 'app', 'guide-selector.tsx');
  const content = fs.readFileSync(filePath, 'utf8');
  assert(content.includes('Meet Aarohi'), 'Must feature "Meet Aarohi" title');
  assert(content.includes('MascotAvatar'), 'Must use MascotAvatar');
  assert(content.includes('SpeechBubble'), 'Must show SpeechBubble companion dialogue');
  assert(content.includes('router.replace("/state-selector"') || content.includes('router.back()'), 'Must allow proceeding to onboarding or back');
});

// Test 8: Check docs implementation plan checkboxes are ticked
test('docs/Animated Presence Avatars implementation plan.md Phase 4 tasks checked off', () => {
  const docPath = path.resolve(repoDir, 'docs', 'Animated Presence Avatars implementation plan.md');
  assert(fs.existsSync(docPath), 'Doc plan file must exist at ' + docPath);
  const content = fs.readFileSync(docPath, 'utf8');
  assert(content.includes('- [x] Create `apps/frontend/components/guide/AvatarGuideOverlay.tsx`'), 'Task 1 must be checked');
  assert(content.includes('- [x] Update `app/welcome.tsx` to introduce Aarohi with `waving.gif` and bypass guide selector'), 'Task 2 must be checked');
  assert(content.includes('- [x] Update `app/state-selector.tsx` with `curious.png`, `pointing.png` on select, and spoken tips'), 'Task 3 must be checked');
  assert(content.includes('- [x] Update `app/trip-preferences.tsx` with `encouraging.png` in header and prompt guidance'), 'Task 4 must be checked');
  assert(content.includes('- [x] Update `app/_layout.tsx` navigation stack to remove/bypass `guide-selector`'), 'Task 5 must be checked');
  assert(content.includes('- [x] Update `stores/appStore.ts` and `constants/guides.ts` to lock default guide to Aarohi'), 'Task 6 must be checked');
  assert(content.includes('- [x] Deprecate or convert `app/guide-selector.tsx` into a "Meet Aarohi" screen'), 'Task 7 must be checked');
  assert(content.includes('- [x] End-to-end onboarding runs: `welcome` → `state-selector` → `trip-preferences` → `itinerary` without visiting `guide-selector`.'), 'Exit criteria 1 must be checked');
});

console.log(`\nResults: ${passCount} passed, ${failCount} failed.`);
if (failCount > 0) {
  process.exit(1);
} else {
  console.log('All Phase 4 tests passed successfully!\n');
}
