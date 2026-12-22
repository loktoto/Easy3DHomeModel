/* Easy3DHome — browser editor. No tracking, account or server required. MIT © 2026 loktoto */
(function(){
"use strict";
const G=window.EasyHomeCore,R=window.EasyHomeRenderer,t=window.EasyHomeI18n.t;
const $=id=>document.getElementById(id);
const coreWorkerURL=document.currentScript?.src?new URL("./core.js",document.currentScript.src):null;
const canvas=$("stage"),ctx=canvas.getContext("2d"),STORAGE="easy-home-3d:projects:v1";
const $num=n=>G.round(n,2).toFixed(2), esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let unit="m";const unitKey="easy-home-3d:units:v1";try{const u=localStorage.getItem(unitKey);if(G.units.includes(u))unit=u;}catch(e){}
const fmt=n=>G.formatLength(Number(n),unit),area=n=>G.formatArea(Number(n),unit),unitLabel=()=>unit==="ft-in"?"ft / in":unit;
let state,history=[],future=[],saveTimer=null,toastTimer=null,drawRequested=false;
const touches=new Map();let pinch=null,spacePan=false,colorBefore=null;
const SWATCHES=["#6da9bf","#ad91d7","#d4a66d","#72bca6","#c97b63","#91a8c0","#5c6f7e","#d8cfc0"];
const ui={
 mode:"2d",tool:"select",lowWalls:true,floor:0,snap:true,dimensions:true,
 view:{scale:80,panX:0,panY:0},orbit:{azimuth:-.75,elevation:.82,distance:1},
 selected:null,hover:null,pending:null,cursor:null,snapEnd:null,snapGuide:null,drag:null,hits:[],wallStart:null,wallCount:0
};
function visibleModel(){
 const m=model(),on=v=>G.clamp(Math.round(Number(v.floor)||0),0,Math.max(0,(m.floorCount||1)-1))===ui.floor;
 return {walls:m.walls.filter(on),openings:m.openings.filter(on),furniture:m.furniture.filter(on),measurements:m.measurements.filter(on)};
}
function newProject(data){return {id:G.uid(),name:data.name,data,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};}
function cleanCloudRef(ref){return ref&&typeof ref.owner==="string"&&typeof ref.id==="string"&&Number.isInteger(ref.revision)&&ref.revision>0?{owner:ref.owner.slice(0,80),id:ref.id.slice(0,100),revision:ref.revision}:null;}
function cleanVersions(raw){const rows=[];let size=0;for(const v of Array.isArray(raw)?raw.slice(0,12):[]){try{const data=G.sanitize(v.data),len=JSON.stringify(data).length;if(size+len>1000000)continue;size+=len;rows.push({id:String(v.id||G.uid()).slice(0,100),label:String(v.label||"").slice(0,80),at:String(v.at||"").slice(0,40),data});}catch(e){}}return rows;}
const MAX_LOCAL_PROJECTS=100;
let storageReadOnly=false,recoveryRaw=null,lastStoredRaw=null,lastSavedState=null,storageConflict=false;
// Web Locks keeps a single writer per origin in supported browsers. The raw-value
// guard also rejects already-stale documents where Web Locks is unavailable.
let writerHeld=false,writerPending=!!navigator.locks;
function readStore(){
 let saved=null;
 try{
  saved=localStorage.getItem(STORAGE);lastStoredRaw=saved;
  const raw=saved===null?null:JSON.parse(saved);
  if(raw&&Array.isArray(raw.projects)&&raw.projects.length){
   const projects=[];
   for(const p of raw.projects){try{
    const m=G.sanitize(p.data);
    projects.push({id:String(p.id||G.uid()),name:G.clipText(String(p.name||m.name),80),data:m,createdAt:p.createdAt||"",updatedAt:p.updatedAt||"",versions:cleanVersions(p.versions),cloudRef:cleanCloudRef(p.cloudRef)});
   }catch(e){}}
   if(projects.length){
    if(projects.length!==raw.projects.length||new Set(projects.map(p=>p.id)).size!==projects.length){storageReadOnly=true;recoveryRaw=saved;}
    return {projects,activeId:projects.some(p=>p.id===raw.activeId)?raw.activeId:projects[0].id};
   }
  }
  if(saved!==null){storageReadOnly=true;recoveryRaw=saved;}
 }catch(e){storageReadOnly=true;recoveryRaw=saved;console.warn("Local storage unavailable or invalid",e);}
 const p=newProject(G.empty());return {projects:[p],activeId:p.id};
}
state=readStore();lastSavedState=JSON.stringify(state);
const active=()=>state.projects.find(p=>p.id===state.activeId)||state.projects[0];
const model=()=>active().data;
function markStorageConflict(){
 const first=!storageConflict;storageConflict=true;
 $("saveStatus").textContent=t("Another editor is open or changed local storage. Export your work, then close other editors and reload.");
 $("saveStatus").classList.add("error");
 if(first&&$("projectsDialog").open)renderProjects();
}
function saveNow(){
 clearTimeout(saveTimer);saveTimer=null;
 if(storageConflict){markStorageConflict();return false;}
 if(writerPending)return false;
 try{
  if(storageReadOnly)throw Error("Original local storage preserved for recovery");
  if(navigator.locks&&!writerHeld||localStorage.getItem(STORAGE)!==lastStoredRaw){markStorageConflict();return false;}
  const next=JSON.stringify(state);
  if(next!==lastStoredRaw){localStorage.setItem(STORAGE,next);lastStoredRaw=next;}
  lastSavedState=next;
  $("saveStatus").textContent=t("✓ 本機已儲存");$("saveStatus").classList.remove("error");return true;
 }catch(e){$("saveStatus").textContent=t("⚠ 未能儲存，請匯出備份");$("saveStatus").classList.add("error");return false;}
}
function startLocalWriter(){
 if(!navigator.locks){saveNow();return;}
 // Do not release a live document's writer lock on visibility changes.
 // Closing/navigating the document releases its lock; a blocked editor
 // must explicitly reload rather than silently persisting a stale snapshot.
 navigator.locks.request(STORAGE+":writer",{mode:"exclusive",ifAvailable:true},lock=>{
  writerPending=false;
  if(!lock){markStorageConflict();return;}
  writerHeld=true;saveNow();
  return new Promise(()=>{});
 }).catch(()=>{writerPending=false;markStorageConflict();});
}
function checkExternalStorage(e){
 if(e.storageArea!==localStorage||(e.key!==STORAGE&&e.key!==null))return;
 try{if(localStorage.getItem(STORAGE)!==lastStoredRaw)markStorageConflict();}catch(err){markStorageConflict();}
}
function scheduleSave(){
 active().updatedAt=new Date().toISOString();
 if(storageConflict){markStorageConflict();return;}
 $("saveStatus").textContent=t("儲存中…");$("saveStatus").classList.remove("error");clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,250);
}
function snapshot(){return JSON.stringify(model());}
function record(before){
 if(before===snapshot())return false;
 history.push(before);if(history.length>65)history.shift();future=[];scheduleSave();refresh();return true;
}
function objectCapacity(kind,count=1){const max=G.OBJECT_LIMITS[kind];if(model()[kind].length+count<=max)return true;alert(t("物件數量超出限制")+" ("+max+")");return false;}
function floorWallBounds(m,floor){
 const ws=(m.walls||[]).filter(w=>(Number(w.floor)||0)===floor);
 return ws.length?G.getBounds({walls:ws},floor):null;
}
function dragClampBounds(m,floor){
 const fb=floorWallBounds(m,floor);
 if(fb)return fb;
 if((m.walls||[]).length)return G.getBounds({walls:m.walls});
 return {minX:-999,maxX:999,minY:-999,maxY:999};
}
function boundedCoord(v,axis,floor=ui.floor,margin=5){
 const n=Number(v),b=floorWallBounds(model(),floor);
 if(!Number.isFinite(n))return 0;
 if(!b)return G.clamp(n,-1000,1000);
 const lo=axis==="x"?b.minX:b.minY,hi=axis==="x"?b.maxX:b.maxY;
 return G.clamp(n,lo<0?Math.max(-1000,lo-margin):Math.max(0,lo-margin),Math.min(1000,hi+margin));
}
const boundedPosition=(n,axis="x",floor=ui.floor)=>boundedCoord(n,axis,floor,5);
// 3D drags use a camera snapshot from pointerdown so moving furniture cannot
// resize the plan bounds and feed back into the next projection step.
const bounded3DPosition=(v,b)=>G.clamp(v,b.minX<0?Math.max(-1000,b.minX-1):Math.max(0,b.minX-1),Math.min(1000,b.maxX+1));
const bounded3DPositionY=(v,b)=>G.clamp(v,b.minY<0?Math.max(-1000,b.minY-1):Math.max(0,b.minY-1),Math.min(1000,b.maxY+1));
function commit(fn){
 const before=snapshot();try{fn();if(Object.entries(G.OBJECT_LIMITS).some(([key,max])=>model()[key].length>max))throw new Error(t("物件數量超出限制"));}catch(err){active().data=JSON.parse(before);retainSelection();refresh();throw err;}return record(before);
}
function retainSelection(){
 ui.floor=G.clamp(ui.floor,0,Math.max(0,(model().floorCount||1)-1));
 if(!ui.selected)return;
 const m=model(),array=ui.selected.kind==="wall"?m.walls:ui.selected.kind==="opening"?m.openings:
  ui.selected.kind==="furniture"?m.furniture:m.measurements;
 if(!array.some(o=>o.id===ui.selected.id))ui.selected=null;
}
function undo(){
 if(!history.length)return toast(t("已經沒有可以復原的操作"));
 future.push(snapshot());active().data=G.sanitize(JSON.parse(history.pop()));retainSelection();ui.pending=null;scheduleSave();refresh();toast(t("已復原"));
}
function redo(){
 if(!future.length)return toast(t("已經沒有可以重做的操作"));
 history.push(snapshot());active().data=G.sanitize(JSON.parse(future.pop()));retainSelection();ui.pending=null;scheduleSave();refresh();toast(t("已重做"));
}
function clearUndo(){history=[];future=[];ui.selected=null;ui.pending=null;ui.cursor=null;ui.drag=null;ui.floor=0;}
function toast(text){
 const el=$("toast");el.textContent=text;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2500);
}
function getObject(){
 if(!ui.selected)return null;
 const m=model();
 return ui.selected.kind==="wall"?m.walls.find(o=>o.id===ui.selected.id):
 ui.selected.kind==="opening"?m.openings.find(o=>o.id===ui.selected.id):
 ui.selected.kind==="furniture"?m.furniture.find(o=>o.id===ui.selected.id):
 m.measurements.find(o=>o.id===ui.selected.id);
}
function setSelection(kind,id,openPanel=true){
 colorBefore=null;ui.selected=id?{kind,id}:null;
 $("selectionHint").textContent=id?t("已選取：")+(getObject()?.name||t(kind==="wall"?"牆身":kind==="opening"?"門窗":"量度")):"";
 renderInspector();render();
 if(openPanel&&ui.selected&&window.matchMedia("(max-width:780px), (max-height:520px) and (orientation:landscape)").matches)$("inspector").classList.add("open");
}
const planSymbolNames={wall:"牆身",door:"門",window:"窗",furniture:"傢俬",measurement:"量度線"};
function renderPlanHud(){
 const m=model(),meta=G.cleanPlanMeta(m.planMeta),symbols=G.planSymbols(m,ui.floor),visible=ui.mode==="2d"&&symbols.length>0;
 const key=[visible,symbols.join(","),meta.north,meta.legend,unit,ui.view.scale,canvas.clientWidth].join("|");
 if($("planHud").dataset.view===key)return;
 $("planHud").dataset.view=key;
 $("northArrow").hidden=!visible;$("planHud").hidden=!visible;
 if(!visible)return;
 $("northDial").style.transform="rotate("+meta.north+"deg)";$("northLabel").textContent="N "+meta.north+"°";
 const scale=G.niceScale(ui.view.scale,Math.min(92,canvas.clientWidth*.23));
 $("scaleBarFill").style.width=scale.pixels+"px";$("scaleBarText").textContent=G.formatLength(scale.meters,unit);
 const legend=$("planLegendBox");legend.hidden=!meta.legend;
 const legendKey=symbols.join(",");if(legend.dataset.symbols!==legendKey){legend.dataset.symbols=legendKey;legend.replaceChildren();for(const k of symbols){const x=document.createElement("span");x.dataset.symbol=k;x.textContent=t(planSymbolNames[k]);legend.append(x);}}
}
function updatePlanMeta(patch){commit(()=>{model().planMeta=G.cleanPlanMeta({...G.cleanPlanMeta(model().planMeta),...patch});});saveNow();}
function showPlanStats(){
 if($("projectsDialog").open)$("projectsDialog").close();
 const m=model(),meta=G.cleanPlanMeta(m.planMeta),s=G.planAreas(m,ui.floor);
 const format=(v)=>G.round(v,2)+" m²",other=v=>G.round(v/.09290304,1)+" ft² · "+G.round(v/3.305785,2)+" 坪";
 for(const [id,v] of [["planGross",s.gross],["planNet",s.net]]){const el=$(id);el.textContent=s.available?format(v):"—";el.dataset.area=s.available?String(v):"";$(id+"Other").textContent=s.available?other(v):"";}
 $("planAreaUnavailable").hidden=s.available&&s.gross>0;
 $("northDegrees").value=meta.north;$("planNorthStatus").textContent="N "+meta.north+"°";
 $("planLegend").checked=meta.legend;$("planDoorSwing").checked=meta.doorSwing;$("planGrid").checked=meta.grid;
 const rooms=$("planRooms");rooms.replaceChildren();s.rooms.forEach((r,i)=>{const row=document.createElement("p");row.textContent=(i+1)+". "+format(r.net)+" · "+t("周長")+" "+G.formatLength(r.perimeter,unit);rooms.append(row);});
 if(!s.rooms.length)rooms.textContent="—";
 const list=$("openingSchedule");list.replaceChildren();const count={door:0,window:0};
 for(const o of m.openings){const w=m.walls.find(v=>v.id===o.wallId);if(!w||!count.hasOwnProperty(o.type))continue;const b=document.createElement("button");b.type="button";b.dataset.opening=o.id;b.textContent=(o.type==="door"?"D":"W")+(++count[o.type])+" · "+floorLabel(Number(w.floor)||0)+" · "+t(o.type==="door"?"門":"窗")+" · "+fmt(o.width)+" × "+fmt(o.height);b.onclick=()=>{ $("planStatsDialog").close();setFloor(Number(w.floor)||0);mode("2d");fit();const p=G.lerp(w.a,w.b,o.offset/G.length(w.a,w.b));ui.view.panX=-p.x*ui.view.scale;ui.view.panY=-p.y*ui.view.scale;setSelection("opening",o.id);};list.append(b);}
 if(!list.children.length)list.textContent="—";showDialog("planStatsDialog");
}
function render(){
 if(drawRequested)return;drawRequested=true;
 requestAnimationFrame(()=>{
  drawRequested=false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const trace=(model().traces||[]).find(q=>q.floor===ui.floor);const traceImage=trace?getTraceImage(trace.data):null;
  ui.hits=R.draw(canvas,ctx,model(),{...ui,floor:ui.floor,unit,trace,traceImage,avoidLabelOverlap:true});renderPlanHud();
 });
}
function refresh(){
 $("view3dBar").hidden=ui.mode!=="3d";
 $("cutaway").hidden=ui.mode!=="3d";
 $("cutaway").setAttribute("aria-pressed",String(ui.lowWalls));
 updateCursor();
 $("projectName").value=active().name;
 $("view2d").classList.toggle("active",ui.mode==="2d");
 $("view3d").classList.toggle("active",ui.mode==="3d");
 $("view2d").setAttribute("aria-pressed",ui.mode==="2d");
 $("view3d").setAttribute("aria-pressed",ui.mode==="3d");
 document.querySelectorAll("[data-tool]").forEach(b=>{const selected=b.dataset.tool===ui.tool;b.classList.toggle("active",selected);b.setAttribute("aria-pressed",String(selected));});
 $("snapButton").textContent=t("吸附：")+(ui.snap?t("開"):t("關"));$("snapButton").classList.toggle("active",ui.snap);
 $("snapButton").setAttribute("aria-pressed",String(ui.snap));
 $("dimsButton").textContent=t("尺寸：")+(ui.dimensions?t("開"):t("關"));$("dimsButton").classList.toggle("active",ui.dimensions);
 $("dimsButton").setAttribute("aria-pressed",String(ui.dimensions));
 $("undoButton").disabled=!history.length;$("redoButton").disabled=!future.length;
 renderFloors();
 const m=model();$("drawingStats").textContent=(m.floorCount>1?floorLabel(ui.floor)+" · ":"")+m.walls.length+t(" 幅牆 · ")+m.openings.length+t(" 個門窗 · ")+m.furniture.length+t(" 件傢俬");
 $("startTip").hidden=!!(m.walls.length||m.furniture.length||m.openings.length||m.measurements.length||m.traces?.length||ui.tool!=="select"||ui.mode!=="2d");
 $("modeHint").textContent=ui.mode==="3d"?t("3D 模式：拖動旋轉，滾輪縮放，按 2D 可返回編輯。"):
 ui.tool==="room"?t("畫房間：依次點選兩個對角，立即建立四幅牆。點 Esc 可以取消。"):
 ui.tool==="wall"?t("逐幅畫牆：點起點及終點；連續畫牆，回到第一點可結束，亦可按 Esc。"):
 ui.tool==="door"?t("加入門：按一下牆身，再於右側輸入實際門闊。"):
 ui.tool==="window"?t("加入窗：按一下牆身，再調整窗闊、窗高及窗台高度。"):
 ui.tool==="measure"?t("量度：先按起點，再按終點，顯示兩點距離。"):
 ui.tool==="pan"?t("移動畫布：拖動畫面；滑鼠滾輪縮放。"):
 m.walls.length===0?t("第 1 步／3：揀「畫房間」點兩個對角，或者逐幅畫牆。"):
 m.openings.length===0?t("第 2 步／3：已畫出牆身；下一步加入門窗，或直接放傢俬。"):
 m.furniture.length===0?t("第 3 步／3：加傢俬、修改闊深高並移動到正確位置。"):
 t("完成基本擺位：可選取物件微調尺寸、轉 3D、匯出 JSON 備份。");
 $("scaleLabel").textContent=unit==="m"?(ui.mode==="2d"?t("單位：米 (m) · 格線按縮放顯示"):t("透視 3D · 模型尺寸以米 (m) 計")):t("目前單位：")+unitLabel();
 $("selectionHint").textContent=ui.selected?t("已選取：")+(getObject()?.name||(ui.selected.kind==="wall"?t("牆身"):ui.selected.kind==="opening"?t("門窗"):t("量度"))):"";
 renderInspector();render();
}
function fit3D(){ui.orbit=R.fitOrbit(canvas,model(),ui.orbit);}
function fit(){
 let bounds=G.getBounds(ui.mode==="3d"?model():visibleModel(),ui.mode==="3d"?undefined:ui.floor);const w=canvas.clientWidth||800,h=canvas.clientHeight||550;
 const trace=ui.mode==="2d"&&(model().traces||[]).find(q=>q.floor===ui.floor);
 if(trace){const minX=bounds.empty?trace.x:Math.min(bounds.minX,trace.x),maxX=bounds.empty?trace.x+trace.w:Math.max(bounds.maxX,trace.x+trace.w),minY=bounds.empty?trace.y:Math.min(bounds.minY,trace.y),maxY=bounds.empty?trace.y+trace.h:Math.max(bounds.maxY,trace.y+trace.h);bounds={minX,maxX,minY,maxY,width:maxX-minX,height:maxY-minY,cx:(minX+maxX)/2,cy:(minY+maxY)/2};}
 ui.view.scale=G.clamp(Math.min(w/(bounds.width+2.5),h/(bounds.height+2.5)),trace?.w?0.05:18,145);
 ui.view.panX=-bounds.cx*ui.view.scale;ui.view.panY=-bounds.cy*ui.view.scale;
 if(ui.mode==="3d")fit3D();else {ui.orbit.distance=1;delete ui.orbit.targetZ;}render();
}
function updateCursor(){
 if(spacePan||ui.drag?.type==="pan"||ui.drag?.type==="orbit"){canvas.style.cursor=ui.drag?"grabbing":"grab";return;}
 if(ui.drag){canvas.style.cursor="grabbing";return;}
 if(ui.mode==="3d"){canvas.style.cursor="grab";return;}
 if(ui.tool==="pan"){canvas.style.cursor="grab";return;}
 if(ui.tool!=="select"){canvas.style.cursor="crosshair";return;}
 if(!ui.hover){canvas.style.cursor="default";return;}
 if(ui.hover.endpoint){canvas.style.cursor="grab";return;}
 if(ui.hover.kind==="furniture"){
  const f=model().furniture.find(v=>v.id===ui.hover.id);
  canvas.style.cursor=f&&!f.locked?"grab":"pointer";return;
 }
 canvas.style.cursor="pointer";
}
function sameHover(a,b){return a===b||(!!a&&!!b&&a.kind===b.kind&&a.id===b.id&&a.endpoint===b.endpoint);}
function mode(next){
 if(next==="2d"&&ui.selected){const o=getObject();if(o&&(Number(o.floor)||0)!==ui.floor)ui.selected=null;}
 ui.mode=next;ui.hover=null;ui.snapEnd=null;ui.snapGuide=null;ui.pending=null;ui.wallStart=null;ui.wallCount=0;ui.drag=null;if(next==="3d"){ui.tool="select";fit3D();}
 $("inspector").classList.remove("open");refresh();
}
function tool(next){
 $("inspector").classList.remove("open");
 if(ui.mode==="3d"&&next!=="select"&&next!=="pan")ui.mode="2d";
 ui.tool=next;ui.hover=null;ui.snapEnd=null;ui.snapGuide=null;ui.pending=null;ui.wallStart=null;ui.wallCount=0;ui.drag=null;refresh();
}
const position=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
const world=e=>R.toWorld(position(e),ui.view,canvas.clientWidth,canvas.clientHeight);
function snapped(p,original=null,trackVisual=false){
 if(!ui.snap){if(trackVisual){ui.snapEnd=null;ui.snapGuide=null;}return G.point(G.round(p.x,3),G.round(p.y,3));}
 let q=G.point(Math.round(p.x*10)/10,Math.round(p.y*10)/10);
 let d=.24,snappedEnd=null;
 const walls=visibleModel().walls;
 for(const wall of walls)for(const end of [wall.a,wall.b]){
  const len=G.length(p,end);if(len<d){d=len;q=G.point(end.x,end.y);snappedEnd=q;}
 }
 let gx=null,gy=null;
 if(original){
  const dx=Math.abs(q.x-original.x),dy=Math.abs(q.y-original.y);
  if(dx>dy*2.3){q.y=original.y;gy=original.y;}
  else if(dy>dx*2.3){q.x=original.x;gx=original.x;}
 }
 if(trackVisual){
  if(gx===null||gy===null){
   for(const wall of walls)for(const end of [wall.a,wall.b]){
    if(snappedEnd&&end.x===snappedEnd.x&&end.y===snappedEnd.y)continue;
    if(gx===null&&Math.abs(q.x-end.x)<.025)gx=end.x;
    if(gy===null&&Math.abs(q.y-end.y)<.025)gy=end.y;
   }
  }
  ui.snapEnd=snappedEnd;
  ui.snapGuide=gx!==null||gy!==null?{x:gx,y:gy}:null;
 }
 return q;
}
function nearestWall(p){
 let found=null,threshold=Math.max(.16,17/ui.view.scale);
 for(const wall of visibleModel().walls){
  const t=G.distancePointSegment(p,wall.a,wall.b);
  if(t.distance<threshold&&(!found||found.distance>t.distance))found={wall,distance:t.distance,t:t.t,foot:t.foot};
 }
 return found;
}
function hit2d(p){
 const m=visibleModel();
 for(let i=m.furniture.length-1;i>=0;i--)if(G.inPoly(p,G.furnitureCorners(m.furniture[i])))return {kind:"furniture",id:m.furniture[i].id};
 for(let i=m.measurements.length-1;i>=0;i--)if(G.distancePointSegment(p,m.measurements[i].a,m.measurements[i].b).distance<Math.max(.09,9/ui.view.scale))return {kind:"measurement",id:m.measurements[i].id};
 for(let i=m.openings.length-1;i>=0;i--){
  const o=m.openings[i],wall=m.walls.find(v=>v.id===o.wallId);if(!wall)continue;
  const len=G.length(wall.a,wall.b),hit=G.distancePointSegment(p,wall.a,wall.b);
  if(hit.distance<Math.max(.18,14/ui.view.scale)&&Math.abs(hit.t*len-o.offset)<=o.width/2+.08)return {kind:"opening",id:o.id};
 }
 const w=nearestWall(p);return w?{kind:"wall",id:w.wall.id}:null;
}
function faceDepthAt(pos,h){
 const poly=h.poly;
 if(!Array.isArray(poly)||poly.length<3)return h.depth||0;
 const triDepth=(a,b,c)=>{
  const den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
  if(Math.abs(den)<1e-6)return null;
  const u=((b.y-c.y)*(pos.x-c.x)+(c.x-b.x)*(pos.y-c.y))/den;
  const v=((c.y-a.y)*(pos.x-c.x)+(a.x-c.x)*(pos.y-c.y))/den;
  const w=1-u-v;
  if(u<-1e-4||v<-1e-4||w<-1e-4)return null;
  if(!(a.z>0&&b.z>0&&c.z>0))return null;
  return 1/(u/a.z+v/b.z+w/c.z);
 };
 const d1=triDepth(poly[0],poly[1],poly[2]);
 if(d1!==null)return d1;
 if(poly.length>=4){
  const d2=triDepth(poly[0],poly[2],poly[3]);
  if(d2!==null)return d2;
 }
 return h.depth||0;
}
function selected3d(pos){
 const floor=ui.floor;
 const candidates=ui.hits.filter(h=>
  (h.floor===undefined||Number(h.floor)===floor)&&
  !(h.kind==="wall"&&h.alpha!==undefined&&h.alpha<1)&&
  G.inPoly(pos,h.poly));
 if(!candidates.length)return null;
 // Furniture is the interactive object in 3D; translucent/light wall faces
 // that overlap the same pixel must not steal the click. Among the same kind,
 // compare perspective-interpolated depth at the click point so overlapping
 // objects pick the frontmost surface instead of sorting by whole-face average.
 candidates.sort((a,b)=>{
  const pa=a.kind==="furniture"?0:1,pb=b.kind==="furniture"?0:1;
  return pa-pb||faceDepthAt(pos,a)-faceDepthAt(pos,b);
 });
 return {kind:candidates[0].kind,id:candidates[0].id};
}
function addOpening(which,p){
 const hit=nearestWall(p);
 if(!hit)return toast(t("請先畫牆，再按牆身加入")+(which==="door"?t("門"):t("窗")));
 const w=hit.wall,len=G.length(w.a,w.b);if(len<.45)return toast(t("牆太短，無法放置門窗"));
 const width=Math.min(which==="door"?.85:1.2,len*.8);
 const opening={id:G.uid(),type:which,wallId:w.id,floor:Number(w.floor)||0,offset:G.clamp(hit.t*len,width/2,len-width/2),
  width,height:which==="door"?Math.min(2.1,w.height):Math.min(1.1,w.height*.5),sill:which==="door"?0:Math.min(.9,w.height*.35)};
 if(!G.openingFits(opening,model().openings))return toast(t("這個位置已有門窗，請移到其他牆段（至少預留 5 cm）"));
 if(!objectCapacity("openings"))return;
 commit(()=>model().openings.push(opening));setSelection("opening",opening.id);
}
function joinedMove(original,updated,excludeId,originalWalls=null){
 const targets=originalWalls||visibleModel().walls;
 for(const base of targets){
  if(base.id===excludeId)continue;
  const live=model().walls.find(w=>w.id===base.id);if(!live)continue;
  for(const key of ["a","b"]){
   if(G.length(base[key],original)<.028)live[key]=G.point(updated.x,updated.y);
  }
 }
}
function hitWallHandle(p){
 if(ui.selected?.kind!=="wall")return null;
 const wall=getObject();if(!wall)return null;
 const threshold=Math.max(.13,15/ui.view.scale);
 if(G.length(p,wall.a)<threshold)return "a";
 if(G.length(p,wall.b)<threshold)return "b";
 return null;
}
function rectangleWalls(a,b){
 const x1=Math.min(a.x,b.x),x2=Math.max(a.x,b.x),y1=Math.min(a.y,b.y),y2=Math.max(a.y,b.y);
 const corners=[G.point(x1,y1),G.point(x2,y1),G.point(x2,y2),G.point(x1,y2)];
 const m=visibleModel(),segments=[];
 for(let i=0;i<4;i++){
  const a=corners[i],b=corners[(i+1)%4];
  const duplicate=m.walls.some(w=>
   (G.length(w.a,a)<.025&&G.length(w.b,b)<.025)||(G.length(w.a,b)<.025&&G.length(w.b,a)<.025));
  if(!duplicate)segments.push(G.wall([a.x,a.y],[b.x,b.y],{height:model().wallHeight,thickness:model().wallThickness,floor:ui.floor}));
 }
 return segments;
}
function changeStart(e){
 e.preventDefault();canvas.focus({preventScroll:true});
 const p=position(e);
 if(ui.mode==="3d"){
  const hit=ui.tool==="select"?selected3d(p):null;
  if(hit&&hit.kind==="furniture"){
   setSelection(hit.kind,hit.id,false);
   const obj=getObject(),height=ui.floor*(model().floorHeight||3),floor=R.screenToFloor(canvas,model(),ui.orbit,p,undefined,height);
   if(obj&&!obj.locked&&floor){
    ui.drag={type:"furniture3d",height,origin:floor,start:p,before:snapshot(),original:JSON.parse(JSON.stringify(obj)),bounds:G.getBounds(model()),clampBounds:dragClampBounds(model(),Number(obj.floor)||0),moved:false};
   }else{ui.drag=null;if(obj?.locked)toast(t("已鎖定，請先解除鎖定"));}
  }else if(hit){setSelection(hit.kind,hit.id,false);ui.drag={type:"orbit",start:p,az:ui.orbit.azimuth,el:ui.orbit.elevation};}
  else{ui.drag={type:"orbit",start:p,az:ui.orbit.azimuth,el:ui.orbit.elevation};}
  canvas.setPointerCapture(e.pointerId);return;
 }
 const w=world(e);let q=snapped(w,ui.pending&&e.shiftKey?ui.pending:null);
 ui.cursor=q;
 if(ui.tool==="room"){
  if(!ui.pending){ui.pending=q;refresh();return;}
  const a=ui.pending, b=q;
  if(Math.abs(b.x-a.x)<.4||Math.abs(b.y-a.y)<.4){toast(t("房間長及闊最少 0.4 米；請選較遠的對角"));return;}
  const walls=rectangleWalls(a,b);
  if(!walls.length){toast(t("這個房間已有四面牆"));ui.pending=null;tool("select");return;}
  if(!objectCapacity("walls",walls.length)){ui.pending=null;ui.wallStart=null;ui.wallCount=0;refresh();return;}
  commit(()=>model().walls.push(...walls));
  ui.pending=null;ui.cursor=null;ui.tool="select";refresh();
  toast(t("已建立 ")+$num(Math.abs(a.x-b.x))+" × "+$num(Math.abs(a.y-b.y))+t(" 米房間；下一步加門窗"));
  return;
 }
 if(ui.tool==="wall"){
  if(!ui.pending){ui.pending=q;ui.wallStart=q;ui.wallCount=0;refresh();return;}
  if(G.length(ui.pending,q)<.1){toast(t("牆最少需要 0.1 米"));return;}
  const m=model(),next=G.wall([ui.pending.x,ui.pending.y],[q.x,q.y],{height:m.wallHeight,thickness:m.wallThickness,floor:ui.floor});
  if(!objectCapacity("walls")){ui.pending=null;ui.wallStart=null;ui.wallCount=0;refresh();return;}
  commit(()=>m.walls.push(next));
  ui.wallCount++;
  if(ui.wallCount>=3&&G.length(q,ui.wallStart)<.05){
   ui.pending=null;ui.wallStart=null;ui.wallCount=0;ui.tool="select";refresh();
   toast(t("已封閉房間輪廓；可加門窗及傢俬"));
  }else{ui.pending=q;render();}
  return;
 }
 if(ui.tool==="measure"){
  if(!ui.pending){ui.pending=q;render();return;}
  if(G.length(ui.pending,q)<.02){toast(t("請選兩個不同位置"));return;}
  const measurement={id:G.uid(),a:ui.pending,b:q,floor:ui.floor};
  if(!objectCapacity("measurements")){ui.pending=null;refresh();return;}
  commit(()=>model().measurements.push(measurement));ui.pending=null;setSelection("measurement",measurement.id);return;
 }
 if(ui.tool==="door"||ui.tool==="window"){addOpening(ui.tool,w);return;}
 if(ui.tool==="pan"){ui.drag={type:"pan",start:p,panX:ui.view.panX,panY:ui.view.panY};canvas.setPointerCapture(e.pointerId);return;}
 const endKey=hitWallHandle(w);
 const hit=endKey?{kind:"wall",id:ui.selected.id,endpoint:endKey}:hit2d(w);
 if(hit){
  setSelection(hit.kind,hit.id,false);
  const obj=getObject(),locked=hit.kind==="furniture"&&obj.locked;
  if(!locked&&hit.kind!=="measurement"){
   ui.drag={type:hit.endpoint?"wall-endpoint":hit.kind,endpoint:hit.endpoint||null,origin:w,start:p,before:snapshot(),original:JSON.parse(JSON.stringify(obj)),originalWalls:hit.kind==="wall"?JSON.parse(JSON.stringify(visibleModel().walls)):null,moved:false};
  }else if(locked)toast(t("已鎖定傢俬；先到屬性解除鎖定"));
 }else{setSelection(null,null);ui.drag={type:"pan",start:p,panX:ui.view.panX,panY:ui.view.panY};}
 canvas.setPointerCapture(e.pointerId);
}
function changeMove(e){
 const p=position(e);
 if(ui.mode==="3d"){
  if(ui.drag?.type==="orbit"){
   ui.orbit.azimuth=ui.drag.az+(p.x-ui.drag.start.x)*.008;
   ui.orbit.elevation=G.clamp(ui.drag.el+(p.y-ui.drag.start.y)*.006,.15,1.48);render();
  }else if(ui.drag?.type==="furniture3d"){
   const d=ui.drag,at=R.screenToFloor(canvas,model(),ui.orbit,p,d.bounds,d.height),obj=getObject();
   if(!at||!obj)return;
   if(Math.hypot(p.x-d.start.x,p.y-d.start.y)<4&&!d.moved)return;
   d.moved=true;
   const adj=v=>ui.snap?Math.round(v*20)/20:G.round(v,3),b=d.clampBounds||dragClampBounds(model(),Number(obj.floor)||0);
   obj.x=bounded3DPosition(adj(d.original.x+at.x-d.origin.x),b);
   obj.y=bounded3DPositionY(adj(d.original.y+at.y-d.origin.y),b);
   render();
  }else if(!ui.drag&&e.pointerType!=="touch"){
   const hit=ui.tool==="select"?selected3d(p):null;
   const next=hit&&hit.kind==="furniture"?hit:null;
   if(!sameHover(ui.hover,next)){ui.hover=next;render();}
  }
  return;
 }
 const d=ui.drag,w=world(e);
 if(!d&&!ui.pending&&!["room","wall","measure"].includes(ui.tool)){
  if(ui.tool==="select"&&e.pointerType!=="touch"){
   const endKey=hitWallHandle(w);
   const next=endKey?{kind:"wall",id:ui.selected.id,endpoint:endKey}:hit2d(w);
   if(!sameHover(ui.hover,next)){ui.hover=next;updateCursor();render();}
  }
  return;
 }
 if(!d||d.type==="wall-endpoint")ui.cursor=snapped(w,ui.pending&&e.shiftKey?ui.pending:null,true);
 if(!d){render();return;}
 if(d.type==="pan"){
  ui.view.panX=d.panX+(p.x-d.start.x);ui.view.panY=d.panY+(p.y-d.start.y);render();return;
 }
 if(!d.original)return;
 if(Math.hypot(p.x-d.start.x,p.y-d.start.y)<3&&!d.moved)return;
 d.moved=true;
 const dx=w.x-d.origin.x,dy=w.y-d.origin.y;
 const adj=v=>ui.snap?Math.round(v*20)/20:G.round(v,3);
 const obj=getObject();if(!obj)return;
 if(d.type==="furniture"){
  const fl=Number(obj.floor)||0;
  obj.x=boundedPosition(adj(d.original.x+dx),"x",fl);obj.y=boundedPosition(adj(d.original.y+dy),"y",fl);
 }else if(d.type==="wall"){
  const nextA=G.point(adj(d.original.a.x+dx),adj(d.original.a.y+dy));
  const nextB=G.point(adj(d.original.b.x+dx),adj(d.original.b.y+dy));
  joinedMove(d.original.a,nextA,obj.id,d.originalWalls);
  joinedMove(d.original.b,nextB,obj.id,d.originalWalls);
  obj.a=nextA;obj.b=nextB;
 }else if(d.type==="wall-endpoint"){
  const next=G.point(adj(ui.cursor.x),adj(ui.cursor.y));
  const other=d.endpoint==="a"?obj.b:obj.a;
  if(G.length(next,other)<.1)return;
  joinedMove(d.original[d.endpoint],next,obj.id,d.originalWalls);
  obj[d.endpoint]=next;
 }else if(d.type==="opening"){
  const wall=model().walls.find(v=>v.id===obj.wallId);if(!wall)return;
  const hit=G.distancePointSegment(w,wall.a,wall.b),len=G.length(wall.a,wall.b);
  const newOffset=G.round(G.clamp(hit.t*len,obj.width/2,len-obj.width/2),2);
  if(G.openingFits({...obj,offset:newOffset},model().openings))obj.offset=newOffset;
 }
 render();
}
function preparePointer(e){
 if(e.pointerType!=="touch")return false;
 touches.set(e.pointerId,position(e));
 if(touches.size!==2)return touches.size>2;
 const vals=[...touches.values()],a=vals[0],b=vals[1];
 const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
 pinch={distance,scale:ui.view.scale,panX:ui.view.panX,panY:ui.view.panY,center,
   anchor:R.toWorld(center,ui.view,canvas.clientWidth,canvas.clientHeight),
   orbitDistance:ui.orbit.distance};
 // Pinching is view manipulation, never an accidental edit.
 if(ui.drag?.moved&&ui.drag.before){active().data=JSON.parse(ui.drag.before);refresh();}
 ui.drag=null;ui.pending=null;ui.wallStart=null;ui.wallCount=0;
 canvas.setPointerCapture(e.pointerId);render();
 return true;
}
function updatePinch(e){
 if(e.pointerType!=="touch"||!touches.has(e.pointerId))return false;
 touches.set(e.pointerId,position(e));
 if(!pinch||touches.size!==2)return false;
 const vals=[...touches.values()],a=vals[0],b=vals[1];
 const dist=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
 const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},factor=dist/pinch.distance;
 if(ui.mode==="3d")ui.orbit.distance=G.clamp(pinch.orbitDistance/factor,.35,4);
 else{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  ui.view.scale=G.clamp(pinch.scale*factor,12,400);
  ui.view.panX=center.x-w/2-pinch.anchor.x*ui.view.scale;
  ui.view.panY=center.y-h/2-pinch.anchor.y*ui.view.scale;
 }
 render();return true;
}
function releasePointer(e){
 if(e?.pointerType==="touch"){touches.delete(e.pointerId);
  if(pinch){if(touches.size<2)pinch=null;ui.drag=null;render();return true;}
 }
 return false;
}
function changeEnd(e){
 if(releasePointer(e))return;
 if(ui.drag){
  const d=ui.drag;ui.drag=null;ui.snapEnd=null;ui.snapGuide=null;updateCursor();
  if(e.type==="pointercancel"&&d.moved&&d.before){active().data=JSON.parse(d.before);refresh();return;}
  if(d.moved&&d.before!==snapshot()){record(d.before);}
  else render();
 }
}
function escapeAction(){
 if(ui.pending){ui.pending=null;ui.wallStart=null;ui.wallCount=0;refresh();toast(t("已結束當前繪製"));}
 else if(ui.selected){setSelection(null,null);$("inspector").classList.remove("open");}
 else tool("select");
}
function editNumber(prop,value){
 if(!ui.selected)return;
 const obj=getObject();if(!obj)return;
 const n=prop==="rotation"?Number(value):G.parseUnit(value,unit);if(!String(value).trim()||!Number.isFinite(n))return toast(t("請輸入有效數字"));
 const type=ui.selected.kind;
 commit(()=>{
  if(type==="wall"){
   if(["ax","ay","bx","by"].includes(prop)){
    const key=prop[0]==="a"?"a":"b",axis=prop[1]==="x"?"x":"y";
    const candidate={a:G.point(obj.a.x,obj.a.y),b:G.point(obj.b.x,obj.b.y)};
    candidate[key][axis]=G.clamp(n,-1000,1000);
    if(G.length(candidate.a,candidate.b)<.1)throw new Error(t("牆長不可少於 0.1 米"));
    joinedMove(obj[key],candidate[key],obj.id);
    obj[key][axis]=candidate[key][axis];
   }
   else if(prop==="length"){
    if(n<.1||n>1000)throw new Error(t("牆長必須在 0.1 至 1000 米之間"));
    const len=G.length(obj.a,obj.b);
    const next=G.point(obj.a.x+(obj.b.x-obj.a.x)*n/len,obj.a.y+(obj.b.y-obj.a.y)*n/len);
    joinedMove(obj.b,next,obj.id);
    obj.b=next;
   }
   else if(prop==="height")obj.height=G.clamp(n,1.7,6);
   else if(prop==="thickness")obj.thickness=G.clamp(n,.05,.8);
   for(const opening of model().openings.filter(o=>o.wallId===obj.id)){
    const len=G.length(obj.a,obj.b);
    opening.width=Math.min(opening.width,len*.85);opening.offset=G.clamp(opening.offset,opening.width/2,len-opening.width/2);
    opening.sill=Math.min(opening.sill,Math.max(0,obj.height-.3));
    opening.height=Math.min(opening.height,Math.max(.3,obj.height-opening.sill));
   }
  }else if(type==="opening"){
   const wall=model().walls.find(v=>v.id===obj.wallId);
   if(!wall)return;
   const len=G.length(wall.a,wall.b);
   const candidate={...obj};
   if(prop==="width")candidate.width=G.clamp(n,.3,Math.min(3,len*.85));
   if(prop==="offset")candidate.offset=G.clamp(n,candidate.width/2,len-candidate.width/2);
   if(prop==="height")candidate.height=G.clamp(n,.3,wall.height-(candidate.sill||0));
   if(prop==="sill"&&candidate.type==="window")candidate.sill=G.clamp(n,.2,wall.height-.3);
   candidate.offset=G.clamp(candidate.offset,candidate.width/2,len-candidate.width/2);
   candidate.height=Math.min(candidate.height,wall.height-candidate.sill);
   if(!G.openingFits(candidate,model().openings))throw new Error(t("門窗位置重疊，請縮窄或移動至少 5 cm"));
   Object.assign(obj,candidate);
   }else if(type==="furniture"){
    if(["w","d","h"].includes(prop)){const max=prop==="h"?6:15;if(n<.1||n>max)throw new Error(t(max===6?"尺寸必須在 0.1 至 6 米之間":"尺寸必須在 0.1 至 15 米之間"));obj[prop]=n;}
    else if(["x","y"].includes(prop))obj[prop]=boundedPosition(n,prop,Number(obj.floor)||0);
    else if(prop==="rotation")obj.rotation=G.round((((n%360)+360)%360)*Math.PI/180,7);
   }else if(type==="measurement"){
    if(["ax","ay","bx","by"].includes(prop)){const key=prop[0]==="a"?"a":"b",axis=prop[1]==="x"?"x":"y";obj[key][axis]=G.clamp(n,-1000,1000);}
   }
  });
 }
 function deleteSelected(){
  if(!ui.selected)return;const id=ui.selected.id,kind=ui.selected.kind;
  commit(()=>{
   const m=model(),arr=kind==="wall"?m.walls:kind==="opening"?m.openings:kind==="furniture"?m.furniture:m.measurements;
   const i=arr.findIndex(v=>v.id===id);if(i>=0)arr.splice(i,1);
   if(kind==="wall")m.openings=m.openings.filter(o=>o.wallId!==id);
  });
  ui.selected=null;$("inspector").classList.remove("open");refresh();toast(t("已刪除"));
 }
 function rotateSelected(){
  const o=getObject();if(!o||ui.selected.kind!=="furniture")return;
  commit(()=>o.rotation=G.round(o.rotation+Math.PI/2,7));
 }
 function duplicateSelected(){
  const o=getObject();if(!o||ui.selected.kind!=="furniture")return;
  if(!objectCapacity("furniture"))return;
  const fl=Number(o.floor)||0;
  const clone=JSON.parse(JSON.stringify(o));clone.id=G.uid();clone.name=G.clipText(o.name+t(" 副本"),80);clone.x=boundedPosition(clone.x+.3,"x",fl);clone.y=boundedPosition(clone.y+.3,"y",fl);clone.locked=false;
  commit(()=>model().furniture.push(clone));setSelection("furniture",clone.id);
 }
 function addFurniture(type){
  const c=G.catalog.find(v=>v.type===type);if(!c||!objectCapacity("furniture"))return;
  const center=R.toWorld({x:canvas.clientWidth/2,y:canvas.clientHeight/2},ui.view,canvas.clientWidth,canvas.clientHeight);
  const b=G.getBounds(visibleModel(),ui.floor);
  const where=ui.mode==="3d"?{x:b.cx,y:b.cy}:center;
  const f={id:G.uid(),type:c.type,name:c.name,x:boundedPosition(G.round(where.x,2),"x",ui.floor),y:boundedPosition(G.round(where.y,2),"y",ui.floor),w:c.w,d:c.d,h:c.h,rotation:0,locked:false,color:c.color,floor:ui.floor};
  commit(()=>model().furniture.push(f));ui.mode="2d";ui.tool="select";ui.pending=null;ui.wallStart=null;ui.drag=null;$("furnitureDialog").close();refresh();setSelection("furniture",f.id);toast(t("已加入")+c.name+t("；現在可直接拖動，或於屬性修改尺寸"));
 }
