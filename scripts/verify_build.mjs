import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const IMAGES_DIR = path.join(DIST_DIR, 'images');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const FAVICON_PATH = path.join(DIST_DIR, 'favicon.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function findBrowserExecutable() {
  const candidates = [
    process.env.HOA_BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome or Edge executable for headless verification.');
}

function assertMultiFileDistStatic() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('Missing dist/ directory. Run npm.cmd run build first.');
  }
  const rootEntries = fs.readdirSync(DIST_DIR);
  const legacySingleFile = rootEntries.find((name) => /^Heroes-of-Azeroth-.*\.html$/i.test(name));
  if (legacySingleFile) {
    throw new Error(`Found unexpected legacy single-file monolith in dist/: ${legacySingleFile}`);
  }
  if (!fs.existsSync(INDEX_HTML_PATH)) {
    throw new Error('Missing dist/index.html');
  }
  if (!fs.existsSync(FAVICON_PATH)) {
    throw new Error('Missing dist/favicon.png');
  }
  if (!fs.existsSync(IMAGES_DIR)) {
    throw new Error('Missing dist/images/');
  }
  if (!fs.existsSync(ASSETS_DIR)) {
    throw new Error('Missing dist/assets/');
  }

  const assetFiles = fs.readdirSync(ASSETS_DIR);
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));
  const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
  if (jsFiles.length === 0 || cssFiles.length === 0) {
    throw new Error(`Expected .js and .css bundles in dist/assets/, found: ${assetFiles.join(', ')}`);
  }

  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  if (!/<script[^>]+type=["']?module["']?[^>]+src=/i.test(html)) {
    throw new Error('Expected modular <script type="module" src=...> in dist/index.html.');
  }
  if (!/<link[^>]+rel=["']?stylesheet["']?[^>]+href=/i.test(html)) {
    throw new Error('Expected external <link rel="stylesheet" href=...> in dist/index.html.');
  }

  return {
    jsCount: jsFiles.length,
    cssCount: cssFiles.length,
  };
}

function startStaticServer(rootDir) {
  const resolvedRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const targetPath = path.resolve(resolvedRoot, relPath);
    if (targetPath !== resolvedRoot && !targetPath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    let finalPath = targetPath;
    if (fs.existsSync(finalPath) && fs.statSync(finalPath).isDirectory()) {
      finalPath = path.join(finalPath, 'index.html');
    }

    if (!fs.existsSync(finalPath) || !fs.statSync(finalPath).isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(finalPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(finalPath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind static verification server.'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async connect() {
    await this.ready;
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalAsync(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          'Evaluation exception'
      );
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function launchBrowser(browserExe, userDataDir, startUrl) {
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    startUrl,
  ];
  const proc = spawn(browserExe, args, { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsEndpoint = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for DevTools WebSocket URL. Logs:\n${logs}`));
    }, 15000);
    let logs = '';
    const onData = (chunk) => {
      logs += chunk.toString('utf8');
      const m = logs.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timeout);
        resolve(m[1]);
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Browser exited early with code ${code}. Logs:\n${logs}`));
    });
  });

  const baseHttp = wsEndpoint.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*$/, '');
  const listRes = await fetch(`${baseHttp}/json/list`);
  const targets = await listRes.json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error(`No page target found in ${JSON.stringify(targets)}`);
  }
  return { proc, pageWsUrl: pageTarget.webSocketDebuggerUrl };
}

const { jsCount, cssCount } = assertMultiFileDistStatic();
const browserExe = findBrowserExecutable();
const browserProfileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoa-chrome-'));

let staticServer = null;
let browserProc = null;
let cdp = null;

