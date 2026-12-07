import { test, expect } from '@playwright/test';

function scenarioFor(runId, attempt) {
  const idDigits = String(runId).replace(/\D/g, '') || String(Date.now());
  const attemptNumber = Math.max(1, Number(attempt) || 1);
  // GitHub run IDs are unique. Combining the attempt keeps reruns distinct too.
  const seed = BigInt(idDigits) * 100000n + BigInt(attemptNumber);
  const slot = seed % 40401n;
  const width = Number(40n + (slot % 201n)) / 10;
  const depth = Number(40n + (slot / 201n)) / 10;
  return {
    id: `${idDigits}-attempt-${attemptNumber}`,
    runId: idDigits,
    attempt: attemptNumber,
    name: `Scheduled E2E ${idDigits}-${attemptNumber}`,
    width: Number(width.toFixed(1)),
    depth: Number(depth.toFixed(1)),
    bedrooms: Number(1n + ((seed / 40401n) % 3n)),
    floors: Number(1n + ((seed / (40401n * 3n)) % 2n)),
    sofaWidth: Number((1.2 + Number(slot % 9n) / 10).toFixed(2)),
    sofaHeight: Number((0.8 + Number(slot % 5n) / 10).toFixed(2)),
    budgetCost: 50 + (Math.round(width * 10) % 30),
  };
}

async function activate(locator, projectName) {
  if (projectName === 'mobile-webkit') return locator.tap();
  return locator.click();
}

async function snapshotPlan(page) {
  return page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
    const project = state.projects.find((item) => item.id === state.activeId);
    const bounds = window.EasyHomeCore.getBounds(project.data);
    return {
      name: project.name,
      floorCount: project.data.floorCount,
      wallCount: project.data.walls.length,
      openingCount: project.data.openings.length,
      bounds: { width: bounds.width, height: bounds.height },
    };
  });
}

async function buildHome(page, projectName, scenario, floors = scenario.floors) {
  await activate(page.locator('#buildButton'), projectName);
  await expect(page.locator('#homeDialog')).toBeVisible();
  await page.locator('#homeName').fill(scenario.name);
  await page.locator('#homeWidth').fill(scenario.width.toFixed(1));
  await page.locator('#homeDepth').fill(scenario.depth.toFixed(1));
  await page.locator('#homeBedrooms').selectOption(String(scenario.bedrooms));
  await page.locator('#homeFloors').selectOption(String(floors));
  await expect(page.locator('#homePreview')).toContainText('尺寸檢查通過');
  await activate(page.locator('#buildHome'), projectName);
  await expect(page.locator('#homeDialog')).not.toBeVisible();
  await expect(page.locator('#projectName')).toHaveValue(scenario.name);
}

