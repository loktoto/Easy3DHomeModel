/* Easy3DHome — geometry and document format. MIT © 2026 loktoto */
(function(root){
"use strict";
const t=s=>root.EasyHomeI18n?root.EasyHomeI18n.t(s):s;
const SCHEMA="easy-home-3d", VERSION=1, EPS=1e-8;
const OBJECT_LIMITS=Object.freeze({walls:500,openings:250,furniture:500,measurements:500});
const catalog=[
 {type:"sofa",name:t("梳化"),icon:"▰",w:2.1,d:0.88,h:0.85,color:"#6da9bf"},
 {type:"bed",name:t("雙人床"),icon:"▣",w:1.5,d:1.9,h:0.55,color:"#ad91d7"},
 {type:"single-bed",name:t("單人床"),icon:"▤",w:0.95,d:1.9,h:0.52,color:"#b19cd8"},
 {type:"table",name:t("飯枱"),icon:"▦",w:1.4,d:0.8,h:0.76,color:"#d4a66d"},
 {type:"chair",name:t("椅子"),icon:"▢",w:0.48,d:0.5,h:0.85,color:"#b7a18a"},
 {type:"desk",name:t("書枱"),icon:"▥",w:1.2,d:0.6,h:0.75,color:"#bd926b"},
 {type:"wardrobe",name:t("衣櫃"),icon:"▥",w:1.6,d:0.6,h:2.2,color:"#91a8c0"},
 {type:"shelf",name:t("書架"),icon:"▤",w:0.85,d:0.35,h:1.8,color:"#ba9971"},
 {type:"fridge",name:t("雪櫃"),icon:"▣",w:0.68,d:0.7,h:1.78,color:"#9aaebe"},
 {type:"kitchen",name:t("廚櫃"),icon:"▦",w:1.8,d:0.6,h:0.9,color:"#82aab5"},
 {type:"washer",name:t("洗衣機"),icon:"▧",w:0.6,d:0.6,h:0.85,color:"#95b8c9"},
 {type:"custom",name:t("自訂方塊"),icon:"◇",w:1,d:1,h:1,color:"#72bca6"}
];
const num=(n,def=0)=>typeof n==="number"&&Number.isFinite(n)?n:def;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const round=(n,p=2)=>Math.round(n*Math.pow(10,p))/Math.pow(10,p);
const clipText=(value,max=80)=>{
 const str=String(value??"");
 if(str.length<=max)return str;
 if(typeof Intl!=="undefined"&&Intl.Segmenter){
  let out="";
  for(const {segment} of new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(str)){
   if(out.length+segment.length>max){
    if(!out){for(const cp of segment){if(out.length+cp.length>max)break;out+=cp;}}
    break;
   }
   out+=segment;
  }
  return out;
 }
 let out="";
 for(const cp of str){if(out.length+cp.length>max)break;out+=cp;}
 return out;
};
const uid=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():"id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
const point=(x,y)=>({x:num(x),y:num(y)});
const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const midpoint=(a,b)=>point((a.x+b.x)/2,(a.y+b.y)/2);
const lerp=(a,b,t)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
function distancePointSegment(p,a,b){
 const vx=b.x-a.x,vy=b.y-a.y,den=vx*vx+vy*vy;
 const t=den<EPS?0:clamp(((p.x-a.x)*vx+(p.y-a.y)*vy)/den,0,1);
 const foot=lerp(a,b,t);
 return {distance:length(p,foot),t,foot};
}
function openingFits(candidate,existing,clearance=.05){
 if(!candidate||!Array.isArray(existing))return false;
 return existing.every(o=>{
  if(o.id===candidate.id||o.wallId!==candidate.wallId)return true;
  const c=Math.abs(num(o.offset)-num(candidate.offset));
  return c>=((num(o.width)+num(candidate.width))/2+clearance-1e-6);
 });
}
function furnitureCorners(f){
 const c=Math.cos(f.rotation||0),s=Math.sin(f.rotation||0),hw=f.w/2,hd=f.d/2;
 return [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(v=>point(f.x+v[0]*c-v[1]*s,f.y+v[0]*s+v[1]*c));
}
function segmentsIntersect(a,b,c,d){
 const cross=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
 const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);
 if(o1*o2<0&&o3*o4<0)return true;
 return distancePointSegment(c,a,b).distance<EPS||
        distancePointSegment(d,a,b).distance<EPS||
        distancePointSegment(a,c,d).distance<EPS||
        distancePointSegment(b,c,d).distance<EPS;
}
function segmentDistance(a,b,c,d){
 if(segmentsIntersect(a,b,c,d))return 0;
 return Math.min(distancePointSegment(a,c,d).distance,distancePointSegment(b,c,d).distance,
   distancePointSegment(c,a,b).distance,distancePointSegment(d,a,b).distance);
}
function furnitureClearances(f,walls){
 const poly=furnitureCorners(f);const result=[];
 for(let i=0;i<walls.length;i++){
  const wall=walls[i];if((Number(wall.floor)||0)!==(Number(f.floor)||0))continue;let d=inPoly(wall.a,poly)||inPoly(wall.b,poly)?0:Infinity;
  for(let k=0;k<4;k++)d=Math.min(d,segmentDistance(poly[k],poly[(k+1)%4],wall.a,wall.b));
  result.push({wallId:wall.id,index:i+1,distance:round(Math.max(0,d-wall.thickness/2),3)});
 }
 return result.sort((a,b)=>a.distance-b.distance);
}
function furnitureIntersectsWall(f,w){
 const poly=furnitureCorners(f);
 if(inPoly(w.a,poly)||inPoly(w.b,poly))return true;
 for(let i=0;i<4;i++)if(segmentDistance(poly[i],poly[(i+1)%4],w.a,w.b)<Math.max(.02,w.thickness/2-.01))return true;
 return false;
}
function furnitureOverlap(a,b){
 const A=furnitureCorners(a),B=furnitureCorners(b),TOL=.01;
 for(const poly of [A,B])for(let i=0;i<4;i++){
  const p=poly[i],q=poly[(i+1)%4],axis={x:-(q.y-p.y),y:q.x-p.x};
  const norm=Math.hypot(axis.x,axis.y)||1;axis.x/=norm;axis.y/=norm;
  const pa=A.map(v=>v.x*axis.x+v.y*axis.y),pb=B.map(v=>v.x*axis.x+v.y*axis.y);
  if(Math.max(...pa)<=Math.min(...pb)+TOL||Math.max(...pb)<=Math.min(...pa)+TOL)return false;
 }
 return true;
}
function furnitureGap(a,b){
 if((Number(a.floor)||0)!==(Number(b.floor)||0))return Infinity;
 if(furnitureOverlap(a,b))return 0;
 const A=furnitureCorners(a),B=furnitureCorners(b);if(inPoly(A[0],B)||inPoly(B[0],A))return 0;
 let d=Infinity;for(let i=0;i<4;i++)for(let j=0;j<4;j++)d=Math.min(d,segmentDistance(A[i],A[(i+1)%4],B[j],B[(j+1)%4]));return d;
}
function clearanceWarnings(model,limit=.1){
 const out=[],f=model.furniture||[],walls=model.walls||[];
 for(const a of f){const nearest=furnitureClearances(a,walls)[0];if(nearest&&nearest.distance<limit)out.push({kind:"wall",id:a.id,name:a.name,distance:nearest.distance});}
 for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++){const d=furnitureGap(f[i],f[j]);if(d<limit)out.push({kind:"furniture",id:f[i].id,name:f[i].name+" / "+f[j].name,distance:d});}
 return out.sort((a,b)=>a.distance-b.distance);
}
function inPoly(pt,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const a=poly[i],b=poly[j];if((a.y>pt.y)!==(b.y>pt.y)&&pt.x<(b.x-a.x)*(pt.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
}
function empty(name){
 return {schema:SCHEMA,version:VERSION,name:name||t("我的平面圖"),wallHeight:2.7,wallThickness:0.13,floorCount:1,floorHeight:3,walls:[],openings:[],furniture:[],measurements:[]};
}
function wall(a,b,extra){return Object.assign({id:uid(),a:point(a[0],a[1]),b:point(b[0],b[1]),height:2.7,thickness:0.13,floor:0},extra||{});}
function demo(name){
 const m=empty(name||t("示範：6 × 4.5 米"));
 const coords=[[[0,0],[6,0]],[[6,0],[6,4.5]],[[6,4.5],[0,4.5]],[[0,4.5],[0,0]],[[2.5,0],[2.5,2.4]],[[0,2.4],[2.5,2.4]]];
 m.walls=coords.map(c=>wall(c[0],c[1]));
 m.openings=[
  {id:uid(),wallId:m.walls[0].id,type:"door",offset:4.65,width:0.9,height:2.1,sill:0},
  {id:uid(),wallId:m.walls[1].id,type:"window",offset:2.3,width:1.5,height:1.15,sill:0.9},
  {id:uid(),wallId:m.walls[4].id,type:"door",offset:1.1,width:0.78,height:2.1,sill:0}
 ];
 const furniture=(type,x,y,rot=0)=>{const c=catalog.find(v=>v.type===type);return {id:uid(),type:c.type,name:c.name,x,y,w:c.w,d:c.d,h:c.h,rotation:rot,locked:false,color:c.color};};
 m.furniture=[furniture("sofa",4.3,3.7),furniture("table",4.4,1.65),furniture("bed",1.1,1.2),furniture("wardrobe",1.1,4.07)];
 return m;
}
function home(opts){
 const o=opts||{},W=clamp(num(o.width,8),4,24),D=clamp(num(o.depth,6),4,24);
 const bedrooms=clamp(Math.round(num(o.bedrooms,2)),1,3);
 const safeName=s=>typeof s==="string"?clipText(s,80):t("我的新居");
 const m=empty(safeName(o.name));
 const splitY=round(D*.58,2),kitchenX=round(W*.32,2),bathX=round(W*.52,2);
 const putWall=(a,b)=>{const w=wall(a,b,{height:m.wallHeight,thickness:m.wallThickness});m.walls.push(w);return w;};
 const outer=[putWall([0,0],[W,0]),putWall([W,0],[W,D]),putWall([W,D],[0,D]),putWall([0,D],[0,0])];
 const divider=putWall([0,splitY],[W,splitY]);
 putWall([kitchenX,0],[kitchenX,splitY]);putWall([bathX,0],[bathX,splitY]);
 for(let i=1;i<bedrooms;i++)putWall([round(i*W/bedrooms,2),splitY],[round(i*W/bedrooms,2),D]);
 const putOpen=(w,type,offset,width,height,sill)=>{
  const len=length(w.a,w.b),ww=clamp(width,.3,Math.min(3,len*.82)),s=sill||0;
  const candidate={id:uid(),wallId:w.id,type,width:ww,offset:clamp(offset,ww/2,len-ww/2),
   height:clamp(height,.3,Math.max(.3,w.height-s)),sill:s};
  if(!openingFits(candidate,m.openings))return false;
  m.openings.push(candidate);return true;
 };
 const livingWin=clamp(W*.42,.9,W-.9);
 putOpen(outer[0],"door",W-.65,.92,2.05,0);
 putOpen(outer[0],"window",livingWin,Math.min(1.4,W*.3),1.1,.9);
 putOpen(outer[0],"window",kitchenX/2,Math.min(.9,kitchenX*.4),.9,.95);
 putOpen(outer[1],"window",splitY*.55,Math.min(1.2,splitY*.38),1.1,.9);
 for(let i=0;i<bedrooms;i++){
  const left=i*W/bedrooms,right=(i+1)*W/bedrooms,cx=(left+right)/2,roomW=right-left;
  putOpen(outer[2],"window",W-cx,Math.min(1.2,roomW*.48),1.1,.9);
  putOpen(divider,"door",cx,.82,2.05,0);
 }
 putOpen(m.walls[5],"door",splitY*.58,.78,2.05,0);
 putOpen(m.walls[6],"door",splitY*.42,.78,2.05,0);
 const put=(type,x,y,extra)=>{
  const c=catalog.find(v=>v.type===type)||catalog[catalog.length-1];
  m.furniture.push(Object.assign({id:uid(),type:c.type,name:c.name,x:round(x,2),y:round(y,2),
   w:c.w,d:c.d,h:c.h,rotation:0,locked:false,color:c.color},extra||{}));
 };
 const livingCx=(bathX+W)/2;
 if(W-bathX>3.2){
  put("sofa",livingCx,round(splitY*.78,2));
  put("table",livingCx,round(splitY*.38,2));
 }
 if(kitchenX>1.9)put("kitchen",round(kitchenX/2,2),.5);
 if(kitchenX>.9)put("fridge",Math.min(.5,kitchenX/2),round(splitY-.5,2));
 const bathCx=(kitchenX+bathX)/2;
 if(bathX-kitchenX>1.1){put("washer",bathCx,round(splitY-.45,2));put("custom",bathCx,.5,{name:t("浴室櫃"),w:.5,d:.45,h:.8});}
 for(let i=0;i<bedrooms;i++){
  const left=i*W/bedrooms,cx=(left+(i+1)*W/bedrooms)/2,roomW=W/bedrooms,bedW=Math.min(1.5,round(roomW-.35,2)),bedD=Math.min(1.9,round(D-splitY-.35,2));
  if(bedW>=1&&bedD>1.2){
   const extra={};if(bedW<1.49)extra.w=bedW;if(bedD<1.89)extra.d=bedD;
   put("bed",cx,round((splitY+D)/2,2),Object.keys(extra).length?extra:undefined);
  }
  if(roomW>3.5)put("shelf",round(left+.55,2),round(D-.35,2));
 }
 m.measurements.push({id:uid(),a:point(bathX+.2,.2),b:point(W-.2,round(splitY-.2,2))});
 settleDoorSwings(m);
 return m;
}
function house(opts){
 const o=opts||{},W=clamp(num(o.width,10),4,24),D=clamp(num(o.depth,7),4,24);
 const floorHeight=clamp(num(o.floorHeight,3),2.4,4);
 const safeName=typeof o.name==="string"?clipText(o.name,80):t("我的兩層屋");
 const ground=home({...o,name:safeName,bedrooms:clamp(Math.round(num(o.groundBedrooms,1)),1,2)});
 const upper=home({...o,name:safeName,bedrooms:clamp(Math.round(num(o.bedrooms,3)),1,3)});
 const m=empty(safeName);
 m.floorCount=2;m.floorHeight=floorHeight;m.wallHeight=ground.wallHeight;m.wallThickness=ground.wallThickness;
 const merge=(src,f)=>{for(const key of ["walls","openings","furniture","measurements"])for(const v of src[key]){v.floor=f;m[key].push(v);}};
 merge(ground,0);merge(upper,1);
 const sx=round(W-.65,2),stairD=Math.min(2.2,Math.max(1,round(D*.58-.7,2))),stairH=Math.min(2.6,floorHeight-.2);
 const xs=[sx,.65,round(W*.25,2),round(W*.5,2),round(W*.75,2)];
 const ys=[round(stairD/2+.25,2),round(D*.5,2),round(D-.7,2),.7,round(D*.29,2)];
 const fits=(f,x,y)=>{
  const o={x,y,w:.9,d:stairD,rotation:0};
  if(m.furniture.some(v=>v.floor===f&&furnitureOverlap(o,v)))return false;
  if(m.walls.some(w=>w.floor===f&&furnitureIntersectsWall(o,w)))return false;
  const probe={...o,id:"__stair_probe__",name:"stair",h:stairH,floor:f};
  const withStair={...m,furniture:[...m.furniture,probe]};
  return !doorSwingWarnings(withStair).some(v=>v.code==="door-swing-furniture"&&v.ids.includes(probe.id));
 };
 const pick=f=>{for(const x of xs)for(const y of ys)if(fits(f,x,y))return {x,y};return null;};
 let common=null;
 search:for(const x of xs)for(const y of ys)if(fits(0,x,y)&&fits(1,x,y)){common={x,y};break search;}
 const p0=common||pick(0),p1=common||pick(1);
 if(p0&&p1)for(const [f,label,at] of [[0,t("樓梯（地下）"),p0],[1,t("樓梯（一樓）"),p1]])m.furniture.push({id:uid(),type:"custom",name:label,
  x:at.x,y:at.y,w:.9,d:stairD,h:stairH,rotation:0,locked:false,color:"#d8b26f",floor:f});
 return m;
}
function validate(model){
 const issues=[],add=(severity,code,message,ids)=>issues.push({severity,code,message,ids:ids||[]});
 const m=model||{},walls=Array.isArray(m.walls)?m.walls:[],openings=Array.isArray(m.openings)?m.openings:[],furniture=Array.isArray(m.furniture)?m.furniture:[];
 const floorOf=v=>clamp(Math.round(num(v.floor,0)),0,Math.max(0,num(m.floorCount,1)-1));
 if(!walls.length)add("warning","empty",t("圖則尚沒有牆身，先畫第一間房。"));
 for(const w of walls)if(length(w.a,w.b)<.1)add("error","short-wall",t("有牆身短於 0.1 米。"),[w.id]);
 const ends=[];walls.forEach(w=>{ends.push({p:w.a,id:w.id,wall:w});ends.push({p:w.b,id:w.id,wall:w});});
 const dangling=new Set();
 for(const e of ends)if(!walls.some(w=>w.id!==e.id&&floorOf(w)===floorOf(e.wall)&&distancePointSegment(e.p,w.a,w.b).distance<.03))dangling.add(e.id);
 if(dangling.size)add("warning","open-end",dangling.size+t(" 幅牆有未接合的端點，房間可能未封閉。"),[...dangling]);
 for(const o of openings){
  const w=walls.find(v=>v.id===o.wallId);
  if(!w){add("error","orphan-opening",t("有門窗依附的牆身已被刪除。"),[o.id]);continue;}
  const len=length(w.a,w.b);
  if(o.offset-o.width/2<-.001||o.offset+o.width/2>len+.001)add("error","opening-outside",t("有門窗超出牆身範圍。"),[o.id]);
  if(num(o.sill)+num(o.height)>num(w.height,2.7)+.001)add("error","opening-too-tall",t("有門窗頂部高於牆身。"),[o.id]);
  for(const other of openings){
   if(other.id===o.id||other.wallId!==o.wallId||o.id>other.id)continue;
   if(!openingFits(o,[other]))add("error","opening-overlap",t("同一幅牆上的門窗重疊，或相距少於 5 cm。"),[o.id,other.id]);
  }
 }
 for(let i=0;i<furniture.length;i++)for(let j=i+1;j<furniture.length;j++)
  if(floorOf(furniture[i])===floorOf(furniture[j])&&furnitureOverlap(furniture[i],furniture[j]))add("warning","furniture-overlap","「"+furniture[i].name+t("」與「")+furniture[j].name+t("」在平面上重疊。"),[furniture[i].id,furniture[j].id]);
 const wallBounds=new Map();
 for(const w of walls){
  const fl=floorOf(w),b=wallBounds.get(fl)||{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity};
  b.minX=Math.min(b.minX,w.a.x,w.b.x);b.maxX=Math.max(b.maxX,w.a.x,w.b.x);
  b.minY=Math.min(b.minY,w.a.y,w.b.y);b.maxY=Math.max(b.maxY,w.a.y,w.b.y);
  wallBounds.set(fl,b);
 }
 for(const f of furniture){
  const b=wallBounds.get(floorOf(f));
  if(b&&(f.x<b.minX-1e-6||f.x>b.maxX+1e-6||f.y<b.minY-1e-6||f.y>b.maxY+1e-6))
   add("warning","furniture-outside",t("Furniture is outside the floor plan.")+" ("+f.name+")",[f.id]);
 }
 for(const f of furniture)for(const w of walls)
  if(floorOf(f)===floorOf(w)&&furnitureIntersectsWall(f,w)){add("warning","furniture-wall","「"+f.name+t("」與牆身重疊。"),[f.id,w.id]);break;}
 return issues;
}
function sanitize(raw){
 if(!raw||typeof raw!=="object"||raw.schema!==SCHEMA||raw.version!==VERSION)throw new Error(t("不支援的圖則格式或版本"));
 if(!Array.isArray(raw.walls)||!Array.isArray(raw.furniture)||!Array.isArray(raw.openings)||!Array.isArray(raw.measurements))throw new Error(t("圖則資料不完整"));
 if(Object.entries(OBJECT_LIMITS).some(([key,max])=>raw[key].length>max))throw new Error(t("物件數量超出限制"));
 const safePos=(v)=>clamp(num(v),-1000,1000);
 const safePoint=p=>point(safePos(p&&p.x),safePos(p&&p.y));
 const safeName=(s,fallback)=>typeof s==="string"?clipText(s,80):fallback;
 const m=empty(safeName(raw.name,t("匯入平面圖")));
 m.wallHeight=clamp(num(raw.wallHeight,2.7),1.7,6);
 m.wallThickness=clamp(num(raw.wallThickness,.13),.05,.8);
 m.floorCount=clamp(Math.round(num(raw.floorCount,1)),1,5);
 m.floorHeight=clamp(num(raw.floorHeight,3),2.4,4);
 const safeFloor=v=>clamp(Math.round(num(v&&v.floor,0)),0,m.floorCount-1);
 const seen=new Set();
 function id(v){const key=typeof v==="string"&&v.length<100?v:uid();if(seen.has(key)){const next=uid();seen.add(next);return next;}seen.add(key);return key;}
 const isObj=v=>v&&typeof v==="object"&&!Array.isArray(v);
 m.walls=raw.walls.filter(isObj).map(w=>({id:id(w.id),a:safePoint(w.a),b:safePoint(w.b),height:clamp(num(w.height,2.7),1.7,6),thickness:clamp(num(w.thickness,.13),.05,.8),floor:safeFloor(w)})).filter(w=>length(w.a,w.b)>=.1);
 const wallIds=new Set(m.walls.map(w=>w.id));
 m.openings=raw.openings.filter(isObj).filter(o=>wallIds.has(o.wallId)&&["door","window"].includes(o.type)).map(o=>{
   const w=m.walls.find(v=>v.id===o.wallId),len=length(w.a,w.b);
   const width=clamp(num(o.width,.8),.3,Math.min(3,len*.9));
   const sill=o.type==="door"?0:clamp(num(o.sill,.9),.2,Math.max(.2,w.height-.3));
  const height=clamp(num(o.height,o.type==="door"?2.1:1.1),.3,Math.max(.3,w.height-sill));
  return {id:id(o.id),wallId:w.id,type:o.type,width,offset:clamp(num(o.offset,len/2),width/2,len-width/2),height,sill,floor:safeFloor(w)};
 }).filter(o=>o.width>=.3);
 m.furniture=raw.furniture.filter(isObj).map(f=>{
   const c=catalog.find(v=>v.type===f.type)||catalog[catalog.length-1];
   return {id:id(f.id),type:c.type,name:safeName(f.name,c.name),x:safePos(f.x),y:safePos(f.y),w:clamp(num(f.w,c.w),.1,15),d:clamp(num(f.d,c.d),.1,15),h:clamp(num(f.h,c.h),.1,6),rotation:clamp(num(f.rotation),-Math.PI*100,Math.PI*100),locked:f.locked===true,color:/^#[0-9a-f]{6}$/i.test(f.color||"")?f.color:c.color,floor:safeFloor(f)};
 });
 m.measurements=raw.measurements.filter(isObj).map(q=>({id:id(q.id),a:safePoint(q.a),b:safePoint(q.b),floor:safeFloor(q)}));
 if(raw.shopping)m.shopping=cleanShopping(raw.shopping);
 if(raw.budget)m.budget=cleanBudget(raw.budget);
 if(raw.traces)m.traces=cleanTraces(raw.traces,m.floorCount);
 if(raw.client)m.client=cleanClient(raw.client);
 if(raw.brand)m.brand=cleanBrand(raw.brand);
 if(raw.planMeta)m.planMeta=cleanPlanMeta(raw.planMeta);
 return m;
}

// Optional project annotations. Existing v1 projects keep their original schema.
function cleanPlanMeta(raw){
 const o=raw&&typeof raw==="object"?raw:{},n=Number(o.north);
 return {north:Number.isFinite(n)?((Math.round(n)%360)+360)%360:0,legend:o.legend!==false,doorSwing:o.doorSwing!==false,grid:o.grid!==false};
}
function niceScale(pxPerMeter,maxPx=90){
 if(!(pxPerMeter>0&&maxPx>0))return {meters:0,pixels:0};
 const target=maxPx/pxPerMeter,power=Math.pow(10,Math.floor(Math.log10(target)));
 const meters=([5,2,1].find(n=>n*power<=target+1e-12)||1)*power;
 return {meters,pixels:meters*pxPerMeter};
}
function planSymbols(model,floor){
 const on=o=>(Number(o.floor)||0)===floor,items=[];
 if((model.walls||[]).some(on))items.push("wall");
 if((model.openings||[]).some(o=>on(o)&&o.type==="door"))items.push("door");
 if((model.openings||[]).some(o=>on(o)&&o.type==="window"))items.push("window");
 if((model.furniture||[]).some(on))items.push("furniture");
 if((model.measurements||[]).some(on))items.push("measurement");
 return items;
}
// For orthogonal geometry, flood-fill outside the wall centerline graph, then
// sum enclosed cells and the union of wall footprints inside those cells.
// Open boundaries do not become a fictitious rectangular area.
function planAreas(model,floor=0){
 const walls=(model.walls||[]).filter(o=>(Number(o.floor)||0)===floor);
 const result={gross:0,net:0,rooms:[],available:true};
 if(!walls.length)return result;
 const fix=x=>Math.round(x*1e6)/1e6;
 const seg=[],xs=new Set(),ys=new Set();
 for(const w of walls){
  const x0=fix(Math.min(w.a.x,w.b.x)),x1=fix(Math.max(w.a.x,w.b.x)),y0=fix(Math.min(w.a.y,w.b.y)),y1=fix(Math.max(w.a.y,w.b.y)),half=Math.max(.025,Number(w.thickness||.13)/2);
  if(x1-x0>1e-6&&y1-y0>1e-6)return {...result,available:false};
  if(x1===x0&&y1===y0)continue;
  const rect=x1===x0?[fix(x0-half),fix(x0+half),y0,y1]:[x0,x1,fix(y0-half),fix(y0+half)];
  seg.push({x0,x1,y0,y1,rect});
  [x0,x1,rect[0],rect[1]].forEach(x=>xs.add(x));[y0,y1,rect[2],rect[3]].forEach(y=>ys.add(y));
 }
 if(!seg.length)return result;
 xs.add(Math.min(...xs)-1);xs.add(Math.max(...xs)+1);ys.add(Math.min(...ys)-1);ys.add(Math.max(...ys)+1);
 const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b),nx=X.length-1,ny=Y.length-1,N=nx*ny;
 if(N>180000)return {...result,available:false};
 const ix=new Map(X.map((x,i)=>[x,i])),iy=new Map(Y.map((y,i)=>[y,i]));
 const v=new Uint8Array((nx+1)*ny),h=new Uint8Array(nx*(ny+1)),D=new Int32Array((nx+1)*(ny+1)),stride=nx+1;
 for(const s of seg){
  const x0=ix.get(s.x0),x1=ix.get(s.x1),y0=iy.get(s.y0),y1=iy.get(s.y1);
  if(x0===x1){for(let y=y0;y<y1;y++)v[y*stride+x0]=1;}
  else {for(let x=x0;x<x1;x++)h[y0*nx+x]=1;}
  const a=ix.get(s.rect[0]),b=ix.get(s.rect[1]),c=iy.get(s.rect[2]),d=iy.get(s.rect[3]);
  D[c*stride+a]++;D[c*stride+b]--;D[d*stride+a]--;D[d*stride+b]++;
 }
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const i=y*stride+x;D[i]+=(x?D[i-1]:0)+(y?D[i-stride]:0)-(x&&y?D[i-stride-1]:0);}
 const seen=new Uint8Array(N),queue=new Int32Array(N);
 function flood(first,collect){
  let read=0,write=0,gross=0,net=0,perimeter=0;seen[first]=1;queue[write++]=first;
  const push=i=>{if(!seen[i]){seen[i]=1;queue[write++]=i;}};
  while(read<write){const i=queue[read++],x=i%nx,y=Math.floor(i/nx),dx=X[x+1]-X[x],dy=Y[y+1]-Y[y];
   if(collect){gross+=dx*dy;if(D[y*stride+x]===0)net+=dx*dy;}
   if(x>0&&!v[y*stride+x])push(i-1);else if(collect)perimeter+=dy;
   if(x<nx-1&&!v[y*stride+x+1])push(i+1);else if(collect)perimeter+=dy;
   if(y>0&&!h[y*nx+x])push(i-nx);else if(collect)perimeter+=dx;
   if(y<ny-1&&!h[(y+1)*nx+x])push(i+nx);else if(collect)perimeter+=dx;
  }
  return {gross,net,perimeter};
 }
 flood(0,false);
 for(let i=0;i<N;i++)if(!seen[i]){const r=flood(i,true);if(r.gross>1e-6){result.gross+=r.gross;result.net+=r.net;result.rooms.push(r);}}
 result.gross=round(result.gross,6);result.net=round(result.net,6);
 return result;
}
function doorSwingGeometry(model,o){
 if(o.type!=="door")return null;
 const wall=(model.walls||[]).find(w=>w.id===o.wallId);if(!wall)return null;
 const len=length(wall.a,wall.b);if(len<.1)return null;
 const floor=Number(wall.floor)||0;
 const a=lerp(wall.a,wall.b,(o.offset-o.width/2)/len),b=lerp(wall.a,wall.b,(o.offset+o.width/2)/len),dx=b.x-a.x,dy=b.y-a.y;
 const bounds=getBounds({walls:model.walls},floor),mid=midpoint(wall.a,wall.b),nx=-(wall.b.y-wall.a.y),ny=wall.b.x-wall.a.x;
 const sign=(bounds.cx-mid.x)*nx+(bounds.cy-mid.y)*ny>=0?1:-1;
 const arc=Array.from({length:25},(_,i)=>{const ang=sign*Math.PI*i/48;return {x:a.x+dx*Math.cos(ang)-dy*Math.sin(ang),y:a.y+dx*Math.sin(ang)+dy*Math.cos(ang)};});
 return {floor,hinge:a,closed:b,edge:arc[arc.length-1],arc,poly:[a,...arc]};
}
function planPolyOverlap(a,b){
 for(const p of [a,b])for(let i=0;i<p.length;i++){
  const q=p[i],r=p[(i+1)%p.length],d=Math.hypot(r.x-q.x,r.y-q.y);if(d<1e-9)continue;
  const nx=-(r.y-q.y)/d,ny=(r.x-q.x)/d,A=a.map(v=>v.x*nx+v.y*ny),B=b.map(v=>v.x*nx+v.y*ny);
  if(Math.min(Math.max(...A),Math.max(...B))-Math.max(Math.min(...A),Math.min(...B))<=.002)return false;
 }
 return true;
}
function doorSwingWarnings(model){
 const doors=(model.openings||[]).filter(o=>o.type==="door").map(o=>({o,g:doorSwingGeometry(model,o)})).filter(v=>v.g),out=[];
 for(let i=0;i<doors.length;i++){
  const {o,g}=doors[i];
  for(const f of model.furniture||[])if((Number(f.floor)||0)===g.floor&&planPolyOverlap(g.poly,furnitureCorners(f)))out.push({code:"door-swing-furniture",ids:[o.id,f.id],name:f.name||""});
  for(let j=i+1;j<doors.length;j++)if(doors[j].g.floor===g.floor&&planPolyOverlap(g.poly,doors[j].g.poly))out.push({code:"door-swing-door",ids:[o.id,doors[j].o.id]});
 }
 return out;
}
// Wizard-generated doors can point into other doors or furniture on compact
// plans. Nudge them along their own wall until the plan has no swing warnings.
function settleDoorSwings(m){
 const step=.1,maxPass=16;
 for(let pass=0;pass<maxPass;pass++){
  const warnings=doorSwingWarnings(m);
  if(!warnings.length)return;
  let improved=false;
  for(const id of warnings[0].ids){
   const o=(m.openings||[]).find(v=>v.id===id);
   const wall=(m.walls||[]).find(v=>v.id===o?.wallId);
   if(!o||!wall)continue;
   const len=length(wall.a,wall.b),margin=o.width/2;
   if(len<=o.width+.1)continue;
   const others=m.openings.filter(v=>v!==o),old=o.offset;
   const candidates=[];
   for(let d=step;d<=len;d+=step){candidates.push(round(old+d,3),round(old-d,3));}
   for(const next of candidates){
    const at=clamp(next,margin,len-margin);
    if(Math.abs(at-old)<.001||!openingFits({...o,offset:at},others))continue;
    o.offset=at;
    if(doorSwingWarnings(m).length<warnings.length){improved=true;break;}
    o.offset=old;
   }
   if(improved)break;
  }
  if(!improved)return;
 }
}

function getBounds(model,floor){
 const on=v=>floor===undefined||floor===null||clamp(Math.round(num(v.floor,0)),0,4)===floor;
 const walls=(model.walls||[]).filter(on),furniture=(model.furniture||[]).filter(on),measurements=(model.measurements||[]).filter(on);
 const pts=[];for(const w of walls)pts.push(w.a,w.b);
 for(const f of furniture)pts.push(...furnitureCorners(f));
 for(const q of measurements)pts.push(q.a,q.b);
 if(!pts.length)return {minX:-4,maxX:4,minY:-3,maxY:3,width:8,height:6,cx:0,cy:0,empty:true};
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 return {minX,maxX,minY,maxY,width:Math.max(.1,maxX-minX),height:Math.max(.1,maxY-minY),cx:(minX+maxX)/2,cy:(minY+maxY)/2,empty:false};
}
// Export the fully normalised document so every field the importer treats as
// required is actually present. Legacy one-floor plans omit `floor`; exporting
// the sanitized shape keeps strict round-trips lossless.
function fileExport(model){return JSON.stringify({format:SCHEMA,exportedAt:new Date().toISOString(),project:sanitize(model)},null,2);}
// Inspect only fields supplied by the file; adding missing legacy defaults is safe.
// Reject changed or discarded supplied values rather than silently altering geometry.
function importCorrections(raw,clean){
 const examples=[];let count=0,MISSING=Symbol("missing");
 const display=v=>v===MISSING?"(missing)":v===undefined?"(removed)":typeof v==="object"&&v!==null?(Array.isArray(v)?"[array]":"[object]"):String(JSON.stringify(v)).slice(0,80);
 function changed(path,a,b){count++;if(examples.length<24)examples.push(path+": "+display(a)+" → "+display(b));}
 // Every field written by the exporter is required on import. Previously a
 // missing field was silently replaced by a default (locked -> false, floor
 // 1 -> 0, wall height 3.5 -> 2.7, and so on). `openings.floor` is derived from
 // its wall (and single-floor plans have only floor 0) and is therefore lossless.
 const required={
  walls:["id","a","b","height","thickness","floor"],
  furniture:["id","type","name","x","y","w","d","h","rotation","locked","color","floor"],
  openings:["id","wallId","type","offset","width","height","sill"],
  measurements:["id","a","b","floor"]
 };
 for(const field of ["name","wallHeight","wallThickness","floorCount","floorHeight"])
  if(!Object.prototype.hasOwnProperty.call(raw||{},field))changed(field,MISSING,clean?.[field]);
 for(const [key,fields] of Object.entries(required)){
  const rows=Array.isArray(raw?.[key])?raw[key]:[];
  rows.forEach((item,i)=>{
   if(!item||typeof item!=="object")return;
   for(const field of fields){
    if(field==="floor"&&clean.floorCount===1)continue;
    if(!Object.prototype.hasOwnProperty.call(item,field))changed(key+"["+i+"]."+field,MISSING,clean?.[key]?.[i]?.[field]);
   }
  });
 }
 for(const key of ["walls","measurements"]){
  const rows=Array.isArray(raw?.[key])?raw[key]:[];
  rows.forEach((item,i)=>{
   for(const pointKey of ["a","b"]){
    const p=item?.[pointKey];if(!p||typeof p!=="object")continue;
    for(const axis of ["x","y"])if(!Object.prototype.hasOwnProperty.call(p,axis))changed(key+"["+i+"]."+pointKey+"."+axis,MISSING,clean?.[key]?.[i]?.[pointKey]?.[axis]);
   }
  });
 }
 // A supplied coordinate outside the plan area is not a harmless clamp: it
 // silently places furniture outside the house. Values inside 0–1000 but far
 // beyond the wall footprint (e.g. x=500 on an 11 m plan) also make the item
 // disappear after fit(), so validate against the house bounds plus a margin.
 const outside=(v,minAllowed=0)=>{const n=Number(v);return Number.isFinite(n)&&(n<minAllowed||n>1000);};
 const wallBounds=new Map(),margin=5;
 for(const w of clean.walls||[]){
  const floor=clamp(Math.round(num(w.floor,0)),0,Math.max(0,clean.floorCount-1));
  const b=wallBounds.get(floor)||{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity};
  b.minX=Math.min(b.minX,w.a.x,w.b.x);b.maxX=Math.max(b.maxX,w.a.x,w.b.x);
  b.minY=Math.min(b.minY,w.a.y,w.b.y);b.maxY=Math.max(b.maxY,w.a.y,w.b.y);
  wallBounds.set(floor,b);
 }
 (Array.isArray(raw?.furniture)?raw.furniture:[]).forEach((item,i)=>{
  if(!item||typeof item!=="object")return;
  const rawFloor=typeof item.floor==="number"&&Number.isFinite(item.floor)?item.floor:(clean.furniture?.[i]?.floor??0);
  const floor=clamp(Math.round(num(rawFloor,0)),0,Math.max(0,clean.floorCount-1));
  const b=wallBounds.get(floor);
  for(const axis of ["x","y"]){
   const v=item[axis],lo=axis==="x"?b?.minX:b?.minY,hi=axis==="x"?b?.maxX:b?.maxY;
   const minAllowed=!b||lo<0?-1000:0;
   if(outside(v,minAllowed))changed("furniture["+i+"]."+axis,v,"(outside plan area)");
   else if(b&&Number.isFinite(Number(v))&&(Number(v)<lo-margin||Number(v)>hi+margin))changed("furniture["+i+"]."+axis,v,"(outside house bounds)");
  }
 });
 // Wall endpoints define the footprint itself, so validate each wall against
 // the footprint formed by the remaining walls on its floor (leave-one-out).
 // sanitize only clamps coordinates to ±1000, so one corrupted endpoint
 // (a.y=250 or a.x=-999 on a 9 m plan) otherwise passes untouched and
 // silently stretches the whole plan. A wall longer than 100 m is rejected
 // outright: no supported plan (wizard maximum 24 m) comes close.
 const rawWalls=Array.isArray(raw?.walls)?raw.walls:[];
 const wallFloorOf=item=>typeof item?.floor==="number"&&Number.isFinite(item.floor)?clamp(Math.round(item.floor),0,Math.max(0,clean.floorCount-1)):0;
 const finitePoint=p=>p&&typeof p==="object"&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))?{x:Number(p.x),y:Number(p.y)}:null;
 rawWalls.forEach((item,i)=>{
  if(!item||typeof item!=="object")return;
  const a=finitePoint(item.a),b=finitePoint(item.b);if(!a||!b)return;
  const len=Math.hypot(b.x-a.x,b.y-a.y);
  if(len>100)changed("walls["+i+"]",round(len,2)+" m wall","(outside house bounds)");
  const others=[];
  rawWalls.forEach((other,j)=>{
   if(j===i||!other||typeof other!=="object"||wallFloorOf(other)!==wallFloorOf(item))return;
   const oa=finitePoint(other.a),ob=finitePoint(other.b);if(oa&&ob)others.push(oa,ob);
  });
  if(others.length<4)return; // fewer than two other walls: footprint underdetermined
  const lo={x:Math.min(...others.map(p=>p.x)),y:Math.min(...others.map(p=>p.y))};
  const hi={x:Math.max(...others.map(p=>p.x)),y:Math.max(...others.map(p=>p.y))};
  for(const [pointKey,p] of [["a",a],["b",b]])for(const axis of ["x","y"])
   if(p[axis]<lo[axis]-margin||p[axis]>hi[axis]+margin)changed("walls["+i+"]."+pointKey+"."+axis,item[pointKey][axis],"(outside house bounds)");
 });
 function walk(a,b,path){
  if(a===b)return;
  if(a===null||b===null||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b)){changed(path,a,b);return;}
  if(Array.isArray(a)){if(a.length!==b.length){changed(path+".length",a.length,b.length);return;}a.forEach((v,i)=>walk(v,b[i],path+"["+i+"]"));return;}
  for(const k of Object.keys(a)){const next=path?path+"."+k:k;if(!Object.prototype.hasOwnProperty.call(b,k)){changed(next,a[k],undefined);continue;}walk(a[k],b[k],next);}
 }
 walk(raw,clean,"");return {count,examples};
}
function fileImport(text,{rejectCorrections=false}={}){
 if(text.length>3000000)throw new Error(t("檔案超過 3 MB 限制"));
 const obj=JSON.parse(text),raw=obj&&obj.format===SCHEMA?obj.project:obj,clean=sanitize(raw);
 if(rejectCorrections){const {count,examples}=importCorrections(raw,clean);if(count)throw new Error(t("Import would change supplied values. File not imported.")+" ("+count+")\n"+examples.join("\n")+(count>examples.length?"\n…":""));}
 return clean;
}
const units=["m","cm","mm","ft-in"];
const factors={m:1,cm:100,mm:1000};
function unitValue(m,unit){
 if(unit==="ft-in"){const neg=m<0?"-":"",inches=Math.abs(m)/.0254;let feet=Math.floor(inches/12),rest=round(inches-feet*12,6);if(rest>=12){feet++;rest=0;}return neg+feet+"' "+rest+'"';}
 return String(round(round(m,6)*(factors[unit]||1),6));
}
function parseUnit(value,unit){
 const s=String(value).trim();if(!s)return NaN;
 if(unit==="ft-in"){const match=s.match(/^([+-]?)(\d+)\s*'\s*(\d+(?:\.\d+)?)\s*"?$/);if(match){const inch=Number(match[3]);return inch<12?(match[1]==="-"?-1:1)*(Number(match[2])*12+inch)*.0254:NaN;}const n=Number(s);return Number.isFinite(n)?n*.3048:NaN;}
 return Number(s)/(factors[unit]||1);
}
function formatLength(m,unit="m"){if(unit==="ft-in"){const sign=m<0?"-":"",inch=Math.abs(m)/.0254;let feet=Math.floor(inch/12),rest=round(inch-feet*12,2);if(rest>=12){feet++;rest=0;}return sign+feet+"' "+rest+'"';}return (unit==="m"?round(m,2).toFixed(2):String(round(m*(factors[unit]||1),unit==="mm"?1:2)))+" "+unit;}
function formatArea(m,unit="m"){const f=unit==="ft-in"?1/.3048:(factors[unit]||1);return round(m*f*f,2)+" "+(unit==="ft-in"?"ft":unit)+"²";}
const currencies=["HKD","USD","EUR","GBP","CNY","TWD","JPY"];
function shoppingKey(f){return JSON.stringify([f.type,f.name,round(f.w,6),round(f.d,6),round(f.h,6)]);}
function cleanShopping(raw){
 const currency=currencies.includes(raw?.currency)?raw.currency:"HKD",prices=Object.create(null);
 if(raw?.prices&&typeof raw.prices==="object")for(const [k,v] of Object.entries(raw.prices).slice(0,500)){if(k.length<=400&&Number.isSafeInteger(v)&&v>=0&&v<=1000000000)prices[k]=v;}
 return {currency,prices};
}
function shoppingSummary(model){
 const store=cleanShopping(model.shopping),groups=new Map();
 for(const f of model.furniture){const key=shoppingKey(f);if(!groups.has(key))groups.set(key,{key,name:f.name,w:f.w,d:f.d,h:f.h,count:0,price:store.prices[key]??null});groups.get(key).count++;}
 const rows=[...groups.values()].map(r=>({...r,total:r.price===null?null:r.count*r.price}));
 return {currency:store.currency,rows,total:rows.reduce((n,r)=>n+(r.total??0),0),unpriced:rows.reduce((n,r)=>n+(r.price===null?r.count:0),0)};
}
function csvCell(v){let s=String(v??"");if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function cleanBudget(raw){return {rows:Array.isArray(raw?.rows)?raw.rows.slice(0,100).map(row=>({id:String(row.id||uid()).slice(0,100),name:clipText(row.name||"",80),qty:clamp(num(row.qty,1),0,100000),cost:row.cost===null||row.cost===undefined?null:clamp(Math.round(num(row.cost)),0,1000000000)})):[],contingency:clamp(num(raw?.contingency,0),0,100)};}
function budgetSummary(m){const b=cleanBudget(m.budget),s=shoppingSummary(m),rows=b.rows.map(r=>({...r,total:r.cost===null?null:Math.round(r.qty*r.cost)})),work=rows.reduce((sum,r)=>sum+(r.total??0),0),subtotal=work+s.total,contingency=Math.round(subtotal*b.contingency/100);return {currency:s.currency,rows,work,furniture:s.total,unpriced:s.unpriced+rows.filter(r=>r.cost===null).length,subtotal,contingency,total:subtotal+contingency,rate:b.contingency};}
// Browser image decoding can silently accept a truncated PNG/JPEG/WebP and
// paint a blank or half image. Validate the container before decode so a
// damaged trace file is rejected like any other invalid upload.
const CRC_TABLE=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}return table;})();
// JPEG entropy data can be badly damaged while SOI/EOI stay intact, and
// browser decoders then silently paint gray fill. Validate the marker
// structure and, for sequential Huffman files, strictly decode the entropy
// stream's block accounting: every MCU must decode with valid Huffman codes
// and exactly 64 coefficients per block, ending precisely at EOI.
function jpegHuffmanTable(counts,symbols){
 const codes=new Map();let code=0,idx=0;
 for(let len=1;len<=16;len++){for(let n=0;n<counts[len-1];n++){codes.set(len+":"+code,symbols[idx++]);code++;}code<<=1;}
 return codes;
}
function jpegEntropyDecodes(u,start,end,sof,scanComps,dht,dri){
 let pos=start,bitBuf=0,bitCnt=0;
 const tables=new Map();
 for(const sc of scanComps)for(const [kind,id] of [["dc",sc.td],["ac",sc.ta]]){
  const key=kind+id;if(tables.has(key))continue;
  const def=dht.get((kind==="dc"?0:4)+id);if(!def)return false;
  tables.set(key,jpegHuffmanTable(def.counts,def.symbols));
 }
 function nextByte(){
  if(pos>=end)return -1;
  const b=u[pos++];
  if(b===0xff){
   if(pos>=end)return -1;
   const m=u[pos];
   if(m===0x00){pos++;return 0xff;}
   if(m>=0xd0&&m<=0xd7){pos++;bitCnt=0;bitBuf=0;return nextByte();}
   return -1;
  }
  return b;
 }
 function readBit(){
  if(bitCnt===0){const b=nextByte();if(b<0)return -1;bitBuf=b;bitCnt=8;}
  const bit=(bitBuf>>7)&1;bitBuf=(bitBuf<<1)&255;bitCnt--;return bit;
 }
 function readBits(n){let v=0;for(let i=0;i<n;i++){const b=readBit();if(b<0)return -1;v=(v<<1)|b;}return v;}
 function decodeSymbol(table){
  let code=0;
  for(let len=1;len<=16;len++){const b=readBit();if(b<0)return -1;code=(code<<1)|b;const key=len+":"+code;if(table.has(key))return table.get(key);}
  return -1;
 }
 function decodeBlock(sc){
  const dcTable=tables.get("dc"+sc.td),acTable=tables.get("ac"+sc.ta);
  const cat=decodeSymbol(dcTable);if(cat<0||cat>15)return false;
  if(cat>0&&readBits(cat)<0)return false;
  let k=1;
  while(k<64){
   const rs=decodeSymbol(acTable);if(rs<0)return false;
   const run=rs>>4,size=rs&15;
   if(size===0){if(run!==15)break;k+=16;continue;}
   k+=run;if(k>63)return false;
   if(readBits(size)<0)return false;
   k++;
  }
  return k<=64;
 }
 const hMax=Math.max(...sof.comps.map(c=>c.hs)),vMax=Math.max(...sof.comps.map(c=>c.vs));
 let mcus;
 if(scanComps.length>1){
  mcus=Math.ceil(sof.w/(8*hMax))*Math.ceil(sof.h/(8*vMax));
 }else{
  const c=scanComps[0].comp;
  mcus=Math.ceil(Math.ceil(sof.w*c.hs/hMax)/8)*Math.ceil(Math.ceil(sof.h*c.vs/vMax)/8);
 }
 let sinceRestart=0;
 for(let m=0;m<mcus;m++){
  if(dri>0&&sinceRestart===dri){bitCnt=0;bitBuf=0;sinceRestart=0;}
  for(const sc of scanComps){
   const blocks=scanComps.length>1?sc.comp.hs*sc.comp.vs:1;
   for(let b=0;b<blocks;b++)if(!decodeBlock(sc))return false;
  }
  sinceRestart++;
 }
 // After the final MCU only padding bits to the byte boundary may remain.
 if(bitCnt>0){const padMask=(1<<bitCnt)-1;if((bitBuf>>(8-bitCnt))!==padMask&&bitBuf!==0)return false;}
 return pos>=end||(pos===end-0&&bitCnt===0)||pos<=end&&u.subarray(pos,end).every(b=>b===0xff);
}
function jpegLooksComplete(u,dv){
 if(u.length<20||u[0]!==0xff||u[1]!==0xd8)return false;
 let off=2,sof=null,dri=0,scans=0,sawDQT=false;
 const dht=new Map();
 while(off+2<=u.length){
  if(u[off]!==0xff)return false;
  let m=u[off+1];
  while(m===0xff){off++;if(off+1>=u.length)return false;m=u[off+1];}
  if(m===0xd9)return scans>0&&off+2===u.length;
  if(m===0x01||(m>=0xd0&&m<=0xd8))return false;
  if(off+4>u.length)return false;
  const len=dv.getUint16(off+2);if(len<2||off+2+len>u.length)return false;
  const p=off+4,segEnd=off+2+len;
  if(m===0xc0||m===0xc1||m===0xc2){
   if(sof)return false;
   const prec=u[p],h=dv.getUint16(p+1),w=dv.getUint16(p+3),nc=u[p+5];
   if(prec!==8||!h||!w||nc<1||nc>4||len!==8+3*nc)return false;
   sof={type:m,w,h,comps:[]};
   for(let c=0;c<nc;c++){
    const hv=u[p+7+3*c],hs=hv>>4,vs=hv&15;
    if(hs<1||hs>4||vs<1||vs>4)return false;
    sof.comps.push({id:u[p+6+3*c],hs,vs});
   }
  }else if(m===0xc4){
   let q=p;
   while(q<segEnd){
    const tc=u[q]>>4,th=u[q]&15;if(tc>1||th>3||q+17>segEnd)return false;
    const counts=Array.from(u.subarray(q+1,q+17)),total=counts.reduce((a,b)=>a+b,0);
    if(total>256||q+17+total>segEnd)return false;
    dht.set(tc*4+th,{counts,symbols:u.subarray(q+17,q+17+total)});
    q+=17+total;
   }
   if(q!==segEnd)return false;
  }else if(m===0xdb){
   sawDQT=true;
  }else if(m===0xdd){
   if(len!==4)return false;dri=dv.getUint16(p);
  }else if(m===0xda){
   if(!sof||!sawDQT)return false;
   const ns=u[p];if(ns<1||ns>4||len!==6+2*ns)return false;
   const scanComps=[];
   for(let c=0;c<ns;c++){
    const comp=sof.comps.find(v=>v.id===u[p+1+2*c]);if(!comp)return false;
    const tt=u[p+2+2*c];scanComps.push({comp,td:tt>>4,ta:tt&15});
   }
   let i=segEnd,end=-1;
   while(i<u.length-1){
    if(u[i]===0xff){
     const mm=u[i+1];
     if(mm===0x00||(mm>=0xd0&&mm<=0xd7)){i+=2;continue;}
     if(mm===0xff){i++;continue;}
     end=i;break;
    }
    i++;
   }
   if(end<0||end===segEnd)return false;
   if(sof.type!==0xc2&&!jpegEntropyDecodes(u,segEnd,end,sof,scanComps,dht,dri))return false;
   scans++;
   off=end;continue;
  }else if(m>=0xc3&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc){
   return false; // arithmetic-coded or lossless SOF: unsupported by browser decoders here
  }
  off=segEnd;
 }
 return false;
}
function imageLooksComplete(bytes,mime){
 if(!bytes||bytes.byteLength<12)return false;
 const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const ascii=(from,count)=>{let s="";for(let i=from;i<from+count;i++)s+=String.fromCharCode(u[i]);return s;};
 if(mime==="image/png"||ascii(0,8)==="\x89PNG\r\n\x1a\n"){
  let off=8,sawIHDR=false,sawIDAT=false;
  while(off+12<=u.length){
   const len=dv.getUint32(off);
   if(len>0x7fffffff||off+12+len>u.length)return false;
   const type=ascii(off+4,4);
   if(!sawIHDR&&type!=="IHDR")return false;
   let crc=-1;for(let i=off+4;i<off+8+len;i++)crc=CRC_TABLE[(crc^u[i])&255]^(crc>>>8);
   if(((crc^-1)>>>0)!==dv.getUint32(off+8+len))return false;
   if(type==="IHDR"){if(len!==13)return false;sawIHDR=true;}
   if(type==="IDAT")sawIDAT=true;
   if(type==="IEND")return sawIHDR&&sawIDAT&&len===0&&off+12===u.length;
   off+=12+len;
  }
  return false;
 }
 if(mime==="image/jpeg"||(u[0]===0xff&&u[1]===0xd8))
  return jpegLooksComplete(u,dv);
 if(mime==="image/webp"||ascii(0,4)==="RIFF"){
  if(u.length<20||ascii(0,4)!=="RIFF"||ascii(8,4)!=="WEBP"||dv.getUint32(4,true)+8!==u.length)return false;
  let off=12,found=false;
  while(off+8<=u.length){
   const fourcc=ascii(off,4),len=dv.getUint32(off+4,true),padded=len+(len%2);
   if(off+8+padded>u.length)return false;
   if(fourcc==="VP8 "||fourcc==="VP8L"||fourcc==="VP8X")found=true;
   off+=8+padded;
  }
  return found&&off===u.length;
 }
 return false;
}
function cleanTraces(raw,floors=5){const list=[];for(const v of Array.isArray(raw)?raw.slice(0,5):[]){if(!v||!Number.isInteger(v.floor)||v.floor<0||v.floor>=floors||list.some(x=>x.floor===v.floor)||typeof v.data!=="string"||v.data.length>450000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.data)||!(v.w>0&&v.w<=1000&&v.h>0&&v.h<=1000))continue;list.push({floor:v.floor,data:v.data,w:num(v.w),h:num(v.h),x:clamp(num(v.x),-1000,1000),y:clamp(num(v.y),-1000,1000),opacity:clamp(num(v.opacity,.4),.05,1)});}return list;}
function cleanClient(raw){return {client:clipText(raw?.client||"",100),reference:clipText(raw?.reference||"",80),status:["draft","active","completed","archived"].includes(raw?.status)?raw.status:"draft",notes:clipText(raw?.notes||"",1000)};}
function cleanBrand(raw){return {company:clipText(raw?.company||"",80),title:clipText(raw?.title||"",80),color:/^#[0-9a-f]{6}$/i.test(raw?.color||"")?raw.color:"#11685a",logo:typeof raw?.logo==="string"&&raw.logo.length<=160000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(raw.logo)?raw.logo:""};}

// Bluetooth laser distance metering profiles and payload parsers.
const BLUETOOTH_PROFILES=Object.freeze({
 leica:Object.freeze({name:"Leica DISTO",service:"3ab10100-f831-4395-b29d-570977d5bf94",notify:"3ab10101-f831-4395-b29d-570977d5bf94",command:"3ab10109-f831-4395-b29d-570977d5bf94",triggerByte:0x67}),
 bosch:Object.freeze({name:"Bosch GLM / PLR",service:"02a6c0d0-0451-4000-b000-fb3210111989",notify:"02a6c0d1-0451-4000-b000-fb3210111989",legacyService:"00005301-0000-0041-5253-534f46540000",legacyNotify:"00005302-0000-0041-5253-534f46540000",autoSyncFrame:Object.freeze([0xc0,0x55,0x02,0x01,0x00,0x1a])}),
 nordic:Object.freeze({name:"Nordic UART",service:"6e400001-b5a3-f393-e0a9-e50e24dcca9e",notify:"6e400003-b5a3-f393-e0a9-e50e24dcca9e",write:"6e400002-b5a3-f393-e0a9-e50e24dcca9e"}),
 hm10:Object.freeze({name:"BLE Serial",service:"0000ffe0-0000-1000-8000-00805f9b34fb",notify:"0000ffe1-0000-1000-8000-00805f9b34fb"}),
 optionalServices:Object.freeze([
  "3ab10100-f831-4395-b29d-570977d5bf94",
  "02a6c0d0-0451-4000-b000-fb3210111989",
  "00005301-0000-0041-5253-534f46540000",
  "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  "0000ffe0-0000-1000-8000-00805f9b34fb"
 ])
});
function parseBluetoothText(raw,defaultUnit="m"){
 const text=String(raw??"").trim();
 if(!text||text.length>120)return null;
 const cleaned=text.replace(/[\r\n\0]+/g," ").replace(/^(?:dist(?:ance)?|d|l(?:en(?:gth)?)?|meas(?:urement)?|val(?:ue)?|reading)\s*[:=]\s*/i,"").trim();
 const ftIn=cleaned.match(/^([+-]?\d+)\s*(?:'|’|ft)\s*(\d+(?:\.\d+)?)\s*(?:"|”|in)?$/i);
 if(ftIn){
  const feet=Number(ftIn[1]),inch=Number(ftIn[2]);
  if(Number.isFinite(feet)&&Number.isFinite(inch)&&inch>=0&&inch<12){
   const sign=feet<0||ftIn[1].startsWith("-")?-1:1;
   const m=sign*(Math.abs(feet)*12+inch)*.0254;
   if(m>=.01&&m<=1000)return {meters:round(m,4),unit:"ft-in",raw:text,format:"text"};
  }
  return null;
 }
 const match=cleaned.match(/^([+-]?\d+(?:[.,]\d+)?)\s*(mm|cm|m|ft|in|'|’|"|”)?$/i);
 if(!match)return null;
 const val=Number(match[1].replace(",","."));
 if(!Number.isFinite(val))return null;
 const token=(match[2]||"").toLowerCase();
 let m=NaN,u=defaultUnit;
 if(token==="m"){m=val;u="m";}
 else if(token==="cm"){m=val/100;u="cm";}
 else if(token==="mm"){m=val/1000;u="mm";}
 else if(token==="ft"||token==="'"||token==="’"){m=val*.3048;u="ft-in";}
 else if(token==="in"||token==='"'||token==="”"){m=val*.0254;u="ft-in";}
 else {
  u=units.includes(defaultUnit)?defaultUnit:"m";
  m=u==="ft-in"?val*.3048:val/(factors[u]||1);
 }
 if(!Number.isFinite(m)||m<.01||m>1000)return null;
 return {meters:round(m,4),unit:u,raw:text,format:"text"};
}
function toUint8(input){
 if(input instanceof Uint8Array)return input;
 if(input instanceof ArrayBuffer)return new Uint8Array(input);
 if(ArrayBuffer.isView(input))return new Uint8Array(input.buffer,input.byteOffset,input.byteLength);
 if(Array.isArray(input))return Uint8Array.from(input);
 return null;
}
function bytesToHex(u){return Array.from(u,b=>b.toString(16).padStart(2,"0")).join(" ");}
function decodeAscii(u){
 let end=u.length;while(end>0&&u[end-1]===0)end--;
 if(!end)return "";
 let s="",hasDigit=false;
 for(let i=0;i<end;i++){
  const b=u[i];
  if(b===9||b===10||b===13||(b>=32&&b<=126)){
   if(b>=48&&b<=57)hasDigit=true;
   s+=String.fromCharCode(b);
  }else return "";
 }
 return hasDigit?s:"";
}
function parseBluetoothPayload(input,options={}){
 const defaultUnit=options.defaultUnit||"m";
 if(typeof input==="string")return parseBluetoothText(input,defaultUnit);
 const u=toUint8(input);
 if(!u||!u.length)return null;
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const uuid=String(options.uuid||"").toLowerCase();
 let proto=String(options.protocol||"auto").toLowerCase();
 if(proto==="auto"){
  if(uuid.includes("3ab10101"))proto="leica";
  else if(uuid.includes("02a6c0d1")||uuid.includes("00005302"))proto="bosch";
  else if(uuid.includes("6e400003")||uuid.includes("0000ffe1"))proto="ascii";
 }
 const validMeters=v=>Number.isFinite(v)&&v>=.01&&v<=350;
 const binaryReading=(v,unit,format)=>({meters:round(v,4),unit,raw:bytesToHex(u),format});
 if(proto==="bosch"||(proto==="auto"&&u[0]===0xc0&&u[1]===0x55)){
  // Known distance modes only. Angle, status, and computed area/volume
  // frames can contain plausible floats in the same position.
  if(u.length===20&&u[0]===0xc0&&u[1]===0x55&&u[2]===0x10&&[0x05,0x09,0x0a].includes(u[3])){
   const v=dv.getFloat32(7,true);
   if(validMeters(v))return binaryReading(v,"m","bosch-mt");
  }
  return null;
 }
 if(proto==="leica"){
  if(u.length===4){
   const v=dv.getFloat32(0,true);
   if(validMeters(v))return binaryReading(v,"m","leica-float32");
  }
  return null;
 }
 if(proto==="uint16-mm"){
  if(u.length===2){
   const v=dv.getUint16(0,true)/1000;
   if(v>=.01&&v<=65)return binaryReading(v,"mm","uint16-mm");
  }
  return null;
 }
 if(proto==="ascii"){
  const txt=decodeAscii(u);
  const parsed=txt?parseBluetoothText(txt,defaultUnit):null;
  return parsed?{...parsed,format:"ascii-ble"}:null;
 }
 const txt=decodeAscii(u);
 if(txt&&/^[\sA-Za-z0-9.:=+\-'"/,]+$/.test(txt)){
  const parsed=parseBluetoothText(txt,defaultUnit);
  if(parsed&&(/[a-zA-Z'"]/.test(txt)||u.length!==4))return {...parsed,format:"ascii-ble"};
 }
 if(u.length===4){
  const v=dv.getFloat32(0,true);
  if(validMeters(v))return binaryReading(v,"m","float32-le");
 }
 if(txt){
  const parsed=parseBluetoothText(txt,defaultUnit);
  if(parsed)return {...parsed,format:"ascii-ble"};
 }
 return null;
}

// LiDAR / iPhone 3D scan parsers (OBJ, PLY, STL, XYZ/PTS, GLB/glTF, USDA/USDZ, RoomPlan JSON)
// and orthogonal floor-plan wall extraction.
function decodeUtf8(u){
 if(typeof TextDecoder!=="undefined")return new TextDecoder("utf-8",{fatal:false}).decode(u);
 let s="";for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return s;
}
function decodeBase64Bytes(b64){
 if(typeof atob==="function"){
  const bin=atob(b64),out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
 }
 if(typeof Buffer!=="undefined")return new Uint8Array(Buffer.from(b64,"base64"));
 return new Uint8Array(0);
}
function parseZipEntries(input){
 const u=toUint8(input);if(!u||u.length<22)return [];
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const entries=[];
 let eocd=-1;
 for(let i=u.length-22;i>=Math.max(0,u.length-65560);i--){
  if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
 }
 if(eocd>=0){
  const count=dv.getUint16(eocd+10,true),cdOff=dv.getUint32(eocd+16,true);
  let off=cdOff;
  for(let i=0;i<count&&off+46<=u.length;i++){
   if(dv.getUint32(off,true)!==0x02014b50)break;
   const method=dv.getUint16(off+10,true),compSize=dv.getUint32(off+20,true);
   const nameLen=dv.getUint16(off+28,true),extraLen=dv.getUint16(off+30,true),commentLen=dv.getUint16(off+32,true);
   const localOff=dv.getUint32(off+42,true);
   if(off+46+nameLen>u.length)break;
   const name=decodeUtf8(u.subarray(off+46,off+46+nameLen));
   if(localOff+30<=u.length&&dv.getUint32(localOff,true)===0x04034b50){
    const lName=dv.getUint16(localOff+26,true),lExtra=dv.getUint16(localOff+28,true);
    const dataOff=localOff+30+lName+lExtra;
    if(dataOff+compSize<=u.length)entries.push({name,method,bytes:u.subarray(dataOff,dataOff+compSize)});
   }
   off+=46+nameLen+extraLen+commentLen;
  }
  if(entries.length)return entries;
 }
 let off=0;
 while(off+30<=u.length&&dv.getUint32(off,true)===0x04034b50){
  const method=dv.getUint16(off+8,true),compSize=dv.getUint32(off+18,true);
  const nameLen=dv.getUint16(off+26,true),extraLen=dv.getUint16(off+28,true);
  const name=decodeUtf8(u.subarray(off+30,off+30+nameLen));
  const dataOff=off+30+nameLen+extraLen;
  if(dataOff+compSize>u.length)break;
  entries.push({name,method,bytes:u.subarray(dataOff,dataOff+compSize)});
  off=dataOff+compSize;
 }
 return entries;
}
function downsampleXYZ(arr,maxPoints=120000){
 const total=Math.floor(arr.length/3);
 if(total<=maxPoints)return arr instanceof Float32Array?arr:Float32Array.from(arr);
 // Seeded reservoir sampling: uniform regardless of vertex ordering. A fixed
 // stride (total/maxPoints) aliases with periodic vertex orderings and can
 // silently delete a whole wall whose points sit on the skipped indices (#156).
 let seed=0x9e3779b9;
 const rand=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
 const out=new Float32Array(maxPoints*3);
 for(let i=0;i<maxPoints;i++){out[i*3]=arr[i*3];out[i*3+1]=arr[i*3+1];out[i*3+2]=arr[i*3+2];}
 for(let i=maxPoints;i<total;i++){
  const j=Math.floor(rand()*(i+1));
  if(j<maxPoints){out[j*3]=arr[i*3];out[j*3+1]=arr[i*3+1];out[j*3+2]=arr[i*3+2];}
 }
 return out;
}
function parseObjScan(text,maxPoints){
 const verts=[];let unitHint=null,malformed=0;
 const lines=text.split(/\r?\n/);
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();
  if(!line)continue;
  if(line[0]==="#"){
   const um=line.match(/\bunits?\s*[:=]\s*(m|cm|mm|ft|in)\b/i);
   if(um)unitHint=um[1].toLowerCase();
   continue;
  }
  if(line[0]==="v"&&(line[1]===" "||line[1]==="\t")){
   const parts=line.split(/\s+/);
   const x=Number(parts[1]),y=Number(parts[2]),z=Number(parts[3]);
   if(parts.length>=4&&Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&Math.abs(x)<1e6&&Math.abs(y)<1e6&&Math.abs(z)<1e6){
    verts.push(x,y,z);
   }else malformed++;
  }else if(line[0]==="f"&&(line[1]===" "||line[1]==="\t")){
   // A face referencing vertices that do not exist means the file was cut
   // short or corrupted; count it so the import can warn instead of silently
   // producing a wrong-sized plan (#158).
   const idx=line.split(/\s+/).slice(1).map(tok=>parseInt(tok.split("/")[0],10));
   if(idx.length<3||idx.some(n=>!Number.isFinite(n)||n===0||Math.abs(n)>verts.length))malformed++;
  }
 }
 return {format:"obj",upAxisHint:"y",unitScaleHint:unitHint==="cm"?.01:unitHint==="mm"?.001:unitHint==="ft"?.3048:unitHint==="in"?.0254:null,rawCount:Math.floor(verts.length/3),points:downsampleXYZ(verts,maxPoints),warnings:malformed?["scan-malformed-lines"]:[]};
}
function parsePlyScan(u,maxPoints){
 const maxHeader=Math.min(u.length,32768);
 let headerEnd=-1;
 for(let i=0;i<=maxHeader-10;i++){
  if(u[i]===101&&u[i+1]===110&&u[i+2]===100&&u[i+3]===95&&u[i+4]===104&&u[i+5]===101&&u[i+6]===97&&u[i+7]===100&&u[i+8]===101&&u[i+9]===114){
   let j=i+10;if(u[j]===13)j++;if(u[j]===10)j++;headerEnd=j;break;
  }
 }
 if(headerEnd<0)throw new Error(t("掃描檔案格式不正確"));
 const header=decodeUtf8(u.subarray(0,headerEnd)).split(/\r?\n/);
 let fmt="ascii",curElem=null;const elements=[];
 const sizes={char:1,int8:1,uchar:1,uint8:1,short:2,int16:2,ushort:2,uint16:2,int:4,int32:4,uint:4,uint32:4,float:4,float32:4,double:8,float64:8};
 for(const raw of header){
  const p=raw.trim().split(/\s+/);
  if(!p[0]||p[0]==="comment"||p[0]==="obj_info")continue;
  if(p[0]==="format")fmt=p[1];
  else if(p[0]==="element"){curElem={name:p[1],count:Number(p[2])||0,props:[],byteSize:0,fixed:true};elements.push(curElem);}
  else if(p[0]==="property"&&curElem){
   if(p[1]==="list"){curElem.fixed=false;curElem.props.push({list:true});}
   else {const sz=sizes[p[1]];if(!sz)throw new Error(t("掃描檔案格式不正確"));curElem.props.push({name:p[p.length-1],type:p[1],size:sz,offset:curElem.byteSize});curElem.byteSize+=sz;}
  }
 }
 const vElem=elements.find(e=>e.name==="vertex");
 if(!vElem||!vElem.count)return {format:"ply",upAxisHint:null,unitScaleHint:null,rawCount:0,points:new Float32Array(0)};
 const px=vElem.props.find(p=>p.name==="x"),py=vElem.props.find(p=>p.name==="y"),pz=vElem.props.find(p=>p.name==="z");
 if(!px||!py||!pz)throw new Error(t("掃描檔案格式不正確"));
 const out=[];
 if(fmt==="ascii"){
  let skipLines=0;for(const e of elements){if(e===vElem)break;skipLines+=e.count;}
  const lines=decodeUtf8(u.subarray(headerEnd)).split(/\r?\n/);
  const xi=vElem.props.indexOf(px),yi=vElem.props.indexOf(py),zi=vElem.props.indexOf(pz);
  const step=Math.max(1,Math.floor(vElem.count/maxPoints));
  let lineIdx=0,seen=0;
  while(lineIdx<lines.length&&seen<skipLines+vElem.count){
   const line=lines[lineIdx++].trim();if(!line)continue;
   if(seen>=skipLines){
    const idx=seen-skipLines;
    if(idx%step===0){
     const cols=line.split(/\s+/);
     const x=Number(cols[xi]),y=Number(cols[yi]),z=Number(cols[zi]);
     if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))out.push(x,y,z);
    }
   }
   seen++;
  }
  return {format:"ply",upAxisHint:null,unitScaleHint:null,rawCount:vElem.count,points:downsampleXYZ(out,maxPoints)};
 }
 const le=fmt==="binary_little_endian";
 if(!le&&fmt!=="binary_big_endian")throw new Error(t("掃描檔案格式不正確"));
 let startOff=headerEnd;
 for(const e of elements){if(e===vElem)break;if(!e.fixed)throw new Error(t("掃描檔案格式不正確"));startOff+=e.count*e.byteSize;}
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 const readProp=(base,p)=>{
  const off=base+p.offset;
  if(off+p.size>u.length)return NaN;
  switch(p.type){
   case "float":case "float32":return dv.getFloat32(off,le);
   case "double":case "float64":return dv.getFloat64(off,le);
   case "int":case "int32":return dv.getInt32(off,le);
   case "uint":case "uint32":return dv.getUint32(off,le);
   case "short":case "int16":return dv.getInt16(off,le);
   case "ushort":case "uint16":return dv.getUint16(off,le);
   case "char":case "int8":return dv.getInt8(off);
   default:return dv.getUint8(off);
  }
 };
 const avail=Math.min(vElem.count,Math.floor((u.length-startOff)/vElem.byteSize));
 const step=Math.max(1,Math.floor(avail/maxPoints));
 for(let i=0;i<avail;i+=step){
  const base=startOff+i*vElem.byteSize;
  const x=readProp(base,px),y=readProp(base,py),z=readProp(base,pz);
  if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&Math.abs(x)<1e6&&Math.abs(y)<1e6&&Math.abs(z)<1e6)out.push(x,y,z);
 }
 return {format:"ply",upAxisHint:null,unitScaleHint:null,rawCount:avail,points:downsampleXYZ(out,maxPoints)};
}
function parseStlScan(u,maxPoints){
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 if(u.length>=84&&84+dv.getUint32(80,true)*50===u.length){
  const triCount=dv.getUint32(80,true),rawCount=triCount*3,step=Math.max(1,Math.floor(triCount/(maxPoints/3))),pts=[];
  for(let i=0;i<triCount;i+=step){
   const base=84+i*50+12;
   for(let k=0;k<3;k++){
    const o=base+k*12,x=dv.getFloat32(o,true),y=dv.getFloat32(o+4,true),z=dv.getFloat32(o+8,true);
    if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))pts.push(x,y,z);
   }
  }
  return {format:"stl",upAxisHint:"z",unitScaleHint:null,rawCount,points:downsampleXYZ(pts,maxPoints)};
 }
 const text=decodeUtf8(u),pts=[];
 for(const m of text.matchAll(/\bvertex\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi)){
  const x=Number(m[1]),y=Number(m[2]),z=Number(m[3]);
  if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))pts.push(x,y,z);
 }
 return {format:"stl",upAxisHint:"z",unitScaleHint:null,rawCount:Math.floor(pts.length/3),points:downsampleXYZ(pts,maxPoints)};
}
function parseXyzScan(text,maxPoints){
 const pts=[];const lines=text.split(/\r?\n/);
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();if(!line||line[0]==="#"||line.startsWith("//"))continue;
  const cols=line.split(/[\s,;]+/);
  if(cols.length===1&&i===0&&/^\d+$/.test(cols[0]))continue;
  if(cols.length>=3){
   const x=Number(cols[0]),y=Number(cols[1]),z=Number(cols[2]);
   if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&Math.abs(x)<1e6&&Math.abs(y)<1e6&&Math.abs(z)<1e6)pts.push(x,y,z);
  }
 }
 return {format:"xyz",upAxisHint:null,unitScaleHint:null,rawCount:Math.floor(pts.length/3),points:downsampleXYZ(pts,maxPoints)};
}
function mat4Mul(a,b){
 const o=new Array(16).fill(0);
 for(let col=0;col<4;col++)for(let row=0;row<4;row++)
  for(let k=0;k<4;k++)o[col*4+row]+=a[k*4+row]*b[col*4+k];
 return o;
}
function trsToMat4(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){
 const [x,y,z,w]=q,[sx,sy,sz]=s,x2=x+x,y2=y+y,z2=z+z;
 const xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
 return [
  (1-(yy+zz))*sx,(xy+wz)*sx,(xz-wy)*sx,0,
  (xy-wz)*sy,(1-(xx+zz))*sy,(yz+wx)*sy,0,
  (xz+wy)*sz,(yz-wx)*sz,(1-(xx+yy))*sz,0,
  t[0],t[1],t[2],1
 ];
}
function flattenMat4(m){
 if(!Array.isArray(m))return null;
 const flat=m.length===4&&m.every(column=>Array.isArray(column)&&column.length===4)?m.flat():m;
 return flat.length===16&&flat.every(Number.isFinite)?flat:null;
}
function applyMat4(m,x,y,z){
 return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
}
function parseGltfJsonScan(gltf,bin,maxPoints){
 const buffers=(gltf.buffers||[]).map((b,i)=>{
  if(i===0&&bin&&!b.uri)return bin;
  if(typeof b.uri==="string"&&b.uri.startsWith("data:")){
   const idx=b.uri.indexOf("base64,");
   if(idx>=0)return decodeBase64Bytes(b.uri.slice(idx+7));
  }
  return new Uint8Array(0);
 });
 const pts=[];let rawCount=0;
 const readMesh=(meshIdx,mat)=>{
  const mesh=(gltf.meshes||[])[meshIdx];if(!mesh)return;
  for(const prim of mesh.primitives||[]){
   const accIdx=prim.attributes?.POSITION;if(accIdx===undefined)continue;
   const acc=(gltf.accessors||[])[accIdx];if(!acc||acc.componentType!==5126||acc.type!=="VEC3")continue;
   const bv=(gltf.bufferViews||[])[acc.bufferView];if(!bv)continue;
   const buf=buffers[bv.buffer||0];if(!buf||!buf.length)continue;
   const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
   const stride=Math.max(12,bv.byteStride||12),base=(bv.byteOffset||0)+(acc.byteOffset||0);
   const count=Math.min(acc.count||0,Math.floor((buf.length-base)/stride)+1);
   rawCount+=count;
   const step=Math.max(1,Math.floor(count/Math.max(1,Math.floor(maxPoints/Math.max(1,(gltf.meshes||[]).length)))));
   for(let i=0;i<count;i+=step){
    const o=base+i*stride;if(o+12>buf.length)break;
    const vx=dv.getFloat32(o,true),vy=dv.getFloat32(o+4,true),vz=dv.getFloat32(o+8,true);
    if(!Number.isFinite(vx)||!Number.isFinite(vy)||!Number.isFinite(vz))continue;
    const p=mat?applyMat4(mat,vx,vy,vz):[vx,vy,vz];
    pts.push(p[0],p[1],p[2]);
   }
  }
 };
 const nodes=gltf.nodes||[];
 if(nodes.length){
  const seen=new Set();
  const visit=(idx,parent)=>{
   if(seen.has(idx)||!nodes[idx])return;seen.add(idx);
   const n=nodes[idx],local=flattenMat4(n.matrix)||trsToMat4(n.translation,n.rotation,n.scale);
   const world=parent?mat4Mul(parent,local):local;
   if(n.mesh!==undefined)readMesh(n.mesh,world);
   for(const child of n.children||[])visit(child,world);
  };
  const roots=(gltf.scenes?.[gltf.scene||0]?.nodes)||(nodes.map((_,i)=>i));
  roots.forEach(idx=>visit(idx,null));
 }else{
  (gltf.meshes||[]).forEach((_,i)=>readMesh(i,null));
 }
 return {format:"glb",upAxisHint:"y",unitScaleHint:null,rawCount,points:downsampleXYZ(pts,maxPoints)};
}
function parseGlbScan(u,maxPoints){
 if(u.length<12)throw new Error(t("掃描檔案格式不正確"));
 const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 if(dv.getUint32(0,true)!==0x46546c67)throw new Error(t("掃描檔案格式不正確"));
 let off=12,json=null,bin=null;
 while(off+8<=u.length){
  const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);off+=8;
  if(off+len>u.length)break;
  if(type===0x4e4f534a)json=JSON.parse(decodeUtf8(u.subarray(off,off+len)));
  else if(type===0x004e4942)bin=u.subarray(off,off+len);
  off+=len;
 }
 if(!json)throw new Error(t("掃描檔案格式不正確"));
 return parseGltfJsonScan(json,bin,maxPoints);
}
function mapRoomPlanCategory(raw){
 const key=typeof raw==="string"?raw:raw&&typeof raw==="object"?Object.keys(raw)[0]||"":"";
 const k=key.toLowerCase();
 if(k.includes("sofa")||k.includes("couch"))return "sofa";
 if(k.includes("bed"))return "bed";
 if(k.includes("chair")||k.includes("stool"))return "chair";
 if(k.includes("desk"))return "desk";
 if(k.includes("table"))return "table";
 if(k.includes("storage")||k.includes("wardrobe")||k.includes("closet"))return "wardrobe";
 if(k.includes("book")||k.includes("shelf"))return "shelf";
 if(k.includes("refrigerator")||k.includes("fridge"))return "fridge";
 if(k.includes("stove")||k.includes("oven")||k.includes("sink")||k.includes("kitchen")||k.includes("cabinet"))return "kitchen";
 if(k.includes("washer")||k.includes("dryer")||k.includes("laundry"))return "washer";
 return "custom";
}
function parseRoomPlanJson(obj){
 if(!obj||typeof obj!=="object")return null;
 if(Array.isArray(obj.points)){
  const pts=[];for(const p of obj.points){if(Array.isArray(p)&&p.length>=3)pts.push(Number(p[0])||0,Number(p[1])||0,Number(p[2])||0);else if(p&&typeof p==="object")pts.push(Number(p.x)||0,Number(p.y)||0,Number(p.z)||0);}
  return {format:"json",upAxisHint:"y",unitScaleHint:null,rawCount:Math.floor(pts.length/3),points:downsampleXYZ(pts,120000)};
 }
 if(!Array.isArray(obj.walls))return null;
 const walls=[],openings=[],furniture=[],wallBase=new Map(),roomWallIds=new Map(),skippedWallIds=new Set();
 let missingDims=0;
 const hasDims=d=>Array.isArray(d)&&d.length>=2&&Number.isFinite(Number(d[0]))&&Number.isFinite(Number(d[1]));
 for(const w of obj.walls.slice(0,OBJECT_LIMITS.walls)){
  if(!w)continue;
  const m=flattenMat4(w.transform);if(m&&!hasDims(w.dimensions))missingDims++;const dims=Array.isArray(w.dimensions)?w.dimensions:[2,2.7,.13];
  if(m&&dims.length>=2){
   const rawLen=Number(dims[0]);
   if(!Number.isFinite(rawLen)||rawLen<.1){if(typeof w.identifier==="string")skippedWallIds.add(w.identifier);continue;}
   const len=clamp(rawLen,.1,100),h=clamp(num(dims[1],2.7),1.7,6),thick=clamp(num(dims[2],.13),.05,.8);
   const ax=m[0],az=m[2],n=Math.hypot(ax,az)||1,dx=(ax/n)*len/2,dz=(az/n)*len/2,cx=m[12],cz=m[14];
   if(n<.01||Math.max(Math.abs(cx-dx),Math.abs(cx+dx),Math.abs(cz-dz),Math.abs(cz+dz))>1000)continue;
   const wPlan=wall([cx-dx,cz-dz],[cx+dx,cz+dz],{height:h,thickness:thick});
   walls.push(wPlan);
   wallBase.set(wPlan.id,m[13]-h/2);
   if(typeof w.identifier==="string")roomWallIds.set(w.identifier,wPlan);
  }else if(w.a&&w.b){
   const ax=num(w.a.x),ay=num(w.a.y),bx=num(w.b.x),by=num(w.b.y);
   if(Math.hypot(bx-ax,by-ay)<.1){if(typeof w.identifier==="string")skippedWallIds.add(w.identifier);continue;}
   walls.push(wall([ax,ay],[bx,by],{height:clamp(num(w.height,2.7),1.7,6),thickness:clamp(num(w.thickness,.13),.05,.8)}));
  }
 }
 const attachOpening=(item,kind)=>{
  const m=flattenMat4(item.transform);if(m&&!hasDims(item.dimensions))missingDims++;const dims=Array.isArray(item.dimensions)?item.dimensions:[.9,2.1,.13];
  if(!m||!walls.length)return;
  const p=point(m[12],m[14]);
  let best=null;
  const parent=roomWallIds.get(item.parentIdentifier);
  if(!parent&&typeof item.parentIdentifier==="string"&&skippedWallIds.has(item.parentIdentifier))return;
  for(const w of parent?[parent]:walls){const hit=distancePointSegment(p,w.a,w.b);if(!best||hit.distance<best.hit.distance)best={wall:w,hit};}
  if(!best||best.hit.distance>1.2)return;
  const len=length(best.wall.a,best.wall.b);if(len<.4)return;
  const width=clamp(num(dims[0],kind==="door"?.85:1.2),.3,Math.min(3,len*.88));
  const height=clamp(num(dims[1],kind==="door"?2.1:1.1),.3,best.wall.height-(kind==="window"?.2:0));
  const sill=kind==="door"?0:clamp(m[13]-(wallBase.get(best.wall.id)||0)-height/2,.2,best.wall.height-height);
  const candidate={id:uid(),wallId:best.wall.id,type:kind,width,offset:clamp(best.hit.t*len,width/2,len-width/2),height,sill,floor:0};
  if(openingFits(candidate,openings))openings.push(candidate);
 };
 for(const d of Array.isArray(obj.doors)?obj.doors.slice(0,OBJECT_LIMITS.openings):[])if(d)attachOpening(d,"door");
 for(const w of Array.isArray(obj.windows)?obj.windows.slice(0,OBJECT_LIMITS.openings-openings.length):[])if(w)attachOpening(w,"window");
 for(const f of Array.isArray(obj.objects)?obj.objects.slice(0,OBJECT_LIMITS.furniture):[]){
  if(!f)continue;
  const m=flattenMat4(f.transform);if(m&&!hasDims(f.dimensions))missingDims++;const dims=Array.isArray(f.dimensions)?f.dimensions:[1,1,1];
  if(!m)continue;
  const type=mapRoomPlanCategory(f.category);
  const cat=catalog.find(c=>c.type===type)||catalog[catalog.length-1];
  furniture.push({id:uid(),type:cat.type,name:cat.name,x:m[12],y:m[14],w:clamp(num(dims[0],cat.w),.1,15),d:clamp(num(dims[2],cat.d),.1,15),h:clamp(num(dims[1],cat.h),.1,6),rotation:Math.atan2(m[2],m[0]),locked:false,color:cat.color,floor:0});
 }
 return {format:"roomplan-json",upAxisHint:"y",unitScaleHint:1,rawCount:walls.length,points:new Float32Array(0),capturedRoom:{walls,openings,furniture},warnings:missingDims?["scan-missing-dimensions"]:[]};
}
function parseUsdaText(text,maxPoints){
 const pts=[];let tx=0,ty=0,tz=0,sx=1,sy=1,sz=1;
 for(const line of text.split(/\r?\n/)){
  const tr=line.match(/xformOp:translate\s*=\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/);
  if(tr){tx=Number(tr[1])||0;ty=Number(tr[2])||0;tz=Number(tr[3])||0;}
  const sc=line.match(/xformOp:scale\s*=\s*\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/);
  if(sc){sx=Number(sc[1])||1;sy=Number(sc[2])||1;sz=Number(sc[3])||1;}
  if(line.includes("def "))if(!line.includes("Mesh")){tx=0;ty=0;tz=0;sx=1;sy=1;sz=1;}
 }
 const blocks=text.matchAll(/point3f\[\]\s+points\s*=\s*\[([\s\S]*?)\]/g);
 for(const blk of blocks){
  for(const m of blk[1].matchAll(/\(\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*\)/gi)){
   const x=Number(m[1])*sx+tx,y=Number(m[2])*sy+ty,z=Number(m[3])*sz+tz;
   if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))pts.push(x,y,z);
  }
 }
 return {format:"usda",upAxisHint:"y",unitScaleHint:null,rawCount:Math.floor(pts.length/3),points:downsampleXYZ(pts,maxPoints)};
}
function parseLidarScan(input,filename="",options={}){
 const maxPoints=clamp(num(options.maxPoints,120000),1000,300000);
 const name=String(filename||"").toLowerCase();
 if(typeof input==="string"){
  const trimmed=input.trim();
  if(name.endsWith(".json")||trimmed.startsWith("{")){
   let parsedJson;try{parsedJson=JSON.parse(trimmed);}catch{throw new Error(t("掃描檔案格式不正確"));}const parsed=parseRoomPlanJson(parsedJson);
   if(parsed)return parsed;
   throw new Error(t("不支援的 JSON 掃描格式"));
  }
  if(name.endsWith(".usda")||trimmed.startsWith("#usda"))return parseUsdaText(input,maxPoints);
  if(name.endsWith(".stl")||/^solid\b/i.test(trimmed))return parseStlScan(new TextEncoder().encode(input),maxPoints);
  if(name.endsWith(".ply")||trimmed.startsWith("ply"))return parsePlyScan(new TextEncoder().encode(input),maxPoints);
  if(name.endsWith(".gltf")||trimmed.includes('"asset"')){let gltfJson;try{gltfJson=JSON.parse(trimmed);}catch{throw new Error(t("掃描檔案格式不正確"));}return parseGltfJsonScan(gltfJson,null,maxPoints);}
  if(name.endsWith(".xyz")||name.endsWith(".pts")||name.endsWith(".csv")||name.endsWith(".txt"))return parseXyzScan(input,maxPoints);
  return parseObjScan(input,maxPoints);
 }
 const u=toUint8(input);if(!u||!u.length)throw new Error(t("掃描檔案是空的"));
 if(u.length>=4&&u[0]===0x67&&u[1]===0x6c&&u[2]===0x54&&u[3]===0x46)return parseGlbScan(u,maxPoints);
 if(name.endsWith(".usdz")||(u[0]===0x50&&u[1]===0x4b&&u[2]===0x03&&u[3]===0x04)){
  const entries=parseZipEntries(u);
  const jsonEntry=entries.find(e=>e.name.toLowerCase().endsWith(".json")&&e.method===0);
  if(jsonEntry){
   let rp;try{rp=parseRoomPlanJson(JSON.parse(decodeUtf8(jsonEntry.bytes)));}catch{}
   if(rp)return {...rp,format:"usdz"};
  }
  const meshEntry=entries.find(e=>/\.(usda|obj|ply|stl|glb)$/i.test(e.name)&&e.method===0);
  if(meshEntry)return {...parseLidarScan(meshEntry.bytes,meshEntry.name,{maxPoints}),format:"usdz"};
  const hasUsdc=entries.some(e=>e.name.toLowerCase().endsWith(".usdc")||(e.bytes.length>=8&&decodeUtf8(e.bytes.subarray(0,8))==="PXR-USDC"));
  const compressed=entries.find(e=>e.method===8&&/\.(usda|obj|ply|stl|glb|json)$/i.test(e.name));
  if(compressed)return {ok:false,code:"compressed-scan",entry:compressed};
  if(hasUsdc)return {ok:false,code:"binary-usdc",format:"usdz",rawCount:0,points:new Float32Array(0)};
  throw new Error(t("USDZ 內找不到支援的幾何資料"));
 }
 if(name.endsWith(".ply")||(u.length>=3&&u[0]===112&&u[1]===108&&u[2]===121))return parsePlyScan(u,maxPoints);
 if(name.endsWith(".stl"))return parseStlScan(u,maxPoints);
 const txt=decodeUtf8(u);
 if(name.endsWith(".json")||txt.trimStart().startsWith("{")){
  if(name.endsWith(".gltf")||txt.includes('"accessors"')){let gj;try{gj=JSON.parse(txt);}catch{throw new Error(t("掃描檔案格式不正確"));}return parseGltfJsonScan(gj,null,maxPoints);}
  let rpJson;try{rpJson=JSON.parse(txt);}catch{throw new Error(t("掃描檔案格式不正確"));}const rp=parseRoomPlanJson(rpJson);if(rp)return rp;
  throw new Error(t("不支援的 JSON 掃描格式"));
 }
 if(name.endsWith(".usda")||txt.trimStart().startsWith("#usda"))return parseUsdaText(txt,maxPoints);
 if(name.endsWith(".xyz")||name.endsWith(".pts")||name.endsWith(".csv")||name.endsWith(".txt"))return parseXyzScan(txt,maxPoints);
 return parseObjScan(txt,maxPoints);
}
const SCAN_FILE_LIMIT=50000000;
async function readLidarFile(file){
 if(file.size>SCAN_FILE_LIMIT)throw new Error(t("掃描檔案超過 50 MB"));
 return readLidarBytes(await file.arrayBuffer(),file.name);
}
async function readLidarBytes(buffer,filename){
 const scan=parseLidarScan(buffer,filename);
 if(scan.code!=="compressed-scan")return scan;
 if(typeof DecompressionStream!=="function")throw new Error(t("此瀏覽器無法開啟壓縮掃描檔案"));
 const reader=new Blob([scan.entry.bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
 const parts=[];let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>SCAN_FILE_LIMIT)throw new Error(t("解壓後掃描檔案超過 50 MB"));
   parts.push(value);
  }
 }finally{await reader.cancel();}
 return parseLidarScan(await new Blob(parts).arrayBuffer(),scan.entry.name);
}
function percentileSorted(arr,p){
 if(!arr.length)return 0;
 const idx=clamp(Math.floor((arr.length-1)*p),0,arr.length-1);
 return arr[idx];
}
function extractFloorPlanFromScan(scan,options={}){
 if(!scan||scan.ok===false)return null;
 if(scan.capturedRoom&&scan.capturedRoom.walls.length){
  const src=scan.capturedRoom,walls=src.walls.map(w=>({...w,a:{...w.a},b:{...w.b}}));
  const b=getBounds({walls,furniture:src.furniture||[]});
  const sx=b.minX,sy=b.minY;
  for(const w of walls){w.a.x=round(w.a.x-sx,2);w.a.y=round(w.a.y-sy,2);w.b.x=round(w.b.x-sx,2);w.b.y=round(w.b.y-sy,2);}
  const furniture=(src.furniture||[]).slice(0,OBJECT_LIMITS.furniture).map(f=>({...f,x:round(f.x-sx,2),y:round(f.y-sy,2)}));
  const openings=(src.openings||[]).slice(0,OBJECT_LIMITS.openings).map(o=>({...o}));
  const wallHeight=walls.length?round(walls.reduce((s,w)=>s+w.height,0)/walls.length,2):2.7;
  const outBounds=getBounds({walls,furniture});
  return {walls:walls.slice(0,OBJECT_LIMITS.walls),openings,furniture,measurements:[],wallHeight,dominantAngleDeg:0,bounds:outBounds,previewPoints:[],stats:{sourcePoints:scan.rawCount||walls.length,slicePoints:0,wallsDetected:walls.length,openingsDetected:openings.length,furnitureDetected:furniture.length,fallbackEnvelope:false,structured:true,warnings:scan.warnings||[]}};
 }
 const pts=scan.points;if(!pts||pts.length<9)return null;
 const count=Math.floor(pts.length/3);
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<count;i++){
  const x=pts[i*3],y=pts[i*3+1],z=pts[i*3+2];
  if(x<minX)minX=x;if(x>maxX)maxX=x;
  if(y<minY)minY=y;if(y>maxY)maxY=y;
  if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;
 }
 const spanX=maxX-minX,spanY=maxY-minY,spanZ=maxZ-minZ;
 let upAxis=options.upAxis||"auto";
 if(upAxis==="auto"){
  if(scan.upAxisHint==="y"||scan.upAxisHint==="z")upAxis=scan.upAxisHint;
  else upAxis=spanZ<spanY*.85&&spanZ>0? "z":"y";
 }
 const horizMax=upAxis==="y"?Math.max(spanX,spanZ):Math.max(spanX,spanY);
 let unitScale=options.unitScale&&options.unitScale!=="auto"?Number(options.unitScale):NaN;
 if(!Number.isFinite(unitScale)||unitScale<=0){
  unitScale=scan.unitScaleHint||(horizMax>300?.001:horizMax>35?.01:1);
 }
 const px=new Float32Array(count),py=new Float32Array(count),ph=new Float32Array(count);
 for(let i=0;i<count;i++){
  const i3=i*3;
  px[i]=pts[i3]*unitScale;
  py[i]=pts[i3+(upAxis==="y"?2:1)]*unitScale;
  ph[i]=pts[i3+(upAxis==="y"?1:2)]*unitScale;
 }
 const hs=Float32Array.from(ph).sort();
 const floorH=percentileSorted(hs,.02),ceilH=percentileSorted(hs,.98);
 const hSpan=Math.max(.1,ceilH-floorH),wallHeight=clamp(round(hSpan,2),1.7,6);
 const loFrac=clamp(num(options.sliceMin,.25),0,.9),hiFrac=clamp(num(options.sliceMax,.85),loFrac+.05,1);
 const loH=floorH+hSpan*loFrac,hiH=floorH+hSpan*hiFrac;
 let sliceU=[],sliceV=[];
 for(let i=0;i<count;i++)if(ph[i]>=loH&&ph[i]<=hiH){sliceU.push(px[i]);sliceV.push(py[i]);}
 if(sliceU.length<12){sliceU=Array.from(px);sliceV=Array.from(py);}
 const sCount=sliceU.length;
 let cu=0,cv=0;for(let i=0;i<sCount;i++){cu+=sliceU[i];cv+=sliceV[i];}cu/=sCount;cv/=sCount;
 // Rotate slice so dominant orthogonal wall runs align with X and Y axes.
 let bestAngle=0;
 if(options.autoAlign!==false&&sCount>=20){
  const sampleStep=Math.max(1,Math.floor(sCount/1800));
  const su=[],sv=[];let radius=0;
  for(let i=0;i<sCount;i+=sampleStep){
   const x=sliceU[i]-cu,y=sliceV[i]-cv;
   su.push(x);sv.push(y);radius=Math.max(radius,Math.hypot(x,y));
  }
  const offset=Math.ceil(radius*10);
  const bins=offset<=10000?[new Uint32Array(2*offset+1),new Uint32Array(2*offset+1)]:null;
  const scoreAngle=deg=>{
   const rad=deg*Math.PI/180,ca=Math.cos(rad),sa=Math.sin(rad);
   let score=0;
   if(bins){
    const [bx,by]=bins;
    bx.fill(0);by.fill(0);
    for(let i=0;i<su.length;i++){
     const rx=Math.round((su[i]*ca-sv[i]*sa)*10)+offset,ry=Math.round((su[i]*sa+sv[i]*ca)*10)+offset;
     score+=(bx[rx]++)+(by[ry]++);
    }
    return score;
   }
   const bx=new Map(),by=new Map();
   for(let i=0;i<su.length;i++){
    const rx=Math.round((su[i]*ca-sv[i]*sa)*10),ry=Math.round((su[i]*sa+sv[i]*ca)*10);
    bx.set(rx,(bx.get(rx)||0)+1);by.set(ry,(by.get(ry)||0)+1);
   }
   for(const v of bx.values())score+=v*(v-1)/2;
   for(const v of by.values())score+=v*(v-1)/2;
   return score;
  };
  let bestScore=-1;
  for(let deg=0;deg<90;deg++){const s=scoreAngle(deg);if(s>bestScore){bestScore=s;bestAngle=deg;}}
  for(let deg=bestAngle-1.5;deg<=bestAngle+1.5;deg+=.25){const s=scoreAngle(deg);if(s>bestScore){bestScore=s;bestAngle=deg;}}
  if(bestAngle>45)bestAngle-=90;
  if(Math.abs(bestAngle)<1.5)bestAngle=0;
 }
 const rad=bestAngle*Math.PI/180,ca=Math.cos(rad),sa=Math.sin(rad);
 const rotU=new Float32Array(sCount),rotV=new Float32Array(sCount);
 let rMinX=Infinity,rMaxX=-Infinity,rMinY=Infinity,rMaxY=-Infinity;
 for(let i=0;i<sCount;i++){
  const du=sliceU[i]-cu,dv=sliceV[i]-cv;
  const rx=du*ca-dv*sa,ry=du*sa+dv*ca;
  rotU[i]=rx;rotV[i]=ry;
  if(rx<rMinX)rMinX=rx;if(rx>rMaxX)rMaxX=rx;
  if(ry<rMinY)rMinY=ry;if(ry>rMaxY)rMaxY=ry;
 }
 const rxS=Float32Array.from(rotU).sort(),ryS=Float32Array.from(rotV).sort();
 const envX0=percentileSorted(rxS,.01),envX1=percentileSorted(rxS,.99);
 const envY0=percentileSorted(ryS,.01),envY1=percentileSorted(ryS,.99);
 const spanW=Math.max(.5,rMaxX-rMinX),spanD=Math.max(.5,rMaxY-rMinY);
 let rawWalls=[];
 const mode=options.mode||"walls";
 if(mode!=="envelope"){
  const cell=Math.max(.08,Math.max(spanW,spanD)/260);
  const nx=Math.min(320,Math.max(8,Math.ceil(spanW/cell)+3));
  const ny=Math.min(320,Math.max(8,Math.ceil(spanD/cell)+3));
  const grid=new Uint16Array(nx*ny);
  for(let i=0;i<sCount;i++){
   const gx=clamp(Math.floor((rotU[i]-rMinX)/cell)+1,0,nx-1);
   const gy=clamp(Math.floor((rotV[i]-rMinY)/cell)+1,0,ny-1);
   if(grid[gy*nx+gx]<65535)grid[gy*nx+gx]++;
  }
  const gapCells=Math.max(2,Math.round(.28/cell)),minWallLen=.45,minCells=Math.max(3,Math.round(minWallLen/cell));
  const extractRuns=horiz=>{
   const outer=horiz?ny:nx,inner=horiz?nx:ny,runs=[];
   for(let a=1;a<outer-1;a++){
    const has=b=>{
     if(horiz)return grid[(a-1)*nx+b]+grid[a*nx+b]+grid[(a+1)*nx+b];
     return grid[b*nx+(a-1)]+grid[b*nx+a]+grid[b*nx+(a+1)];
    };
    let start=-1,lastHit=-1,hits=0,weightSum=0,coordSum=0;
    const flush=()=>{
     if(start>=0&&lastHit>=start){
      const span=lastHit-start+1;
      if(span>=minCells&&hits/span>=.58&&hits>=minCells){
       const cVal=weightSum?coordSum/weightSum:(rMinX+(a-.5)*cell);
       runs.push({pos:cVal,s:(horiz?rMinX:rMinY)+(start-.5)*cell,e:(horiz?rMinX:rMinY)+(lastHit+.5)*cell,w:weightSum});
      }
     }
     start=-1;lastHit=-1;hits=0;weightSum=0;coordSum=0;
    };
    for(let b=0;b<inner;b++){
     const c0=horiz?grid[(a-1)*nx+b]:grid[b*nx+(a-1)];
     const c1=horiz?grid[a*nx+b]:grid[b*nx+a];
     const c2=horiz?grid[(a+1)*nx+b]:grid[b*nx+(a+1)];
     const sum=c0+c1+c2;
     if(sum>0){
      if(start<0)start=b;
      lastHit=b;hits++;weightSum+=sum;
      const base=horiz?rMinY:rMinX;
      coordSum+=c0*(base+(a-1.5)*cell)+c1*(base+(a-.5)*cell)+c2*(base+(a+.5)*cell);
     }else if(start>=0&&b-lastHit>gapCells){flush();}
    }
    flush();
   }
   runs.sort((p,q)=>p.pos-q.pos);
   const bands=[];
   for(const r of runs){
    const prev=bands[bands.length-1];
    if(prev&&Math.abs(r.pos-prev.pos)<=Math.max(.22,cell*2.4)){prev.items.push(r);prev.w+=r.w;prev.pos=(prev.pos*(prev.w-r.w)+r.pos*r.w)/prev.w;}
    else bands.push({pos:r.pos,w:r.w,items:[r]});
   }
   const merged=[];
   for(const band of bands){
    const ivs=band.items.slice().sort((a,b)=>a.s-b.s),out=[];
    for(const iv of ivs){
     const last=out[out.length-1];
     if(last&&iv.s<=last.e+.28)last.e=Math.max(last.e,iv.e);
     else out.push({s:iv.s,e:iv.e});
    }
    for(const iv of out){
     if(iv.e-iv.s>=minWallLen){
      if(horiz)merged.push({a:point(iv.s,band.pos),b:point(iv.e,band.pos)});
      else merged.push({a:point(band.pos,iv.s),b:point(band.pos,iv.e)});
     }
    }
   }
   return merged;
  };
  const hSegs=extractRuns(true),vSegs=extractRuns(false);
  rawWalls=[...hSegs,...vSegs];
  // Snap wall endpoints to nearby perpendicular walls or endpoints so corners and T-junctions close cleanly.
  const snapDist=.22;
  for(const seg of rawWalls){
   for(const k of ["a","b"]){
    const pt=seg[k];
    for(const other of rawWalls){
     if(other===seg)continue;
     for(const ok of ["a","b"])if(length(pt,other[ok])<snapDist){pt.x=other[ok].x;pt.y=other[ok].y;}
    }
   }
  }
  for(const seg of rawWalls){
   const isH=Math.abs(seg.a.y-seg.b.y)<1e-4,isV=Math.abs(seg.a.x-seg.b.x)<1e-4;
   for(const k of ["a","b"]){
    const pt=seg[k];
    for(const other of rawWalls){
     if(other===seg)continue;
     const oH=Math.abs(other.a.y-other.b.y)<1e-4,oV=Math.abs(other.a.x-other.b.x)<1e-4;
     if(isV&&oH&&pt.x>=Math.min(other.a.x,other.b.x)-snapDist&&pt.x<=Math.max(other.a.x,other.b.x)+snapDist&&Math.abs(pt.y-other.a.y)<snapDist)pt.y=other.a.y;
     if(isH&&oV&&pt.y>=Math.min(other.a.y,other.b.y)-snapDist&&pt.y<=Math.max(other.a.y,other.b.y)+snapDist&&Math.abs(pt.x-other.a.x)<snapDist)pt.x=other.a.x;
    }
   }
  }
 }
 let fallbackEnvelope=false;
 const envelopeSegs=[
  {a:point(envX0,envY0),b:point(envX1,envY0)},
  {a:point(envX1,envY0),b:point(envX1,envY1)},
  {a:point(envX1,envY1),b:point(envX0,envY1)},
  {a:point(envX0,envY1),b:point(envX0,envY0)}
 ];
 if(rawWalls.length<3||mode==="envelope"){
  fallbackEnvelope=mode!=="envelope";
  rawWalls=envelopeSegs;
 }
 const walls=[],openings=[],seenKeys=new Set();
 const doorGaps=[];
 // Bridge collinear doorway-sized gaps (0.55-1.45 m) on the same wall line into a continuous wall + door opening.
 const groupCollinear=(segs,horiz)=>{
  const buckets=[];
  for(const s of segs){
   // Endpoint snapping can tilt an axis-aligned segment by a few mm; use a
   // small tolerance and the averaged coordinate instead of dropping it (#156).
   const isH=Math.abs(s.a.y-s.b.y)<=.03&&Math.abs(s.a.x-s.b.x)>.03,isV=Math.abs(s.a.x-s.b.x)<=.03&&Math.abs(s.a.y-s.b.y)>.03;
   if((horiz&&!isH)||(!horiz&&!isV))continue;
   const coord=horiz?(s.a.y+s.b.y)/2:(s.a.x+s.b.x)/2;
   const lo=horiz?Math.min(s.a.x,s.b.x):Math.min(s.a.y,s.b.y);
   const hi=horiz?Math.max(s.a.x,s.b.x):Math.max(s.a.y,s.b.y);
   let b=buckets.find(v=>Math.abs(v.coord-coord)<.05);
   if(!b){b={coord,ivs:[]};buckets.push(b);}
   b.ivs.push({lo,hi});
  }
  const out=[];
  for(const b of buckets){
   b.ivs.sort((p,q)=>p.lo-q.lo);
   const merged=[];
   for(const iv of b.ivs){
    const prev=merged[merged.length-1];
    const gap=prev?iv.lo-prev.hi:Infinity;
    if(prev&&gap>=.55&&gap<=1.45&&prev.hi-prev.lo>=.45&&iv.hi-iv.lo>=.45){
     doorGaps.push({horiz,coord:b.coord,center:(prev.hi+iv.lo)/2,width:clamp(round(gap,2),.6,1.4)});
     prev.hi=iv.hi;
    }else if(prev&&gap<.55){
     prev.hi=Math.max(prev.hi,iv.hi);
    }else merged.push({lo:iv.lo,hi:iv.hi});
   }
   for(const iv of merged){
    out.push(horiz?{a:point(iv.lo,b.coord),b:point(iv.hi,b.coord)}:{a:point(b.coord,iv.lo),b:point(b.coord,iv.hi)});
   }
  }
  return out;
 };
 let finalRaw=rawWalls.length>=3&&!fallbackEnvelope&&mode!=="envelope"
  ?[...groupCollinear(rawWalls,true),...groupCollinear(rawWalls,false)]
  :rawWalls;
 // Grouping can still collapse the plan below a usable room; fall back to the
 // envelope (flagged in stats) instead of importing a fragment (#156).
 if(mode!=="envelope"&&finalRaw.length<3){fallbackEnvelope=true;doorGaps.length=0;finalRaw=envelopeSegs;}
 for(const seg of finalRaw){
  if(length(seg.a,seg.b)<.2)continue;
  const k1=round(seg.a.x,1)+","+round(seg.a.y,1)+"|"+round(seg.b.x,1)+","+round(seg.b.y,1);
  const k2=round(seg.b.x,1)+","+round(seg.b.y,1)+"|"+round(seg.a.x,1)+","+round(seg.a.y,1);
  if(seenKeys.has(k1)||seenKeys.has(k2))continue;seenKeys.add(k1);
  walls.push(wall([seg.a.x,seg.a.y],[seg.b.x,seg.b.y],{height:wallHeight,thickness:.13}));
  if(walls.length>=OBJECT_LIMITS.walls)break;
 }
 const b=getBounds({walls});
 const shiftX=b.minX,shiftY=b.minY;
 for(const w of walls){w.a.x=round(w.a.x-shiftX,2);w.a.y=round(w.a.y-shiftY,2);w.b.x=round(w.b.x-shiftX,2);w.b.y=round(w.b.y-shiftY,2);}
 for(const g of doorGaps){
  const p=g.horiz?point(g.center-shiftX,g.coord-shiftY):point(g.coord-shiftX,g.center-shiftY);
  const w=walls.find(v=>distancePointSegment(p,v.a,v.b).distance<.06);
  if(w&&openings.length<OBJECT_LIMITS.openings){
   const len=length(w.a,w.b),hit=distancePointSegment(p,w.a,w.b),dw=clamp(g.width,.6,Math.min(1.4,len*.8));
   const cand={id:uid(),wallId:w.id,type:"door",width:dw,offset:clamp(hit.t*len,dw/2,len-dw/2),height:clamp(Math.min(2.1,w.height),.3,w.height),sill:0,floor:0};
   if(openingFits(cand,openings))openings.push(cand);
  }
 }
 const pStep=Math.max(1,Math.floor(sCount/2400)),previewPoints=[];
 for(let i=0;i<sCount;i+=pStep)previewPoints.push(round(rotU[i]-shiftX,3),round(rotV[i]-shiftY,3));
 const outBounds=getBounds({walls});
 return {
  walls,openings,furniture:[],measurements:[],wallHeight,dominantAngleDeg:round(bestAngle,1),
  bounds:outBounds,previewPoints,
  stats:{sourcePoints:scan.rawCount||count,slicePoints:sCount,wallsDetected:walls.length,openingsDetected:openings.length,furnitureDetected:0,fallbackEnvelope,upAxis,unitScale,structured:false,warnings:scan.warnings||[]}
 };
}
function sampleLidarObj(){
 const W=6.4,D=4.8,H=2.7,rad=14*Math.PI/180,ca=Math.cos(rad),sa=Math.sin(rad);
 const lines=["# Easy3DHome synthetic iPhone LiDAR room scan (Y-up meters, rotated 14 deg)"];
 let seed=42;const jitter=()=>{seed=(seed*1664525+1013904223)>>>0;return ((seed/4294967296)-.5)*.02;};
 const emit=(x,y,z)=>{const rx=x*ca-z*sa,rz=x*sa+z*ca;lines.push("v "+(rx+jitter()).toFixed(4)+" "+(y+jitter()*.5).toFixed(4)+" "+(rz+jitter()).toFixed(4));};
 const wallPts=(x0,z0,x1,z1)=>{
  const len=Math.hypot(x1-x0,z1-z0),steps=Math.max(8,Math.round(len*14));
  for(let i=0;i<=steps;i++){const t=i/steps,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t;for(let h=.1;h<=H-.05;h+=.32)emit(x,h,z);}
 };
 wallPts(0,0,W,0);wallPts(W,0,W,D);wallPts(W,D,0,D);wallPts(0,D,0,0);
 // Interior divider wall at x=2.6 with doorway gap from z=2.8 to z=3.8.
 wallPts(2.6,0,2.6,2.8);wallPts(2.6,3.8,2.6,D);
 for(let x=.2;x<W;x+=.45)for(let z=.2;z<D;z+=.45){emit(x,0,z);emit(x,H,z);}
 return lines.join("\n");
}

