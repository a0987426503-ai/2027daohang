import { spawnSync } from 'node:child_process';

const steps = [
  ['astro-check', 'npx.cmd astro check'],
  ['typecheck', 'npx.cmd tsc --noEmit'],
  ['astro-build', 'npx.cmd astro build'],
  ['pagefind-index', 'npx.cmd pagefind --site dist --output-subdir pagefind'],
  ['qa-verify', 'node scripts/qa-verify.mjs'],
  ['template-diff', 'node scripts/check-template-diff.mjs']
];

let failed = false;
for (const [name, cmd] of steps) {
  console.log(`\n=== [${name}] ${cmd} ===`);
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', cwd: process.cwd() });
  if (r.status !== 0) {
    console.error(`STEP FAILED: ${name} (exit=${r.status})`);
    failed = true;
    break;
  }
}
process.exit(failed ? 1 : 0);