const journeys = [
  {
    id: 'wizard-geometry-and-persistence',
    run: async ({ page, testInfo, scenario }) => {
      await buildHome(page, testInfo.project.name, scenario, 1);
      const initial = await snapshotPlan(page);
      expect(initial.name).toBe(scenario.name);
      expect(initial.floorCount).toBe(1);
      expect(initial.wallCount).toBeGreaterThan(4);
      expect(initial.openingCount).toBeGreaterThan(0);
      expect(initial.bounds.width).toBeCloseTo(scenario.width, 1);
      expect(initial.bounds.height).toBeCloseTo(scenario.depth, 1);
      await activate(page.locator('#view3d'), testInfo.project.name);
      await expect(page.locator('#view3d')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#modeHint')).toContainText('3D');
      await page.screenshot({ path: testInfo.outputPath(`scheduled-${scenario.id}-3d.png`) });
      await activate(page.locator('#view2d'), testInfo.project.name);
      await expect(page.locator('#view2d')).toHaveAttribute('aria-pressed', 'true');
      await page.reload();
      await expect(page.locator('#projectName')).toHaveValue(scenario.name);
      expect(await snapshotPlan(page)).toEqual(initial);
    },
  },
  {
    id: 'furniture-catalog-edit-and-save',
    run: async ({ page, testInfo, scenario }) => {
      await activate(page.locator('#addFurnitureButton'), testInfo.project.name);
      await expect(page.locator('#furnitureDialog')).toBeVisible();
      await activate(page.locator('#furnitureCatalog button').filter({ hasText: '梳化' }), testInfo.project.name);
      await expect(page.locator('#inspectorContent')).toContainText('梳化');
      await page.locator('#prop-w').fill(scenario.sofaWidth.toFixed(2));
      await page.locator('#prop-w').press('Tab');
      await page.locator('#prop-h').fill(scenario.sofaHeight.toFixed(2));
      await page.locator('#prop-h').press('Tab');
      await activate(page.locator('[data-act="rotate"]'), testInfo.project.name);
      await activate(page.locator('[data-act="lock"]'), testInfo.project.name);
      await expect.poll(async () => page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        const project = state?.projects?.find((entry) => entry.id === state.activeId);
        const item = project?.data?.furniture?.[0];
        return item ? { name: item.name, w: item.w, h: item.h, locked: item.locked } : null;
      }), { timeout: 10000 }).toEqual({ name: '梳化', w: scenario.sofaWidth, h: scenario.sofaHeight, locked: true });
      const furniture = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.furniture[0];
      });
      expect(furniture.name).toBe('梳化');
      expect(furniture.w).toBe(scenario.sofaWidth);
      expect(furniture.h).toBe(scenario.sofaHeight);
      expect(furniture.locked).toBe(true);
      await page.reload();
      const restored = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.furniture[0];
      });
      expect(restored).toEqual(furniture);
    },
  },
  {
    id: 'budget-calculation-and-persistence',
    run: async ({ page, testInfo, scenario }) => {
      const quantity = scenario.bedrooms + 1;
      const expectedTotal = (quantity * scenario.budgetCost * 1.1).toFixed(2);
      await activate(page.locator('#projectsButton'), testInfo.project.name);
      await activate(page.locator('#budgetButton'), testInfo.project.name);
      await activate(page.locator('#budgetAdd'), testInfo.project.name);
      await page.locator('[data-budget-prop="name"]').fill(`Finish ${scenario.runId}`);
      await page.locator('[data-budget-prop="name"]').press('Tab');
      await page.locator('[data-budget-prop="qty"]').fill(String(quantity));
      await page.locator('[data-budget-prop="qty"]').press('Tab');
      await page.locator('[data-budget-prop="cost"]').fill(String(scenario.budgetCost));
      await page.locator('[data-budget-prop="cost"]').press('Tab');
      await page.locator('#budgetContingency').fill('10');
      await page.locator('#budgetContingency').press('Tab');
      await expect(page.locator('#budgetSummary')).toContainText(expectedTotal);
      await page.reload();
      await activate(page.locator('#projectsButton'), testInfo.project.name);
      await activate(page.locator('#budgetButton'), testInfo.project.name);
      await expect(page.locator('[data-budget-prop="name"]')).toHaveValue(`Finish ${scenario.runId}`);
      await expect(page.locator('#budgetSummary')).toContainText(expectedTotal);
    },
  },
  {
    id: 'client-record-and-project-metadata',
    run: async ({ page, testInfo, scenario }) => {
      await activate(page.locator('#projectsButton'), testInfo.project.name);
      await activate(page.locator('#clientButton'), testInfo.project.name);
      await page.locator('#clientName').fill(scenario.name);
      await page.locator('#clientReference').fill(`E2E-${scenario.id}`);
      await page.locator('#clientStatus').selectOption('active');
      await page.locator('#clientNotes').fill(`Unique scheduled record ${scenario.id}`);
      await activate(page.locator('#clientSave'), testInfo.project.name);
      await page.reload();
      const client = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.client;
      });
      expect(client.client).toBe(scenario.name);
      expect(client.reference).toBe(`E2E-${scenario.id}`);
      expect(client.status).toBe('active');
      expect(client.notes).toBe(`Unique scheduled record ${scenario.id}`);
    },
  },
  {
    id: 'two-floor-home-and-floor-specific-furniture',
    run: async ({ page, testInfo, scenario }) => {
      await buildHome(page, testInfo.project.name, scenario, 2);
      const initial = await snapshotPlan(page);
      expect(initial.floorCount).toBe(2);
      await expect(page.locator('.floor-tab')).toHaveCount(2);
      await activate(page.locator('.floor-tab').nth(1), testInfo.project.name);
      const existingFurnitureIds = await page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.furniture.map((item) => item.id);
      });
      await activate(page.locator('#addFurnitureButton'), testInfo.project.name);
      await activate(page.locator('#furnitureCatalog button').filter({ hasText: '書枱' }), testInfo.project.name);
      await expect(page.locator('#inspectorContent')).toContainText('書枱');
      await expect.poll(async () => page.evaluate((previousIds) => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        const project = state?.projects?.find((item) => item.id === state.activeId);
        return project?.data?.furniture?.some((item) => item.name === '書枱' && item.floor === 1 && !previousIds.includes(item.id)) ?? false;
      }, existingFurnitureIds), { timeout: 10000 }).toBe(true);
      const upperFloorFurniture = await page.evaluate((previousIds) => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.furniture.find((item) => item.name === '書枱' && item.floor === 1 && !previousIds.includes(item.id));
      }, existingFurnitureIds);
      expect(upperFloorFurniture.name).toBe('書枱');
      expect(upperFloorFurniture.floor).toBe(1);
      await activate(page.locator('#view3d'), testInfo.project.name);
      await expect(page.locator('#view3d')).toHaveAttribute('aria-pressed', 'true');
      await page.reload();
      expect((await snapshotPlan(page)).floorCount).toBe(2);
      const restored = await page.evaluate((previousIds) => {
        const state = JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
        return state.projects.find((item) => item.id === state.activeId).data.furniture.find((item) => item.name === '書枱' && item.floor === 1 && !previousIds.includes(item.id));
      }, existingFurnitureIds);
      expect(restored).toEqual(upperFloorFurniture);
    },
  },
];

const runId = process.env.E2E_SCENARIO_ID || process.env.GITHUB_RUN_ID || Date.now();
const attempt = process.env.E2E_SCENARIO_ATTEMPT || process.env.GITHUB_RUN_ATTEMPT || 1;
const scenario = scenarioFor(runId, attempt);
const rotationSlot = Math.max(0, Number(process.env.E2E_ROTATION_SLOT || process.env.GITHUB_RUN_NUMBER || 0));
// Five slots are a finite documented cycle; run/attempt still make test data unique.
const journeyIndex = rotationSlot % journeys.length;
const journey = journeys[journeyIndex];
scenario.journey = journey.id;
scenario.rotationSlot = rotationSlot;

test('scheduled unique E2E', async ({ page }, testInfo) => {
  testInfo.annotations.push({ type: 'scenario', description: JSON.stringify(scenario) });
  testInfo.annotations.push({ type: 'journey', description: journey.id });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/');
  await journey.run({ page, testInfo, scenario });
  expect(pageErrors).toEqual([]);
});