function field(label,key,value,step=".01",min=null,max=null){
 const linear=key!=="rotation";
 if(linear&&unit!=="m"){label=label.replace(/\s*\(m\)$/,"")+" ("+unitLabel()+")";value=G.unitValue(Number(value),unit);step=unit==="mm"?"0.1":unit==="cm"?"0.01":"any";min=null;max=null;}
 return '<div class="field"><label for="prop-'+key+'">'+label+'</label><input id="prop-'+key+'" data-prop="'+key+'" type="'+(linear&&unit==="ft-in"?"text":"number")+'" inputmode="'+(linear&&unit==="ft-in"?"text":"decimal")+'" step="'+step+'"'+(min===null?"":' min="'+min+'"')+(max===null?"":' max="'+max+'"')+' value="'+esc(value)+'"></div>';
}
function row(label,value){return '<div class="mini-stat"><span>'+label+'</span><strong>'+esc(value)+'</strong></div>';}
function inspectorActions(extra=""){
 return '<div class="secondary-actions">'+extra+t('<button class="danger" data-act="delete">刪除物件</button></div>');
}
function renderInspector(){
 const box=$("inspectorContent"),m=model(),o=getObject(),s=ui.selected;
 const starting=!$("startTip").hidden;
 $("inspectorTitle").textContent=t(s&&o?"屬性及尺寸":starting?"設計模板":"圖則概覽");
 if(!s||!o){
  const action=(act,icon,label)=>'<button class="studio-action" data-act="'+act+'"><svg class="ic" aria-hidden="true"><use href="#i-'+icon+'"/></svg>'+t(label)+'<svg class="ic" aria-hidden="true"><use href="#i-chevron"/></svg></button>';
  box.innerHTML=starting?'<div class="studio-presets"></div>':
   '<div class="plan-counts">'+row(t("樓層"),m.floorCount+t(" 層 · 目前 ")+floorLabel(ui.floor))+row(t("牆身"),m.walls.length)+row(t("門窗"),m.openings.length)+row(t("傢俬"),m.furniture.length)+row(t("量度線"),m.measurements.length)+'</div>';
  if(starting)box.firstElementChild.append(...templates.map(templateButton));
  box.insertAdjacentHTML("beforeend",'<p class="tip">'+t("Select a wall, opening, or piece of furniture to edit its dimensions here.")+'</p>'+
   action("furniture","sofa","新增傢俬")+action("bluetooth","bluetooth","藍牙測距儀")+action("lidar","lidar","LiDAR 空間掃描")+action("trace","wall","描繪平面圖")+action("projects","layers","開啟／管理專案")+
   (starting?'':action("stats","ruler","圖則資料")+action("check","check","檢查")));
  return;
 }
 let html="";
 if(s.kind==="wall"){
  html=t('<div class="item-summary"><strong>牆身</strong><small>長 ')+fmt(G.length(o.a,o.b))+" · "+fmt(o.height)+'</small></div>'+
    t('<h3>直接設定牆長</h3>')+field(t("牆長 (m)"),"length",unit==="m"?$num(G.length(o.a,o.b)):G.length(o.a,o.b))+
    t('<h3>準確端點座標（米）</h3><div class="fields2">')+field(t("起點 X"),"ax",o.a.x)+field(t("起點 Y"),"ay",o.a.y)+field(t("終點 X"),"bx",o.b.x)+field(t("終點 Y"),"by",o.b.y)+'</div>'+
    t('<h3>牆身規格</h3><div class="fields2">')+field(t("牆高 (m)"),"height",o.height)+field(t("牆厚 (m)"),"thickness",o.thickness)+'</div>'+
    row(t("牆長"), fmt(G.length(o.a,o.b)))+row(t("已放門窗"),m.openings.filter(v=>v.wallId===o.id).length+t(" 個"))+
    t('<p class="tip">直接修改牆長，或拖動兩端黃色控制點。相接牆身會跟隨端點；移動整幅牆時也會保留連接。</p>')+inspectorActions();
 }else if(s.kind==="opening"){
  const w=m.walls.find(v=>v.id===o.wallId);
  html='<div class="item-summary"><strong>'+(o.type==="door"?t("門"):t("窗"))+t('</strong><small>附在 ')+fmt(w?G.length(w.a,w.b):0)+'</small></div>'+
    '<div class="fields2">'+field(t("闊度 (m)"),"width",o.width)+field(t("離起點 (m)"),"offset",o.offset)+field(t("高度 (m)"),"height",o.height)+(o.type==="window"?field(t("窗台離地 (m)"),"sill",o.sill):"")+'</div>'+
    row(t("開口左邊剩餘牆長"),w?fmt(Math.max(0,o.offset-o.width/2)):"—")+
    row(t("開口右邊剩餘牆長"),w?fmt(Math.max(0,G.length(w.a,w.b)-o.offset-o.width/2)):"—")+
    t('<p class="tip">「離起點」為開口<b>中心</b>到牆起點的距離。上面列出開口兩側剩餘牆長，方便預留門邊傢俬空間。</p>')+inspectorActions();
 }else if(s.kind==="furniture"){
  html='<div class="item-summary"><strong>'+esc(o.name)+'</strong><small>'+(o.locked?t("🔒 已鎖定位置"):t("可拖動及修改尺寸"))+'</small></div>'+
    t('<div class="field"><label for="objName">傢俬名稱</label><input id="objName" data-prop="name" data-grapheme-max="80" value="')+esc(o.name)+'"></div>'+
    '<h3>'+t('實際尺寸（米）').replace(/(?:（米）|\s*\(m\))$/,'')+' ('+unitLabel()+')</h3><div class="fields3"'+(unit==="ft-in"?' style="grid-template-columns:1fr"':'')+'>'+field(t("闊 (m)"),"w",o.w)+field(t("深 (m)"),"d",o.d)+field(t("高 (m)"),"h",o.h)+'</div>'+
    t('<h3>擺放位置</h3><div class="fields2">')+field(t("中心 X"),"x",o.x)+field(t("中心 Y"),"y",o.y)+field(t("旋轉 (°)"),"rotation",G.round(o.rotation*180/Math.PI,1),"1")+
    t('<div class="field"><label for="colorInput">顏色</label><input id="colorInput" data-prop="color" type="color" value="')+esc(o.color)+'"></div></div>'+
    '<div class="color-swatches" role="group" aria-label="'+esc(t("Preset colors"))+'">'+SWATCHES.map(hex=>'<button type="button" class="swatch'+(String(o.color).toLowerCase()===hex?' active':'')+'" data-swatch="'+hex+'" aria-label="'+hex+'" aria-pressed="'+String(String(o.color).toLowerCase()===hex)+'" style="background:'+hex+'"></button>').join("")+'</div>'+
    row(t("底面積"),area(o.w*o.d))+
    t('<h3>傢俬與牆身的邊緣距離</h3>')+
    (m.walls.length?G.furnitureClearances(o,m.walls).slice(0,4).map(g=>row(t("第 ")+g.index+t(" 幅牆"), fmt(g.distance))).join(""):t('<p class="tip">先畫牆，才可計算與牆身的距離。</p>'))+
    t('<p class="tip">顯示傢俬外邊緣與牆面的最短平面距離（包括牆厚），不包括門扇開啟及實際施工誤差。</p>')+
    t('<div class="secondary-actions"><button class="primary" data-act="move">✥ 在圖則上移動</button><button class="')+(o.locked?"lock":"ghost")+'" data-act="lock">'+(o.locked?t("🔓 解除鎖定"):t("🔒 鎖定傢俬"))+t('</button><button data-act="rotate">⟳ 旋轉 90°</button><button data-act="duplicate">複製</button></div>')+inspectorActions();
 }else{
  html=t('<div class="item-summary"><strong>量度線</strong><small>兩點直線距離</small></div>')+row(t("量度結果"),fmt(G.length(o.a,o.b)))+
    '<div class="fields2">'+field(t("起點 X"),"ax",o.a.x)+field(t("起點 Y"),"ay",o.a.y)+field(t("終點 X"),"bx",o.b.x)+field(t("終點 Y"),"by",o.b.y)+'</div>'+inspectorActions();
 }
 box.innerHTML=html;
}
function showDialog(id){const d=$(id);if(!d.open)d.showModal();}
const clientStatusLabel=status=>t(({draft:"草稿",active:"進行中",completed:"已完成",archived:"已封存"})[status]||"草稿");
function showClient(){const c=G.cleanClient(model().client);$("projectsDialog").close();$("clientName").value=c.client;$("clientReference").value=c.reference;$("clientStatus").value=c.status;$("clientNotes").value=c.notes;showDialog("clientDialog");}
function saveClient(){commit(()=>{model().client=G.cleanClient({client:$("clientName").value.trim(),reference:$("clientReference").value.trim(),status:$("clientStatus").value,notes:$("clientNotes").value});});$("clientDialog").close();refresh();}
function renderProjects(){
 const box=$("projectList"),query=$("projectSearch").value.trim().toLocaleLowerCase(),filter=$("projectStatus").value;box.textContent="";
 for(const p of state.projects){const client=G.cleanClient(p.data.client);if(filter&&client.status!==filter||query&&![p.name,client.client,client.reference].some(s=>s.toLocaleLowerCase().includes(query)))continue;
  const item=document.createElement("div");item.className="project-item"+(p.id===state.activeId?" current":"");
  const txt=document.createElement("div");txt.className="project-text";
  const name=document.createElement("strong");name.textContent=p.name;const sub=document.createElement("small");sub.textContent=(p.id===state.activeId?t("目前使用 · "):"")+p.data.walls.length+t(" 幅牆 · ")+p.data.furniture.length+t(" 件傢俬");
  if(client.client||client.reference)sub.textContent+=" · "+[client.client,client.reference,clientStatusLabel(client.status)].filter(Boolean).join(" · ");
  txt.append(name,sub);const buttons=document.createElement("div");buttons.className="buttons";
  if(p.id!==state.activeId){const b=document.createElement("button");b.textContent=t("開啟");b.onclick=()=>switchProject(p.id);buttons.append(b);}
  const dup=document.createElement("button");dup.textContent=t("複製專案");dup.dataset.action="duplicate-project";dup.dataset.projectId=p.id;dup.onclick=()=>duplicateProject(p.id);buttons.append(dup);
  const remove=document.createElement("button");remove.textContent=t("刪除");remove.className="danger";remove.disabled=state.projects.length===1;
  remove.onclick=()=>{if(!confirm(t("永久刪除「")+p.name+t("」？此操作無法復原，建議先匯出 JSON。")))return;
   state.projects=state.projects.filter(v=>v.id!==p.id);if(p.id===state.activeId){state.activeId=state.projects[0].id;clearUndo();fit();}
   saveNow();renderProjects();refresh();
  };
  buttons.append(remove);item.append(txt,buttons);box.append(item);
 }
 if(!box.children.length)box.textContent=t("沒有符合搜尋的專案");
 if(storageConflict){const note=document.createElement("p");note.className="muted";note.textContent=t("Another editor is open or changed local storage. Export your work, then close other editors and reload.");const backup=document.createElement("button");backup.id="conflictBackup";backup.textContent=t("Download unsaved editor backup");backup.onclick=()=>downloadText(JSON.stringify(state,null,2),"application/json","easy3dhome-unsaved-editor.json");box.prepend(note,backup);}
 if(recoveryRaw!==null){const recover=document.createElement("button");recover.id="recoveryBackup";recover.textContent=t("Download recovery backup");recover.onclick=()=>downloadText(recoveryRaw,"application/json","easy3dhome-local-recovery.json");box.prepend(recover);}
}
function switchProject(id){
 if(!state.projects.some(p=>p.id===id))return;
 saveNow();state.activeId=id;clearUndo();saveNow();$("projectsDialog").close();fit();refresh();
 toast(t("已載入專案：")+active().name);
}
function projectCapacity(){if(state.projects.length<MAX_LOCAL_PROJECTS)return true;alert(t("Local project limit"));return false;}
function duplicateProject(id){
 const source=state.projects.find(p=>p.id===id);if(!source||!projectCapacity())return;
 const suffix=t(" 副本"),taken=new Set(state.projects.map(p=>p.name));
 let name=G.clipText(source.name,Math.max(0,80-suffix.length))+suffix;
 for(let n=2;taken.has(name);n++){const tail=suffix+" "+n;name=G.clipText(source.name,Math.max(0,80-tail.length))+tail;}
 const copy=JSON.parse(JSON.stringify(source));
 copy.id=G.uid();copy.name=name;copy.data.name=name;copy.cloudRef=null;
 copy.createdAt=new Date().toISOString();copy.updatedAt=copy.createdAt;
 copy.versions=(copy.versions||[]).map(v=>({...v,id:G.uid()}));
 const before=state.projects,beforeActive=state.activeId;
 state.projects=[...state.projects,copy];state.activeId=copy.id;saveNow();
 if($("saveStatus").classList.contains("error")){state.projects=before;state.activeId=beforeActive;renderProjects();refresh();return;}
 clearUndo();$("projectsDialog").close();fit();refresh();
 toast(t("已複製專案：")+name);
}
function createProject(demoMode=false){
 if(!projectCapacity())return;
 const p=newProject(demoMode?G.demo():G.empty());
 state.projects.push(p);state.activeId=p.id;clearUndo();saveNow();$("projectsDialog").close();fit();refresh();
 toast(demoMode?t("已新增示範圖則"):t("已新增空白平面圖"));
}
function currencyAmount(cents,currency){return new Intl.NumberFormat(window.EasyHomeI18n.locale,{style:"currency",currency,minimumFractionDigits:currency==="JPY"?0:2,maximumFractionDigits:currency==="JPY"?0:2}).format(cents/100);}
function downloadText(content,type,name){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function shoppingTotals(){const s=G.shoppingSummary(model());$("shoppingTotal").textContent=t("已定價合計")+" "+currencyAmount(s.total,s.currency)+" · "+t("未定價件數")+": "+s.unpriced;}
function renderShopping(){
 const s=G.shoppingSummary(model()),box=$("shoppingRows");$("shoppingCurrency").value=s.currency;box.replaceChildren();
 for(const row of s.rows){const line=document.createElement("div");line.className="report-row";
 const desc=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small");name.textContent=row.name;detail.textContent=[row.w,row.d,row.h].map(fmt).join(" × ")+" · "+t("數量")+": "+row.count;desc.append(name,detail);
 const price=document.createElement("input");price.type="number";price.min="0";price.max="10000000";price.step=s.currency==="JPY"?"1":".01";price.inputMode="decimal";price.value=row.price===null?"":String(row.price/100);price.placeholder=t("未定價");price.setAttribute("aria-label",row.name+" "+t("單價"));
 const total=document.createElement("span");total.className="report-subtotal";total.textContent=row.total===null?"—":currencyAmount(row.total,s.currency);
 const priceWrap=document.createElement("div"),status=document.createElement("small");priceWrap.style.minWidth="0";status.id="shopping-input-status-"+G.uid();status.setAttribute("role","status");status.className="muted";price.setAttribute("aria-describedby",status.id);priceWrap.append(price,status);
 const syncPrice=()=>{const cents=G.cleanShopping(model().shopping).prices[row.key]??null;price.value=cents===null?"":String(cents/100);total.textContent=cents===null?"—":currencyAmount(cents*row.count,s.currency);};
 price.onchange=()=>{const value=price.value.trim(),n=Number(value);if(!price.checkValidity()||(value!==""&&!Number.isFinite(n))){syncPrice();status.textContent=t("Invalid value; previous value restored.");return;}commit(()=>{const shop=G.cleanShopping(model().shopping);if(value==="")delete shop.prices[row.key];else shop.prices[row.key]=Math.round(n*100);model().shopping=shop;});syncPrice();status.textContent="";shoppingTotals();};
 line.append(desc,priceWrap,total);box.append(line);}
 if(!s.rows.length)box.textContent=t("沒有傢俬");shoppingTotals();
}
function showShopping(){$("projectsDialog").close();renderShopping();showDialog("shoppingDialog");}
function shoppingCsv(){const s=G.shoppingSummary(model()),rows=[["Name","Width (m)","Depth (m)","Height (m)","Quantity","Currency","Unit price","Subtotal"],...s.rows.map(r=>[r.name,r.w,r.d,r.h,r.count,s.currency,r.price===null?"":r.price/100,r.total===null?"":r.total/100])];downloadText("\uFEFF"+rows.map(r=>r.map(G.csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8","easy3dhome-shopping.csv");}
function budgetTotals(){const s=G.budgetSummary(model()),box=$("budgetSummary");box.innerHTML=row(t("工程合計"),currencyAmount(s.work,s.currency))+row(t("傢俬合計"),currencyAmount(s.furniture,s.currency))+row(t("預備金"),currencyAmount(s.contingency,s.currency))+row(t("預算合計"),currencyAmount(s.total,s.currency))+row(t("未定價項目"),s.unpriced);}
function renderBudget(){const b=G.cleanBudget(model().budget),box=$("budgetRows");box.replaceChildren();$("budgetContingency").value=b.contingency;const note=$("budgetContingencyStatus");if(note)note.textContent="";
 for(const item of b.rows){const wrap=document.createElement("div");wrap.className="report-row budget-row";
 for(const [key,label,type,value] of [["name",t("工程項目"),"text",item.name],["qty",t("數量"),"number",item.qty],["cost",t("單價"),"number",item.cost===null?"":item.cost/100]]){const field=document.createElement("div"),l=document.createElement("label"),input=document.createElement("input");field.className="field";l.textContent=label;input.type=type;input.value=String(value);input.dataset.budgetProp=key;input.setAttribute("aria-label",label);if(type==="number"){input.min="0";input.step=key==="cost"&&G.cleanShopping(model().shopping).currency==="JPY"?"1":"0.01";input.max=key==="qty"?"100000":"10000000";input.required=key==="qty";}else input.maxLength=80;
 const status=document.createElement("small");status.id="budget-input-status-"+G.uid();status.className="muted";status.setAttribute("role","status");input.setAttribute("aria-describedby",status.id);
 const syncInput=()=>{const r=G.cleanBudget(model().budget).rows.find(r=>r.id===item.id);if(r)input.value=key==="cost"?(r.cost===null?"":String(r.cost/100)):String(r[key]);};
 input.onchange=()=>{if(type==="number"&&(!input.checkValidity()||(input.value!==""&&!Number.isFinite(Number(input.value))))){syncInput();status.textContent=t("Invalid value; previous value restored.");return;}commit(()=>{const b=G.cleanBudget(model().budget),r=b.rows.find(r=>r.id===item.id);if(!r)return;r[key]=key==="name"?input.value.trim():key==="qty"?Number(input.value):input.value===""?null:Math.round(Number(input.value)*100);model().budget=b;});syncInput();status.textContent="";budgetTotals();};field.append(l,input,status);wrap.append(field);}
 const del=document.createElement("button");del.className="danger";del.textContent=t("刪除");del.onclick=()=>{commit(()=>{const b=G.cleanBudget(model().budget);b.rows=b.rows.filter(r=>r.id!==item.id);model().budget=b;});renderBudget();};wrap.append(del);box.append(wrap);}
 budgetTotals();}
function showBudget(){$("projectsDialog").close();renderBudget();showDialog("budgetDialog");}
function budgetCsv(){const s=G.budgetSummary(model()),rows=[["Item","Quantity","Currency","Unit cost","Subtotal"],...s.rows.map(r=>[r.name,r.qty,s.currency,r.cost===null?"":r.cost/100,r.total===null?"":r.total/100]),["Furniture","",s.currency,"",s.furniture/100],["Contingency",s.rate+"%",s.currency,"",s.contingency/100],["Total","",s.currency,"",s.total/100],["Unpriced count",s.unpriced]];downloadText("\uFEFF"+rows.map(r=>r.map(G.csvCell).join(",")).join("\r\n"),"text/csv;charset=utf-8","easy3dhome-budget.csv");}
let brandDraftLogo="";
function updateBrandLogo(){const img=$("brandLogoPreview");img.hidden=!brandDraftLogo;if(brandDraftLogo)img.src=brandDraftLogo;else img.removeAttribute("src");}
function showBrand(){const b=G.cleanBrand(model().brand);$("projectsDialog").close();$("brandCompany").value=b.company;$("brandTitle").value=b.title;$("brandColor").value=b.color;brandDraftLogo=b.logo;$("brandLogo").value="";$("brandRights").checked=false;$("brandSave").disabled=true;$("brandStatus").textContent="";updateBrandLogo();showDialog("brandDialog");}
async function loadBrandLogo(e){const f=e.target.files?.[0];if(!f)return;if(f.size>5000000||!["image/jpeg","image/png","image/webp"].includes(f.type)){$("brandStatus").textContent=t("圖片無效或太大");return;}const u=URL.createObjectURL(f);try{const img=new Image();img.src=u;await img.decode();if(img.naturalWidth*img.naturalHeight>25000000)throw Error("size");const c=document.createElement("canvas"),s=Math.min(1,400/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);const data=c.toDataURL("image/jpeg",.82);if(data.length>160000)throw Error("size");brandDraftLogo=data;updateBrandLogo();$("brandStatus").textContent="";}catch(err){$("brandStatus").textContent=t("圖片無效或太大");}finally{URL.revokeObjectURL(u);}}
function saveBrand(){if(!$("brandRights").checked)return;commit(()=>{model().brand=G.cleanBrand({company:$("brandCompany").value.trim(),title:$("brandTitle").value.trim(),color:$("brandColor").value,logo:brandDraftLogo});});$("brandDialog").close();}
function pdfCanvas(){
 const paper=$("pdfPaper").value,ratio=Number($("pdfScale").value),mm=paper==="A3"?[420,297]:[297,210],ppm=200/25.4,w=Math.round(mm[0]*ppm),h=Math.round(mm[1]*ppm);
 const out=document.createElement("canvas");out.width=w;out.height=h;const c=out.getContext("2d"),margin=Math.round(12*ppm),top=Math.round(30*ppm),bottom=Math.round(24*ppm),pw=w-2*margin,ph=h-top-bottom;
 const m=model(),b=G.getBounds(m,ui.floor),s=1000*ppm/ratio;const fits=(b.width+.8)*s<=pw&&(b.height+.8)*s<=ph;
 c.fillStyle="#fff";c.fillRect(0,0,w,h);const branded=$("pdfBrand").checked,brand=G.cleanBrand(model().brand);c.fillStyle=branded?brand.color:"#172b2a";c.font="bold "+Math.round(4.5*ppm)+"px system-ui";c.fillText((branded&&brand.company?brand.company:"Easy3DHome")+" · "+(branded&&brand.title?brand.title:active().name.slice(0,55)),margin,Math.round(11*ppm),w-2*margin-(branded&&brand.logo?40*ppm:0));
 if(branded&&brand.logo){const img=getTraceImage(brand.logo);if(img.complete&&img.naturalWidth){const scale=Math.min(35*ppm/img.naturalWidth,16*ppm/img.naturalHeight);c.drawImage(img,w-margin-img.naturalWidth*scale,6*ppm,img.naturalWidth*scale,img.naturalHeight*scale);}}
 c.fillStyle="#172b2a";
 c.font=Math.round(3.3*ppm)+"px system-ui";c.fillText(floorLabel(ui.floor)+"   |   "+paper+"   |   1:"+ratio+"   |   "+new Date().toISOString().slice(0,10),margin,Math.round(18*ppm));
 if(branded){const client=G.cleanClient(model().client),summary=G.budgetSummary(model());c.font=Math.round(3*ppm)+"px system-ui";c.fillText([active().name,client.client,client.reference,summary.unpriced? t("已定價合計"):t("預算合計"),currencyAmount(summary.total,summary.currency)].filter(Boolean).join(" · "),margin,Math.round(24*ppm),w-2*margin-(brand.logo?40*ppm:0));}
 if(fits){
  const printMagnification=2,surface={clientWidth:pw/printMagnification,clientHeight:ph/printMagnification},old=document.documentElement.dataset.theme;document.documentElement.dataset.theme="light";
  try{c.save();c.translate(margin,top);c.beginPath();c.rect(0,0,pw,ph);c.clip();c.scale(printMagnification,printMagnification);const logicalScale=s/printMagnification;R.draw(surface,c,m,{...ui,mode:"2d",unit:"m",selected:null,pending:null,cursor:null,drag:null,view:{scale:logicalScale,panX:-b.cx*logicalScale,panY:-b.cy*logicalScale},floor:ui.floor,dimensions:true,avoidLabelOverlap:true,planDecorations:true});c.restore();}finally{document.documentElement.dataset.theme=old;}
 }else{c.fillStyle="#a52131";c.fillText(t("圖則太大，請選較小比例或較大紙張。"),margin,top+30);}
 const y=h-Math.round(14*ppm),bar=50*ppm;c.strokeStyle="#172b2a";c.lineWidth=2;c.beginPath();c.moveTo(margin,y);c.lineTo(margin+bar,y);c.moveTo(margin,y-12);c.lineTo(margin,y+12);c.moveTo(margin+bar,y-12);c.lineTo(margin+bar,y+12);c.stroke();
 c.font=Math.round(3*ppm)+"px system-ui";c.fillStyle="#172b2a";c.fillText("50 mm calibration · Print at 100% · Verify dimensions on site",margin,y-18,w-2*margin);
 return {out,mm,fits};
}
function renderPdf(){const p=pdfCanvas(),preview=$("pdfPreview");preview.width=1000;preview.height=Math.round(1000*p.out.height/p.out.width);preview.getContext("2d").drawImage(p.out,0,0,preview.width,preview.height);$("pdfStatus").textContent=t(p.fits?"圖則已按比例置中。":"圖則太大，請選較小比例或較大紙張。");$("pdfDownload").disabled=!p.fits;}
function makePdf(jpeg,w,h,mm){
 const enc=new TextEncoder(),chunks=[],offsets=[0];let size=0;
 const add=x=>{const b=typeof x==="string"?enc.encode(x):x;chunks.push(b);size+=b.length;};
 const obj=(id,body)=>{offsets[id]=size;add(id+" 0 obj\n");add(body);add("\nendobj\n");};
 const wp=(mm[0]*72/25.4).toFixed(4),hp=(mm[1]*72/25.4).toFixed(4);add("%PDF-1.4\n%Easy3DHome\n");obj(1,"<< /Type /Catalog /Pages 2 0 R >>");obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");obj(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+wp+" "+hp+"] /Resources << /XObject << /Plan 4 0 R >> >> /Contents 5 0 R >>");
 offsets[4]=size;add("4 0 obj\n<< /Type /XObject /Subtype /Image /Width "+w+" /Height "+h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.length+" >>\nstream\n");add(jpeg);add("\nendstream\nendobj\n");
 const content="q "+wp+" 0 0 "+hp+" 0 0 cm /Plan Do Q\n";obj(5,"<< /Length "+enc.encode(content).length+" >>\nstream\n"+content+"endstream");const start=size;add("xref\n0 6\n0000000000 65535 f \n");for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,"0")+" 00000 n \n");add("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n");return new Blob(chunks,{type:"application/pdf"});
}
async function downloadPdf(){const b=G.cleanBrand(model().brand);if($("pdfBrand").checked&&b.logo){const img=getTraceImage(b.logo);try{await img.decode();}catch(e){$("pdfStatus").textContent=t("PDF 產生失敗");return;}}const p=pdfCanvas();if(!p.fits)return;const button=$("pdfDownload");button.disabled=true;try{const jpeg=await new Promise(resolve=>p.out.toBlob(resolve,"image/jpeg",.94));if(!jpeg)throw Error("JPEG");const blob=makePdf(new Uint8Array(await jpeg.arrayBuffer()),p.out.width,p.out.height,p.mm),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="easy3dhome-floor-plan.pdf";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){$("pdfStatus").textContent=t("PDF 產生失敗");}finally{button.disabled=false;}}
let traceDraft=null,tracePoints=[],traceSource=null,traceExisting=null;const traceImages=new Map();
function getTraceImage(data){if(traceImages.has(data))return traceImages.get(data);if(traceImages.size>=8)traceImages.delete(traceImages.keys().next().value);const image=new Image();image.onload=render;image.src=data;traceImages.set(data,image);return image;}
function paintTracePreview(){const c=$("tracePreview"),ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);if(!traceSource)return;ctx.drawImage(traceSource,0,0,c.width,c.height);ctx.strokeStyle="#ea492d";ctx.fillStyle="#ea492d";ctx.lineWidth=3;if(tracePoints.length===2){ctx.beginPath();ctx.moveTo(tracePoints[0].x,tracePoints[0].y);ctx.lineTo(tracePoints[1].x,tracePoints[1].y);ctx.stroke();}for(const p of tracePoints){ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);ctx.fill();}}
const traceFields=["traceDistance","traceOpacity","traceX","traceY"];
function clearTraceValidation(){for(const id of traceFields)$(id).removeAttribute("aria-invalid");}
function validateTraceFields(){let invalid=false;for(const id of traceFields){const el=$(id);if(id==="traceDistance"&&!traceDraft){el.removeAttribute("aria-invalid");continue;}const ok=el.checkValidity()&&el.value.trim()!==""&&Number.isFinite(Number(el.value));el.setAttribute("aria-invalid",String(!ok));invalid||=!ok;}if(invalid)$("traceStatus").textContent=t("Check trace distance, opacity and offsets. Values are outside the allowed range or missing.");return !invalid;}
function showTrace(){
 clearTraceValidation();
 $("projectsDialog").close();traceExisting=(model().traces||[]).find(q=>q.floor===ui.floor)||null;traceDraft=null;tracePoints=[];traceSource=null;$("traceFile").value="";$("traceApply").disabled=!traceExisting;$("traceRemove").disabled=!traceExisting;
 $("traceOpacity").value=Math.round((traceExisting?.opacity??.4)*100);$("traceX").value=traceExisting?.x??0;$("traceY").value=traceExisting?.y??0;$("traceDistance").value=3;$("traceStatus").textContent=traceExisting?t("已儲存圖片，可調整位置與透明度。"):t("請點選兩個不同位置");
 const c=$("tracePreview");c.width=600;c.height=300;paintTracePreview();
 if(traceExisting){const img=getTraceImage(traceExisting.data);const loaded=()=>{traceSource=img;c.width=Math.min(900,img.naturalWidth);c.height=Math.round(c.width*img.naturalHeight/img.naturalWidth);paintTracePreview();};if(img.complete&&img.naturalWidth)loaded();else img.addEventListener("load",loaded,{once:true});}
 showDialog("traceDialog");
}
function restoreTraceAfterFailedUpload(){
 $("traceStatus").textContent=t("圖片無效或太大");
 if(!traceExisting)return;
 traceDraft=null;tracePoints=[];$("traceApply").disabled=false;
 const img=getTraceImage(traceExisting.data);
 const restore=()=>{traceSource=img;const c=$("tracePreview");c.width=Math.min(900,img.naturalWidth);c.height=Math.round(c.width*img.naturalHeight/img.naturalWidth);paintTracePreview();};
 if(img.complete&&img.naturalWidth)restore();else img.addEventListener("load",restore,{once:true});
}
async function loadTraceFile(file){
 traceDraft=null;traceSource=null;tracePoints=[];$("traceApply").disabled=true;
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>10000000){restoreTraceAfterFailedUpload();return;}
 let bytes;try{bytes=await file.arrayBuffer();}catch{restoreTraceAfterFailedUpload();return;}
 if(!G.imageLooksComplete(bytes,file.type)){restoreTraceAfterFailedUpload();return;}
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error("size");
 const c=document.createElement("canvas"),scale=Math.min(1,1400/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
 const data=c.toDataURL("image/jpeg",.72);if(data.length>450000)throw Error("size");traceDraft={data};traceSource=c;const p=$("tracePreview");p.width=Math.min(900,c.width);p.height=Math.round(p.width*c.height/c.width);paintTracePreview();$("traceStatus").textContent=t("請點選兩個不同位置");
 }catch(err){restoreTraceAfterFailedUpload();}finally{URL.revokeObjectURL(url);}
}
async function loadTrace(e){
 const file=e.target.files?.[0];if(!file)return;
 return loadTraceFile(file);
}
function selectTracePoint(e){if(!traceDraft)return;const c=$("tracePreview"),r=c.getBoundingClientRect();if(tracePoints.length===2)tracePoints=[];tracePoints.push({x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height});paintTracePreview();const ready=tracePoints.length===2&&Math.hypot(tracePoints[0].x-tracePoints[1].x,tracePoints[0].y-tracePoints[1].y)>=2;$("traceApply").disabled=!ready;$("traceStatus").textContent=t(ready?"比例校準完成":"請點選兩個不同位置");}
function applyTrace(){if(!validateTraceFields())return;const x=Number($("traceX").value),y=Number($("traceY").value),opacity=Number($("traceOpacity").value)/100;let q;
 if(traceDraft&&tracePoints.length===2){const distance=Number($("traceDistance").value),c=$("tracePreview"),d=Math.hypot(tracePoints[0].x-tracePoints[1].x,tracePoints[0].y-tracePoints[1].y);if(!(distance>=.01&&distance<=1000&&d>=2)){$("traceStatus").textContent=t("請點選兩個不同位置");return;}const s=distance/d;q={floor:ui.floor,data:traceDraft.data,w:c.width*s,h:c.height*s,x:x-tracePoints[0].x*s,y:y-tracePoints[0].y*s,opacity};}else if(traceExisting)q={...traceExisting,x,y,opacity};else return;
 if(Math.abs(q.x)>1000||Math.abs(q.y)>1000){$("traceStatus").textContent=t("Check trace distance, opacity and offsets. Values are outside the allowed range or missing.");return;}
 const cleaned=G.cleanTraces([q],model().floorCount);if(!cleaned.length){$("traceStatus").textContent=t("圖片尺寸超出限制");return;}commit(()=>{model().traces=G.cleanTraces([...(model().traces||[]).filter(q=>q.floor!==ui.floor),...cleaned],model().floorCount);});$("traceDialog").close();ui.mode="2d";fit();refresh();toast(t("已載入描繪圖片"));
}
// Bluetooth laser meter & LiDAR scan / WebXR AR integration
const isIOSDevice=()=>/iPad|iPhone|iPod/.test(navigator.userAgent||"")||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const btState={device:null,connecting:false,chars:[],commandChar:null,readings:[],latest:null,chainPoint:null,chainStart:null,chainCount:0,chainContext:null};
function updateBtCapabilities(){
 const hasBle=!!(navigator.bluetooth&&typeof navigator.bluetooth.requestDevice==="function");
 const banner=$("btCapBanner");
 if(hasBle&&window.isSecureContext){
  banner.className="sensor-banner";
  banner.textContent=t("Web Bluetooth 已就緒：可連接 Leica DISTO、Bosch GLM／PLR 或 BLE 測距儀；亦可用藍牙鍵盤模式直接輸入。");
  $("btConnect").disabled=btState.connecting;
 }else if(!window.isSecureContext){
  banner.className="sensor-banner warn";
  banner.textContent=t("目前非 HTTPS 安全環境，瀏覽器已停用 Web Bluetooth。仍可使用下方鍵盤模式或手動輸入讀數。");
  $("btConnect").disabled=true;
 }else if(isIOSDevice()){
  banner.className="sensor-banner warn";
  banner.textContent=t("iPhone／iPad Safari 未開放 Web Bluetooth；請使用藍牙測距儀的鍵盤（HID）模式直接輸入下方欄位、貼上讀數，或以 Bluefy／WebBLE 瀏覽器開啟以連接 GATT。");
  $("btConnect").disabled=true;
 }else{
  banner.className="sensor-banner warn";
  banner.textContent=t("此瀏覽器不支援 Web Bluetooth（建議使用 Chrome／Edge，或透過下方藍牙鍵盤模式與手動輸入）。");
  $("btConnect").disabled=true;
 }
}
function syncBtChainUI(){
 const isChain=$("btApplyTarget").value==="chain-wall";
 $("btChainBox").hidden=!isChain;
 const pt=btState.chainPoint;
 $("btChainInfo").value=pt?"("+G.round(pt.x,2).toFixed(2)+", "+G.round(pt.y,2).toFixed(2)+")":"(0.00, 0.00)";
 $("btChainClose").disabled=!(btState.chainStart&&btState.chainPoint&&btState.chainCount>=2&&G.length(btState.chainStart,btState.chainPoint)>=.1);
}
function renderBluetoothLog(){
 const latest=btState.latest;
 $("btLatestValue").textContent=latest?fmt(latest.meters):"—";
 $("btLatestMeta").textContent=latest?G.round(latest.meters,3)+" m · "+latest.source+(latest.format?" ("+latest.format+")":""):"";
 $("btApplyNow").disabled=!latest;
 const box=$("btHistory");box.replaceChildren();
 if(!btState.readings.length){const p=document.createElement("p");p.className="muted";p.textContent=t("尚未有量度讀數");box.append(p);return;}
 for(const item of btState.readings){
  const row=document.createElement("div");row.className="project-item";
  const txt=document.createElement("div");txt.className="project-text";
  const title=document.createElement("strong");title.textContent=fmt(item.meters);
  const sub=document.createElement("small");sub.textContent=item.source+" · "+G.round(item.meters,3)+" m · "+item.at.slice(11,19);
  txt.append(title,sub);
  const btns=document.createElement("div");btns.className="buttons";
  const apply=document.createElement("button");apply.type="button";apply.textContent=t("套用讀數");
  apply.onclick=()=>{btState.latest=item;renderBluetoothLog();applyBluetoothReading(item.meters);};
  btns.append(apply);row.append(txt,btns);box.append(row);
 }
}
function applyBluetoothReading(meters){
 if(!Number.isFinite(meters)||meters<.01||meters>1000)return false;
 const target=$("btApplyTarget").value;
 try{
  if(target==="trace-distance"){
   $("bluetoothDialog").close();
   showTrace();
   $("traceDistance").value=String(G.round(meters,4));
   toast(t("已將藍牙讀數填入平面圖校準距離：")+fmt(meters));
   return true;
  }
  if(target==="measure-line"){
   if(!objectCapacity("measurements"))return false;
   const center=R.toWorld({x:canvas.clientWidth/2,y:canvas.clientHeight/2},ui.view,canvas.clientWidth,canvas.clientHeight);
   const mLine={id:G.uid(),a:G.point(G.round(center.x-meters/2,3),G.round(center.y,3)),b:G.point(G.round(center.x+meters/2,3),G.round(center.y,3)),floor:ui.floor};
   commit(()=>model().measurements.push(mLine));
   setSelection("measurement",mLine.id,false);refresh();
   toast(t("已建立量度線：")+fmt(meters));
   return true;
  }
  if(target==="chain-wall"){
   if(meters<.1){toast(t("牆最少需要 0.1 米"));return false;}
   if(!objectCapacity("walls"))return false;
   const context=state.activeId+":"+ui.floor;
   if(btState.chainContext!==context)resetBluetoothChain();
   if(!btState.chainPoint){
    const b=floorWallBounds(model(),ui.floor);
    const start=b?G.point(G.round(b.maxX+1,2),G.round(b.minY,2)):G.point(0,0);
    btState.chainStart=start;btState.chainPoint=start;btState.chainContext=context;
   }
   const deg=Number($("btChainAngle").value)||0,rad=deg*Math.PI/180;
   const a=btState.chainPoint;
   const bPt=G.point(G.round(a.x+Math.cos(rad)*meters,3),G.round(a.y+Math.sin(rad)*meters,3));
   if(Math.max(Math.abs(a.x),Math.abs(a.y),Math.abs(bPt.x),Math.abs(bPt.y))>1000){
    toast(t("Reading would place the wall outside the plan limits."));return false;
   }
   const w=G.wall([a.x,a.y],[bPt.x,bPt.y],{height:model().wallHeight,thickness:model().wallThickness,floor:ui.floor});
   commit(()=>model().walls.push(w));
   btState.chainPoint=bPt;btState.chainCount++;
   if($("btChainAutoTurn").checked)$("btChainAngle").value=String((deg+90)%360);
   syncBtChainUI();fit();refresh();
   toast(t("已建牆：")+fmt(meters));
   return true;
  }
  const obj=getObject();
  if(!obj||!ui.selected){toast(t("請先選取牆身、門窗或傢俬，或改用「連續建牆」模式"));return false;}
  if(target==="selected-auto"){
   if(ui.selected.kind==="wall")editNumber("length",G.unitValue(meters,unit));
   else if(ui.selected.kind==="opening")editNumber("width",G.unitValue(meters,unit));
   else if(ui.selected.kind==="furniture")editNumber("w",G.unitValue(meters,unit));
   else{
    const len=G.length(obj.a,obj.b)||1,ux=(obj.b.x-obj.a.x)/len,uy=(obj.b.y-obj.a.y)/len;
    commit(()=>{obj.b=G.point(G.round(obj.a.x+ux*meters,3),G.round(obj.a.y+uy*meters,3));});
   }
   refresh();toast(t("已套用尺寸：")+fmt(meters));return true;
  }
  if(["furniture-w","furniture-d","furniture-h"].includes(target)){
   if(ui.selected.kind!=="furniture"){toast(t("請先選取一件傢俬"));return false;}
   editNumber(target.split("-")[1],G.unitValue(meters,unit));refresh();toast(t("已套用尺寸：")+fmt(meters));return true;
  }
  if(target==="opening-width"){
   if(ui.selected.kind!=="opening"){toast(t("請先選取門或窗"));return false;}
   editNumber("width",G.unitValue(meters,unit));refresh();toast(t("已套用尺寸：")+fmt(meters));return true;
  }
 }catch(err){toast(err.message);return false;}
 return false;
}
function closeBluetoothChain(){
 if(!btState.chainStart||!btState.chainPoint||btState.chainCount<2)return;
 if(G.length(btState.chainPoint,btState.chainStart)<.1)return;
 if(!objectCapacity("walls"))return;
 const w=G.wall([btState.chainPoint.x,btState.chainPoint.y],[btState.chainStart.x,btState.chainStart.y],{height:model().wallHeight,thickness:model().wallThickness,floor:ui.floor});
 commit(()=>model().walls.push(w));
 resetBluetoothChain();fit();refresh();toast(t("已封閉房間輪廓；可加門窗及傢俬"));
}
function resetBluetoothChain(){btState.chainStart=null;btState.chainPoint=null;btState.chainCount=0;btState.chainContext=null;syncBtChainUI();}
function recordBluetoothReading(meters,source="BLE",format="",raw=""){
 const entry={id:G.uid(),meters:G.round(meters,4),source,format,raw,at:new Date().toISOString()};
 btState.latest=entry;btState.readings.unshift(entry);if(btState.readings.length>25)btState.readings.length=25;
 if($("bluetoothDialog").open){
  renderBluetoothLog();
  if($("btAutoApply").checked)applyBluetoothReading(entry.meters);
 }
}
function addManualBluetoothReading(){
 const input=$("btQuickInput"),parsed=G.parseBluetoothText(input.value,unit);
 if(!parsed){$("btStatus").textContent=t("無法辨識讀數，請輸入有效長度（例如 3.45 m、345 cm 或 11' 4\"）");return;}
 input.value="";$("btStatus").textContent=t("已記錄讀數：")+fmt(parsed.meters);
 recordBluetoothReading(parsed.meters,"HID",parsed.format,parsed.raw);
}
function onBluetoothNotification(e){
 const ch=e.target;
 if(!btState.chars.includes(ch))return;
 const parsed=G.parseBluetoothPayload(ch.value,{uuid:ch.uuid,protocol:$("btProtocol").value,defaultUnit:unit});
 if(!parsed)return;
 $("btStatus").textContent=t("已接收藍牙讀數：")+fmt(parsed.meters);
 recordBluetoothReading(parsed.meters,"BLE",parsed.format,parsed.raw);
}
function resetBluetoothUI(message){
 for(const ch of btState.chars)ch.removeEventListener("characteristicvaluechanged",onBluetoothNotification);
 btState.device=null;btState.chars=[];btState.commandChar=null;
 $("btConnect").hidden=false;$("btDisconnect").hidden=true;$("btTrigger").hidden=true;
 $("btStatus").textContent=message||t("尚未連線");
}
function disconnectBluetooth(){
 const device=btState.device;
 resetBluetoothUI(t("已中斷藍牙連線"));
 if(device?.gatt?.connected)device.gatt.disconnect();
}
function writeMeterCommand(ch,bytes){
 if(ch.properties.write&&typeof ch.writeValueWithResponse==="function")return ch.writeValueWithResponse(bytes);
 if(ch.properties.writeWithoutResponse&&typeof ch.writeValueWithoutResponse==="function")return ch.writeValueWithoutResponse(bytes);
 return ch.writeValue(bytes);
}
async function triggerBluetoothShot(){
 const ch=btState.commandChar;
 if(!ch||$("btTrigger").disabled)return;
 $("btTrigger").disabled=true;
 try{
  await writeMeterCommand(ch,new Uint8Array([G.BLUETOOTH_PROFILES.leica.triggerByte]));
 }catch(err){$("btStatus").textContent=t("藍牙指令失敗：")+err.message;}
 finally{$("btTrigger").disabled=false;}
}
async function connectBluetooth(){
 if(btState.connecting||btState.device)return;
 if(!(navigator.bluetooth&&typeof navigator.bluetooth.requestDevice==="function")){updateBtCapabilities();return;}
 const profiles=G.BLUETOOTH_PROFILES;
 const readingChannels=new Set([profiles.leica.notify,profiles.bosch.notify,profiles.bosch.legacyNotify,profiles.nordic.notify,profiles.hm10.notify]);
 let device;
 btState.connecting=true;
 $("btConnect").disabled=true;
 try{
  $("btStatus").textContent=t("正在搜尋藍牙測距儀…");
  device=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:profiles.optionalServices});
  btState.device=device;
  if(!device.gatt)throw new Error(t("This device does not expose a Bluetooth LE measurement connection."));
  device.addEventListener("gattserverdisconnected",()=>{
   if(btState.device===device)resetBluetoothUI(t("藍牙測距儀已中斷連線"));
  },{once:true});
  const server=await device.gatt.connect();
  const services=await server.getPrimaryServices();
  let commandChar=null,boschChar=null;
  for(const svc of services){
   let chars=[];try{chars=await svc.getCharacteristics();}catch{continue;}
   for(const c of chars){
    const u=String(c.uuid||"").toLowerCase();
    if(u===profiles.leica.command&&(c.properties.write||c.properties.writeWithoutResponse))commandChar=c;
    if(!readingChannels.has(u)||!(c.properties.notify||c.properties.indicate))continue;
    try{await c.startNotifications();}catch{continue;}
    if(btState.device!==device)return;
    btState.chars.push(c);
    c.addEventListener("characteristicvaluechanged",onBluetoothNotification);
    if(u===profiles.bosch.notify&&(c.properties.write||c.properties.writeWithoutResponse))boschChar=c;
   }
  }
  if(btState.device!==device)return;
  if(!btState.chars.length)throw new Error(t("No supported measurement channel. Try keyboard input or enter a reading."));
  if(boschChar)await writeMeterCommand(boschChar,new Uint8Array(profiles.bosch.autoSyncFrame));
  if(btState.device!==device)return;
  btState.commandChar=btState.chars.some(c=>c.uuid.toLowerCase()===profiles.leica.notify)?commandChar:null;
  $("btConnect").hidden=true;$("btDisconnect").hidden=false;$("btTrigger").hidden=!btState.commandChar;
  $("btStatus").textContent=t("已連線：")+(device.name||t("藍牙測距儀"))+" ("+btState.chars.length+" "+t("個監聽通道")+")";
 }catch(err){
  if(btState.device===device){
   resetBluetoothUI(t("藍牙連線失敗：")+(err?.message||err));
   if(device.gatt?.connected)device.gatt.disconnect();
  }else if(!device&&err?.name==="NotFoundError")$("btStatus").textContent=t("已取消選擇裝置");
  else if(!device)$("btStatus").textContent=t("藍牙連線失敗：")+(err?.message||err);
 }finally{
  btState.connecting=false;
  updateBtCapabilities();
 }
}
function showBluetooth(){
 if($("projectsDialog").open)$("projectsDialog").close();
 if(btState.chainContext!==state.activeId+":"+ui.floor)resetBluetoothChain();
 updateBtCapabilities();syncBtChainUI();renderBluetoothLog();
 showDialog("bluetoothDialog");
}

