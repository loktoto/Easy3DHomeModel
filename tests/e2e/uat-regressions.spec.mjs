import {test,expect} from '@playwright/test';

const KEY='easy-home-3d:projects:v1';
const store=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
const active=async page=>{const s=await store(page);return s.projects.find(p=>p.id===s.activeId);};

test('3D consecutive drags do not creep past wall bounds and UI positions stay strictly importable (#117 #129 #130)',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','Desktop 3D mouse drag');
 await page.goto('/?lang=en');
 await page.locator('#buildButton').click();
 await page.locator('#homeWidth').fill('6');
 await page.locator('#homeDepth').fill('20');
 await page.locator('#homeFloors').selectOption('1');
 await page.locator('#buildHome').click();
 await expect(page.locator('#drawingStats')).toContainText('walls');

 const exported=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  const m=s.projects.find(p=>p.id===s.activeId).data;
  return JSON.parse(EasyHomeCore.fileExport(m));
 });
 const roundTripOk=await page.evaluate(raw=>{
  try{EasyHomeCore.fileImport(JSON.stringify(raw),{rejectCorrections:true});return true;}catch{return false;}
 },exported);
 expect(roundTripOk).toBe(true);

 const bed=(exported.project||exported).furniture.find(f=>f.type==='bed');
 expect(bed).toBeDefined();

 // Capture the camera and pick geometry from completed stage renders.
 await page.evaluate(bedId=>{
  const renderer=window.EasyHomeRenderer;
  const draw=renderer.draw;
  let frame=0;
  renderer.draw=(canvas,ctx,model,opts)=>{
   const hits=draw(canvas,ctx,model,opts);
   if(canvas.id==='stage'&&opts.mode==='3d'&&!opts.drag){
    const item=model.furniture.find(f=>f.id===bedId);
    const faces=hits.filter(hit=>hit.id===bedId).flatMap(hit=>hit.poly);
    if(item&&faces.length){
     const rect=canvas.getBoundingClientRect();
     const point=renderer.projectPoint(canvas,model,opts.orbit,[item.x,item.y,item.h]);
     window.bedFrame={
      frame:++frame,x:rect.left+point.x,y:rect.top+point.y,valid:point.valid,
      position:{x:item.x,y:item.y},
      bounds:{
       left:rect.left+Math.min(...faces.map(p=>p.x)),
       right:rect.left+Math.max(...faces.map(p=>p.x)),
       top:rect.top+Math.min(...faces.map(p=>p.y)),
       bottom:rect.top+Math.max(...faces.map(p=>p.y))
      }
     };
    }
   }
   return hits;
  };
 },bed.id);
 const readFrame=async after=>{
  const handle=await page.waitForFunction(after=>window.bedFrame?.frame>after&&window.bedFrame,after);
  const frame=await handle.jsonValue();
  await handle.dispose();
  expect(frame.valid).toBe(true);
  await info.attach('bed-frame',{body:JSON.stringify(frame),contentType:'application/json'});
  return frame;
 };

 await page.locator('#view3d').click();
 await expect(page.locator('#view3d')).toHaveAttribute('aria-pressed','true');
 let frame=await readFrame(0);
 await page.mouse.click(frame.x,frame.y);
 await expect(page.locator('#inspectorContent')).toContainText('Double bed');
 const initial=frame.position;
 frame=await readFrame(frame.frame);

 for(let step=0;step<4;step++){
  await page.mouse.move(frame.x,frame.y);
  await page.mouse.down();
  await page.mouse.move(frame.x-220,frame.y-80,{steps:6});
  const frameBeforeRelease=await page.evaluate(()=>window.bedFrame.frame);
  await page.mouse.up();
  frame=await readFrame(frameBeforeRelease);
  expect(frame.position.x).toBeGreaterThanOrEqual(0);
  expect(frame.position.x).toBeLessThanOrEqual(7.001);
  expect(frame.position.y).toBeGreaterThanOrEqual(0);
  expect(frame.position.y).toBeLessThanOrEqual(21.001);
 }
 expect(frame.position).not.toEqual(initial);
 expect(frame.position.x).toBeGreaterThanOrEqual(5);
 const savedBed=async()=>(await active(page)).data.furniture.find(f=>f.id===bed.id);
 await expect.poll(async()=>{
  const {x,y}=await savedBed();
  return {x,y};
 }).toEqual(frame.position);

 await page.locator('#view2d').click();
 await page.locator('#prop-x').fill('-5');
 await page.locator('#prop-x').press('Tab');
 await expect.poll(async()=>(await savedBed()).x).toBe(0);
 const reimportAfterEdit=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  const m=s.projects.find(p=>p.id===s.activeId).data;
  try{EasyHomeCore.fileImport(EasyHomeCore.fileExport(m),{rejectCorrections:true});return true;}catch{return false;}
 });
 expect(reimportAfterEdit).toBe(true);
});

