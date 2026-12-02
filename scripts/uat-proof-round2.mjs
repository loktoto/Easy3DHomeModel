// Round-two UAT proof for reopened issues #119 and #122.
// Usage: UAT_BASE_URL=... UAT_CORE_PATH=... node scripts/uat-proof-round2.mjs before|after
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHASE = process.argv[2] === 'after' ? 'after' : 'before';
const OUT = path.join(ROOT, 'evidence', 'uat-2026-12-02', PHASE);
const INPUTS = path.join(OUT, 'inputs');
fs.mkdirSync(INPUTS, { recursive: true });

const CORE_PATH = process.env.UAT_CORE_PATH
  ? path.resolve(process.env.UAT_CORE_PATH)
  : path.join(ROOT, 'core.js');
const G = require(CORE_PATH);
const BASE = process.env.UAT_BASE_URL || 'http://127.0.0.1:4173';
const CHROME = 'C:/Users/TOTO/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe';
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const report = { phase: PHASE, ranAt: new Date().toISOString(), corePath: CORE_PATH, baseUrl: BASE, matrix: {}, ui: {} };

// Deterministic 11x7 two-floor house with non-default user-data values.
const base = G.house({ name: 'Custom plan', width: 11, depth: 7, bedrooms: 2, floors: 2 });
const wallIdMap = new Map();
base.walls.forEach((w, i) => { const old = w.id; w.id = 'w' + i; wallIdMap.set(old, w.id); });
base.openings.forEach((o, i) => { o.id = 'o' + i; o.wallId = wallIdMap.get(o.wallId) || o.wallId; });
base.furniture.forEach((f, i) => { f.id = 'f' + i; });
base.measurements.forEach((m, i) => { m.id = 'm' + i; });
base.furniture[0].rotation = 1.57;
base.furniture[0].locked = true;
base.furniture[0].name = 'My sofa';
base.walls[0].thickness = .2;
base.walls[0].height = 3.5;
const door = base.openings.find(o => o.type === 'door');
const win = base.openings.find(o => o.type === 'window');
door.height = 2.4;
win.height = 1.5;
win.sill = 1.2;

const variants = [
  ['119-furniture-rotation', 'furniture[0].rotation', m => delete m.furniture[0].rotation, true],
  ['119-furniture-locked', 'furniture[0].locked', m => delete m.furniture[0].locked, true],
  ['119-furniture-name', 'furniture[0].name', m => delete m.furniture[0].name, true],
  ['119-furniture-floor', 'furniture[0].floor', m => delete m.furniture[0].floor, true],
  ['119-walls-thickness', 'walls[0].thickness', m => delete m.walls[0].thickness, true],
  ['119-walls-height', 'walls[0].height', m => delete m.walls[0].height, true],
  ['119-walls-floor', 'walls[0].floor', m => delete m.walls[0].floor, true],
  ['119-door-height', 'openings[0].height', m => delete m.openings.find(o => o.type === 'door').height, true],
  ['119-window-height', 'openings[1].height', m => delete m.openings.find(o => o.type === 'window').height, true],
  ['119-window-sill', 'openings[1].sill', m => delete m.openings.find(o => o.type === 'window').sill, true],
  ['119-project-name', 'name', m => delete m.name, true],
  ['119-furniture-id', 'furniture[0].id', m => delete m.furniture[0].id, true],
  ['121-x-250', 'furniture[0].x=250', m => { m.furniture[0].x = 250; }, true],
  ['121-x-500', 'furniture[0].x=500', m => { m.furniture[0].x = 500; }, true],
  ['121-x-1000', 'furniture[0].x=1000', m => { m.furniture[0].x = 1000; }, true],
  ['121-x-5', 'furniture[0].x=5', m => { m.furniture[0].x = 5; }, false]
];
const uiFiles = ['119-furniture-locked', '119-walls-thickness', '119-project-name', '121-x-500'];

for (const [key, label, mutate, shouldReject] of variants) {
  const model = JSON.parse(JSON.stringify(base));
  mutate(model);
  const file = path.join(INPUTS, key + '.json');
  fs.writeFileSync(file, JSON.stringify({ format: G.SCHEMA, project: model }, null, 2));
  let rejected = false, detail = '';
  try { G.fileImport(JSON.stringify({ format: G.SCHEMA, project: model }), { rejectCorrections: true }); }
  catch (e) { rejected = true; detail = e.message.split('\n').slice(1, 3).join(' | '); }
  report.matrix[key] = { label, shouldReject, rejected, detail };
}

async function freshPage() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#importFile', { state: 'attached' });
  return { context, page };
}

for (const key of uiFiles) {
  const { context, page } = await freshPage();
  let alertMessage = null;
  page.on('dialog', async d => { alertMessage = d.message(); await d.dismiss(); });
  await page.setInputFiles('#importFile', path.join(INPUTS, key + '.json'));
  await page.waitForTimeout(600);
  if (alertMessage) {
    await page.evaluate(msg => {
      const note = document.createElement('div');
      note.style.cssText = 'position:fixed;left:16px;top:16px;z-index:99999;max-width:min(900px,90vw);padding:14px 18px;background:#7a1c1c;color:#fff;font:13px/1.5 system-ui;border:2px solid #ffb4a8;border-radius:8px;white-space:pre-wrap;box-shadow:0 8px 30px #0008';
      note.textContent = 'IMPORT REJECTED (browser alert text):\n' + msg;
      document.body.append(note);
    }, alertMessage);
  }
  await page.screenshot({ path: path.join(OUT, key + '.png'), fullPage: true });
  const model = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
    const p = s?.projects?.find(v => v.id === s.activeId) || s?.projects?.[0];
    return p ? p.data : null;
  });
  report.ui[key] = {
    alertMessage,
    furniture0: model?.furniture?.[0] ? { x: model.furniture[0].x, locked: model.furniture[0].locked, name: model.furniture[0].name } : null,
    projectName: model?.name || null
  };
  await context.close();
}

fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify({ phase: PHASE, matrix: Object.fromEntries(Object.entries(report.matrix).map(([k, v]) => [k, v.rejected])), ui: report.ui }, null, 2));