const lidarState={
 scan:null,file:null,fileRead:null,worker:null,workerURL:null,request:0,extracted:null,filename:"",
 xrSession:null,xrHitSource:null,xrPoints:[],lastHitPos:null
};
async function updateLidarCapabilities(){
 const banner=$("lidarCapBanner"),xrBtn=$("lidarStartXr");
 let xrReady=false;
 if(navigator.xr&&window.isSecureContext&&typeof navigator.xr.isSessionSupported==="function"){
  try{xrReady=await navigator.xr.isSessionSupported("immersive-ar");}catch{xrReady=false;}
 }
 xrBtn.hidden=xrBtn.disabled=!xrReady;
 if(xrReady){
  banner.className="sensor-banner";
  banner.textContent=t("此裝置支援 WebXR AR 實景測繪，亦支援直接匯入 iPhone／iPad Pro LiDAR 掃描檔案（OBJ / PLY / GLB / USDA / USDZ / JSON）。");
 }else if(isIOSDevice()){
  banner.className="sensor-banner warn";
  banner.textContent=t("iPhone／iPad Pro LiDAR：請從 Polycam、Scaniverse、3d Scanner App 或 Apple RoomPlan 匯入 3D 掃描檔案，或使用「相機拍照描圖」。Safari 本身未向網頁開放 ARKit LiDAR。");
 }else{
  banner.className="sensor-banner";
  banner.textContent=t("可匯入 iPhone LiDAR／3D 掃描檔案（OBJ / PLY / GLB / STL / XYZ / USDA / USDZ / RoomPlan JSON），或點擊「載入示範 LiDAR 掃描」立即體驗。");
 }
}
function paintLidarPreview(){
 const c=$("lidarPreview"),ctx=c.getContext("2d");
 c.width=640;c.height=360;
 const isLight=document.documentElement.dataset.theme==="light";
 ctx.fillStyle=isLight?"#f3f6f1":"#0a1320";ctx.fillRect(0,0,c.width,c.height);
 const res=lidarState.extracted;
 if(!res||!res.walls.length){
  ctx.fillStyle=isLight?"#576e67":"#7186a2";ctx.font="600 13px system-ui,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(t("選擇 3D 掃描檔案或載入示範掃描以預覽提取結果"),c.width/2,c.height/2);return;
 }
 const b=res.bounds,pad=34,scale=Math.min((c.width-pad*2)/Math.max(.5,b.width),(c.height-pad*2)/Math.max(.5,b.height));
 const sx=x=>c.width/2+(x-b.cx)*scale,sy=y=>c.height/2+(y-b.cy)*scale;
 const pts=res.previewPoints||[];
 ctx.fillStyle=isLight?"rgba(17,104,90,.28)":"rgba(99,200,255,.36)";
 for(let i=0;i<pts.length;i+=2)ctx.fillRect(sx(pts[i])-1,sy(pts[i+1])-1,2.2,2.2);
 ctx.strokeStyle=isLight?"#11685a":"#4fe3c1";ctx.lineWidth=4;ctx.lineCap="round";
 for(const w of res.walls){ctx.beginPath();ctx.moveTo(sx(w.a.x),sy(w.a.y));ctx.lineTo(sx(w.b.x),sy(w.b.y));ctx.stroke();}
 for(const o of res.openings||[]){
  const w=res.walls.find(v=>v.id===o.wallId);if(!w)continue;const len=G.length(w.a,w.b);if(len<.1)continue;
  const p0=G.lerp(w.a,w.b,(o.offset-o.width/2)/len),p1=G.lerp(w.a,w.b,(o.offset+o.width/2)/len);
  ctx.strokeStyle=o.type==="window"?"#6ee6ec":"#ebad68";ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(sx(p0.x),sy(p0.y));ctx.lineTo(sx(p1.x),sy(p1.y));ctx.stroke();
 }
 ctx.strokeStyle=isLight?"rgba(17,104,90,.35)":"rgba(148,183,224,.32)";ctx.lineWidth=1;
 for(const f of res.furniture||[]){
  const corners=G.furnitureCorners(f).map(p=>({x:sx(p.x),y:sy(p.y)}));
  ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.stroke();
 }
}
function lidarOptions(){
 const [sMin,sMax]=$("lidarSliceRange").value.split("-").map(Number);
 return {
  upAxis:$("lidarUpAxis").value,unitScale:$("lidarScale").value,
  mode:$("lidarExtractMode").value,sliceMin:sMin,sliceMax:sMax,autoAlign:$("lidarAutoAlign").checked
 };
}
function renderLidarResult(res,code,error){
 lidarState.extracted=res;
 const ready=!!res?.walls.length;
 $("lidarStats").hidden=!ready;
 for(const id of ["lidarImportMerge","lidarImportReplace","lidarImportNew"])$(id).disabled=!ready;
 if(ready)renderLidarStats();
 else if(code==="binary-usdc")$("lidarStatus").textContent=t("此 USDZ 內含二進位 USDC 幾何；請於 Polycam／Scaniverse／3d Scanner App 匯出 OBJ、PLY、GLB、USDA 或 RoomPlan JSON，即可直接轉為平面圖。");
 else if(error)$("lidarStatus").textContent=t("掃描檔案解析失敗：")+error;
 else $("lidarStatus").textContent=lidarState.file||lidarState.scan?t("未能從掃描檔案提取有效牆身，請調整軸向或單位設定"):"";
 paintLidarPreview();
}
function renderLidarStats(){
 const res=lidarState.extracted;
 if(!res)return;
 $("lidarStats").hidden=false;
 $("lidarBounds").textContent=fmt(res.bounds.width)+" × "+fmt(res.bounds.height)+" · H "+fmt(res.wallHeight);
 $("lidarCounts").textContent=res.walls.length+t(" 幅牆 · ")+res.openings.length+t(" 個門窗 · ")+res.furniture.length+t(" 件傢俬");
 $("lidarStatus").textContent=(res.stats.structured?t("RoomPlan 結構化資料已載入"):t("已分析 ")+res.stats.sourcePoints+t(" 個 3D 點雲")+" ("+res.dominantAngleDeg+"°)")+(res.stats.fallbackEnvelope?" · "+t("已使用外圍輪廓估算"):"")+(res.stats.warnings?.includes("scan-missing-dimensions")?" · ⚠ "+t("掃描資料不完整：部分物件缺少尺寸，已用預設值"):"")+(res.stats.warnings?.includes("scan-malformed-lines")?" · ⚠ "+t("掃描檔案可能已損壞或截斷：部分數據無法讀取"):"");
}
function resetLidarSource(){
 lidarState.request++;
 lidarState.worker?.terminate();
 releaseLidarWorkerURL();
 lidarState.worker=null;lidarState.scan=null;lidarState.file=null;lidarState.fileRead=null;
 renderLidarResult(null);
}
function releaseLidarWorkerURL(){
 if(lidarState.workerURL)URL.revokeObjectURL(lidarState.workerURL);
 lidarState.workerURL=null;
}
async function recomputeLidarPreview(){
 const id=++lidarState.request,options=lidarOptions(),file=lidarState.file;
 if(!file){
  renderLidarResult(G.extractFloorPlanFromScan(lidarState.scan,options));
  return;
 }
 renderLidarResult(null);
 $("lidarStatus").textContent=t("正在解析 3D 掃描…");
 if(lidarState.worker){
  lidarState.worker.postMessage({id,options});
  return;
 }
 try{
  if(!lidarState.scan&&typeof Worker==="function"){
   const buffer=await (lidarState.fileRead ||= file.arrayBuffer());
   if(id!==lidarState.request)return;
   const offlineCore=$("offline-core");
   lidarState.workerURL=offlineCore?URL.createObjectURL(new Blob([offlineCore.textContent],{type:"text/javascript"})):null;
   try{
    const worker=new Worker(lidarState.workerURL||coreWorkerURL);
    lidarState.worker=worker;
    worker.onmessage=({data})=>{
     if(lidarState.worker!==worker)return;
     releaseLidarWorkerURL();
     if(data.id!==lidarState.request)return;
     if(data.result?.stats.structured){
      for(const f of data.result.furniture)f.name=G.catalog.find(c=>c.type===f.type)?.name||f.name;
     }
     renderLidarResult(data.result||null,data.code,data.error);
    };
    worker.onerror=e=>{
     e.preventDefault();
     if(lidarState.worker!==worker)return;
     releaseLidarWorkerURL();
     worker.terminate();lidarState.worker=null;
     readLidarOnMainThread(lidarState.request,file,lidarOptions());
    };
    // Read the file in the document's origin before transferring its bytes.
    // File URLs in WebKit cannot share the input's File object with a worker.
    worker.postMessage({id,buffer,filename:file.name,options},[buffer]);
    lidarState.fileRead=null;
    return;
   }catch{
    releaseLidarWorkerURL();
    lidarState.worker?.terminate();lidarState.worker=null;
    lidarState.fileRead=null;
   }
  }
  await readLidarOnMainThread(id,file,options);
 }catch(err){
  if(id===lidarState.request)renderLidarResult(null,null,err.message);
 }
}
async function readLidarOnMainThread(id,file,options){
 try{
  const scan=lidarState.scan||await G.readLidarFile(file);
  if(id!==lidarState.request)return;
  lidarState.scan=scan;
  renderLidarResult(G.extractFloorPlanFromScan(scan,options),scan.code);
 }catch(err){if(id===lidarState.request)renderLidarResult(null,null,err.message);}
}
function handleLidarFile(file){
 resetLidarSource();
 if(file.size>G.SCAN_FILE_LIMIT){$("lidarStatus").textContent=t("檔案超過 50 MB 限制");return;}
 lidarState.filename=file.name||"LiDAR Scan";
 lidarState.file=file;
 recomputeLidarPreview();
}
function loadSampleLidar(){
 resetLidarSource();
 lidarState.filename="Sample LiDAR Scan";
 lidarState.scan=G.parseLidarScan(G.sampleLidarObj(),"sample-lidar.obj");
 recomputeLidarPreview();
}
function applyLidarImport(modeName){
 const res=lidarState.extracted;if(!res||!res.walls.length)return;
 const wallIdMap=new Map();
 const walls=res.walls.map(w=>{const id=G.uid();wallIdMap.set(w.id,id);return {...w,id,a:{...w.a},b:{...w.b},floor:modeName==="new"?0:ui.floor};});
 const openings=(res.openings||[]).filter(o=>wallIdMap.has(o.wallId)).map(o=>({...o,id:G.uid(),wallId:wallIdMap.get(o.wallId),floor:modeName==="new"?0:ui.floor}));
 const furniture=(res.furniture||[]).map(f=>({...f,id:G.uid(),floor:modeName==="new"?0:ui.floor}));
 if(modeName==="new"){
  if(!projectCapacity())return;
  const m=G.empty(G.clipText(lidarState.filename.replace(/\.[^.]+$/,"")||t("LiDAR 掃描圖則"),80));
  m.wallHeight=res.wallHeight;m.walls=walls;m.openings=openings;m.furniture=furniture;
  const p=newProject(G.sanitize(m));state.projects.push(p);state.activeId=p.id;clearUndo();
  saveNow();$("lidarDialog").close();ui.mode="2d";ui.tool="select";fit();refresh();
  toast(t("已從 LiDAR 掃描建立專案：")+walls.length+t(" 幅牆"));return;
 }
 if(modeName==="merge"){
  if(!objectCapacity("walls",walls.length)||!objectCapacity("openings",openings.length)||!objectCapacity("furniture",furniture.length))return;
  const fb=floorWallBounds(model(),ui.floor),dx=fb?G.round(fb.maxX+1,2):0,dy=fb?G.round(fb.minY,2):0;
  for(const w of walls){w.a.x=G.round(w.a.x+dx,2);w.a.y=G.round(w.a.y+dy,2);w.b.x=G.round(w.b.x+dx,2);w.b.y=G.round(w.b.y+dy,2);}
  for(const f of furniture){f.x=G.round(f.x+dx,2);f.y=G.round(f.y+dy,2);}
  commit(()=>{model().walls.push(...walls);model().openings.push(...openings);model().furniture.push(...furniture);});
 }else{
  commit(()=>{
   const m=model(),fl=ui.floor;
   m.walls=m.walls.filter(v=>(Number(v.floor)||0)!==fl);
   m.openings=m.openings.filter(v=>(Number(v.floor)||0)!==fl);
   m.furniture=m.furniture.filter(v=>(Number(v.floor)||0)!==fl);
   m.measurements=m.measurements.filter(v=>(Number(v.floor)||0)!==fl);
   if(m.floorCount===1)m.wallHeight=res.wallHeight;
   m.walls.push(...walls);m.openings.push(...openings);m.furniture.push(...furniture);
  });
 }
 $("lidarDialog").close();ui.mode="2d";ui.tool="select";fit();refresh();
 toast(t("已匯入 LiDAR 牆身：")+walls.length+t(" 幅牆"));
}
function updateXrHud(){
 const pts=lidarState.xrPoints;
 $("xrCloseRoom").disabled=pts.length<3;$("xrUndoPoint").disabled=!pts.length;$("xrFinish").disabled=pts.length<2;
 let distText="";
 if(pts.length>=2){
  const last=pts[pts.length-1],prev=pts[pts.length-2];
  distText=" · "+t("上一牆段")+" "+fmt(Math.hypot(last[0]-prev[0],last[2]-prev[2]));
 }
 const live=lidarState.lastHitPos&&pts.length?(" · "+t("即時距離")+" "+fmt(Math.hypot(lidarState.lastHitPos[0]-pts[pts.length-1][0],lidarState.lastHitPos[2]-pts[pts.length-1][2]))):"";
 $("xrMetrics").textContent=t("已標記牆角：")+pts.length+distText+live;
}
async function stopXrSession(){
 if(lidarState.xrHitSource){try{lidarState.xrHitSource.cancel();}catch{}lidarState.xrHitSource=null;}
 if(lidarState.xrSession){const s=lidarState.xrSession;lidarState.xrSession=null;try{await s.end();}catch{}}
 $("xrOverlay").hidden=true;
}
function addXrPoint(){
 if(!lidarState.lastHitPos){$("xrStatus").textContent=t("請對準地面或牆角表面");return;}
 lidarState.xrPoints.push([...lidarState.lastHitPos]);updateXrHud();
}
function undoXrPoint(){lidarState.xrPoints.pop();updateXrHud();}
function closeXrRoom(){if(lidarState.xrPoints.length>=3){lidarState.xrPoints.push([...lidarState.xrPoints[0]]);finishXrScan();}}
async function finishXrScan(){
 const pts=lidarState.xrPoints.slice();
 await stopXrSession();
 if(pts.length<2)return;
 let minX=Infinity,minY=Infinity;
 const p2=pts.map(p=>{minX=Math.min(minX,p[0]);minY=Math.min(minY,p[2]);return [p[0],p[2]];});
 const fb=floorWallBounds(model(),ui.floor),ox=fb?G.round(fb.maxX+1,2):0,oy=fb?G.round(fb.minY,2):0;
 const walls=[];
 for(let i=0;i<p2.length-1;i++){
  const a=[G.round(p2[i][0]-minX+ox,2),G.round(p2[i][1]-minY+oy,2)];
  const b=[G.round(p2[i+1][0]-minX+ox,2),G.round(p2[i+1][1]-minY+oy,2)];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])>=.1)walls.push(G.wall(a,b,{height:model().wallHeight,thickness:model().wallThickness,floor:ui.floor}));
 }
 if(!walls.length||!objectCapacity("walls",walls.length))return;
 commit(()=>model().walls.push(...walls));
 if($("lidarDialog").open)$("lidarDialog").close();
 ui.mode="2d";ui.tool="select";fit();refresh();
 toast(t("已匯入 AR 掃描牆身：")+walls.length+t(" 幅牆"));
}
async function startWebXrScan(){
 if(!navigator.xr){$("lidarStatus").textContent=t("此瀏覽器不支援 WebXR AR");return;}
 try{
  const canvasEl=document.createElement("canvas");
  const gl=canvasEl.getContext("webgl",{xrCompatible:true});
  if(!gl)throw new Error("WebGL unavailable");
  const session=await navigator.xr.requestSession("immersive-ar",{requiredFeatures:["hit-test","dom-overlay"],domOverlay:{root:$("xrOverlay")}});
  lidarState.xrSession=session;lidarState.xrPoints=[];lidarState.lastHitPos=null;
  await session.updateRenderState({baseLayer:new XRWebGLLayer(session,gl)});
  const refSpace=await session.requestReferenceSpace("local");
  const viewerSpace=await session.requestReferenceSpace("viewer");
  const hitSource=await session.requestHitTestSource({space:viewerSpace});
  lidarState.xrHitSource=hitSource;
  if($("lidarDialog").open)$("lidarDialog").close();
  $("xrOverlay").hidden=false;$("xrStatus").textContent=t("AR 已啟動：對準牆角按「標記牆角點」");updateXrHud();
  session.addEventListener("end",()=>stopXrSession(),{once:true});
  const onFrame=(time,frame)=>{
   if(lidarState.xrSession!==session)return;
   const results=frame.getHitTestResults(hitSource);
   const pose=results[0]?.getPose(refSpace);
   const p=pose?.transform.position;
   lidarState.lastHitPos=p?[p.x,p.y,p.z]:null;
   $("xrStatus").textContent=t(p?"AR 追蹤正常":"請移動鏡頭掃描地面／牆角");
   updateXrHud();
   session.requestAnimationFrame(onFrame);
  };
  session.requestAnimationFrame(onFrame);
 }catch(err){
  await stopXrSession();
  $("lidarStatus").textContent=t("未能啟動 WebXR AR：")+(err?.message||err);
 }
}
function showLidar(){
 if($("projectsDialog").open)$("projectsDialog").close();
 updateLidarCapabilities();renderLidarStats();paintLidarPreview();
 showDialog("lidarDialog");
}

