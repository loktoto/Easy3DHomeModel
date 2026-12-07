# Easy3DHome user guide

[Home](../README.md) · [繁體中文](USER_GUIDE.zh-Hant.md)

## Open the planner

Try the [official online planner](https://easy3dhome.pages.dev/). On a computer you can instead [download the ZIP](https://github.com/loktoto/Easy3DHomeModel/releases/latest/download/Easy3DHome-offline.zip), extract it and open `index.html`. Do not open the HTML directly inside the ZIP or move it away from the accompanying files. The online editor requires no account. The GitHub repository is public; once extracted, the editor needs neither an account nor a terminal.

## Your first design

1. Start with a blank project, a demo plan, a design template or the **Home wizard**. Back up an existing design before replacing it.
2. Select **Draw room**, then click or tap two opposite corners. For irregular rooms, use **Draw walls**.
3. Select a wall to edit its length, thickness, height and endpoints. Choose metres, centimetres, millimetres or feet/inches under **Projects**; the underlying geometry remains in metres.
4. Choose **Door** or **Window**, then select a wall. Adjust the opening's width and position in properties.
5. Choose **Furniture**, select an item and drag it into place. Select it again to change width, depth, height, angle or position; lock it to prevent accidental moves.
6. Use **Measure** to check a distance and **Check** for basic geometry warnings. Select **3D model** to inspect the result.
7. Use **Export JSON** to save a backup. In **Projects**, create or switch projects and import a saved JSON file.

## Try it: make a small living room

Use a blank project and metres. This is a fictional example; it does not need a real floor plan or an account.

1. Draw a rectangle with **Draw room**. Select a horizontal and vertical wall in turn and set the lengths to **4.00 m** and **3.00 m**. Use **Measure** to check the drawing; wall thickness can affect the interior measurement.
2. Add a door on one wall and a sofa along a different wall. Select the sofa to set its width to **1.80 m**, then switch to **3D model**. Check that the opening and sofa are on the expected sides.
3. Use **Export JSON**. Open a separate blank project and import that file from **Projects**; save a backup first and do not overwrite a real project. Refresh, then verify the room, door and sofa still appear in both 2D and 3D.

A screenshot is useful for comparison, but JSON is the editable backup. [Check the online build revision](https://easy3dhome.pages.dev/version.json) when reporting a difference.

## Multiple floors and controls

The floor tabs select the active 2D floor; plus/minus add or remove the top floor. The 3D view stacks the floors. The wizard generates one or two floors, and additional floors can be added up to five. Back up before removing a floor.

On a phone, scroll the editing toolbar to reach more tools, use the properties button to open the inspector, and pinch to zoom. On a computer, use the mouse wheel to zoom, drag an empty area to pan and use the fit control to show the full layout. Ctrl/Command+Z undoes changes; Escape cancels wall drawing. Arrow keys nudge selected furniture.

Under **Projects**, choose a language, theme and measurement unit. English, Traditional Chinese and Simplified Chinese are established options; Spanish, Japanese, German, French, Korean and Portuguese are labeled beta.

## More tools

Open **Projects** to find the advanced tools. The following are included in the public local-first release.

| Task | How to start |
| --- | --- |
| Start from an existing floor plan | Open image tracing, select a local picture, mark two points at a known distance, set scale and opacity. |
| Measure with a Bluetooth laser meter | Open **BT Meter** to connect Leica DISTO, Bosch GLM/PLR or BLE UART meters (Chrome/Edge/Android/Bluefy), or use Bluetooth HID keyboard / paste on iPhone. Chain walls step-by-step or update selected items. |
| Import an iPhone LiDAR / 3D scan | Open **LiDAR Scan** and preview a supported scanner export. [See the import steps](#measure-and-import-a-real-room). |

## Measure and import a real room

1. **Laser meter.** Use Chrome or Edge on a device with Web Bluetooth. Enable Bluetooth on the meter, select **Bluetooth Meter → Connect Bluetooth Meter**, then take a single distance reading. The editor recognizes Leica DISTO distance notifications, supported Bosch GLM/PLR distance frames, and serial Bluetooth LE (Nordic UART or FFE1). Model and firmware compatibility varies. If your meter supports keyboard (HID) mode, pair it in your device settings and focus the reading field. That field also accepts pasted or typed distances such as `3.45 m`, `345 cm` or `11' 4"`.
2. **iPhone or iPad LiDAR.** Capture the room in an app that supports your LiDAR device. In that app, export and save a RoomPlan `CapturedRoom` JSON file if available. Otherwise choose a metric mesh such as OBJ, PLY or GLB. In Easy3DHome, select **LiDAR Scan** and open the file from Files. RoomPlan JSON can carry walls, doors, windows and furniture. Mesh imports estimate walls from geometry and may require editing. Binary USDC inside a USDZ needs to be exported again in a supported format.
3. **Preview and save.** Check the dimensions, then create a new project or append the walls to the active floor. Use **Replace current floor** when you intend to replace its current geometry. The scan is processed locally.

Direct RoomPlan capture runs in a native iPhone or iPad app. The web editor supports corner-by-corner WebXR capture on browsers with immersive AR, hit testing and a DOM overlay. [Apple RoomPlan](https://developer.apple.com/augmented-reality/roomplan/) · [Web Bluetooth compatibility](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API) · [Polycam export formats](https://learn.poly.cam/hc/en-us/articles/36655587097620-How-to-Use-Space-Mode-with-LiDAR-enabled-devices).

### Additional planning tools

| Task | How to start |
| --- | --- |
| Estimate costs | Open the shopping list or renovation budget; enter prices, quantities and contingency, then export CSV. |
| Export a picture or print | Choose PNG export or the scaled PDF tool, select size/scale, preview and check the printed calibration. |
| Inspect geometry | Open Check for clearance/collision warnings; use plan annotations for area estimates, compass, scale and openings. |
| Save alternatives | Use local version history to save a snapshot before a major edit, compare or restore. |
| Organize client work | Enter client/project details; optional branding adds your logo to reports. |
| Sync or share online | Configure a dedicated self-hosted backend using [Cloud setup](CLOUD_SETUP.md). The public build leaves cloud disabled. |

Never rely on area estimates, collision checks or PDF scale as a certified survey. Verify actual site dimensions.

## Troubleshooting and FAQ

**Do I need GitHub?** Not for the online editor. The public ZIP is available without signing in; sign in to report issues or contribute.

**The web demo does not load.** Try the extracted ZIP on a computer. Online deployment status is tracked in [#30](https://github.com/loktoto/Easy3DHomeModel/issues/30).

**The downloaded page is blank.** Extract the entire ZIP, open the root `index.html` in a modern browser, and check that JavaScript is enabled. The file preview on GitHub is not the editor. If your browser restricts local files, use the online deployment once verified.

**Where are my plans?** In this browser's local storage. Different devices, browser profiles and site addresses have separate storage. Local-file storage behavior can vary by browser. Private browsing or clearing site data may delete saved plans.

**How do I transfer a plan?** Export JSON on the old device and import it in Projects on the new device. Avoid sharing private plans publicly.

**A tool is missing on mobile.** Scroll the toolbar horizontally, use the properties button, or rotate the device. If the problem persists, report your browser and screen size.

**Can I use the plan for construction?** It is a planning preview only. Geometry checks are not guarantees of clearance, structural integrity, code compliance or safety. Always verify real dimensions and consult qualified professionals.

**Is it free?** The current MIT-licensed local editor is free to use, without an account. No cloud sync is required. Optional self-hosted cloud is included in the source but not enabled in the public build by default.

## Feedback

[Report a problem or request a feature](https://github.com/loktoto/Easy3DHomeModel/issues/new/choose). Sign in to GitHub, describe what happened and how to reproduce it, and include only synthetic examples or redacted screenshots. Never post private home plans or personal details.

[Back to home](../README.md)

## Moving from the legacy site

Open the [legacy site](https://easy-home-3d-open-source.bballinbrowser-loktoto.workers.dev/), select each project and export JSON. On [the new site](https://easy3dhome.pages.dev/), open Projects and import each backup. Local storage is origin-specific; opening the new URL will not automatically transfer your projects. Keep the original backups.
