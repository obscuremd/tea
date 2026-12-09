// Runs the TypeScript compiler and reports only errors in OUR code.
//
// Expo ships some packages as raw TypeScript (node_modules/expo*/src/*.ts), and a handful
// of those files don't pass strict mode under TypeScript 6. They're not ours to fix, so we hide them.
// Usage: npm run typecheck
import { spawnSync } from 'node:child_process';

const result = spawnSync('npx tsc --noEmit --pretty false', { encoding: 'utf8', shell: true });
const lines = (result.stdout + result.stderr).split('\n');

const ours = [];
let keep = false;
for (const line of lines) {
  if (/error TS\d+/.test(line)) keep = !line.startsWith('node_modules/');
  if (keep && line.trim()) ours.push(line);
}

if (ours.length) {
  console.log(ours.join('\n'));
  console.log(`\n✖ ${ours.filter((l) => /error TS/.test(l)).length} type error(s) in app code`);
  process.exit(1);
}
console.log('✔ No type errors in app code');
