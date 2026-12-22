import {test,expect} from '@playwright/test';

const store=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('easy-home-3d:projects:v1')));
const active=async page=>{const s=await store(page);return s.projects.find(p=>p.id===s.activeId).data;};

test('one drag draws one undoable room and a cancelled gesture draws nothing',async({page})=>{
 await page.goto('/?lang=en');
 await page.click('#startRoom');
 const b=await page.locator('#stage').boundingBox(),x=b.x+b.width*.3,y=b.y+b.height*.35;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+120,y+100,{steps:5});await page.mouse.up();
 await expect.poll(async()=>(await active(page)).walls.length).toBe(4);
 await page.click('#undoButton');
 await expect.poll(async()=>(await active(page)).walls.length).toBe(0);
 await page.click('[data-tool=room]');
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+120,y+100);
 await page.keyboard.press('Escape');await page.mouse.up();
 await expect(page.locator('#drawingStats')).toContainText(/^0/);
});

test('template makes an independent project and low walls only change the view',async({page})=>{
 await page.goto('/?lang=en');
 await expect.poll(()=>page.locator('.studio-model').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
 if(await page.locator('#propertiesButton').isVisible())await page.click('#propertiesButton');
 await page.locator('.studio-presets button').first().click();
 await expect.poll(async()=>(await store(page)).projects.length).toBe(2);
 const s=await store(page);expect(s.projects[0].data.walls).toHaveLength(0);
 await page.click('#view3d');
 const pixels=()=>page.locator('#stage').evaluate(c=>new Promise(resolve=>requestAnimationFrame(()=>resolve(c.toDataURL()))));
 const original=await pixels();
 await page.click('#cutaway');await expect(page.locator('#cutaway')).toHaveAttribute('aria-pressed','false');
 expect(await pixels()).not.toBe(original);
 await page.click('#cutaway');expect(await pixels()).toBe(original);
 expect(await store(page)).toEqual(s);
});

test('keyboard search can activate drawing tools and reports the active option',async({page})=>{
 await page.goto('/?lang=en');
 await page.keyboard.press('Control+k');
 const input=page.locator('#paletteInput');
 await input.fill('wall');
 await expect(input).toHaveAttribute('aria-activedescendant','command-wall');
 await input.press('Enter');
 await expect(page.locator('[data-tool=wall]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#commandPalette')).not.toBeVisible();
});

test('command palette shows a localized empty state when nothing matches',async({page})=>{
 await page.goto('/?lang=en');
 await page.keyboard.press('Control+k');
 const input=page.locator('#paletteInput');
 await input.fill('zzzz-no-match');
 await expect(page.locator('.palette-empty')).toHaveText('No matching commands');
 await input.press('Enter');
 await expect(page.locator('#commandPalette')).toBeVisible();
 await input.fill('');
 await expect(page.locator('.palette-item').first()).toBeVisible();
 await page.goto('/?lang=zh-Hant');
 await page.keyboard.press('Control+k');
 await page.locator('#paletteInput').fill('zzzz-no-match');
 await expect(page.locator('.palette-empty')).toHaveText('沒有符合的指令');
});

test('pinching with the door tool cannot place an opening',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Requires Chromium touch input dispatch');
 await page.goto('/?lang=en');
 await page.click('#startRoom');
 const b=await page.locator('#stage').boundingBox(),x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
 await page.mouse.click(x-110,y);await page.mouse.click(x+110,y+120);
 await expect.poll(async()=>(await active(page)).walls.length).toBe(4);
 await page.click('[data-tool=door]');
 const session=await page.context().newCDPSession(page);
 const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
 await send('touchStart',[{id:1,x,y}]);
 await send('touchStart',[{id:1,x,y},{id:2,x:x+50,y:y+50}]);
 await send('touchMove',[{id:1,x:x-25,y},{id:2,x:x+100,y:y+50}]);
 await send('touchEnd',[]);
 await expect(page.locator('#drawingStats')).toContainText(/0 openings/);
 expect((await active(page)).openings).toHaveLength(0);
});

test('phone and landscape keep the first action reachable',async({page})=>{
 await page.goto('/?lang=en');
 for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768]]){
  await page.setViewportSize({width,height});
  await expect(page.locator('#startRoom')).toBeInViewport();
  await page.locator('#startRoom').click({trial:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
});

test('studio shortcuts, architectural swatches, selection bar and 3D orbit controls work cleanly',async({page})=>{
 await page.goto('/?lang=en');
 await page.locator('#addFurnitureButton').click();
 await page.locator('#furnitureCatalog button').filter({hasText:'Sofa'}).click();
 await expect(page.locator('#inspectorContent .color-swatches .swatch')).toHaveCount(8);
 // The inspector updates before debounced local persistence.
 await expect.poll(async()=>(await active(page)).furniture.length).toBe(1);
 const claySwatch=page.locator('#inspectorContent .color-swatches .swatch[data-swatch="#c97b63"]');
 await claySwatch.click();
 await expect(claySwatch).toHaveAttribute('aria-pressed','true');
 await expect.poll(async()=>(await active(page)).furniture[0]?.color).toBe('#c97b63');
 if(await page.locator('#closeInspector').isVisible())await page.locator('#closeInspector').click();
 const rotateBar=page.locator('#selectionBar [data-bar-act="rotate"]');
 await expect(rotateBar).toBeVisible();
 await expect(rotateBar).not.toContainText('⟳');
 await page.locator('#stage').focus();
 await page.keyboard.press('r');
 await expect.poll(async()=>Math.abs((await active(page)).furniture[0].rotation)).toBeGreaterThan(1);
 await page.keyboard.press('3');
 await expect(page.locator('#view3d')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#view3dBar')).toBeVisible();
 const pixels=()=>page.locator('#stage').evaluate(c=>new Promise(resolve=>requestAnimationFrame(()=>resolve(c.toDataURL()))));
 const before=await pixels();
 await page.locator('#orbitLeft').click();
 expect(await pixels()).not.toBe(before);
 await page.locator('#orbitReset').click();
 expect(await pixels()).toBe(before);
 await page.keyboard.press('2');
 await expect(page.locator('#view2d')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#view3dBar')).toBeHidden();
});
