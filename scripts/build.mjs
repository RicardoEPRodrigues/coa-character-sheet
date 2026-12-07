import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const IMAGES_DIR = path.join(DIST_DIR, 'images');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const FAVICON_PATH = path.join(DIST_DIR, 'favicon.png');

function runStep(label, args) {
  console.log(`\n=== ${label} ===`);
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

runStep('Sync local /images', ['scripts/sync_images.mjs']);
runStep('Build modular Vite production bundle', ['node_modules/vite/bin/vite.js', 'build']);

if (!fs.existsSync(INDEX_HTML_PATH)) {
  throw new Error(`Missing expected entry point: ${INDEX_HTML_PATH}`);
}
if (!fs.existsSync(ASSETS_DIR)) {
  throw new Error(`Missing expected assets directory: ${ASSETS_DIR}`);
}
if (!fs.existsSync(IMAGES_DIR)) {
  throw new Error(`Missing expected images directory: ${IMAGES_DIR}`);
}
if (!fs.existsSync(FAVICON_PATH)) {
  throw new Error(`Missing expected favicon: ${FAVICON_PATH}`);
}

const assetFiles = fs.readdirSync(ASSETS_DIR).sort();
const jsAssets = assetFiles.filter((f) => f.endsWith('.js'));
const cssAssets = assetFiles.filter((f) => f.endsWith('.css'));

if (jsAssets.length === 0) {
  throw new Error(`Expected at least one .js bundle in ${ASSETS_DIR}`);
}
if (cssAssets.length === 0) {
  throw new Error(`Expected at least one .css bundle in ${ASSETS_DIR}`);
}

console.log('\nBuild complete: dist/');
console.log(`- Entry: dist/index.html`);
console.log(`- Assets (${assetFiles.length} files):`);
for (const file of assetFiles) {
  const kb = (fs.statSync(path.join(ASSETS_DIR, file)).size / 1024).toFixed(1);
  console.log(`  - dist/assets/${file} (${kb} KB)`);
}
