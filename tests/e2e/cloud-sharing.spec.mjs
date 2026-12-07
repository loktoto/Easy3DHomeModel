import {test,expect} from '@playwright/test';
const url=process.env.EASY3D_SUPABASE_URL,key=process.env.EASY3D_SUPABASE_KEY;

async function signup(page,email){
 const password='QA-pass-2026-Long';
 await page.addInitScript(({url,key})=>window.Easy3DHomeCloudConfig={url,key},{url,key});
 await page.goto('/');
 await page.locator('#projectsButton').click();
 await page.locator('#cloudButton').click();
 await page.locator('#cloudEmail').fill(email);
 await page.locator('#cloudPassword').fill(password);
 await page.locator('#cloudSignup').click();
 await expect(page.locator('#cloudWorkspace')).toBeVisible({timeout:20000});
}

test('real cloud viewer/editor invite, one-use claim, permission denial and revoke',async({page,browser},info)=>{
 test.skip(!url||!key,'Requires real local Supabase');
 // Mobile WebKit drives two browser sessions through real auth and REST calls.
 if(info.project.name==='mobile-webkit')test.setTimeout(150000);
 const nonce=Date.now()+'-'+Math.random().toString(36).slice(2);
 const {row,invite}=await test.step('Upload as owner and create a viewer invitation',async()=>{
  await signup(page,'owner-'+nonce+'@example.com');
  await page.locator('#cloudPush').click();
  await expect(page.locator('[data-cloud-share]')).toHaveCount(1);
  const row=(await page.evaluate(()=>window.Easy3DHomeCloud.list()))[0];
  await page.locator('[data-cloud-share]').click();
  await page.locator('#shareCreate').click();
  await expect(page.locator('#shareLink')).not.toHaveValue('');
  await page.screenshot({path:info.outputPath('share-invitation.png')});
  return {row,invite:await page.locator('#shareLink').inputValue()};
 });

 const ctx=await browser.newContext();
 try{
  const guest=await ctx.newPage();
  const claim=async link=>{
   await guest.locator('#shareToken').fill(link);
   await guest.locator('#shareClaim').click();
  };
  await test.step('Claim a single-use invitation and verify viewer permissions',async()=>{
   await signup(guest,'guest-'+nonce+'@example.com');
   await claim(invite);
   await expect(guest.locator('#cloudStatus')).toContainText('共享邀請已接受');
   await expect(guest.locator('[data-cloud-delete]')).toHaveCount(0);
   await guest.screenshot({path:info.outputPath('share-viewer.png')});
   const denial=await guest.evaluate(async row=>{
    const cloud=window.Easy3DHomeCloud;
    const project=await cloud.get(row.owner,row.id);
    try{
     await cloud.put(row.owner,row.id,project.name,project.doc,project.revision);
     return false;
    }catch{
     return true;
    }
   },row);
   expect(denial).toBe(true);
   await claim(invite);
   await expect(guest.locator('#cloudStatus')).toContainText('邀請無效或已過期');
  });

  await test.step('Accept editor access and save a new revision',async()=>{
   await page.locator('#shareRole').selectOption('editor');
   await page.locator('#shareCreate').click();
   await expect(page.locator('#shareLink')).not.toHaveValue(invite);
   await claim(await page.locator('#shareLink').inputValue());
   await expect(guest.locator('#cloudStatus')).toContainText('共享邀請已接受');
   const edit=await guest.evaluate(async row=>{
    const cloud=window.Easy3DHomeCloud;
    const project=await cloud.get(row.owner,row.id);
    return (await cloud.put(row.owner,row.id,project.name,project.doc,project.revision)).revision;
   },row);
   expect(edit).toBe(2);
  });

  await test.step('Reopen sharing and revoke the editor membership',async()=>{
   await page.locator('[data-close=shareDialog]').last().click();
   await expect(page.locator('#shareDialog')).toBeHidden();
   await page.locator('#projectsButton').click();
   await page.locator('#cloudButton').click();
   await page.locator('[data-cloud-share]').click();
   const revoke=page.locator('[data-revoke-member]');
   await expect(revoke).toBeVisible();
   await revoke.click();
   await expect(revoke).toHaveCount(0);
   expect(await guest.evaluate(row=>window.Easy3DHomeCloud.get(row.owner,row.id),row)).toBeNull();
   await page.screenshot({path:info.outputPath('share-revoked.png')});
  });
 }finally{
  await ctx.close();
 }
});
