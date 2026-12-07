import { test, expect } from "@playwright/test";

const storage = "easy-home-3d:projects:v1";

const activeData = (page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const state = JSON.parse(raw);
    return state?.projects?.find((p) => p.id === state.activeId)?.data || null;
  }, storage);

test("Bluetooth laser meter: Web BLE GATT notifications, HID input, room chaining, furniture sizing & standalone parity", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.addInitScript(() => {
    const listeners = [];
    const notifyChar = {
      uuid: "3ab10101-f831-4395-b29d-570977d5bf94",
      properties: { notify: true, indicate: false, write: false },
      value: null,
      addEventListener(type, fn) {
        if (type === "characteristicvaluechanged") listeners.push(fn);
      },
      removeEventListener(type, fn) {
        const idx = listeners.indexOf(fn);
        if (idx >= 0) listeners.splice(idx, 1);
      },
      async startNotifications() {},
      async stopNotifications() {},
    };
    const cmdWrites = [];
    const cmdChar = {
      uuid: "3ab10109-f831-4395-b29d-570977d5bf94",
      properties: { write: true },
      async writeValue(data) {
        cmdWrites.push(Array.from(new Uint8Array(data.buffer || data)));
      },
    };
    window.__bleEmitMeters = (meters) => {
      const buf = new ArrayBuffer(4);
      new DataView(buf).setFloat32(0, meters, true);
      notifyChar.value = new DataView(buf);
      for (const fn of [...listeners]) fn({ target: notifyChar });
    };
    window.__bleCmdWrites = cmdWrites;
    Object.defineProperty(navigator, "bluetooth", {
      configurable: true,
      value: {
        async requestDevice() {
          return {
            name: "Leica DISTO Mock",
            addEventListener() {},
            gatt: {
              connected: true,
              disconnect() {
                this.connected = false;
              },
              async connect() {
                return {
                  async getPrimaryServices() {
                    return [
                      {
                        async getCharacteristics() {
                          return [notifyChar, cmdChar];
                        },
                      },
                    ];
                  },
                };
              },
            },
          };
        },
      },
    });
  });

  await page.goto("/?lang=en");
  await page.locator("#bluetoothButton").click();
  await expect(page.locator("#bluetoothDialog")).toBeVisible();
  await page.locator("#btConnect").click();
  await expect(page.locator("#btStatus")).toContainText("Leica DISTO Mock");
  await expect(page.locator("#btTrigger")).toBeVisible();

  await page.locator("#btTrigger").click();
  expect(await page.evaluate(() => window.__bleCmdWrites)).toEqual([[0x67]]);

  await page.locator("#btApplyTarget").selectOption("chain-wall");
  await page.locator("#btAutoApply").check();
  await expect(page.locator("#btAutoApply")).toBeChecked();

  for (const len of [4.2, 3.15, 4.2]) {
    await page.evaluate((m) => window.__bleEmitMeters(m), len);
  }
  await expect.poll(async () => (await activeData(page))?.walls?.length ?? 0).toBe(3);
  await page.locator("#btChainClose").click();
  await expect.poll(async () => (await activeData(page))?.walls?.length ?? 0).toBe(4);
  await page.screenshot({ path: info.outputPath("bluetooth-chained-room.png") });

  await page.locator("#btApplyTarget").selectOption("furniture-w");
  await page.locator('[data-close="bluetoothDialog"]').last().click();
  await page.locator("#addFurnitureButton").click();
  await page.locator("#furnitureCatalog button").first().click();
  await expect(page.locator("#inspectorContent")).toContainText("Sofa");
  if (info.project.name === "mobile-webkit") await page.locator("#closeInspector").click();

  await page.locator("#bluetoothButton").click();
  await page.locator("#btQuickInput").fill("245 cm");
  await page.locator("#btQuickInput").press("Enter");
  await expect(page.locator("#btLatestValue")).toContainText("2.45 m");
  await expect.poll(async () => (await activeData(page))?.furniture?.[0]?.w ?? 0).toBeCloseTo(2.45, 2);

  await page.locator('[data-close="bluetoothDialog"]').last().click();
  await page.reload();
  const after = await activeData(page);
  expect(after.walls).toHaveLength(4);
  expect(after.furniture[0].w).toBeCloseTo(2.45, 2);

  // Verify standalone HTML offline parity
  const baseOrigin = new URL(page.url()).origin;
  const external = [];
  page.on("request", (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(`${baseOrigin}/`)) external.push(req.url());
  });
  await page.goto("/easy-home-3d-standalone.html?lang=en");
  await page.locator("#bluetoothButton").click();
  await page.locator("#btApplyTarget").selectOption("measure-line");
  await page.locator("#btAutoApply").check();
  await page.locator("#btQuickInput").fill("3.6 m");
  await page.locator("#btAddReading").click();
  await expect.poll(async () => (await activeData(page))?.measurements?.length ?? 0).toBe(1);
  await page.locator('[data-close="bluetoothDialog"]').last().click();
  await page.locator("#lidarButton").click();
  const scanWorker = page.waitForEvent("worker");
  await page.locator("#lidarFile").setInputFiles({
    name: "room.obj",
    mimeType: "text/plain",
    buffer: Buffer.from(await page.evaluate(() => window.EasyHomeCore.sampleLidarObj())),
  });
  expect((await scanWorker).url()).toMatch(/^blob:/);
  await expect(page.locator("#lidarImportNew")).toBeEnabled();
  await page.locator("#lidarFile").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{ bad"),
  });
  await expect(page.locator("#lidarStatus")).toContainText("failed");
  await expect(page.locator("#lidarImportNew")).toBeDisabled();
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test("downloaded standalone imports a scan from a file URL without making network requests", async ({ page }) => {
  const remote = [];
  page.on("request", request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
  const standalone = new URL("../../easy-home-3d-standalone.html?lang=en", import.meta.url);
  await page.goto(standalone.href);
  await page.locator("#lidarButton").click();
  const obj = await page.evaluate(() => window.EasyHomeCore.sampleLidarObj());
  await page.locator("#lidarFile").setInputFiles({ name: "offline.obj", mimeType: "text/plain", buffer: Buffer.from(obj) });
  await expect(page.locator("#lidarImportNew")).toBeEnabled();
  await page.locator("#lidarImportNew").click();
  await expect(page.locator("#lidarDialog")).toBeHidden();
  await expect.poll(async () => (await activeData(page))?.walls.length).toBe(5);
  expect(remote).toEqual([]);
});

test("LiDAR scan import: sample OBJ extraction, RoomPlan JSON, binary USDZ notice, and WebXR AR capture", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.addInitScript(() => {
    window.XRWebGLLayer = function XRWebGLLayer() {};
    window.__xrHit = [0, 0, 0];
    Object.defineProperty(navigator, "xr", {
      configurable: true,
      value: {
        async isSessionSupported(mode) {
          return mode === "immersive-ar";
        },
        async requestSession() {
          const listeners = {};
          return {
            addEventListener(type, fn) {
              listeners[type] = fn;
            },
            async updateRenderState() {},
            async requestReferenceSpace() {
              return {};
            },
            async requestHitTestSource() {
              return { cancel() {} };
            },
            async end() {
              if (listeners.end) listeners.end();
            },
            requestAnimationFrame(cb) {
              setTimeout(() => {
                const pt = window.__xrHit || [0, 0, 0];
                cb(0, {
                  getHitTestResults() {
                    return [
                      {
                        getPose() {
                          return { transform: { position: { x: pt[0], y: pt[1], z: pt[2] } } };
                        },
                      },
                    ];
                  },
                });
              }, 10);
            },
          };
        },
      },
    });
  });

  await page.goto("/?lang=en");
  await page.locator("#lidarButton").click();
  await expect(page.locator("#lidarDialog")).toBeVisible();
  await page.locator("#lidarSample").click();
  await expect(page.locator("#lidarStats")).toBeVisible();
  await expect(page.locator("#lidarCounts")).toContainText("5");
  await expect(page.locator("#lidarImportNew")).toBeEnabled();
  await page.screenshot({ path: info.outputPath("lidar-sample-preview.png") });

  await page.locator("#lidarImportNew").click();
  await expect(page.locator("#lidarDialog")).not.toBeVisible();
  await expect.poll(async () => (await activeData(page))?.walls?.length ?? 0).toBe(5);
  await expect.poll(async () => (await activeData(page))?.openings?.length ?? 0).toBe(1);

  await page.locator("#view3d").click();
  await expect(page.locator("#view3d")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("lidar-imported-3d.png") });
  await page.locator("#view2d").click();

  // RoomPlan JSON import replacing active floor
  const roomPlan = {
    walls: [
      { dimensions: [5, 2.7, 0.13], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, 1.35, 0, 1] },
      { dimensions: [4, 2.7, 0.13], transform: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 5, 1.35, 2, 1] },
      { dimensions: [5, 2.7, 0.13], transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 2.5, 1.35, 4, 1] },
      { dimensions: [4, 2.7, 0.13], transform: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1.35, 2, 1] },
    ],
    doors: [{ dimensions: [0.9, 2.1, 0.13], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.2, 1.05, 0, 1] }],
    objects: [{ category: "sofa", dimensions: [2.1, 0.85, 0.9], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, 0.42, 2.5, 1] }],
  };
  await page.locator("#lidarButton").click();
  await page.locator("#lidarFile").setInputFiles({
    name: "CapturedRoom.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(roomPlan), "utf8"),
  });
  await expect(page.locator("#lidarStatus")).toContainText("RoomPlan");
  await page.locator("#lidarImportReplace").click();
  await expect.poll(async () => (await activeData(page))?.walls?.length ?? 0).toBe(4);
  expect((await activeData(page)).furniture).toHaveLength(1);

  // WebXR AR corner capture
  await page.locator("#lidarButton").click();
  await expect(page.locator("#lidarStartXr")).toBeEnabled();
  await page.locator("#lidarStartXr").click();
  await expect(page.locator("#xrOverlay")).toBeVisible();
  for (const pt of [
    [0, 0, 0],
    [4, 0, 0],
    [4, 0, 3],
    [0, 0, 3],
  ]) {
    await page.evaluate((p) => {
      window.__xrHit = p;
    }, pt);
    await page.waitForTimeout(30);
    await page.locator("#xrAddPoint").click();
  }
  await expect(page.locator("#xrMetrics")).toContainText("4");
  await page.locator("#xrCloseRoom").click();
  await expect(page.locator("#xrOverlay")).toBeHidden();
  await expect.poll(async () => (await activeData(page))?.walls?.length ?? 0).toBe(8);
  expect(errors).toEqual([]);
});

test("Bluetooth and LiDAR dialogs stay responsive with zero overflow on 320px and light theme", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?lang=en");
  await page.locator("#projectsButton").click();
  await page.locator("#themeSelect").selectOption("light");
  await page.locator('[data-close="projectsDialog"]').click();

  await page.locator("#bluetoothButton").click();
  await expect(page.locator("#bluetoothDialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
  await page.screenshot({ path: info.outputPath("bluetooth-320-light.png") });
  await page.locator('[data-close="bluetoothDialog"]').last().click();

  await page.locator("#lidarButton").click();
  await expect(page.locator("#lidarDialog")).toBeVisible();
  await page.locator("#lidarSample").click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
  await page.screenshot({ path: info.outputPath("lidar-320-light.png") });
  await page.locator('[data-close="lidarDialog"]').last().click();
});