test('overlapping 3D furniture selects frontmost surface at clicked pixel (#126)',async({page},info)=>{
 test.skip(info.project.name!=='desktop-chromium','Desktop 3D mouse hit test');
 await page.goto('/?lang=en');
 const setup=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  const p=s.projects.find(x=>x.id===s.activeId);
  p.data=EasyHomeCore.home({width:8,depth:6,bedrooms:1});
  p.data.furniture=[
   {id:'tall-back',type:'wardrobe',name:'Back Wardrobe',x:3.2,y:4.3,w:0.8,d:3.0,h:2.4,rotation:0,locked:false,color:'#91a8c0',floor:0},
   {id:'small-front',type:'custom',name:'Front Cube',x:2.2,y:4.2,w:0.8,d:0.8,h:0.9,rotation:0,locked:false,color:'#72bca6',floor:0}
  ];
  localStorage.setItem('easy-home-3d:projects:v1',JSON.stringify(s));
  return true;
 });
 expect(setup).toBe(true);
 await page.reload();
 await page.locator('#view3d').click();
 await expect(page.locator('#view3d')).toHaveAttribute('aria-pressed','true');
 const clickPt=await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  const m=s.projects.find(x=>x.id===s.activeId).data;
  return EasyHomeRenderer.projectPoint(document.querySelector('#stage'),m,{azimuth:-.75,elevation:.82,distance:1},[2.3,4.5,0.85]);
 });
 const box=await page.locator('#stage').boundingBox();
 await page.mouse.click(box.x+clickPt.x,box.y+clickPt.y);
 await expect(page.locator('#inspectorContent')).toContainText('Front Cube');
});

test('project rename truncates at grapheme boundary without lone surrogates (#127)',async({page})=>{
 await page.goto('/?lang=en');
 await page.evaluate(()=>{
  const el=document.getElementById('projectName');
  el.value='A'.repeat(79)+'🏠B';
  el.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await expect.poll(async()=>(await active(page)).name).toBe('A'.repeat(79));
 const storedName=(await active(page)).name;
 expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(storedName)).toBe(false);
});

test('name inputs enforce the limit by grapheme cluster while typing (#152)',async({page})=>{
 await page.goto('/?lang=en');
 const name=page.locator('#projectName');
 await name.click();
 await name.press('Control+a');
 await name.pressSequentially('A'.repeat(75));
 await page.keyboard.insertText('👩‍💻');
 await expect(name).toHaveValue('A'.repeat(75)+'👩‍💻');
 await name.pressSequentially('B');
 await expect(name).toHaveValue('A'.repeat(75)+'👩‍💻');
 await name.press('Control+a');
 await name.pressSequentially('A'.repeat(78));
 await page.keyboard.insertText('👩‍💻');
 await expect(name).toHaveValue('A'.repeat(78));
 await page.locator('#buildButton').click();
 const homeName=page.locator('#homeName');
 await homeName.click();
 await homeName.press('Control+a');
 await homeName.pressSequentially('A'.repeat(78));
 await page.keyboard.insertText('👩‍💻');
 await expect(homeName).toHaveValue('A'.repeat(78));
});

test('duplicate project creates an independent copy (#153)',async({page})=>{
 await page.goto('/?lang=en');
 const before=await active(page);
 await page.locator('#projectsButton').click();
 await page.locator('[data-action="duplicate-project"]').first().click();
 await expect(page.locator('#projectName')).toHaveValue(before.name+' copy');
 const after=await store(page);
 expect(after.projects).toHaveLength(2);
 const copy=after.projects.find(p=>p.id===after.activeId),original=after.projects.find(p=>p.id===before.id);
 expect(copy.id).not.toBe(original.id);
 expect(copy.data.walls).toEqual(original.data.walls);
 expect(copy.data.furniture).toEqual(original.data.furniture);
 expect(copy.cloudRef).toBeNull();
 // Editing the copy must not leak into the original.
 await page.locator('#addFurnitureButton').click();
 await page.locator('#furnitureCatalog button').first().click();
 await expect.poll(async()=>(await active(page)).data.furniture.length).toBe(original.data.furniture.length+1);
 const final=await store(page);
 expect(final.projects.find(p=>p.id===before.id).data.furniture).toHaveLength(original.data.furniture.length);
 await page.reload();
 await expect(page.locator('#projectName')).toHaveValue(before.name+' copy');
});

test('duplicate project respects the 100-project limit (#153)',async({page})=>{
 await page.goto('/?lang=en');
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('easy-home-3d:projects:v1'));
  const base=s.projects[0];
  s.projects=Array.from({length:100},(_,i)=>({...JSON.parse(JSON.stringify(base)),id:'seed-'+i,name:'Seed '+i}));
  s.activeId='seed-0';
  localStorage.setItem('easy-home-3d:projects:v1',JSON.stringify(s));
 });
 await page.reload();
 await page.locator('#projectsButton').click();
 let alerted=false;page.once('dialog',async d=>{alerted=true;await d.accept();});
 await page.locator('[data-action="duplicate-project"]').first().click();
 await expect.poll(()=>alerted).toBe(true);
 expect((await store(page)).projects).toHaveLength(100);
});

test('duplicate project button is translated in all beta locales (#153)',async({page})=>{
 const expected={es:'Duplicar proyecto',ja:'プロジェクトを複製',de:'Projekt duplizieren',fr:'Dupliquer le projet',ko:'프로젝트 복제',pt:'Duplicar projeto'};
 for(const [lang,label] of Object.entries(expected)){
  await page.goto('/?lang='+lang);
  await page.locator('#projectsButton').click();
  await expect(page.locator('[data-action="duplicate-project"]').first()).toHaveText(label);
  await page.locator('[data-close="projectsDialog"]').click();
 }
});