if(typeof WorkerGlobalScope!=="undefined"&&root instanceof WorkerGlobalScope){
 let scanPromise;
 root.addEventListener("message",async e=>{
  const {id,buffer,filename,options}=e.data;
  try{
   if(buffer)scanPromise=readLidarBytes(buffer,filename);
   const scan=await scanPromise;
   root.postMessage({id,code:scan?.code,result:extractFloorPlanFromScan(scan,options)});
  }catch(err){root.postMessage({id,error:err.message});}
 });
}
const api={OBJECT_LIMITS,BLUETOOTH_PROFILES,parseBluetoothText,parseBluetoothPayload,parseLidarScan,readLidarFile,SCAN_FILE_LIMIT,extractFloorPlanFromScan,sampleLidarObj,cleanPlanMeta,niceScale,planSymbols,planAreas,doorSwingGeometry,doorSwingWarnings,imageLooksComplete,cleanBrand,cleanClient,cleanTraces,cleanBudget,budgetSummary,currencies,shoppingKey,cleanShopping,shoppingSummary,csvCell,furnitureGap,clearanceWarnings,units,unitValue,parseUnit,formatLength,formatArea,SCHEMA,VERSION,catalog,clamp,round,clipText,uid,point,length,midpoint,lerp,distancePointSegment,segmentsIntersect,segmentDistance,openingFits,furnitureCorners,furnitureClearances,furnitureOverlap,inPoly,empty,wall,demo,home,house,validate,sanitize,getBounds,fileExport,fileImport};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.EasyHomeCore=api;
})(typeof window!=="undefined"?window:globalThis);
