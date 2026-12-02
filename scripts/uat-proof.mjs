// UAT screenshot proof runner for issues #116-#122.
// Usage: node scripts/uat-proof.mjs before|after
// Set UAT_BASE_URL to prove a pristine checkout (e.g. http://127.0.0.1:4174).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const G = require('../core.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHASE = process.argv[2] === 'after' ? 'after' : 'before';
const OUT = path.join(ROOT, 'evidence', 'uat-2026-12-01', PHASE);
const INPUTS = path.join(OUT, 'inputs');
fs.mkdirSync(INPUTS, { recursive: true });

const CHROME = 'C:/Users/TOTO/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe';
const BASE = process.env.UAT_BASE_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const report = { phase: PHASE, ranAt: new Date().toISOString(), viewport: '1440x900', issues: {} };

async function freshPage() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#stage');
  return { context, page };
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: true });
}

async function setWizard(page, width, depth, bedrooms, floors) {
  await page.click('#buildButton');
  await page.locator('#homeWidth').fill(String(width));
  await page.locator('#homeWidth').dispatchEvent('change');
  await page.locator('#homeDepth').fill(String(depth));
  await page.locator('#homeDepth').dispatchEvent('change');
  await page.selectOption('#homeBedrooms', String(bedrooms));
  await page.selectOption('#homeFloors', String(floors));
  await page.click('#buildHome');
  await page.waitForTimeout(200);
}

async function readModel(page) {
  return page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
    const p = state.projects.find(v => v.id === state.activeId) || state.projects[0];
    return p ? p.data : null;
  });
}

function projectPoints(page, model, items, zFor) {
  return page.evaluate(({ model, items, zFor }) => {
    const R = window.EasyHomeRenderer, G = window.EasyHomeCore;
    const c = document.getElementById('stage');
    const orbit = R.fitOrbit(c, model, { azimuth: -.75, elevation: .82, distance: 1 });
    const rect = c.getBoundingClientRect();
    return items.map(item => {
      const z = zFor === 'end' ? (Number(item.floor) || 0) * (model.floorHeight || 3) + item.h
        : (Number(item.floor) || 0) * (model.floorHeight || 3) + item.h;
      const p = R.projectPoint(c, model, orbit, [item.x, item.y, z]);
      return { id: item.id, name: item.name, x: rect.left + p.x, y: rect.top + p.y, valid: p.valid };
    });
  }, { model, items, zFor });
}

// ---------------- #120 wizard door-swing consistency ----------------
{
  const { context, page } = await freshPage();
  await setWizard(page, 4, 4, 1, 1);
  await page.click('#checkButton');
  await page.waitForTimeout(250);
  const checkText = (await page.locator('#checkList').innerText()).trim();
  const swingText = (await page.locator('#doorSwingList').innerText()).trim();
  await shot(page, 'issue-120-check.png');
  report.issues['120'] = { checkText, swingText, swingCount: swingText ? swingText.split('\n').length : 0 };
  await context.close();
}