function renderVersions(){const box=$("versionRows");box.replaceChildren();const m=model(),versions=cleanVersions(active().versions);if(!versions.length)box.textContent=t("未有版本");for(const v of versions){const item=document.createElement("div");item.className="project-item";const content=document.createElement("div"),name=document.createElement("strong"),small=document.createElement("small");content.className="project-text";name.textContent=v.label||v.at;const delta=[["牆身",v.data.walls.length-m.walls.length],["門窗",v.data.openings.length-m.openings.length],["傢俬",v.data.furniture.length-m.furniture.length]].map(([k,n])=>t(k)+" "+(n>0?"+":"")+n).join(" · ");small.textContent=v.at.slice(0,16).replace("T"," ")+" · "+t("與目前差異")+": "+delta;content.append(name,small);const b=document.createElement("button");b.textContent=t("還原");b.dataset.restore=v.id;b.onclick=()=>restoreVersion(v.id);item.append(content,b);box.append(item);}}
function saveVersion(label){const p=active(),v={id:G.uid(),label:G.clipText(label,80),at:new Date().toISOString(),data:JSON.parse(snapshot())},versions=cleanVersions([v,...(p.versions||[])]);if(!versions.some(x=>x.id===v.id)){$("versionStatus").textContent=t("版本大小超出限制，請匯出 JSON。");return false;}const old=p.versions;p.versions=versions;saveNow();if($("saveStatus").classList.contains("error")){p.versions=old;$("versionStatus").textContent=t("版本大小超出限制，請匯出 JSON。");return false;}$("versionStatus").textContent=t("版本已儲存");return true;}
function restoreVersion(id){const v=cleanVersions(active().versions).find(v=>v.id===id);if(!v||!confirm(t("還原此版本？目前圖則會保留為另一個版本。")))return;if(!saveVersion(t("還原前")))return;const before=snapshot(),name=active().name;active().data=G.sanitize(v.data);model().name=name;ui.floor=G.clamp(ui.floor,0,model().floorCount-1);retainSelection();record(before);saveNow();fit();refresh();renderVersions();$("versionStatus").textContent=t("版本已還原");}
function showVersions(){$("projectsDialog").close();$("versionName").value="";$("versionStatus").textContent="";renderVersions();showDialog("versionsDialog");}
const Cloud=window.Easy3DHomeCloud;let cloudBusy=false;
function cloudMessage(msg){$("cloudStatus").textContent=msg;}
function cloudUI(){const configured=Cloud.configured(),user=Cloud.user();$("cloudAuth").hidden=!configured||!!user;$("cloudWorkspace").hidden=!configured||!user;if(user)$("cloudAccount").textContent=user.email||user.id;if(!configured)cloudMessage(t("雲端服務未配置；仍可使用本機功能。"));}
async function cloudTask(fn){if(cloudBusy)return;cloudBusy=true;const controls=[...$("cloudDialog").querySelectorAll("button:not([data-close])")];controls.forEach(b=>b.disabled=true);cloudMessage("…");try{await fn();}catch(e){cloudMessage(window.EasyHomeI18n.cloudError(e));}finally{controls.forEach(b=>b.disabled=false);cloudBusy=false;cloudUI();}}
async function renderCloudRows(){const rows=await Cloud.list(),members=await Cloud.memberships(),box=$("cloudRows");box.replaceChildren();if(!rows.length)box.textContent=t("未有雲端專案");for(const row of rows){const item=document.createElement("div");item.className="project-item";const desc=document.createElement("div"),name=document.createElement("strong"),sub=document.createElement("small");desc.className="project-text";name.textContent=row.name;const own=row.owner===Cloud.user().id,member=members.find(m=>m.owner===row.owner&&m.project_id===row.id&&m.member===Cloud.user().id);sub.textContent="v"+row.revision+" · "+String(row.updated_at).slice(0,16)+(own?"":" · "+t(member?.role==="editor"?"可編輯":"唯讀"));desc.append(name,sub);const b=document.createElement("button"),del=document.createElement("button");b.textContent=t("下載圖則");b.dataset.cloudPull=row.id;b.onclick=()=>cloudTask(()=>pullCloud(row));del.textContent=t("刪除雲端版本");del.className="danger";del.dataset.cloudDelete=row.id;del.onclick=()=>{if(confirm(t("確定刪除雲端版本？本機資料仍會保留。")))cloudTask(async()=>{await Cloud.remove(row.owner,row.id,row.revision);for(const p of state.projects)if(p.cloudRef?.owner===row.owner&&p.cloudRef?.id===row.id)p.cloudRef=null;saveNow();await renderCloudRows();cloudMessage(t("雲端同步成功"));});};item.append(desc,b);if(own){const share=document.createElement("button");share.textContent=t("共享圖則");share.dataset.cloudShare=row.id;share.onclick=()=>openShare(row);const hist=document.createElement("button");hist.textContent=t("版本歷史");hist.dataset.cloudHistory=row.id;hist.onclick=()=>openCloudHistory(row);item.append(share,hist,del);}box.append(item);}}
async function pullCloud(row){const remote=await Cloud.get(row.owner,row.id);if(!remote)throw Error("Remote project not found");const data=G.sanitize(remote.doc);let p=state.projects.find(p=>p.cloudRef?.owner===remote.owner&&p.cloudRef?.id===remote.id);if(p){if(!confirm(t("下載會取代目前本機同步副本，繼續？")))return;p.data=data;p.name=data.name;}else{if(state.projects.length>=MAX_LOCAL_PROJECTS)throw Error("Local project limit");p=newProject(data);state.projects.push(p);}p.cloudRef={owner:remote.owner,id:remote.id,revision:remote.revision};state.activeId=p.id;clearUndo();saveNow();fit();refresh();cloudMessage(t("雲端同步成功"));}
async function pushCloud(){const p=active(),user=Cloud.user(),ref=p.cloudRef;if(ref&&ref.owner!==user.id){const members=await Cloud.memberships(),member=members.find(m=>m.owner===ref.owner&&m.project_id===ref.id&&m.member===user.id&&m.role==="editor"&&Date.parse(m.expires_at)>Date.now());if(!member)throw Error("Read-only, revoked or expired project");}const row=await Cloud.put(ref?.owner||user.id,ref?.id||p.id,p.name,model(),ref?.revision??null);p.cloudRef={owner:row.owner,id:row.id,revision:row.revision};saveNow();await renderCloudRows();cloudMessage(t("雲端同步成功"));}
function showCloud(){const fragment=new URL(location.href).hash.match(/^#share=([a-f0-9]{64})$/);if(fragment)$("shareToken").value=fragment[1];$("projectsDialog").close();$("cloudStatus").textContent="";$("cloudPassword").value="";cloudUI();showDialog("cloudDialog");if(Cloud.user())cloudTask(renderCloudRows);}
async function cloudSignUpOrIn(signup){const email=$("cloudEmail").value.trim(),password=$("cloudPassword").value;$("cloudPassword").value="";if(!email||password.length<8)throw Error("Enter a valid email and at least 8 password characters");const user=await (signup?Cloud.signup(email,password):Cloud.login(email,password));cloudUI();if(user){await renderCloudRows();cloudMessage(t("雲端同步成功"));}else cloudMessage(t("請確認電郵後再登入。"));}
let shareTarget=null;
async function renderShares(){const row=shareTarget,box=$("shareRows");box.replaceChildren();if(!row)return;const [members,invites]=await Promise.all([Cloud.memberships(),Cloud.invites(row.owner,row.id)]);for(const m of members.filter(m=>m.owner===row.owner&&m.project_id===row.id)){const item=document.createElement("div");item.className="project-item";const name=document.createElement("span");name.textContent=m.member.slice(0,8)+"… · "+t(m.role==="editor"?"可編輯":"唯讀")+" · "+m.expires_at.slice(0,10);const b=document.createElement("button");b.textContent=t("撤銷");b.dataset.revokeMember=m.member;b.onclick=()=>shareTask(async()=>{await Cloud.revokeMember(row.owner,row.id,m.member);await renderShares();});item.append(name,b);box.append(item);}for(const invite of invites.filter(i=>!i.claimed_at)){const item=document.createElement("div");item.className="project-item";const name=document.createElement("span");name.textContent=t("未使用邀請")+" · "+t(invite.role==="editor"?"可編輯":"唯讀")+" · "+invite.expires_at.slice(0,10);const b=document.createElement("button");b.textContent=t("撤銷");b.onclick=()=>shareTask(async()=>{await Cloud.revokeInvite(invite.token_hash);await renderShares();});item.append(name,b);box.append(item);}}
let shareBusy=false;async function shareTask(fn){if(shareBusy)return;shareBusy=true;$("shareCreate").disabled=true;$("shareStatus").textContent="…";try{await fn();$("shareStatus").textContent="✓";}catch(e){$("shareStatus").textContent=window.EasyHomeI18n.cloudError(e);}finally{shareBusy=false;$("shareCreate").disabled=false;}}
function openShare(row){shareTarget=row;$("shareLink").value="";$("shareStatus").textContent="";$("cloudDialog").close();showDialog("shareDialog");shareTask(renderShares);}
async function createShare(){if(!shareTarget)return;const raw=await Cloud.createInvite(shareTarget.owner,shareTarget.id,$("shareRole").value,Number($("shareDays").value));const url=new URL(location.href);url.hash="share="+raw;$("shareLink").value=url.href;await renderShares();}
async function claimShare(){let raw=$("shareToken").value.trim();if(raw.includes("#share="))raw=raw.split("#share=").pop();if(!/^[a-f0-9]{64}$/.test(raw))throw Error("Invalid invitation code");await Cloud.claimInvite(raw);$("shareToken").value="";if(location.hash.startsWith("#share=")){const url=new URL(location.href);url.hash="";window.history.replaceState(null,"",url.href);}await renderCloudRows();cloudMessage(t("共享邀請已接受"));}
let cloudHistoryTarget=null,cloudHistoryBusy=false;
async function cloudHistoryTask(fn){if(cloudHistoryBusy)return;cloudHistoryBusy=true;$("cloudHistoryStatus").textContent="…";try{await fn();if($("cloudHistoryStatus").textContent==="…")$("cloudHistoryStatus").textContent="";}catch(e){$("cloudHistoryStatus").textContent=window.EasyHomeI18n.cloudError(e);}finally{cloudHistoryBusy=false;}}
async function renderCloudHistory(){const target=cloudHistoryTarget,box=$("cloudHistoryRows");box.replaceChildren();const current=await Cloud.get(target.owner,target.id);if(!current)throw Error("Project not available");cloudHistoryTarget={...target,revision:current.revision};const versions=await Cloud.versions(target.owner,target.id);for(const v of versions){const item=document.createElement("div");item.className="project-item";const desc=document.createElement("div"),title=document.createElement("strong"),small=document.createElement("small");desc.className="project-text";title.textContent="v"+v.revision+" · "+v.name;small.textContent=v.created_at.slice(0,16);desc.append(title,small);const compare=document.createElement("button");compare.textContent=t("比較");compare.dataset.compareRevision=String(v.revision);compare.onclick=()=>cloudHistoryTask(async()=>{const old=await Cloud.version(target.owner,target.id,v.revision),now=await Cloud.get(target.owner,target.id);if(!old||!now)throw Error("Version not available");const a=G.sanitize(old.doc),b=G.sanitize(now.doc);$("cloudHistoryCompare").textContent=t("與目前差異")+": "+[["牆身",a.walls.length-b.walls.length],["門窗",a.openings.length-b.openings.length],["傢俬",a.furniture.length-b.furniture.length]].map(([k,n])=>t(k)+" "+(n>0?"+":"")+n).join(" · ");});const restore=document.createElement("button");restore.textContent=t("還原");restore.dataset.cloudRestore=String(v.revision);restore.disabled=v.revision===current.revision;restore.onclick=()=>{if(!confirm(t("還原此雲端版本？會新增版本記錄。")))return;cloudHistoryTask(async()=>{const old=await Cloud.version(target.owner,target.id,v.revision);if(!old)throw Error("Version not available");const row=await Cloud.put(target.owner,target.id,old.name,G.sanitize(old.doc),cloudHistoryTarget.revision);cloudHistoryTarget.revision=row.revision;await renderCloudHistory();$("cloudHistoryStatus").textContent=t("已建立新雲端版本");});};item.append(desc,compare,restore);box.append(item);}}
function openCloudHistory(row){cloudHistoryTarget=row;$("cloudHistoryCompare").textContent="";$("cloudHistoryStatus").textContent="";$("cloudDialog").close();showDialog("cloudHistoryDialog");cloudHistoryTask(renderCloudHistory);}


const templates=[{name:"小型一房住宅",width:6,depth:5,bedrooms:1,floors:1},{name:"兩房公寓",width:8,depth:6,bedrooms:2,floors:1},{name:"三房家庭住宅",width:10,depth:7,bedrooms:3,floors:1},{name:"雙層住宅",width:10,depth:8,bedrooms:3,floors:2}];
function templateButton(preset){
  const b=document.createElement("button"),name=document.createElement("strong"),details=document.createElement("small"),preview=document.createElement("canvas");
  name.textContent=t(preset.name);details.textContent=preset.width+" × "+preset.depth+" m · "+(window.EasyHomeI18n.locale==="en"&&preset.floors===1?"1 floor":preset.floors+t(" 層"));
  const m=generateHome({...preset,name:t(preset.name)}),w=240,h=156,bounds=G.getBounds(m,0),scale=Math.min(w/(bounds.width+1),h/(bounds.height+1));
  preview.width=w;preview.height=h;preview.style.borderRadius="8px";preview.setAttribute("aria-hidden","true");
  const c=preview.getContext("2d");if(c)R.draw({clientWidth:w,clientHeight:h},c,m,{mode:"2d",floor:0,view:{scale,panX:-bounds.cx*scale,panY:-bounds.cy*scale},dimensions:false,thumbnail:true,selected:null,tool:"select",orbit:ui.orbit});
  b.append(preview,name,details);b.onclick=()=>{if(!projectCapacity())return;const p=newProject(generateHome({...preset,name:t(preset.name)}));state.projects.push(p);state.activeId=p.id;clearUndo();ui.mode="2d";ui.tool="select";saveNow();$("templatesDialog").close();$("inspector").classList.remove("open");fit();refresh();};
  return b;
}
function showTemplates(){
 $("templateList").replaceChildren(...templates.map(templateButton));
 $("projectsDialog").close();showDialog("templatesDialog");
}
function exportJSON(){
 saveNow();
 const data=G.fileExport(model()),blob=new Blob([data],{type:"application/json;charset=utf-8"});
 const link=document.createElement("a");link.href=URL.createObjectURL(blob);
 const safe=active().name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9_-]+/g,"_").slice(0,45).replace(/^[_-]+|[_-]+$/g,"")||"floorplan";
 link.download="easy-home-3d-"+safe+".json";document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),1200);toast(t("已下載 JSON 備份（包括傢俬及尺寸）"));
}
function exportPNG(){
 const fitted=$("pngFraming").value==="fit",width=fitted?1200:canvas.clientWidth,height=fitted?800:canvas.clientHeight,longest=Number($("pngSize").value),mode=ui.mode;
 if(!width||!height||![1600,2400,3200].includes(longest))return;
 const scale=longest/Math.max(width,height),out=document.createElement("canvas");
 out.width=Math.round(width*scale);out.height=Math.round(height*scale);
 const c=out.getContext("2d");if(!c){$("pngStatus").textContent=t("無法建立圖片");return;}
 const button=$("downloadPng");button.disabled=true;$("pngStatus").textContent=t("產生圖片中…");
 try{
  c.setTransform(scale,0,0,scale,0,0);
  const surface={clientWidth:width,clientHeight:height},opts={...ui,selected:null,pending:null,cursor:null,drag:null,floor:ui.floor,unit,avoidLabelOverlap:true,planDecorations:true};
  if(fitted){
   const b=G.getBounds(model(),mode==="2d"?ui.floor:undefined);
   if(mode==="2d"){
    const zoom=Math.min((width-160)/Math.max(1,b.width+.5),(height-160)/Math.max(1,b.height+.5));
    opts.view={scale:zoom,panX:-b.cx*zoom,panY:-b.cy*zoom};
   }else{
    opts.orbit=R.fitOrbit(surface,model(),ui.orbit);
   }
  }
  R.draw(surface,c,model(),opts);
  out.toBlob(blob=>{
   button.disabled=false;if(!blob){$("pngStatus").textContent=t("匯出失敗");return;}
   const url=URL.createObjectURL(blob),link=document.createElement("a");
   link.href=url;link.download="easy-home-3d-"+mode+"-"+longest+".png";document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);$("pngStatus").textContent=t("圖片已產生");
  },"image/png");
 }catch(err){button.disabled=false;$("pngStatus").textContent=t("匯出失敗：")+err.message;}
}
async function importJSON(e){
 const file=e.target.files&&e.target.files[0];e.target.value="";if(!file)return;
 try{
  if(file.size>3000000)throw new Error(t("檔案大小超過 3 MB"));
  const data=G.fileImport(await file.text(),{rejectCorrections:true});
  if(!projectCapacity())return;
  const p=newProject(data);state.projects.push(p);state.activeId=p.id;clearUndo();
  saveNow();$("projectsDialog").close();fit();refresh();toast(t("成功匯入：")+p.name);
 }catch(err){alert(t("匯入失敗：")+err.message+t("\n\n只接受 Easy3DHome 匯出的 JSON。"));}
}
function wizardOptions(){
 return {width:G.parseUnit($("homeWidth").value,unit),depth:G.parseUnit($("homeDepth").value,unit),
  bedrooms:Number($("homeBedrooms").value),floors:Number($("homeFloors").value),
  name:$("homeName").value.trim()||t("我的新居")};
}
function generateHome(o){return Number(o.floors)>1?G.house(o):G.home(o);}
function previewHome(){
 const o=wizardOptions();
 if(!Number.isFinite(o.width)||!Number.isFinite(o.depth)||o.width<4||o.width>24||o.depth<4||o.depth>24){$("homePreview").textContent=t("總長及總闊必須在 4 至 24 米之間");$("buildHome").disabled=true;return;}
 $("buildHome").disabled=false;
 const m=generateHome(o),issues=G.validate(m),errors=issues.filter(v=>v.severity==="error").length;
 $("homePreview").innerHTML='<div class="wizard-preview-grid">'+
  row(t("建築面積"),area(o.width*o.depth)+" × "+m.floorCount+t(" 層"))+row(t("睡房"),o.bedrooms+t(" 間"))+
  row(t("牆身"),m.walls.length+t(" 幅"))+row(t("門窗"),m.openings.length+t(" 個"))+row(t("傢俬"),m.furniture.length+t(" 件"))+'</div>'+
  '<p class="'+(errors?'tip bad':'tip good')+'">'+(errors?t("注意：")+errors+t(" 項尺寸問題，建議減少房間或加大尺寸。"):t("✓ 尺寸檢查通過；建立後可再逐項微調。"))+'</p>';
}
function buildHome(){
 const o=wizardOptions();
 if(!Number.isFinite(o.width)||!Number.isFinite(o.depth)||o.width<4||o.width>24||o.depth<4||o.depth>24)return toast(t("總長及總闊必須在 4 至 24 米之間"));
 if(!projectCapacity())return;
 const p=newProject(generateHome(o));
 state.projects.push(p);state.activeId=p.id;clearUndo();saveNow();$("homeDialog").close();fit();refresh();
 toast(t("已建立")+model().floorCount+t(" 層家居：")+model().walls.length+t(" 幅牆 · ")+model().openings.length+t(" 個門窗 · ")+model().furniture.length+t(" 件傢俬"));
}
function renderClearance(){
 const box=$("clearanceList"),n=Number($("clearanceLimit").value);box.replaceChildren();const heading=document.createElement("strong");heading.textContent=t("淨距提示");box.append(heading);
 if(!Number.isFinite(n)||n<0||n>100){const p=document.createElement("p");p.className="muted";p.textContent=t("最小建議淨距必須在 0 至 100 cm 之間。");box.append(p);return;}
 const items=G.clearanceWarnings(model(),n/100);
 if(!items.length){const p=document.createElement("p");p.className="muted";p.textContent=t("沒有低於設定值的淨距。");box.append(p);}
 for(const item of items.slice(0,100)){const div=document.createElement("div");div.className="issue";div.textContent=item.name+" · "+t(item.kind==="wall"?"與牆身":"傢俬之間")+" · "+fmt(item.distance);box.append(div);}
 const note=document.createElement("small");note.className="muted";note.textContent=t("只檢查同層平面幾何，不代表通行或消防合規。");box.append(note);
}
function locateIssueObject(ids){
 const m=model();for(const id of ids||[]){
  for(const [kind,items] of [["wall",m.walls],["opening",m.openings],["furniture",m.furniture],["measurement",m.measurements]]){
   const o=items.find(item=>item.id===id);if(!o)continue;let p,level=Number(o.floor)||0;
   if(kind==="opening"){const w=m.walls.find(w=>w.id===o.wallId);if(!w)continue;const length=G.length(w.a,w.b);if(!length)continue;p=G.lerp(w.a,w.b,o.offset/length);level=Number(w.floor)||0;}
   else if(kind==="wall"||kind==="measurement")p=G.lerp(o.a,o.b,.5);else p={x:o.x,y:o.y};
   if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
   return {id,kind,p,level};
  }
 }return null;
}
function focusIssue(target){
 $("checkDialog").close();setFloor(target.level);mode("2d");tool("select");fit();ui.view.panX=-target.p.x*ui.view.scale;ui.view.panY=-target.p.y*ui.view.scale;setSelection(target.kind,target.id);
}
function checkPlan(){
 const base=G.validate(model()),swings=G.doorSwingWarnings(model());
 const key=v=>(v.ids||[]).slice().sort().join("|"),seen=new Set(base.map(key)),extra=[];
 for(const q of swings){const k=key(q);if(seen.has(k))continue;seen.add(k);extra.push({severity:"warning",code:q.code,
  message:t(q.code==="door-swing-door"?"門弧互相重疊":"傢俬阻礙門弧")+(q.name?" · "+q.name:""),ids:q.ids||[]});}
 const issues=[...base,...extra],box=$("checkList");
 if(!issues.length){
  box.innerHTML=t('<div class="check-ok"><strong>✓ 圖則檢查通過</strong><p>沒有發現門窗重疊、超出牆身、牆身斷開或傢俬碰撞。此檢查只作規劃輔助，不取代現場覆尺及專業結構評估。</p></div>');
 }else{
  box.replaceChildren();
  for(const v of issues){const target=locateIssueObject(v.ids),el=document.createElement(target?"button":"div"),heading=document.createElement("strong"),detail=document.createElement("span");el.className="issue "+v.severity;heading.textContent=t(v.severity==="error"?"必須修正":"建議檢查");detail.textContent=v.message;el.append(heading,detail);if(target){el.type="button";el.dataset.issueTarget=target.id;el.onclick=()=>focusIssue(target);}box.append(el);}
  const note=document.createElement("p");note.className="tip";note.textContent=t("以上為平面幾何檢查；承重牆、消防及建築法規仍需合資格人士核對。");box.append(note);
 }
 const swing=$("doorSwingList");swing.replaceChildren();for(const q of swings){const x=document.createElement("div");x.className="issue";x.textContent=t(q.code==="door-swing-door"?"門弧互相重疊":"傢俬阻礙門弧")+(q.name?" · "+q.name:"");swing.append(x);}
 renderClearance();showDialog("checkDialog");
}
function floorLabel(i){return i===0?t("地下 G/F"):i+"/F";}
function floorCount(){return G.clamp(Math.round(Number(model().floorCount)||1),1,5);}
function renderFloors(){
 const count=floorCount(),box=$("floorTabs");box.textContent="";
 for(let i=0;i<count;i++){
  const b=document.createElement("button");b.className="floor-tab"+(i===ui.floor?" active":"");b.dataset.short=i===0?"G/F":i+"/F";
  b.dataset.floor=String(i);b.textContent=floorLabel(i);b.setAttribute("aria-pressed",String(i===ui.floor));box.append(b);
 }
 $("removeFloor").disabled=count<=1;$("addFloor").disabled=count>=5;
}
function setFloor(i){
 const next=G.clamp(Math.round(i),0,floorCount()-1);
 ui.floor=next;ui.selected=null;ui.pending=null;ui.wallStart=null;ui.wallCount=0;ui.drag=null;
 $("inspector").classList.remove("open");if(ui.mode==="3d")fit3D();refresh();toast(t("已切換到")+floorLabel(next));
}
function addFloor(){
 const count=floorCount();if(count>=5)return toast(t("最多支援 5 層"));
 commit(()=>{model().floorCount=count+1;});setFloor(count);toast(t("已新增")+floorLabel(count));
}
function removeFloor(){
 const count=floorCount();if(count<=1)return toast(t("至少保留一層"));
 const top=count-1;
 if(!confirm(t("確定刪除")+floorLabel(top)+t("？該層所有牆、門窗、傢俬及量度都會移除。")))return;
 commit(()=>{
  const m=model();
  for(const key of ["walls","openings","furniture","measurements"])m[key]=m[key].filter(v=>(Number(v.floor)||0)!==top);
  m.floorCount=top;if(m.traces)m.traces=G.cleanTraces(m.traces,top);
 });
 ui.floor=Math.min(ui.floor,top-1);if(ui.mode==="3d")fit3D();refresh();toast(t("已刪除")+floorLabel(top));
}
const themeKey="easy-home-3d:theme:v1",systemTheme=matchMedia("(prefers-color-scheme: dark)");
let theme="system";try{const v=localStorage.getItem(themeKey);if(["dark","light","system"].includes(v))theme=v;}catch(e){}
function applyTheme(){document.documentElement.dataset.theme=theme==="system"?(systemTheme.matches?"dark":"light"):theme;$("themeSelect").value=theme;document.querySelector('meta[name="theme-color"]').content=document.documentElement.dataset.theme==="light"?"#ffffff":"#0e1725";if($("inspectorContent").children.length&&!ui.selected)renderInspector();if($("lidarDialog").open)paintLidarPreview();render();}
function setWizardUnits(oldUnit){for(const id of ["homeWidth","homeDepth"]){const input=$(id),m=G.parseUnit(input.value,oldUnit);input.type=unit==="ft-in"?"text":"number";input.inputMode=unit==="ft-in"?"text":"decimal";input.value=G.unitValue(Number.isFinite(m)?m:8,unit);if(unit!=="ft-in"){input.min=G.unitValue(4,unit);input.max=G.unitValue(24,unit);input.step="any";}else{input.removeAttribute("min");input.removeAttribute("max");input.removeAttribute("step");}const label=document.querySelector('label[for="'+id+'"]');label.textContent=label.textContent.replace(/\s*\([^)]*\)$/,"")+" ("+unitLabel()+")";}}
function updateCatalogUnits(){[...$("furnitureCatalog").querySelectorAll("small")].forEach((el,i)=>{const c=G.catalog[i];if(c)el.textContent=[c.w,c.d,c.h].map(fmt).join(" × ");});}
function bind(){
 $("planStatsButton").onclick=showPlanStats;$("northArrow").onclick=showPlanStats;
 $("northDegrees").onchange=e=>{if(!e.target.value.trim()||!Number.isFinite(Number(e.target.value)))return;updatePlanMeta({north:Number(e.target.value)});const n=G.cleanPlanMeta(model().planMeta).north;e.target.value=n;$("planNorthStatus").textContent="N "+n+"°";};
 for(const [id,key] of [["planLegend","legend"],["planDoorSwing","doorSwing"],["planGrid","grid"]])$(id).onchange=e=>updatePlanMeta({[key]:e.target.checked});
 let northDrag=null;
 $("northArrow").onpointerdown=e=>{northDrag={x:e.clientX,y:e.clientY,north:G.cleanPlanMeta(model().planMeta).north,id:e.pointerId,moved:false};$("northArrow").setPointerCapture(e.pointerId);};
 $("northArrow").onpointermove=e=>{if(!northDrag||northDrag.id!==e.pointerId)return;const delta=e.clientX-northDrag.x+(e.clientY-northDrag.y);if(Math.abs(delta)<6&&!northDrag.moved)return;northDrag.moved=true;northDrag.next=((Math.round(northDrag.north+delta*2)%360)+360)%360;$("northDial").style.transform="rotate("+northDrag.next+"deg)";$("northLabel").textContent="N "+northDrag.next+"°";};
 $("northArrow").onpointerup=e=>{if(northDrag?.moved){const n=northDrag.next;$("northArrow").onclick=null;updatePlanMeta({north:n});setTimeout(()=>{$("northArrow").onclick=showPlanStats;},0);}northDrag=null;};
 $("northArrow").onpointercancel=()=>{northDrag=null;delete $("planHud").dataset.view;renderPlanHud();};
 $("northArrow").onkeydown=e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();updatePlanMeta({north:G.cleanPlanMeta(model().planMeta).north+((e.key==="ArrowLeft"||e.key==="ArrowDown")?-5:5)});}};

 $("unitSelect").value=unit;setWizardUnits("m");$("unitSelect").onchange=e=>{const old=unit;unit=e.target.value;try{localStorage.setItem(unitKey,unit);}catch(e){}setWizardUnits(old);updateCatalogUnits();if($("bluetoothDialog").open)renderBluetoothLog();if($("lidarDialog").open)recomputeLidarPreview();refresh();};
 $("themeSelect").onchange=e=>{theme=e.target.value;try{localStorage.setItem(themeKey,theme);}catch(e){}applyTheme();};
 systemTheme.addEventListener("change",()=>{if(theme==="system")applyTheme();});applyTheme();
 $("localeSelect").addEventListener("change",e=>{saveNow();if($("saveStatus").classList.contains("error")){e.target.value=window.EasyHomeI18n.locale;return;}const url=new URL(location.href);url.searchParams.set("lang",e.target.value);location.replace(url.href);});
 $("cutaway").onclick=()=>{ui.lowWalls=!ui.lowWalls;$("cutaway").setAttribute("aria-pressed",String(ui.lowWalls));render();};
 $("orbitLeft").onclick=()=>{ui.orbit.azimuth-=Math.PI/4;render();};
 $("orbitRight").onclick=()=>{ui.orbit.azimuth+=Math.PI/4;render();};
 $("orbitReset").onclick=()=>{ui.orbit={azimuth:-.75,elevation:.82,distance:1};fit3D();render();};
 $("view2d").onclick=()=>mode("2d");$("view3d").onclick=()=>mode("3d");
 $("floorTabs").addEventListener("click",e=>{const b=e.target.closest("[data-floor]");if(b)setFloor(Number(b.dataset.floor));});
 $("addFloor").onclick=addFloor;$("removeFloor").onclick=removeFloor;
 document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>tool(b.dataset.tool));
 $("snapButton").onclick=()=>{ui.snap=!ui.snap;refresh();};
 $("dimsButton").onclick=()=>{ui.dimensions=!ui.dimensions;refresh();};
 $("undoButton").onclick=undo;$("redoButton").onclick=redo;
 $("fitButton").onclick=fit;$("fitBottom").onclick=fit;
 $("zoomIn").onclick=()=>zoom(1.25);$("zoomOut").onclick=()=>zoom(.8);
 $("projectsButton").onclick=()=>{renderProjects();showDialog("projectsDialog");};
 $("buildButton").onclick=()=>{previewHome();showDialog("homeDialog");};
 $("startBuild").onclick=()=>{previewHome();showDialog("homeDialog");};
 $("checkButton").onclick=checkPlan;$("clearanceLimit").oninput=renderClearance;
 $("homeWidth").addEventListener("input",previewHome);$("homeDepth").addEventListener("input",previewHome);
 $("homeBedrooms").addEventListener("change",previewHome);$("homeFloors").addEventListener("change",previewHome);
 $("buildHome").onclick=buildHome;
 $("exportButton").onclick=exportJSON;$("templatesButton").onclick=showTemplates;$("exportPngButton").onclick=()=>{$("projectsDialog").close();$("pngStatus").textContent="";showDialog("pngDialog");};$("downloadPng").onclick=exportPNG;
 $("clientButton").onclick=showClient;$("clientSave").onclick=saveClient;$("projectSearch").oninput=renderProjects;$("projectStatus").onchange=renderProjects;
 $("versionsButton").onclick=showVersions;$("versionSave").onclick=()=>{if(saveVersion($("versionName").value.trim()||new Date().toISOString())){$("versionName").value="";renderVersions();}};
 for(const id of traceFields)$(id).addEventListener("input",()=>{const field=$(id);if(field.hasAttribute("aria-invalid")&&field.checkValidity()&&field.value.trim()!=="")field.removeAttribute("aria-invalid");});
 $("traceButton").onclick=showTrace;$("traceFile").onchange=loadTrace;$("tracePreview").onclick=selectTracePoint;$("traceApply").onclick=applyTrace;$("traceRemove").onclick=()=>{commit(()=>{model().traces=(model().traces||[]).filter(q=>q.floor!==ui.floor);});$("traceDialog").close();refresh();toast(t("已移除描繪圖片"));};
 $("bluetoothButton").onclick=showBluetooth;$("projectBluetoothButton").onclick=showBluetooth;
 $("btConnect").onclick=connectBluetooth;$("btDisconnect").onclick=disconnectBluetooth;$("btTrigger").onclick=triggerBluetoothShot;
 $("btApplyNow").onclick=()=>{if(btState.latest)applyBluetoothReading(btState.latest.meters);};
 $("btApplyTarget").onchange=syncBtChainUI;$("btAddReading").onclick=addManualBluetoothReading;
 $("btQuickInput").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();addManualBluetoothReading();}};
 $("btChainClose").onclick=closeBluetoothChain;$("btChainReset").onclick=resetBluetoothChain;
 $("btClearLog").onclick=()=>{btState.readings=[];btState.latest=null;renderBluetoothLog();};
 $("lidarButton").onclick=showLidar;$("projectLidarButton").onclick=showLidar;
 $("lidarFile").onchange=e=>{const f=e.target.files?.[0];e.target.value="";if(f)handleLidarFile(f);};
 $("lidarSample").onclick=loadSampleLidar;$("lidarStartXr").onclick=startWebXrScan;
 $("lidarCameraTrace").onclick=()=>$("lidarCameraInput").click();
 $("lidarCameraInput").onchange=async e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;$("lidarDialog").close();showTrace();await loadTraceFile(f);};
 for(const id of ["lidarUpAxis","lidarScale","lidarExtractMode","lidarSliceRange","lidarAutoAlign"])$(id).onchange=recomputeLidarPreview;
 $("lidarImportMerge").onclick=()=>applyLidarImport("merge");
 $("lidarImportReplace").onclick=()=>applyLidarImport("replace");
 $("lidarImportNew").onclick=()=>applyLidarImport("new");
 $("xrAddPoint").onclick=addXrPoint;$("xrUndoPoint").onclick=undoXrPoint;$("xrCloseRoom").onclick=closeXrRoom;$("xrFinish").onclick=finishXrScan;$("xrExit").onclick=stopXrSession;

 $("shareCreate").onclick=()=>shareTask(createShare);$("shareClaim").onclick=()=>cloudTask(claimShare);
 $("cloudButton").onclick=showCloud;$("cloudLogin").onclick=()=>cloudTask(()=>cloudSignUpOrIn(false));$("cloudSignup").onclick=()=>cloudTask(()=>cloudSignUpOrIn(true));$("cloudLogout").onclick=()=>cloudTask(async()=>{await Cloud.logout();$("cloudRows").replaceChildren();cloudMessage("");});$("cloudPush").onclick=()=>cloudTask(pushCloud);$("cloudRefresh").onclick=()=>cloudTask(renderCloudRows);
 $("brandButton").onclick=showBrand;$("brandLogo").onchange=loadBrandLogo;$("brandRemoveLogo").onclick=()=>{brandDraftLogo="";updateBrandLogo();};$("brandRights").onchange=e=>{$("brandSave").disabled=!e.target.checked;};$("brandSave").onclick=saveBrand;
 $("pdfButton").onclick=()=>{$("projectsDialog").close();$("pdfBrand").checked=false;showDialog("pdfDialog");renderPdf();};$("pdfBrand").onchange=()=>{const b=G.cleanBrand(model().brand);if($("pdfBrand").checked&&b.logo){const img=getTraceImage(b.logo);if(!img.complete)img.addEventListener("load",renderPdf,{once:true});}renderPdf();};$("pdfPaper").onchange=renderPdf;$("pdfScale").onchange=renderPdf;$("pdfDownload").onclick=downloadPdf;
 $("budgetButton").onclick=showBudget;$("budgetCsv").onclick=budgetCsv;$("budgetAdd").onclick=()=>{const b=G.cleanBudget(model().budget);if(b.rows.length>=100)return;commit(()=>{b.rows.push({id:G.uid(),name:t("新工程項目"),qty:1,cost:null});model().budget=b;});renderBudget();};{const field=$("budgetContingency"),status=document.createElement("small");status.id="budgetContingencyStatus";status.setAttribute("role","status");status.className="muted";field.setAttribute("aria-describedby",status.id);field.after(status);field.onchange=()=>{const previous=G.cleanBudget(model().budget).contingency;if(!field.value.trim()||!field.checkValidity()||!Number.isFinite(Number(field.value))){field.value=String(previous);status.textContent=t("Invalid contingency; previous value restored.");return;}commit(()=>{const b=G.cleanBudget(model().budget);b.contingency=Number(field.value);model().budget=G.cleanBudget(b);});field.value=String(G.cleanBudget(model().budget).contingency);status.textContent="";budgetTotals();};}
 $("shoppingButton").onclick=showShopping;$("shoppingCsv").onclick=shoppingCsv;$("shoppingCurrency").onchange=e=>{const old=G.cleanShopping(model().shopping);if((Object.keys(old.prices).length||G.cleanBudget(model().budget).rows.some(r=>r.cost!==null))&&!confirm(t("改變貨幣會清除現有價格，不會自動換算。繼續？"))){e.target.value=old.currency;return;}commit(()=>{model().shopping={currency:e.target.value,prices:{}};if(model().budget){const b=G.cleanBudget(model().budget);b.rows.forEach(r=>r.cost=null);model().budget=b;}});renderShopping();};
 $("helpButton").onclick=()=>showDialog("helpDialog");
 $("projectHelpButton").onclick=()=>{$("projectsDialog").close();showDialog("helpDialog");};
 $("addFurnitureButton").onclick=()=>showDialog("furnitureDialog");
 $("startWall").onclick=()=>tool("wall");
 $("startRoom").onclick=()=>tool("room");
 $("loadDemo").onclick=()=>{if(model().walls.length||model().furniture.length)return createProject(true);
  if(!confirm(t("載入一般示範平面圖？目前空白圖則會被示範取代。")))return;
  const before=snapshot();active().data=G.demo(active().name);record(before);fit();
 };
 $("propertiesButton").onclick=()=>$("inspector").classList.toggle("open");
 $("closeInspector").onclick=()=>$("inspector").classList.remove("open");
 $("newBlank").onclick=()=>createProject(false);$("newDemo").onclick=()=>createProject(true);
 $("importButton").onclick=()=>$("importFile").click();$("importFile").onchange=importJSON;
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$((b.dataset.close)).close());
 $("projectName").addEventListener("change",e=>{
  const name=G.clipText(e.target.value.trim(),80)||t("我的平面圖");
  active().name=name;model().name=name;scheduleSave();refresh();
 });
 // Enforce name length limits by grapheme cluster instead of maxlength,
 // which counts UTF-16 code units and can split emoji mid-cluster (#152).
 document.addEventListener("input",e=>{
  const el=e.target,max=Number(el?.dataset?.graphemeMax);
  if(!max||e.isComposing||typeof el.value!=="string")return;
  const clipped=G.clipText(el.value,max);
  if(clipped===el.value)return;
  const pos=el.selectionStart;el.value=clipped;
  try{el.setSelectionRange(Math.min(pos,clipped.length),Math.min(pos,clipped.length));}catch{}
 });
 document.addEventListener("compositionend",e=>{
  const el=e.target,max=Number(el?.dataset?.graphemeMax);
  if(max&&typeof el.value==="string")el.value=G.clipText(el.value,max);
 });
 const cats=$("furnitureCatalog");for(const c of G.catalog){
  const btn=document.createElement("button"),icon=document.createElement("canvas"),label=document.createElement("strong"),size=document.createElement("small");
  icon.width=200;icon.height=128;icon.setAttribute("aria-hidden","true");R.catalogPreview(icon,c);label.textContent=c.name;
  size.textContent=[c.w,c.d,c.h].map(fmt).join(" × ");
  btn.append(icon,label,size);btn.onclick=()=>addFurniture(c.type);cats.append(btn);
 }
 $("inspectorContent").addEventListener("input",e=>{
  if(e.target.dataset.prop!=="color")return;
  const o=getObject();if(!o)return;
  if(colorBefore===null)colorBefore=snapshot();
  o.color=e.target.value;render();
 });
 $("inspectorContent").addEventListener("change",e=>{
  const p=e.target.dataset.prop;if(!p)return;
  if(p==="name"){const o=getObject();if(!o)return;commit(()=>o.name=G.clipText(e.target.value,80)||t("傢俬"));}
  else if(p==="color"){
   const o=getObject();if(!o)return;
   if(colorBefore!==null){o.color=e.target.value;record(colorBefore);colorBefore=null;}
   else commit(()=>o.color=e.target.value);
  }
  else{try{editNumber(p,e.target.value);}catch(err){toast(err.message);}}
  refresh();
 });
 $("inspectorContent").addEventListener("click",e=>{
  const sw=e.target.closest("[data-swatch]");
  if(sw){const o=getObject();if(!o)return;colorBefore=null;commit(()=>o.color=sw.dataset.swatch);refresh();return;}
  const b=e.target.closest("[data-act]");if(!b)return;
  const act=b.dataset.act;
  if(act==="delete")deleteSelected();
  else if(act==="lock"){const o=getObject();if(!o)return;commit(()=>o.locked=!o.locked);toast(o.locked?t("已鎖定，無法誤拖"):t("已解除鎖定"));}
  else if(act==="move"){ui.mode="2d";ui.tool="select";ui.pending=null;$("inspector").classList.remove("open");refresh();toast(t("請在平面圖直接拖動傢俬，亦可再次開啟屬性輸入座標"));}
  else if(act==="rotate")rotateSelected();
  else if(act==="duplicate")duplicateSelected();
  else if(act==="furniture")showDialog("furnitureDialog");
  else if(act==="projects"){renderProjects();showDialog("projectsDialog");}
  else if(act==="trace")showTrace();
  else if(act==="bluetooth")showBluetooth();
  else if(act==="lidar")showLidar();
  else if(act==="stats")showPlanStats();
  else if(act==="check")checkPlan();
 });
 // Delay drawing taps until release so the first finger of a pinch cannot
 // place a door, finish a wall, or commit the opposite corner of a room.
 let stroke=null;
 const drawing=()=>ui.mode==="2d"&&["room","wall","measure","door","window"].includes(ui.tool);
 canvas.addEventListener("pointerdown",e=>{
  if(e.button===1||(e.button===0&&spacePan)){
   e.preventDefault();canvas.focus({preventScroll:true});
   const p=position(e);
   ui.drag=ui.mode==="3d"?{type:"orbit",start:p,az:ui.orbit.azimuth,el:ui.orbit.elevation}:{type:"pan",start:p,panX:ui.view.panX,panY:ui.view.panY};
   updateCursor();canvas.setPointerCapture(e.pointerId);return;
  }
  if(e.button!==0)return;
  if(preparePointer(e)){stroke=null;return;}
  if(!drawing()){changeStart(e);updateCursor();return;}
  e.preventDefault();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  stroke={id:e.pointerId,x:e.clientX,y:e.clientY,tool:ui.tool,preview:ui.tool==="room"&&!ui.pending};
  if(stroke.preview){ui.pending=snapped(world(e),null,true);ui.cursor=ui.pending;render();}
 });
 canvas.addEventListener("pointerleave",()=>{
  if(ui.hover||ui.snapEnd||ui.snapGuide){ui.hover=null;if(!ui.drag){ui.snapEnd=null;ui.snapGuide=null;}updateCursor();render();}
 });
 const finishStroke=e=>{
  if(!stroke||stroke.id!==e.pointerId)return;
  const start=stroke;stroke=null;
  if(start.tool!==ui.tool||!drawing())return;
  if(e.type==="pointercancel"){if(start.preview)ui.pending=null;render();return;}
  if(start.preview&&!ui.pending)return;
  if(start.preview&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)return;
  changeStart(e);
 };
 canvas.addEventListener("pointermove",e=>{if(updatePinch(e))return;changeMove(e);});
 canvas.addEventListener("pointerup",finishStroke);
 canvas.addEventListener("pointercancel",finishStroke);
 canvas.addEventListener("pointerup",changeEnd);
 canvas.addEventListener("pointercancel",changeEnd);
 canvas.addEventListener("wheel",e=>{
  e.preventDefault();
  const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
  if(px)zoom(Math.exp(-G.clamp(px*(e.ctrlKey?.008:.0015),-.24,.24)),position(e));
 },{passive:false});
 document.addEventListener("keydown",e=>{
  if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName)||document.querySelector("dialog[open]"))return;
  if(e.code==="Space"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(document.activeElement===document.body||document.activeElement===canvas)){
   e.preventDefault();if(!spacePan){spacePan=true;updateCursor();}return;
  }
  if(e.key==="Escape"){escapeAction();return;}
  if(ui.selected?.kind==="furniture"&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){
   const obj=getObject();if(obj&&!obj.locked){
    e.preventDefault();const delta=e.shiftKey?.25:.05,fl=Number(obj.floor)||0;
    commit(()=>{
     if(e.key==="ArrowLeft")obj.x=boundedPosition(G.round(obj.x-delta,3),"x",fl);
     if(e.key==="ArrowRight")obj.x=boundedPosition(G.round(obj.x+delta,3),"x",fl);
     if(e.key==="ArrowUp")obj.y=boundedPosition(G.round(obj.y-delta,3),"y",fl);
     if(e.key==="ArrowDown")obj.y=boundedPosition(G.round(obj.y+delta,3),"y",fl);
    });return;
   }
  }
  if(e.key==="Delete"||e.key==="Backspace"){if(ui.selected){e.preventDefault();deleteSelected();}return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();e.shiftKey?redo():undo();return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redo();return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="d"&&ui.selected?.kind==="furniture"){e.preventDefault();duplicateSelected();return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(k==="v")tool("select");
  else if(k==="b")tool("room");
  else if(k==="w")tool("wall");
  else if(k==="m")tool("measure");
  else if(k==="h")tool("pan");
  else if(k==="2")mode("2d");
  else if(k==="3")mode("3d");
  else if(k==="f")fit();
  else if(k==="g"){ui.snap=!ui.snap;refresh();}
  else if(k==="c"&&ui.mode==="3d")$("cutaway").click();
  else if(k==="r"&&ui.selected?.kind==="furniture")rotateSelected();
  else if(k==="l"&&ui.selected?.kind==="furniture"){const o=getObject();if(o){commit(()=>o.locked=!o.locked);refresh();toast(o.locked?t("已鎖定，無法誤拖"):t("已解除鎖定"));}}
  else if(k==="="||k==="+")zoom(1.25);
  else if(k==="-")zoom(.8);
 });
 document.addEventListener("keyup",e=>{if(e.code==="Space"&&spacePan){spacePan=false;updateCursor();}});
 window.addEventListener("blur",()=>{if(spacePan){spacePan=false;updateCursor();}});
 window.addEventListener("storage",checkExternalStorage);
 window.addEventListener("beforeunload",e=>{saveNow();if(storageConflict&&JSON.stringify(state)!==lastSavedState){e.preventDefault();e.returnValue="";}});
 window.addEventListener("pagehide",()=>{if(saveTimer!==null)saveNow();});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&saveTimer!==null)saveNow();});
 const resizeView=()=>{if(ui.mode==="3d")fit3D();render();};
 window.addEventListener("resize",resizeView);
 if(window.ResizeObserver)new ResizeObserver(resizeView).observe(canvas.parentElement);
}
function zoom(factor,at){
 if(ui.mode==="3d"){ui.orbit.distance=G.clamp(ui.orbit.distance/factor,.35,Math.max(4,ui.orbit.distance*1.25));render();return;}
 const w=canvas.clientWidth,h=canvas.clientHeight;
 const loc=at||{x:w/2,y:h/2},before=R.toWorld(loc,ui.view,w,h);
 ui.view.scale=G.clamp(ui.view.scale*factor,12,400);
 ui.view.panX=loc.x-w/2-before.x*ui.view.scale;
 ui.view.panY=loc.y-h/2-before.y*ui.view.scale;
 render();
}
bind();fit();refresh();startLocalWriter();
})();