try {
  const started = await startStaticServer(DIST_DIR);
  staticServer = started.server;
  const startUrl = `${started.baseUrl}/`;

  const launched = await launchBrowser(browserExe, browserProfileDir, startUrl);
  browserProc = launched.proc;
  cdp = new CdpClient(launched.pageWsUrl);
  await cdp.connect();

  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Log.enable');

  const runtimeErrors = [];
  cdp.ws.addEventListener('message', (evt) => {
    const msg = JSON.parse(String(evt.data));
    if (msg.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push(
        `Uncaught exception: ${msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text}`
      );
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const args = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      runtimeErrors.push(`Console error: ${args}`);
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
      runtimeErrors.push(`Log error: ${msg.params.entry.text} (${msg.params.entry.url || ''})`);
    }
  });

  const result = await cdp.evalAsync(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitFor = async (fn, label, timeout = 10000) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        const val = fn();
        if (val) return val;
        await wait(60);
      }
      throw new Error('Timeout waiting for: ' + label);
    };
    const setInputVal = (el, val) => {
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      desc.set.call(el, String(val));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const setSelectVal = (el, val) => {
      const desc = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value');
      desc.set.call(el, String(val));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const findBtn = (text, root = document) =>
      Array.from(root.querySelectorAll('button')).find((b) =>
        b.textContent && b.textContent.replace(/\\s+/g, ' ').trim().includes(text)
      );
    const findBtnExact = (text, root = document) =>
      Array.from(root.querySelectorAll('button')).find((b) =>
        b.textContent && b.textContent.replace(/\\s+/g, ' ').trim() === text
      );
    const parseRgb = (str) => {
      const c = String(str).match(/color\\(srgb\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*\\/\\s*([\\d.]+))?\\)/);
      if (c) {
        return { r: Number(c[1]) * 255, g: Number(c[2]) * 255, b: Number(c[3]) * 255, a: c[4] === undefined ? 1 : Number(c[4]) };
      }
      const m = String(str).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
      if (!m) return null;
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
    };
    const lum = ({ r, g, b }) => {
      const conv = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
    };
    const ratio = (c1, c2) => {
      const l1 = lum(c1);
      const l2 = lum(c2);
      const [bright, dark] = l1 >= l2 ? [l1, l2] : [l2, l1];
      return (bright + 0.05) / (dark + 0.05);
    };
    const effectiveBg = (el) => {
      let cur = el;
      while (cur) {
        const bg = parseRgb(getComputedStyle(cur).backgroundColor);
        if (bg && bg.a > 0.85) return bg;
        cur = cur.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const measureContrast = (el, label) => {
      const fg = parseRgb(getComputedStyle(el).color);
      const bg = effectiveBg(el);
      if (!fg || !bg) throw new Error('Could not parse RGB for ' + label);
      return { label, ratio: Number(ratio(fg, bg).toFixed(2)), fg: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor };
    };
    const checkBrokenImgs = (ctxLabel) => {
      const imgs = Array.from(document.querySelectorAll('img'));
      const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')?.slice(0, 80));
      if (broken.length > 0) throw new Error('Broken images on ' + ctxLabel + ': ' + JSON.stringify(broken));
      return imgs.length;
    };

    window.__capturedBackupJson = null;
    const origCreateObjectURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      if (blob instanceof Blob && blob.type === 'application/json') {
        blob.text().then((txt) => { window.__capturedBackupJson = txt; });
      }
      return origCreateObjectURL(blob);
    };

    // 1. Wait for app mount + verify protocol is http:
    await waitFor(() => /heroes of azeroth/i.test(document.body.innerText), 'App mount');
    if (window.location.protocol !== 'http:') {
      throw new Error('Expected http: protocol, got ' + window.location.protocol);
    }

    // 2. Main menu: Import bundle contrast, then switch to Light mode via the Theme popover
    const importBundleBtn = await waitFor(() => findBtn('Import bundle'), 'Main menu');
    const exportBundleBtn = findBtn('Export bundle');
    if (!importBundleBtn || !exportBundleBtn) throw new Error('Missing Import bundle / Export bundle on the main menu');
    const saveBackupContrast = measureContrast(importBundleBtn, 'Main menu Import bundle');
    if (saveBackupContrast.ratio < 4.5) throw new Error('Import bundle low contrast: ' + JSON.stringify(saveBackupContrast));

    document.querySelector('button[aria-label="Theme"]').click();
    await wait(100);
    const lightBtn = await waitFor(() => findBtnExact('Light'), 'Light mode option');
    lightBtn.click();
    await waitFor(() => document.documentElement.getAttribute('data-mode') === 'light', 'Light mode active');
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await wait(80);

    // 3. New hero wizard in Light mode: contrast of Back (disabled), Next, Human card, Warrior card
    findBtnExact('New hero').click();
    const nameInput = await waitFor(() => document.querySelector('input[placeholder*="Thalorien"]'), 'Wizard name input');
    setInputVal(nameInput, 'Uther Lightbringer');

    const prevDisabledBtn = findBtnExact('Back');
    const nextBtn = findBtnExact('Next');
    const humanBtn = findBtn('Human');
    if (!prevDisabledBtn || !nextBtn || !humanBtn) throw new Error('Missing Wizard Step 1 controls');
    if (!prevDisabledBtn.disabled) throw new Error('Expected Back button disabled on Step 1');

    const prevDisabledContrast = measureContrast(prevDisabledBtn, 'Wizard Back (disabled)');
    const nextContrast = measureContrast(nextBtn, 'Wizard Next');
    const humanTitle = humanBtn.querySelector('div.font-bold');
    const humanSub = humanBtn.querySelectorAll('div')[2];
    const humanTitleContrast = measureContrast(humanTitle, 'Wizard Human Card Title');
    const humanSubContrast = measureContrast(humanSub, 'Wizard Human Card Subtext');

    if (prevDisabledContrast.ratio < 4.5) throw new Error('Disabled Back contrast < 4.5: ' + JSON.stringify(prevDisabledContrast));
    if (nextContrast.ratio < 7.0) throw new Error('Next contrast < 7.0: ' + JSON.stringify(nextContrast));
    if (humanTitleContrast.ratio < 4.5) throw new Error('Human title contrast < 4.5: ' + JSON.stringify(humanTitleContrast));
    if (humanSubContrast.ratio < 4.5) throw new Error('Human subtext contrast < 4.5: ' + JSON.stringify(humanSubContrast));

    // The builder previews the chosen faction palette on its own panel
    const wizardModal = document.querySelector('.modal-faction-frame');
    if (wizardModal.getAttribute('data-faction') !== 'alliance' || wizardModal.getAttribute('data-mode') !== 'light') {
      throw new Error('Expected builder to preview alliance/light, got ' + wizardModal.getAttribute('data-faction') + '/' + wizardModal.getAttribute('data-mode'));
    }

    nextBtn.click();
    await wait(80);
    const prevEnabledBtn = findBtnExact('Back');
    const prevEnabledContrast = measureContrast(prevEnabledBtn, 'Wizard Back (enabled)');
    if (prevEnabledContrast.ratio < 7.0) throw new Error('Enabled Back contrast < 7.0: ' + JSON.stringify(prevEnabledContrast));

    const warriorBtn = findBtn('Warrior');
    const warriorTitleContrast = measureContrast(warriorBtn.querySelector('div.font-bold'), 'Wizard Warrior Card Title');
    const warriorSubContrast = measureContrast(warriorBtn.querySelectorAll('div')[2], 'Wizard Warrior Card Subtext');
    if (warriorTitleContrast.ratio < 4.5 || warriorSubContrast.ratio < 4.5) {
      throw new Error('Warrior selected card low contrast');
    }

    findBtnExact('Next').click(); // Abilities
    await wait(60);
    findBtnExact('Next').click(); // Details
    await wait(60);
    findBtnExact('Next').click(); // Summary
    await wait(80);
    findBtn('Create hero').click();
    await waitFor(() => document.documentElement.getAttribute('data-theme') === 'race-human', 'Human nameplate active');
    await waitFor(() => document.documentElement.getAttribute('data-faction') === 'alliance', 'Alliance faction active');
    await document.fonts.ready;
    const fonts = Array.from(document.fonts).map((f) => ({ family: f.family, style: f.style, weight: f.weight, status: f.status }));
    const loadedFamilies = fonts.filter((f) => f.status === 'loaded');
    const hasCinzel = loadedFamilies.some((f) => f.family.includes('Cinzel'));
    const hasInter = loadedFamilies.some((f) => f.family.includes('Inter'));
    if (!hasCinzel || !hasInter) {
      throw new Error('Bundled Cinzel + Inter fonts not loaded: ' + JSON.stringify(fonts));
    }
    const page1ImgCount = checkBrokenImgs('Page 1 Core');

    // 4. Page 2 Gear: Create WoW Heirloom weapon
    findBtnExact('Gear').click();
    await wait(100);
    findBtn('+ Create Heirloom').click();
    const itemNameInput = await waitFor(() => document.querySelector('input[placeholder*="Ashbringer"]'), 'CustomItemModal name');
    setInputVal(itemNameInput, 'Ancestral Sunhammer');
    setInputVal(document.querySelector('input[placeholder*="2d6"]'), '1d6');
    setInputVal(document.querySelector('input[placeholder*="slashing / radiant"]'), 'bludgeoning');
    setInputVal(document.querySelector('input[placeholder*="Versatile"]'), 'Versatile (1d8)');
    setInputVal(document.querySelector('input[placeholder*="Topple"]'), 'Topple');
    const saveAbilitySel = Array.from(document.querySelectorAll('select')).find((s) =>
      Array.from(s.options).some((o) => o.textContent.includes('CON Save'))
    );
    if (saveAbilitySel) setSelectVal(saveAbilitySel, 'con');

    // Add Upgrade 1: 1 SP, Short Rest, 2 uses
    setInputVal(document.querySelector('input[placeholder="Upgrade name..."]'), 'Radiant Strike');
    setInputVal(document.querySelector('input[title="Spirit Point Cost"]'), '1');
    setInputVal(document.querySelector('input[title="Optional Max Uses"]'), '2');
    const upRecSel = Array.from(document.querySelectorAll('select')).find((s) =>
      Array.from(s.options).some((o) => o.value === 'short') &&
      Array.from(s.options).some((o) => o.value === 'none')
    );
    setSelectVal(upRecSel, 'short');
    setInputVal(document.querySelector('input[placeholder="Upgrade effect description..."]'), 'Deal +1d6 radiant damage.');
    findBtn('+ Add Upgrade').click();
    await wait(60);

    // Add Upgrade 2: 2 SP, Long Rest, 1 use
    setInputVal(document.querySelector('input[placeholder="Upgrade name..."]'), 'Bulwark of Dawn');
    setInputVal(document.querySelector('input[title="Spirit Point Cost"]'), '2');
    setInputVal(document.querySelector('input[title="Optional Max Uses"]'), '1');
    setSelectVal(upRecSel, 'long');
    setInputVal(document.querySelector('input[placeholder="Upgrade effect description..."]'), 'Gain temporary HP as a reaction.');
    findBtn('+ Add Upgrade').click();
    await wait(60);

    // Add Granted Spell with Fixed Attack +4, Fixed Save DC 12, 2 uses / Long Rest
    const gsUses = document.querySelector('input[placeholder="1"]');
    setInputVal(gsUses, '2');
    setInputVal(document.querySelector('input[placeholder="e.g. 4"]'), '4');
    setInputVal(document.querySelector('input[placeholder="e.g. 12"]'), '12');
    findBtn('Grant Compendium Spell').click();
    await wait(60);

    // Ancestral Lore
    setInputVal(document.querySelector('textarea[placeholder*="Multi-paragraph heirloom"]'), 'Forged beneath Blackrock.\\n\\nCarried through the Third War.');
    findBtn('Save Gear').click();
    await waitFor(() => document.body.innerText.includes('Ancestral Sunhammer'), 'Heirloom rendered on Page 2');

    // Spend 1 use of Radiant Strike (2/2 -> 1/2) & 1 use of Bulwark of Dawn (1/1 -> 0/1)
    document.querySelector('button[aria-label="Use Radiant Strike 2"]').click();
    await wait(50);
    document.querySelector('button[aria-label="Use Bulwark of Dawn 1"]').click();
    await wait(60);
    if (!document.body.innerText.includes('1/2 (short)') || !document.body.innerText.includes('0/1 (long)')) {
      throw new Error('Upgrade use pips did not decrement as expected');
    }

    // Open Heirloom Card Modal -> Front & Flip to Back
    findBtn('View Card').click();
    const flipBtn = await waitFor(() => findBtn('Flip Card'), 'Heirloom Card Flip button');
    const modalEl = flipBtn.closest('[data-hoa-modal="true"]');
    const frontText = modalEl.innerText;
    if (!frontText.includes('3 / 3 SP') || !frontText.includes('Topple — CON Save DC') || !frontText.includes('HEIRLOOM')) {
      throw new Error('Heirloom Front Card missing expected content: ' + frontText.slice(0, 300));
    }
    flipBtn.click();
    await wait(80);
    const backText = modalEl.innerText;
    if (!backText.includes('Fixed Attack: +4') || !backText.includes('Fixed Save DC: 12') || !backText.includes('Carried through the Third War.')) {
      throw new Error('Heirloom Back Card missing fixed spell or lore: ' + backText.slice(0, 300));
    }
    document.querySelector('button[aria-label="Close Heirloom card"]').click();
    await wait(80);

    // 5. Page 1 Core: Mastery DC + Short Rest / Long Rest upgrade recovery
    findBtnExact('Core').click();
    await waitFor(() => document.body.innerText.includes('Mastery: Topple — CON Save DC'), 'Mastery DC on Page 1');
    findBtn('Short Rest').click();
    await wait(80);
    findBtnExact('Gear').click();
    await waitFor(() => document.body.innerText.includes('2/2 (short)'), 'Short Rest restored Radiant Strike');
    if (!document.body.innerText.includes('0/1 (long)')) {
      throw new Error('Short Rest should NOT have restored Long Rest upgrade Bulwark of Dawn');
    }
    findBtnExact('Core').click();
    await wait(80);
    findBtn('Long Rest').click();
    await wait(80);
    findBtnExact('Gear').click();
    await waitFor(() => document.body.innerText.includes('1/1 (long)'), 'Long Rest restored Bulwark of Dawn');

    // 6. Page 3 Powers: Fixed Attack & Save DC rendered
    findBtnExact('Powers').click();
    await waitFor(() => document.body.innerText.includes('Fixed Attack: +4'), 'Page 3 Fixed Attack +4');
    if (!document.body.innerText.includes('Fixed Save DC: 12')) {
      throw new Error('Page 3 missing Fixed Save DC: 12');
    }

    // 7. Export bundle & Import bundle round-trip from the main menu
    document.querySelector('button[title="Main menu"]').click();
    await waitFor(() => findBtn('Export bundle'), 'Main menu after sheet');
    findBtn('Export bundle').click();
    await waitFor(() => Boolean(window.__capturedBackupJson), 'Captured backup JSON');
    const parsedBackup = JSON.parse(window.__capturedBackupJson);
    if (!parsedBackup.profiles?.some((p) => p.name === 'Uther Lightbringer' && p.customItems?.some((i) => i.name === 'Ancestral Sunhammer'))) {
      throw new Error('Backup JSON missing Uther Lightbringer or Ancestral Sunhammer');
    }

    // Feed the captured JSON file back into Load Backup input
    const backupInput = document.querySelector('input[aria-label="Restore Backup JSON"]');
    const dt = new DataTransfer();
    dt.items.add(new File([window.__capturedBackupJson], 'backup.json', { type: 'application/json' }));
    backupInput.files = dt.files;
    backupInput.dispatchEvent(new Event('change', { bubbles: true }));
    await waitFor(() => document.body.innerText.includes('Restored 1 hero'), 'Backup restore confirmation');

    const finalBrokenCheck = checkBrokenImgs('Final Check');

    return {
      ok: true,
      protocol: window.location.protocol,
      fontsLoadedCount: loadedFamilies.length,
      page1ImgCount,
      finalImgCount: finalBrokenCheck,
      contrasts: [
        saveBackupContrast,
        prevDisabledContrast,
        nextContrast,
        prevEnabledContrast,
        humanTitleContrast,
        humanSubContrast,
        warriorTitleContrast,
        warriorSubContrast,
      ],
    };
  })()`);

  if (runtimeErrors.length > 0) {
    throw new Error(`Browser reported runtime/console/CORS errors:\n${runtimeErrors.join('\n')}`);
  }

  console.log('VERIFY_BUILD_PASSED', JSON.stringify({ jsCount, cssCount, ...result }, null, 2));
} finally {
  if (cdp) cdp.close();
  if (browserProc?.pid) {
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(browserProc.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        browserProc.kill('SIGKILL');
      }
    } catch {
      // ignore
    }
  }
  if (staticServer) {
    await new Promise((resolve) => staticServer.close(() => resolve()));
  }
  try {
    fs.rmSync(browserProfileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  } catch {
    // ignore cleanup lock
  }
}