// ---------------- #116 trace upload lock ----------------
{
  const { context, page } = await freshPage();
  await setWizard(page, 8, 6, 1, 1);
  const goodPng = path.join(INPUTS, 'trace-valid.png');
  fs.copyFileSync(path.join(ROOT, 'evidence', '01-empty-start.png'), goodPng);
  const badTxt = path.join(INPUTS, 'trace-invalid.txt');
  fs.writeFileSync(badTxt, 'not an image');

  await page.click('#projectsButton');
  await page.click('#traceButton');
  await page.setInputFiles('#traceFile', goodPng);
  await page.waitForTimeout(300);
  const box = await page.locator('#tracePreview').boundingBox();
  await page.mouse.click(box.x + box.width * .25, box.y + box.height * .5);
  await page.mouse.click(box.x + box.width * .75, box.y + box.height * .5);
  await page.click('#traceApply');
  await page.waitForTimeout(250);

  await page.click('#projectsButton');
  await page.click('#traceButton');
  const applyBeforeBad = await page.locator('#traceApply').isDisabled();
  await page.setInputFiles('#traceFile', badTxt);
  await page.waitForTimeout(250);
  const applyAfterBad = await page.locator('#traceApply').isDisabled();
  const status = (await page.locator('#traceStatus').innerText()).trim();
  await shot(page, 'issue-116-trace-lock.png');
  await page.locator('#traceDialog').screenshot({ path: path.join(OUT, 'issue-116-trace-dialog.png') });
  await page.locator('#traceDialog .dialog-actions').scrollIntoViewIfNeeded();
  await page.locator('#traceDialog').screenshot({ path: path.join(OUT, 'issue-116-trace-apply.png') });
  const model = await readModel(page);
  report.issues['116'] = {
    traceCount: (model?.traces || []).length,
    applyDisabledBeforeBadUpload: applyBeforeBad,
    applyDisabledAfterBadUpload: applyAfterBad,
    status
  };
  await context.close();
}

// ---------------- #122 truncated PNG must be rejected ----------------
{
  const { context, page } = await freshPage();
  await setWizard(page, 8, 6, 1, 1);
  const goodPng = path.join(INPUTS, 'trace-valid.png');
  const truncated = path.join(INPUTS, 'issue-122-truncated.png');
  const bytes = fs.readFileSync(goodPng);
  fs.writeFileSync(truncated, bytes.subarray(0, Math.floor(bytes.length * .5)));

  await page.click('#projectsButton');
  await page.click('#traceButton');
  await page.setInputFiles('#traceFile', truncated);
  await page.waitForTimeout(350);
  const status = (await page.locator('#traceStatus').innerText()).trim();
  const applyDisabledAfterUpload = await page.locator('#traceApply').isDisabled();
  const preview = await page.evaluate(() => {
    const c = document.getElementById('tracePreview'), ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let nonWhite = 0, transparent = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 250) transparent++;
      else if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) nonWhite++;
    }
    return { nonWhite, transparent, total: d.length / 4 };
  });
  const box = await page.locator('#tracePreview').boundingBox();
  await page.mouse.click(box.x + box.width * .25, box.y + box.height * .5);
  await page.mouse.click(box.x + box.width * .75, box.y + box.height * .5);
  const applyReady = !(await page.locator('#traceApply').isDisabled());
  let applyStatus = null;
  if (applyReady) {
    await page.click('#traceApply');
    await page.waitForTimeout(600);
    applyStatus = (await page.locator('#traceStatus').innerText()).trim();
    await page.click('#projectsButton');
    await page.click('#traceButton');
    await page.waitForTimeout(150);
  }
  const model = await readModel(page);
  const trace = model?.traces?.[0] || null;
  await page.evaluate(({ status, applyDisabledAfterUpload, applyReady, traceCount }) => {
    const note = document.createElement('div');
    note.style.cssText = 'position:fixed;left:16px;top:16px;z-index:99999;max-width:min(620px,90vw);padding:12px 16px;background:#7a1c1c;color:#fff;font:13px/1.5 system-ui;border:2px solid #ffb4a8;border-radius:8px;white-space:pre-wrap;box-shadow:0 8px 30px #0008';
    note.textContent = 'TRACE UPLOAD PROOF\nstatus after upload: ' + (status || '(empty)') +
      '\nApply disabled after upload: ' + applyDisabledAfterUpload +
      '\nApply enabled after two points: ' + applyReady +
      '\nTrace created: ' + traceCount;
    document.body.append(note);
  }, { status, applyDisabledAfterUpload, applyReady, traceCount: (model?.traces || []).length });
  await page.locator('#traceDialog .dialog-actions').scrollIntoViewIfNeeded();
  await page.locator('#traceDialog').screenshot({ path: path.join(OUT, 'issue-122-trace-dialog.png') });
  await shot(page, 'issue-122-trace-corrupt.png');
  report.issues['122'] = {
    status, applyDisabledAfterUpload, applyReady, applyStatus, preview,
    traceCount: (model?.traces || []).length,
    traceDataLen: trace?.data?.length || 0
  };
  await context.close();
}

