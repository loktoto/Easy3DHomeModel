import {test,expect} from '@playwright/test';
const url=process.env.EASY3D_SUPABASE_URL,key=process.env.EASY3D_SUPABASE_KEY;
test('unconfigured cloud remains disabled and local mode works',async({page},info)=>{await page.goto('/');await page.locator('#projectsButton').click();await page.locator('#cloudButton').click();await expect(page.locator('#cloudStatus')).toContainText('雲端服務未配置');await expect(page.locator('#cloudAuth')).toBeHidden();await page.screenshot({path:info.outputPath('cloud-offline.png')});});
test('real local Supabase signup, sync, revision conflict and isolation',async({page,browser},info)=>{
 test.skip(!url||!key,'Requires real disposable local Supabase stack');
 // Mobile WebKit drives two browser sessions through real auth and REST calls.
 if(info.project.name==='mobile-webkit')test.setTimeout(150000);
 const random=Date.now()+'-'+Math.random().toString(36).slice(2),email='qa-'+random+'@example.com',other='other-'+random+'@example.com',password='QA-pass-2026-Long';
 async function configure(p){await p.addInitScript(({url,key})=>{window.Easy3DHomeCloudConfig={url,key};},{url,key});await p.goto('/');await p.locator('#projectsButton').click();await p.locator('#cloudButton').click();}
 async function auth(p,e,signup=true){await p.locator('#cloudEmail').fill(e);await p.locator('#cloudPassword').fill(password);await p.locator(signup?'#cloudSignup':'#cloudLogin').click();await expect(p.locator('#cloudWorkspace')).toBeVisible({timeout:20000});}
 const remote=await test.step('Sign up and upload the first revision',async()=>{
  await configure(page);
  await auth(page,email);
  await page.locator('#cloudPush').click();
  await expect(page.locator('#cloudStatus')).toContainText('雲端同步成功');
  await expect(page.locator('[data-cloud-pull]')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('cloud-synced.png')});
  return (await page.evaluate(()=>window.Easy3DHomeCloud.list()))[0];
 });

 const ctx=await browser.newContext();
 try{
  const p2=await ctx.newPage();
  await test.step('Verify that the second account cannot see the project',async()=>{
   await configure(p2);
   await auth(p2,other);
   await expect(p2.locator('[data-cloud-pull]')).toHaveCount(0);
   expect(await p2.evaluate(r=>window.Easy3DHomeCloud.get(r.owner,r.id),remote)).toBeNull();
   await p2.screenshot({path:info.outputPath('cloud-isolated.png')});
  });
  await test.step('Download and update the project in a second session',async()=>{
   await p2.locator('#cloudLogout').click();
   await expect(p2.locator('#cloudAuth')).toBeVisible();
   await auth(p2,email,false);
   await p2.locator('[data-cloud-pull]').click();
   await expect(p2.locator('#cloudStatus')).toContainText('雲端同步成功');
   await p2.locator('#cloudPush').click();
   await expect(p2.locator('#cloudStatus')).toContainText('雲端同步成功');
   await expect(p2.locator('#cloudRows')).toContainText('v2');
  });
  await test.step('Reject a stale push from the original session',async()=>{
   await page.locator('#cloudPush').click();
   await expect(page.locator('#cloudStatus')).toContainText('版本衝突');
   await page.screenshot({path:info.outputPath('cloud-conflict.png')});
  });
 }finally{
  await ctx.close();
 }
});
