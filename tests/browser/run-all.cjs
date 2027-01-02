// Run every browser suite, report each result, and fail once at the end.
// A failing group must not hide the groups after it.
const {spawnSync} = require('node:child_process');
const path = require('node:path');

const suites = [
  'check-runtime.cjs',
  'habits-items-browser-tests.cjs',
  'habits-linking-push-tests.cjs',
  'habits-installed-clients-tests.cjs',
  'habits-exact-recovery-tests.cjs',
  'habits-stats-decision-tests.cjs',
  'habits-mood-screen-tests.cjs',
  'habits-note-archive-tests.cjs',
  'habits-note-import-tests.cjs',
  'habits-vacation-screen-tests.cjs',
  'habits-user-text-digits-tests.cjs',
  'habits-stats-phase1-tests.cjs',
  'habits-stats-proven-tests.cjs',
  'habits-editor-phase2-tests.cjs',
  'habits-garden-phase3-tests.cjs',
  'habits-garden-exit-tests.cjs',
  'habits-garden-home-tests.cjs',
  'habits-garden-settings-tests.cjs',
  'habits-garden-growth-tests.cjs',
  'habits-about-version-tests.cjs'
];

const failed = [];
for (const suite of suites) {
  const started = Date.now();
  const run = spawnSync(process.execPath, [path.join(__dirname, suite)], {stdio: 'inherit', env: process.env});
  const seconds = Math.round((Date.now() - started) / 1000);
  if (run.status === 0) console.log(`SUITE PASS ${suite} (${seconds}s)`);
  else {
    failed.push(suite);
    console.log(`SUITE FAIL ${suite} (${seconds}s, exit ${run.status})`);
  }
}

console.log(`\n${suites.length - failed.length}/${suites.length} suites passed`);
if (failed.length) {
  console.log(`failed: ${failed.join(', ')}`);
  process.exit(1);
}
