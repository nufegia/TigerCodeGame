// Run after vite build. Use the same base path as the deployment.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [base = '/', dir = 'dist'] = process.argv.slice(2);
assert.match(base, /^\/(?:[^/]+\/)*$/);
const read = file => readFileSync(join(dir, file), 'utf8');
function asset(url) {
  assert.ok(url.startsWith(base), `Unexpected site path: ${url}`);
  const file = url.slice(base.length);
  assert.ok(statSync(join(dir, file)).size > 0, file);
  return file;
}

const html = read('index.html');
const urls = [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(m => asset(m[1]));
const js = urls.filter(url => url.endsWith('.js')).map(read).join('\n');
const css = urls.filter(url => url.endsWith('.css')).map(read).join('\n');
for (const prefix of ['sprites/', 'weapons/', 'data/tigerFullDict.json', 'data/pinyinIndex.json']) {
  assert.ok(js.includes(base + prefix), `Missing path: ${base + prefix}`);
}
for (const match of css.matchAll(/url\(["']?(\/[^)"']+)/g)) asset(match[1]);
for (const name of readdirSync(join(dir, 'fonts/tiger-cjk'))) {
  assert.ok(css.includes(base + 'fonts/tiger-cjk/' + name), name);
  const bytes = readFileSync(join(dir, 'fonts/tiger-cjk', name));
  assert.equal(bytes.toString('ascii', 0, 4), 'wOF2');
}
for (let i = 0; i < 10; i++) {
  asset(base + `weapons/weapon-${i}.png`);
  asset(base + `sprites/hero-tiger${i ? '-w' + i : ''}.gif`);
}
for (const match of js.matchAll(/\b((?:boss|bg-dojo|enemy)-[\w-]+\.gif)/g)) {
  asset(base + 'sprites/' + match[1]);
}
const trailer = read('trailer/index.html');
for (const match of trailer.matchAll(/(?:poster|src)="([^"]+)"/g)) {
  const url = new URL(match[1], 'https://example.org' + base + 'trailer/');
  asset(url.pathname);
}
assert.ok(trailer.includes('tiger-code-game.mp4'));
const rows = JSON.parse(read('data/tigerFullDict.json'));
const codes = new Map(rows.map(([char, code]) => [char, code]));
assert.equal(codes.size, rows.length, 'Duplicate dictionary character');
assert.equal(codes.size, 103460);
assert.equal(codes.get('口'), 'dk');
assert.equal(codes.get('里'), 'dl');
assert.equal(codes.get('明'), 'ovy');
console.log(`Verified assets and ${codes.size} characters under ${base}`);