// ---------------- #119 and #121 import validation ----------------
for (const [num, mutate, label] of [
  ['119', m => { delete m.furniture[0].x; }, 'missing-x'],
  ['121', m => { m.furniture[0].x = -5; m.furniture[0].y = -5; }, 'negative-coords']
]) {
  const { context, page } = await freshPage();
  let alertMessage = null;
  page.on('dialog', async d => { alertMessage = d.message(); await d.dismiss(); });
  const base = G.home({ width: 10, depth: 8, bedrooms: 2 });
  mutate(base);
  const file = path.join(INPUTS, `issue-${num}-${label}.json`);
  fs.writeFileSync(file, JSON.stringify({ format: G.SCHEMA, project: base }, null, 2));
  await page.setInputFiles('#importFile', file);
  await page.waitForTimeout(600);
  const model = await readModel(page);
  const furniture = model?.furniture?.[0] || null;
  if (alertMessage) {
    await page.evaluate(msg => {
      const note = document.createElement('div');
      note.id = 'uat-alert-proof';
      note.style.cssText = 'position:fixed;left:16px;top:16px;z-index:99999;max-width:min(900px,90vw);padding:14px 18px;background:#7a1c1c;color:#fff;font:13px/1.5 system-ui;border:2px solid #ffb4a8;border-radius:8px;white-space:pre-wrap;box-shadow:0 8px 30px #0008';
      note.textContent = 'IMPORT REJECTED (browser alert text):\n' + msg;
      document.body.append(note);
    }, alertMessage);
  }
  await shot(page, `issue-${num}-import.png`);
  report.issues[num] = {
    alertMessage,
    importedFurniture: furniture ? { x: furniture.x, y: furniture.y, type: furniture.type } : null,
    imported: !!alertMessage === false && !!furniture
  };
  await context.close();
}

// ---------------- #118 and #117 3D interaction ----------------
{
  const { context, page } = await freshPage();
  await setWizard(page, 12, 8, 2, 2);
  await page.click('#view3d');
  await page.waitForTimeout(300);
  const model = await readModel(page);
  const ground = (model?.furniture || []).filter(f => (Number(f.floor) || 0) === 0);
  const points = await projectPoints(page, model, ground, 'end');
  const selections = [];
  for (const p of points.filter(p => p.valid).slice(0, 9)) {
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(80);
    const hint = (await page.locator('#inspectorContent .item-summary strong').first().innerText().catch(() => '')).trim();
    selections.push({ name: p.name, selected: hint });
  }
  await shot(page, 'issue-118-3d-selection.png');

  const shelf = points.find(p => (p.name || '').includes('書架')) || points.find(p => p.valid);
  let drag = null;
  if (shelf) {
    const before = ground.find(f => f.id === shelf.id);
    await page.mouse.click(shelf.x, shelf.y);
    await page.waitForTimeout(100);
    await page.mouse.move(shelf.x, shelf.y);
    await page.mouse.down();
    await page.mouse.move(shelf.x + 140, shelf.y + 50, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const afterModel = await readModel(page);
    const after = (afterModel?.furniture || []).find(f => f.id === shelf.id);
    drag = before && after ? {
      name: before.name,
      from: { x: before.x, y: before.y },
      to: { x: after.x, y: after.y },
      distanceM: Math.round(Math.hypot(after.x - before.x, after.y - before.y) * 100) / 100
    } : null;
    await shot(page, 'issue-117-3d-drag.png');
  }
  report.issues['118'] = { tested: selections.length, selections };
  report.issues['117'] = drag;
  await context.close();
}

fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify(report, null, 2));
