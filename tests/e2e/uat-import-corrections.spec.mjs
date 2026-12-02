import {test,expect} from '@playwright/test';
const key='easy-home-3d:projects:v1';
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
test('UAT-081 rejects malformed supplied geometry without altering existing projects',async({page},info)=>{
 await page.goto('/?lang=en');await expect(page.locator('#saveStatus')).toHaveText(/Saved locally/i);
 const original=await read(page);
 // Import files must use the app's exported shape; a raw in-memory model omits
 // normalised fields such as furniture floor and is not a valid exchange file.
 const valid=await page.evaluate(()=>JSON.parse(EasyHomeCore.fileExport(EasyHomeCore.demo())).project);
 const bad=structuredClone(valid);bad.furniture[0].w=-5;bad.furniture[0].type='unknown';bad.walls[0].a.x='42';bad.floorCount=99;
 await page.locator('#projectsButton').click();
 const alert=page.waitForEvent('dialog');const upload=page.locator('#importFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
 const d=await alert;for(const path of ['furniture[0].w','furniture[0].type','walls[0].a.x','floorCount'])expect(d.message()).toContain(path);
 await d.accept();await upload;expect(await read(page)).toEqual(original);await expect(page.locator('#projectsDialog')).toBeVisible();
 await page.screenshot({path:info.outputPath('invalid-import-preserved.png'),fullPage:true});
 await page.locator('#importFile').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(valid))});
 await expect.poll(async()=>(await read(page)).projects.length).toBe(original.projects.length+1);
 await expect(page.locator('#projectsDialog')).not.toBeVisible();await page.screenshot({path:info.outputPath('valid-import.png'),fullPage:true});
});
