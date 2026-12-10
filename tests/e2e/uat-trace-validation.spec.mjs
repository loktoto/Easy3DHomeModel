import {test,expect} from '@playwright/test';
const key='easy-home-3d:projects:v1';
const stored=page=>page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));return s.projects.find(p=>p.id===s.activeId).data.traces||[]},key);
const open=async page=>{await page.locator('#projectsButton').click();await page.locator('#traceButton').click()};
test('UAT-074 calibrated trace rejects invalid fields, preserves image and accepts boundary values',async({page},info)=>{
 await page.goto('/?lang=en');await expect(page.locator('#saveStatus')).toHaveText(/Saved locally/i);await open(page);
 const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,300,200);x.strokeStyle='black';x.strokeRect(20,20,260,160);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#traceFile').setInputFiles({name:'synthetic-plan.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
 await expect(page.locator('#tracePreview')).toHaveJSProperty('width',300);
 const preview=page.locator('#tracePreview'),box=await preview.boundingBox();await preview.click({position:{x:box.width*.2,y:box.height*.3}});await preview.click({position:{x:box.width*.8,y:box.height*.3}});
 await expect(page.locator('#traceApply')).toBeEnabled();
 await page.locator('#traceDistance').fill('0');await page.locator('#traceApply').click();await expect(page.locator('#traceDistance')).toHaveAttribute('aria-invalid','true');await expect(page.locator('#traceStatus')).toContainText(/allowed range/i);expect(await stored(page)).toEqual([]);
 await page.locator('#traceDistance').fill('3');await page.locator('#traceApply').click();await expect(page.locator('#traceDialog')).not.toBeVisible();await expect.poll(async()=>(await stored(page)).length).toBe(1);
 await open(page);const initial=await stored(page);
 for(const [id,value] of [['traceOpacity','101'],['traceOpacity','0'],['traceOpacity',''],['traceX','1001'],['traceY','-1001']]){
  const field=page.locator('#'+id),prior=await field.inputValue();await field.fill(value);await page.locator('#traceApply').click();await expect(field).toHaveAttribute('aria-invalid','true');await expect(page.locator('#traceStatus')).toContainText(/allowed range/i);expect(await stored(page)).toEqual(initial);await page.screenshot({path:info.outputPath(id+'-'+(value||'blank')+'.png'),fullPage:true});await field.fill(prior);
 }
 for(const value of ['5','100']){await page.locator('#traceOpacity').fill(value);await page.locator('#traceApply').click();await expect(page.locator('#traceDialog')).not.toBeVisible();await expect.poll(async()=>(await stored(page))[0].opacity).toBe(Number(value)/100);if(value==='5')await open(page);}
 await page.reload();await expect.poll(async()=>(await stored(page))[0].opacity).toBe(1);
});
test('mid-file damaged JPEG trace upload is rejected, intact JPEG accepted (#151)',async({page})=>{
 await page.goto('/?lang=en');await expect(page.locator('#saveStatus')).toHaveText(/Saved locally/i);await open(page);
 const jpegB64=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=320;c.height=240;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,320,240);x.strokeStyle='black';for(let i=0;i<12;i++){x.beginPath();x.moveTo(i*28,0);x.lineTo(i*28,240);x.stroke();x.beginPath();x.moveTo(0,i*22);x.lineTo(320,i*22);x.stroke();}return c.toDataURL('image/jpeg',.9).split(',')[1]});
 const jpeg=Buffer.from(jpegB64,'base64');
 const corrupt=Buffer.from(jpeg);for(let i=Math.floor(jpeg.length*.3);i<Math.floor(jpeg.length*.55);i+=5)corrupt[i]^=0xff;
 await page.locator('#traceFile').setInputFiles({name:'damaged-plan.jpg',mimeType:'image/jpeg',buffer:corrupt});
 await expect(page.locator('#traceStatus')).toContainText(/invalid|too large/i);
 await expect(page.locator('#traceApply')).toBeDisabled();
 expect(await stored(page)).toEqual([]);
 await page.locator('#traceFile').setInputFiles({name:'intact-plan.jpg',mimeType:'image/jpeg',buffer:jpeg});
 await expect(page.locator('#tracePreview')).toHaveJSProperty('width',320);
});
