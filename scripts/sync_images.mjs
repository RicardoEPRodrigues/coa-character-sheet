import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const SRC_IMAGES = path.join(ROOT_DIR, 'images');
const DEST_IMAGES = path.join(ROOT_DIR, 'public', 'images');

function syncDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return 0;
  fs.mkdirSync(destDir, { recursive: true });
  let copied = 0;

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copied += syncDir(srcPath, destPath);
    } else if (entry.isFile()) {
      const srcStat = fs.statSync(srcPath);
      const needsCopy =
        !fs.existsSync(destPath) ||
        fs.statSync(destPath).size !== srcStat.size ||
        fs.statSync(destPath).mtimeMs < srcStat.mtimeMs;
      if (needsCopy) {
        fs.copyFileSync(srcPath, destPath);
        copied++;
      }
    }
  }
  return copied;
}

const count = syncDir(SRC_IMAGES, DEST_IMAGES);
console.log(`Synced local /images -> public/images (${count} updated files).`);
