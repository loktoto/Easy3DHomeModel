import {test,expect} from '@playwright/test';

test('authorized local brand settings, logo and branded PDF preview',async({page},info)=>{
 // This flow covers image conversion, PDF generation and persistence after reload.
 test.setTimeout(90000);
 await page.goto('/');
 await page.locator('#startBuild').click();
 await page.locator('#buildHome').click();
 await page.locator('#projectsButton').click();
 await page.locator('#brandButton').click();
 await page.locator('#brandCompany').fill('QA Studio');
 await page.locator('#brandTitle').fill('Client plan');
 await expect(page.locator('#brandSave')).toBeDisabled();

 const logo=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=100;
  canvas.height=40;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#11685a';
  ctx.fillRect(0,0,100,40);
  ctx.fillStyle='white';
  ctx.font='bold 20px sans-serif';
  ctx.fillText('QA',30,28);
  return canvas.toDataURL('image/png').split(',')[1];
 });
 await page.locator('#brandLogo').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:Buffer.from(logo,'base64')});
 await expect(page.locator('#brandLogoPreview')).toBeVisible();
 await page.locator('#brandRights').check();
 await page.screenshot({path:info.outputPath('brand-settings.png')});
 await page.locator('#brandSave').click();
 await expect(page.locator('#brandDialog')).toBeHidden();

 await page.locator('#projectsButton').click();
 await page.locator('#pdfButton').click();
 await page.locator('#pdfScale').selectOption('100');
 await page.locator('#pdfBrand').check();
 const pdfDownload=page.locator('#pdfDownload');
 await expect(pdfDownload).toBeEnabled();
 await page.screenshot({path:info.outputPath('branded-report.png')});
 const [download]=await Promise.all([page.waitForEvent('download'),pdfDownload.click()]);
 await download.saveAs(info.outputPath('branded-plan.pdf'));

 await page.reload();
 const brand=await page.evaluate(()=>{
  const state=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  return state.projects.find(project=>project.id===state.activeId).data.brand;
 });
 expect(brand.company).toBe('QA Studio');
 expect(brand.logo).toMatch(/^data:image\/jpeg/);
});
