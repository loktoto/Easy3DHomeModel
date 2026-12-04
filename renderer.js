/* Easy3DHome — offline canvas renderer (2D + perspective 3D). MIT © 2026 loktoto */
(function(root){
"use strict";
const G=root.EasyHomeCore;
const light=()=>document.documentElement.dataset.theme==="light";
const C=(dark,day)=>light()?day:dark;
const rgba=(hex,alpha)=>{const v=parseInt((hex||"#82a8bb").replace("#",""),16);return "rgba("+((v>>16)&255)+","+((v>>8)&255)+","+(v&255)+","+alpha+")";};
function line(ctx,a,b,color,width=1,dash=[]){
 ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
}
function pill(ctx,text,x,y,fg=C("#e9f2ff","#193c35"),bg=C("#173049","#e2eee6")){
 ctx.font="700 11px system-ui,sans-serif";const w=ctx.measureText(text).width+14;
 ctx.fillStyle=bg;ctx.strokeStyle=C("rgba(148,183,224,.22)","rgba(25,60,53,.14)");ctx.lineWidth=1;
 ctx.beginPath();ctx.roundRect(x-w/2,y-10,w,19,6);ctx.fill();ctx.stroke();
 ctx.fillStyle=fg;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,x,y);
}
function planLabelLayout(ctx,w,h,labels,reserved,allowDistant=true){
 const placed=[],cells=new Map(),cellSize=64;
 // Index occupied rectangles once. Searching every previous label on each
 // candidate position makes crowded plans stall during pan and zoom.
 function visit(rect,pad,fn){
  const right=Math.floor((rect.x+rect.w+pad)/cellSize),bottom=Math.floor((rect.y+rect.h+pad)/cellSize);
  for(let y=Math.floor((rect.y-pad)/cellSize);y<=bottom;y++){
   for(let x=Math.floor((rect.x-pad)/cellSize);x<=right;x++)if(fn(x+","+y))return true;
  }
  return false;
 }
 function reserve(rect){
  visit(rect,0,key=>{if(!cells.has(key))cells.set(key,[]);cells.get(key).push(rect);});
 }
 reserved.forEach(reserve);
 const blocked=b=>visit(b,3,key=>cells.get(key)?.some(o=>overlap(b,o)));
 const overlap=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
 ctx.font="700 11px system-ui,sans-serif";
 for(const q of labels){
  if(!allowDistant&&(q.x<0||q.x>w||q.y<0||q.y>h))continue;
  const width=ctx.measureText(q.text).width+13,height=19;
  let chosen=null;
  for(let radius=0;radius<=240&&!chosen;radius+=22){
   const angles=radius===0?[0]:[0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4];
   for(const angle of angles){const x=q.x+Math.cos(angle)*radius,y=q.y+Math.sin(angle)*radius;const b={x:x-width/2,y:y-10,w:width,h:height};
    if(b.x>=4&&b.y>=4&&b.x+b.w<=w-4&&b.y+b.h<=h-4&&!blocked(b)){chosen={...q,x,y,rect:b,anchorX:q.x,anchorY:q.y};break;}}
  }
  if(!chosen&&allowDistant){for(let y=12;y<h-12&&!chosen;y+=23)for(let x=width/2+5;x<w-width/2-4;x+=width+5){const b={x:x-width/2,y:y-10,w:width,h:height};if(!blocked(b)){chosen={...q,x,y,rect:b,anchorX:q.x,anchorY:q.y};break;}}}
  if(chosen){reserve(chosen.rect);placed.push(chosen);}
 }
 return placed;
}
function grid(ctx,w,h,view,toScreen){
 const s=view.scale;let step=s>105?.25:s>48?.5:s>24?1:2;
 const min=toWorld({x:0,y:0},view,w,h),max=toWorld({x:w,y:h},view,w,h);
 const a=Math.floor(min.x/step)*step,b=Math.ceil(max.x/step)*step,c=Math.floor(min.y/step)*step,d=Math.ceil(max.y/step)*step;
 ctx.strokeStyle=C("#1b2c40","#dce5dd");ctx.lineWidth=1;ctx.beginPath();
 for(let x=a;x<=b+.00001;x+=step){const p=toScreen({x,y:0});ctx.moveTo(Math.round(p.x)+.5,0);ctx.lineTo(Math.round(p.x)+.5,h);}
 for(let y=c;y<=d+.00001;y+=step){const p=toScreen({x:0,y});ctx.moveTo(0,Math.round(p.y)+.5);ctx.lineTo(w,Math.round(p.y)+.5);}
 ctx.stroke();
 if(step<1){
  ctx.strokeStyle=C("#223d59","#b9c9c0");ctx.lineWidth=1;ctx.beginPath();
  for(let x=Math.ceil(min.x);x<=max.x;x++){const p=toScreen({x,y:0});ctx.moveTo(Math.round(p.x)+.5,0);ctx.lineTo(Math.round(p.x)+.5,h);}
  for(let y=Math.ceil(min.y);y<=max.y;y++){const p=toScreen({x:0,y});ctx.moveTo(0,Math.round(p.y)+.5);ctx.lineTo(w,Math.round(p.y)+.5);}
  ctx.stroke();
 }
 const origin=toScreen({x:0,y:0});line(ctx,{x:origin.x,y:0},{x:origin.x,y:h},C("#2b4d6b","#aabdb2"),1);line(ctx,{x:0,y:origin.y},{x:w,y:origin.y},C("#2b4d6b","#aabdb2"),1);
}
function toWorld(p,view,w,h){return G.point((p.x-w/2-view.panX)/view.scale,(p.y-h/2-view.panY)/view.scale);}
// The same normalized footprints drive the plan, catalog and 3D parts.
// Every part stays inside the measured envelope, including after rotation.
function parts(f) {
 const body=f.color, linen="#fff6e6", wood="#946943";
 // x, y, width, depth, bottom, height, finish (fractions of the object).
 const box=(x,y,w,d,z,h,color=body)=>({x,y,w,d,z,h,color});
 switch(f.type){
  case "bed":case "single-bed":{
   const n=f.type==="bed"?2:1;
   return [box(0,0,1,1,0,.64),box(.015,.28,.97,.71,.64,.31),box(.02,.29,.96,.09,.95,.05,linen),
    ...Array.from({length:n},(_,i)=>box(.06+i*.92/n,.035,.92/n-.04,.2,.64,.36,linen))];
  }
  case "sofa":return [box(0,0,1,1,0,.34),box(.01,.01,.98,.22,.34,.66),
   box(0,.23,.09,.77,.34,.41),box(.91,.23,.09,.77,.34,.41),
   ...[0,1,2].map(i=>box(.1+i*.27,.25,.26,.74,.34,.21))];
  case "table":case "desk":case "chair":{
   const chair=f.type==="chair",top=chair?.48:.91;
   return [...[.04,.86].flatMap(x=>[.04,.86].map(y=>box(x,y,.1,.1,0,top,wood))),
    box(0,0,1,1,top,.09),...(chair?[box(0,0,1,.13,.57,.43)]:[])];
  }
  case "wardrobe":case "shelf":return [box(0,0,.498,1,0,1),box(.502,0,.498,1,0,1)];
  case "kitchen":return [box(0,0,1,1,0,.95),box(0,0,1,1,.95,.05,linen),box(.08,.14,.33,.65,1,0,"#859fa5")];
  default:return [box(0,0,1,1,0,1)];
 }
}
const roomFillCache=new Map();
function roomFills(walls){
 if(walls.length<3)return [];
 const key=walls.map(w=>w.a.x+","+w.a.y+","+w.b.x+","+w.b.y).join(";");
 if(roomFillCache.has(key))return roomFillCache.get(key);
 const fix=x=>Math.round(x*1e5)/1e5,seg=[],xs=new Set(),ys=new Set();
 for(const w of walls){
  const x0=fix(Math.min(w.a.x,w.b.x)),x1=fix(Math.max(w.a.x,w.b.x)),y0=fix(Math.min(w.a.y,w.b.y)),y1=fix(Math.max(w.a.y,w.b.y));
  if(x1-x0>1e-4&&y1-y0>1e-4)return [];
  if(x1===x0&&y1===y0)continue;
  seg.push({x0,x1,y0,y1});xs.add(x0);xs.add(x1);ys.add(y0);ys.add(y1);
 }
 if(seg.length<3)return [];
 xs.add(Math.min(...xs)-1);xs.add(Math.max(...xs)+1);ys.add(Math.min(...ys)-1);ys.add(Math.max(...ys)+1);
 const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b),nx=X.length-1,ny=Y.length-1,N=nx*ny;
 if(N>6000)return [];
 const ix=new Map(X.map((x,i)=>[x,i])),iy=new Map(Y.map((y,i)=>[y,i]));
 const v=new Uint8Array((nx+1)*ny),h=new Uint8Array(nx*(ny+1)),stride=nx+1;
 for(const s of seg){
  const x0=ix.get(s.x0),x1=ix.get(s.x1),y0=iy.get(s.y0),y1=iy.get(s.y1);
  if(x0===x1){for(let y=y0;y<y1;y++)v[y*stride+x0]=1;}
  else{for(let x=x0;x<x1;x++)h[y0*nx+x]=1;}
 }
 const out=new Uint8Array(N),q=new Int32Array(N);let rd=0,wr=0;out[0]=1;q[wr++]=0;
 const push=i=>{if(!out[i]){out[i]=1;q[wr++]=i;}};
 while(rd<wr){
  const i=q[rd++],x=i%nx,y=(i-x)/nx;
  if(x>0&&!v[y*stride+x])push(i-1);
  if(x<nx-1&&!v[y*stride+x+1])push(i+1);
  if(y>0&&!h[y*nx+x])push(i-nx);
  if(y<ny-1&&!h[(y+1)*nx+x])push(i+nx);
 }
 const rects=[];
 for(let y=0;y<ny;y++){
  let start=-1;
  for(let x=0;x<=nx;x++){
   const inside=x<nx&&!out[y*nx+x];
   if(inside&&start<0)start=x;
   else if(!inside&&start>=0){rects.push([X[start],Y[y],X[x],Y[y+1]]);start=-1;}
  }
 }
 if(roomFillCache.size>=16)roomFillCache.delete(roomFillCache.keys().next().value);
 roomFillCache.set(key,rects);
 return rects;
}
function footprint(ctx,f,w,h,active=false,hovered=false,shadow=false){
 const stroke=C("#233545","#354841"),r=Math.min(w,h)*.055;
 ctx.save();ctx.translate(-w/2,-h/2);
 if(shadow){ctx.save();ctx.shadowColor=C("rgba(0,0,0,.38)","rgba(22,45,38,.16)");ctx.shadowBlur=11;ctx.shadowOffsetY=3.5;}
 ctx.lineWidth=active?2.6:hovered?2:1.2;
 ctx.strokeStyle=active?C("#ffd17e","#ac5700"):hovered?C("#4fe3c1","#11685a"):stroke;
 ctx.fillStyle=f.color;ctx.beginPath();ctx.roundRect(0,0,w,h,r);ctx.fill();
 if(shadow)ctx.restore();
 ctx.stroke();
 ctx.lineWidth=Math.min(1,Math.min(w,h)*.03);ctx.strokeStyle=rgba(stroke,.65);
 for(const p of parts(f)){
  if(p.z===0)continue;
  ctx.fillStyle=p.color;ctx.beginPath();ctx.roundRect(p.x*w,p.y*h,p.w*w,p.d*h,r*.72);ctx.fill();ctx.stroke();
  ctx.fillStyle="#ffffff24";ctx.fill();
 }
 const segment=(x,y,u,v)=>line(ctx,{x:x*w,y:y*h},{x:u*w,y:v*h},rgba(stroke,.67),1);
 if(["wardrobe","shelf"].includes(f.type)){segment(.5,0,.5,1);segment(.45,.86,.48,.86);segment(.52,.86,.55,.86);}
 if(f.type==="fridge"||f.type==="washer")segment(0,.83,1,.83);
 if(f.type==="washer"){ctx.beginPath();ctx.arc(w/2,h*.4,Math.min(w,h)*.28,0,Math.PI*2);ctx.fillStyle="#ffffff55";ctx.fill();ctx.stroke();}
 if(f.type==="desk")segment(.73,.83,.94,.83);
 if(f.type==="table")for(const y of [.09,.91])segment(.05,y,.95,y);
 if(active||f.locked){
  ctx.strokeStyle=C("#ffcf75","#a95000");ctx.lineWidth=active?2.8:2;
  ctx.beginPath();ctx.roundRect(-1,-1,w+2,h+2,r+1);ctx.stroke();
  if(active&&w>16&&h>16){
   ctx.fillStyle=C("#fff7e6","#ffffff");ctx.strokeStyle=C("#ffcf75","#a95000");ctx.lineWidth=1.5;
   for(const [cx,cy] of [[0,0],[w,0],[w,h],[0,h]]){ctx.beginPath();ctx.arc(cx,cy,3.2,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
 }else if(hovered){
  ctx.strokeStyle=C("rgba(79,227,193,.85)","rgba(17,104,90,.72)");ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(-2,-2,w+4,h+4,r+2);ctx.stroke();
 }
 ctx.restore();
}
function catalogPreview(canvas,f){
 const ctx=canvas.getContext("2d"),s=Math.min(172/f.w,102/f.d);
 ctx.save();ctx.translate(canvas.width/2,canvas.height/2);footprint(ctx,f,s*f.w,s*f.d);ctx.restore();
}
function furnitureFaces(model,project,faces,f,z0,floor){
 const c=Math.cos(f.rotation),s=Math.sin(f.rotation);
 const shadow=G.furnitureCorners(f).map(p=>project([p.x+.035,p.y+.05,z0+.002]));
 faces.push({kind:"shadow",floor,poly:shadow,depth:0,color:"#50341f30"});
 for(const p of parts(f)){
  if(!p.h)continue;
  const x=(p.x+p.w/2-.5)*f.w,y=(p.y+p.d/2-.5)*f.d;
  boxFaces(model,project,faces,{x:f.x+x*c-y*s,y:f.y+x*s+y*c,z:z0+p.z*f.h,
   w:p.w*f.w,d:p.d*f.d,h:p.h*f.h,rot:f.rotation,color:p.color,kind:"furniture",id:f.id,floor});
 }
}

function paint2D(ctx,w,h,model,opts){
 const view=opts.view,sc=view.scale,F=n=>G.formatLength(n,opts.unit||"m");
 const floor=opts.floor===undefined?0:opts.floor;
 const on=v=>G.clamp(Math.round(Number(v.floor)||0),0,4)===floor;
 const walls=model.walls.filter(on),openings=model.openings.filter(on),furniture=model.furniture.filter(on),measurements=model.measurements.filter(on);
 const S=p=>({x:w/2+view.panX+p.x*sc,y:h/2+view.panY+p.y*sc});
 const meta=G.cleanPlanMeta(model.planMeta);if(meta.grid&&!opts.thumbnail)grid(ctx,w,h,view,S);
 if(!opts.trace&&walls.length>=3){
  const fills=roomFills(walls);
  if(fills.length){
   ctx.fillStyle=C("rgba(79,227,193,.042)","rgba(248,243,231,.72)");
   for(const [x0,y0,x1,y1] of fills){
    const p0=S({x:x0,y:y0}),p1=S({x:x1,y:y1});
    ctx.fillRect(p0.x,p0.y,p1.x-p0.x,p1.y-p0.y);
   }
  }
 }
 if(opts.trace&&opts.traceImage&&opts.traceImage.complete){const q=opts.trace,p=S({x:q.x,y:q.y});ctx.save();ctx.globalAlpha=q.opacity;ctx.drawImage(opts.traceImage,p.x,p.y,q.w*sc,q.h*sc);ctx.restore();}
 const chosen=opts.selected||{},hover=opts.hover||{},dims=opts.dimensions!==false;
 const labels=[],reserved=[];
 const annotate=(text,x,y,fg)=>opts.avoidLabelOverlap?labels.push({text,x,y,fg}):pill(ctx,text,x,y,fg);
 const byId=new Map(walls.map(wall=>[wall.id,wall]));
 const wallOpening=new Map();
 for(const o of openings){const list=wallOpening.get(o.wallId)||[];list.push(o);wallOpening.set(o.wallId,list);}
 ctx.save();ctx.lineCap="square";
 for(const wall of walls){
  const a=S(wall.a),b=S(wall.b),len=G.length(wall.a,wall.b);
  if(len<.01)continue;
  const intervals=(wallOpening.get(wall.id)||[]).map(o=>({start:G.clamp((o.offset-o.width/2)/len,0,1),end:G.clamp((o.offset+o.width/2)/len,0,1)})).sort((a,b)=>a.start-b.start);
  const isSel=chosen.kind==="wall"&&chosen.id===wall.id,isHov=!isSel&&hover.kind==="wall"&&hover.id===wall.id;
  const col=isSel?C("#ffcb7f","#a35b00"):C("#e8f4fd","#3f5f56"),thick=Math.max(4,wall.thickness*sc);
  const drawSeg=(p0,p1)=>{
   if(isHov)line(ctx,p0,p1,C("rgba(79,227,193,.28)","rgba(17,104,90,.22)"),thick+7);
   line(ctx,p0,p1,col,thick);
  };
  let cursor=0;
  for(const interval of intervals){if(interval.start>cursor){drawSeg(S(G.lerp(wall.a,wall.b,cursor)),S(G.lerp(wall.a,wall.b,interval.start)));}cursor=Math.max(cursor,interval.end);}
  if(cursor<1)drawSeg(S(G.lerp(wall.a,wall.b,cursor)),b);
  if(isSel){
   for(const [k,p] of [["a",a],["b",b]]){
    const hot=hover.kind==="wall"&&hover.id===wall.id&&hover.endpoint===k;
    ctx.fillStyle=C("rgba(255,203,127,.22)","rgba(163,91,0,.18)");ctx.beginPath();ctx.arc(p.x,p.y,hot?12:10,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=C("#0b1522","#ffffff");ctx.strokeStyle=C("#ffcb7f","#a35b00");ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc(p.x,p.y,hot?6.5:5.5,0,Math.PI*2);ctx.fill();ctx.stroke();
   }
  }
  if(dims){const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2,nx=-(b.y-a.y)/Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),ny=(b.x-a.x)/Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));annotate(F(len),cx+nx*18,cy+ny*18);}
 }
 ctx.restore();
 for(const o of openings){
  const wall=byId.get(o.wallId);if(!wall)continue;
  const len=G.length(wall.a,wall.b);if(len<.1)continue;
  const a=S(G.lerp(wall.a,wall.b,(o.offset-o.width/2)/len)),b=S(G.lerp(wall.a,wall.b,(o.offset+o.width/2)/len)),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const isSel=chosen.kind==="opening"&&chosen.id===o.id,isHov=!isSel&&hover.kind==="opening"&&hover.id===o.id;
  const c=isSel?C("#ffd17e","#9a5600"):o.type==="window"?C("#6ee6ec","#007b87"):C("#ebad68","#986020");
  if(isHov)line(ctx,a,b,C("rgba(79,227,193,.28)","rgba(17,104,90,.2)"),11);
  if(o.type==="window"){
   line(ctx,a,b,c,6);line(ctx,a,b,C("#18314d","#e1f1e9"),2);
  }else{
   line(ctx,a,b,c,2,[4,4]);
   const swing=G.doorSwingGeometry(model,o);if(meta.doorSwing&&swing){const p=swing.poly.map(S),edge=S(swing.edge);
    ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fillStyle=rgba(C("#ebad68","#986020"),.09);ctx.fill();
    line(ctx,a,edge,c,1);ctx.beginPath();swing.arc.map(S).forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.strokeStyle=rgba(C("#ebad68","#986020"),.55);ctx.lineWidth=1;ctx.stroke();
   }
  }
  if(dims&&sc>35)annotate(F(o.width),mid.x,mid.y-12,c);
 }
 for(const f of furniture){
  const center=S(f),active=chosen.kind==="furniture"&&chosen.id===f.id,hovered=!active&&hover.kind==="furniture"&&hover.id===f.id;
  ctx.save();ctx.translate(center.x,center.y);ctx.rotate(f.rotation);
  footprint(ctx,f,f.w*sc,f.d*sc,active,hovered,!opts.thumbnail);ctx.restore();
  if(opts.thumbnail)continue;
  const room=Math.min(f.w,f.d)*sc,wide=Math.abs(Math.cos(f.rotation))>.94?f.w*sc:room;
  if(room<32&&!f.locked)continue;
  ctx.font="600 12px system-ui,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  const name=(f.locked?"🔒 ":"")+f.name.slice(0,14),size=F(f.w)+" × "+F(f.d);
  const sizeFits=dims&&room>80&&ctx.measureText(size).width+14<=wide;
  const width=Math.max(20,Math.min(wide-4,Math.max(ctx.measureText(name).width,sizeFits?ctx.measureText(size).width:0)+14));
  const height=sizeFits?37:21,x=center.x-width/2,y=center.y-height/2;
  ctx.fillStyle="rgba(22,37,42,.82)";ctx.beginPath();ctx.roundRect(x,y,width,height,5);ctx.fill();
  ctx.fillStyle="#fff";ctx.fillText(room<32?"🔒":name,center.x,center.y-(sizeFits?8:0),width-8);
  if(sizeFits)ctx.fillText(size,center.x,center.y+8,width-8);
  reserved.push({x,y,w:width,h:height});
 }
 if(!opts.thumbnail)for(const q of measurements){
  const a=S(q.a),b=S(q.b),active=chosen.kind==="measurement"&&chosen.id===q.id;
  line(ctx,a,b,active?C("#ffd17e","#9a5600"):C("#7ee5bb","#12684d"),1.6,[4,4]);
  for(const p of [a,b]){ctx.fillStyle=active?C("#ffd17e","#9a5600"):"#8fe7c8";ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();}
  annotate(F(G.length(q.a,q.b)),(a.x+b.x)/2,(a.y+b.y)/2-12,C("#92e4ca","#075c45"));
 }
 if(opts.avoidLabelOverlap){for(const q of planLabelLayout(ctx,w,h,labels,reserved,!!opts.planDecorations)){if(Math.hypot(q.x-q.anchorX,q.y-q.anchorY)>24)line(ctx,{x:q.anchorX,y:q.anchorY},{x:q.x,y:q.y},"#7896ac",.8);pill(ctx,q.text,q.x,q.y,q.fg);}}
 if(opts.snapGuide&&opts.cursor){
  const g=opts.snapGuide,col=C("rgba(79,227,193,.38)","rgba(17,104,90,.32)");
  if(g.x!==null&&g.x!==undefined){const sx=S({x:g.x,y:0}).x;line(ctx,{x:sx,y:0},{x:sx,y:h},col,1,[5,5]);}
  if(g.y!==null&&g.y!==undefined){const sy=S({x:0,y:g.y}).y;line(ctx,{x:0,y:sy},{x:w,y:sy},col,1,[5,5]);}
 }
 if(opts.pending&&opts.cursor){
  const a=S(opts.pending),b=S(opts.cursor);
  if(opts.tool==="room"){
   const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),rw=Math.abs(a.x-b.x),rh=Math.abs(a.y-b.y);
   ctx.fillStyle=C("rgba(79,227,193,.12)","rgba(17,104,90,.09)");ctx.strokeStyle=C("#4fe3c1","#11685a");ctx.lineWidth=2;ctx.setLineDash([8,5]);
   ctx.fillRect(x,y,rw,rh);ctx.strokeRect(x,y,rw,rh);ctx.setLineDash([]);
   const width=G.round(Math.abs(opts.pending.x-opts.cursor.x),2).toFixed(2);
   const depth=G.round(Math.abs(opts.pending.y-opts.cursor.y),2).toFixed(2);
   pill(ctx,F(Number(width)),x+rw/2,y-13);pill(ctx,F(Number(depth)),x-28,y+rh/2);
   pill(ctx,G.formatArea(Math.abs(opts.pending.x-opts.cursor.x)*Math.abs(opts.pending.y-opts.cursor.y),opts.unit||"m"),x+rw/2,y+rh/2,"#e0fff1","#175a4e");
  }else{
   line(ctx,a,b,C("#4fe3c1","#11685a"),2.2,[7,5]);
   pill(ctx,F(G.length(opts.pending,opts.cursor)),(a.x+b.x)/2,(a.y+b.y)/2-15);
  }
  ctx.beginPath();ctx.arc(a.x,a.y,5.5,0,Math.PI*2);ctx.fillStyle=C("#4fe3c1","#11685a");ctx.fill();
 }
 if(opts.snapEnd){
  const sp=S(opts.snapEnd);
  ctx.fillStyle=C("rgba(79,227,193,.24)","rgba(17,104,90,.18)");ctx.beginPath();ctx.arc(sp.x,sp.y,11,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=C("#4fe3c1","#11685a");ctx.lineWidth=2;ctx.beginPath();ctx.arc(sp.x,sp.y,6,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle=C("#eafff9","#11685a");ctx.beginPath();ctx.arc(sp.x,sp.y,2.2,0,Math.PI*2);ctx.fill();
 }
 if(opts.cursor&&(opts.tool==="wall"||opts.tool==="room"||opts.tool==="measure")&&!opts.pending){
  const p=S(opts.cursor),rc=C("rgba(79,227,193,.85)","rgba(17,104,90,.75)");
  line(ctx,{x:p.x-9,y:p.y},{x:p.x-3,y:p.y},rc,1.4);line(ctx,{x:p.x+3,y:p.y},{x:p.x+9,y:p.y},rc,1.4);
  line(ctx,{x:p.x,y:p.y-9},{x:p.x,y:p.y-3},rc,1.4);line(ctx,{x:p.x,y:p.y+3},{x:p.x,y:p.y+9},rc,1.4);
  ctx.fillStyle=rc;ctx.beginPath();ctx.arc(p.x,p.y,1.8,0,Math.PI*2);ctx.fill();
 }
}
function drawPlanDecorations(ctx,w,h,model,opts){
 const floor=opts.floor||0,meta=G.cleanPlanMeta(model.planMeta),s=G.niceScale(opts.view.scale,Math.min(w*.13,140)),font=Math.max(11,Math.min(20,Math.min(w,h)*.018)),fg=C("#dce9f1","#18382d"),bg=C("rgba(10,18,30,.82)","#f5f8f3");
 const t=window.EasyHomeI18n?.t||((x)=>x),names={wall:"牆身",door:"門",window:"窗",furniture:"傢俬",measurement:"量度線"};
 const text=(v,x,y)=>{ctx.fillStyle=fg;ctx.fillText(v,x,y);};
 ctx.save();ctx.font="600 "+font+"px system-ui,sans-serif";ctx.textBaseline="middle";ctx.textAlign="left";
 const info=G.planAreas(model,floor);
 if(info.available&&info.gross>0){const rows=[t("封閉面積（估算）")+" "+G.round(info.gross,2)+" m²",t("淨面積（估算）")+" "+G.round(info.net,2)+" m²"];const width=Math.max(...rows.map(x=>ctx.measureText(x).width))+20;ctx.fillStyle=bg;ctx.fillRect(8,8,width,font*2+18);rows.forEach((q,i)=>text(q,18,18+font*(i+.5)));}
 const cx=w-38,cy=34;ctx.fillStyle=bg;ctx.fillRect(cx-26,cy-26,52,64);ctx.save();ctx.translate(cx,cy);ctx.rotate(meta.north*Math.PI/180);ctx.strokeStyle=fg;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,14);ctx.lineTo(0,-17);ctx.lineTo(-7,-7);ctx.moveTo(0,-17);ctx.lineTo(7,-7);ctx.stroke();ctx.restore();ctx.textAlign="center";text("N "+meta.north+"°",cx,cy+27);ctx.textAlign="left";
 const y=h-22;ctx.fillStyle=bg;ctx.fillRect(w-s.pixels-30,y-16,s.pixels+24,34);ctx.strokeStyle=fg;ctx.lineWidth=2;const x=w-s.pixels-18;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+s.pixels,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.moveTo(x+s.pixels,y-4);ctx.lineTo(x+s.pixels,y+4);ctx.stroke();text(G.formatLength(s.meters,opts.unit||"m"),x,y-10);
 if(meta.legend){const syms=G.planSymbols(model,floor).map(k=>t(names[k]));if(syms.length){const txt=syms.join(" · ");ctx.fillStyle=bg;ctx.fillRect(8,y-13,Math.min(ctx.measureText(txt).width+20,w-s.pixels-40),26);ctx.fillStyle=fg;ctx.fillText(txt,18,y,Math.max(1,w-s.pixels-70));}}
 ctx.restore();
}
function projectFactory(w,h,bounds,opts){
 const orbit=opts.orbit||{azimuth:-.65,elevation:.82,distance:1};
 const cx=bounds.cx,cy=bounds.cy,span=Math.max(bounds.width,bounds.height,4);
 const dist=span*1.85*orbit.distance+4,el=G.clamp(orbit.elevation,.15,1.48),az=orbit.azimuth;
 const targetZ=Number.isFinite(orbit.targetZ)?orbit.targetZ:1;
 const camera=[cx+dist*Math.cos(el)*Math.sin(az),cy+dist*Math.cos(el)*Math.cos(az),targetZ+dist*Math.sin(el)+1];
 const target=[cx,cy,targetZ];
 function normalize(a){const m=Math.hypot(...a)||1;return a.map(v=>v/m);}
 function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
 function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
 const forward=normalize(target.map((v,i)=>v-camera[i])),right=normalize(cross(forward,[0,0,1])),up=cross(right,forward);
 const f=Math.min(w,h)*1.42;
 const project=function(p){
  const q=[p[0]-camera[0],p[1]-camera[1],p[2]-camera[2]];
  const z=dot(q,forward);
  return {x:w/2+f*dot(q,right)/Math.max(.1,z),y:h/2-f*dot(q,up)/Math.max(.1,z),z,valid:z>.1};
 };
 project.toFloor=function(pos,height=0){
  const nx=(pos.x-w/2)/f,ny=(h/2-pos.y)/f;
  const dir=forward.map((v,i)=>v+nx*right[i]+ny*up[i]);
  if(dir[2]>=-.005)return null;
  const t=(height-camera[2])/dir[2];
  if(!Number.isFinite(t)||t<0)return null;
  return G.point(camera[0]+dir[0]*t,camera[1]+dir[1]*t);
 };
 return project;
}
function screenToFloor(canvas,model,orbit,pos,bounds,height=0){
 const project=projectFactory(canvas.clientWidth,canvas.clientHeight,bounds||G.getBounds(model),{orbit});
 return project.toFloor(pos,height);
}
function polygon(ctx,pts,fill,stroke="#284257",width=1){
 if(pts.length<3||pts.some(p=>!p.valid))return;
 ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
 ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function shade(hex,k,alpha,tint){
 const n=parseInt(hex.slice(1),16);
 const r=G.clamp(Math.round(((n>>16)&255)*k+(tint?tint[0]:0)),0,255);
 const g=G.clamp(Math.round(((n>>8)&255)*k+(tint?tint[1]:0)),0,255);
 const b=G.clamp(Math.round((n&255)*k+(tint?tint[2]:0)),0,255);
 return "rgba("+r+","+g+","+b+","+alpha+")";
}
function boxFaces(model,project,items,box){
 const c=Math.cos(box.rot||0),s=Math.sin(box.rot||0),hx=box.w/2,hy=box.d/2;
 const XY=[[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]].map(v=>[box.x+v[0]*c-v[1]*s,box.y+v[0]*s+v[1]*c]);
 const pts=XY.map(v=>project([v[0],v[1],box.z])).concat(XY.map(v=>project([v[0],v[1],box.z+box.h])));
 const faces=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
 const alpha=box.alpha===undefined?1:box.alpha;
 const lights=[[.83,[-2,-1,4]],[.71,[-5,-2,6]],[.91,[4,2,-3]],[.79,[-3,-1,5]],[1.02,[4,3,-1]]];
 const colors=lights.map(([k,t])=>shade(box.color,k,alpha,t));
 for(let i=0;i<faces.length;i++){
   const poly=faces[i].map(j=>pts[j]);
   // Opaque boxes need only the faces turned toward the camera.
   const [a,b,c]=poly;
   if(alpha===1&&(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>=0)continue;
   const avg=poly.reduce((v,p)=>v+p.z,0)/poly.length;
   items.push({poly,depth:avg,color:colors[i],kind:box.kind,id:box.id,floor:box.floor,alpha});
 }
}
function boxOnWall(model,proj,faces,wall,t0,t1,z,h,floor){
 if(t1<=t0+.0001||h<=.01)return;
 const a=G.lerp(wall.a,wall.b,t0),b=G.lerp(wall.a,wall.b,t1);
 boxFaces(model,proj,faces,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z,w:G.length(a,b),d:wall.thickness,h,rot:Math.atan2(b.y-a.y,b.x-a.x),color:"#f3eee3",kind:"wall",id:wall.id,floor});
}
function paint3D(ctx,w,h,model,opts){
 const bounds=opts.drag?.bounds||G.getBounds(model),project=projectFactory(w,h,bounds,opts),hits=[],faces=[],notes=[];
 const pad=.9,minX=bounds.minX-pad,maxX=bounds.maxX+pad,minY=bounds.minY-pad,maxY=bounds.maxY+pad;
 polygon(ctx,[[minX,minY,-.2],[maxX,minY,-.2],[maxX,maxY,-.2],[minX,maxY,-.2]].map(project),C("#0f1d2e","#dbe5db"),C("#2a4358","#829a89"));
 const step=Math.max(bounds.width,bounds.height)>18?2:.5;
 for(let x=Math.floor(minX/step)*step;x<=maxX;x+=step){
  const a=project([x,minY,-.19]),b=project([x,maxY,-.19]);line(ctx,a,b,C("#1f3549","#aebfb2"),.8);
 }
 for(let y=Math.floor(minY/step)*step;y<=maxY;y+=step){
  const a=project([minX,y,-.19]),b=project([maxX,y,-.19]);line(ctx,a,b,C("#1f3549","#aebfb2"),.8);
 }
 // Soft grounded plinth drop shadow beneath ground slab
 {const sx0=bounds.cx-(bounds.width+1)/2+.16,sx1=bounds.cx+(bounds.width+1)/2+.16,sy0=bounds.cy-(bounds.height+1)/2+.22,sy1=bounds.cy+(bounds.height+1)/2+.22;
  ctx.save();ctx.shadowColor=C("rgba(0,0,0,.45)","rgba(20,40,32,.22)");ctx.shadowBlur=14;
  polygon(ctx,[[sx0,sy0,-.185],[sx1,sy0,-.185],[sx1,sy1,-.185],[sx0,sy1,-.185]].map(project),C("rgba(0,0,0,.22)","rgba(24,42,35,.1)"),null);ctx.restore();}
 const floorCount=G.clamp(Math.round(Number(model.floorCount)||1),1,5);
 const floorH=Number(model.floorHeight)||3;
 for(let floor=0;floor<floorCount;floor++){
  const z0=floor*floorH;
  const on=v=>G.clamp(Math.round(Number(v.floor)||0),0,floorCount-1)===floor;
  const walls=model.walls.filter(on),openings=model.openings.filter(on),furniture=model.furniture.filter(on),measurements=model.measurements.filter(on);
  boxFaces(model,project,faces,{x:bounds.cx,y:bounds.cy,z:z0-.14,w:bounds.width+1,d:bounds.height+1,h:.14,
   floor,rot:0,color:"#dfc8a6",alpha:floor?.42:1,kind:"slab",id:"slab-"+floor});
  for(const wall of walls){
   const len=G.length(wall.a,wall.b);if(len<.1)continue;
   const height=opts.lowWalls?Math.min(.42,wall.height):wall.height;
   const wallOpenings=openings.filter(v=>v.wallId===wall.id).sort((a,b)=>a.offset-b.offset);
   let t=0;for(const o of wallOpenings){
    const ta=G.clamp((o.offset-o.width/2)/len,0,1),tb=G.clamp((o.offset+o.width/2)/len,0,1);
    boxOnWall(model,project,faces,wall,t,ta,z0,height,floor);
    if(o.sill>.02)boxOnWall(model,project,faces,wall,ta,tb,z0,Math.min(o.sill,height),floor);
    const top=o.sill+o.height;
    if(top<height-.02)boxOnWall(model,project,faces,wall,ta,tb,z0+top,height-top,floor);
    const a=G.lerp(wall.a,wall.b,ta),b=G.lerp(wall.a,wall.b,tb),mid=G.midpoint(a,b);
    if(o.type==="window"){
     const cut=opts.lowWalls&&o.sill>=height;
     boxFaces(model,project,faces,{x:mid.x,y:mid.y,z:z0+(cut?height:o.sill),w:G.length(a,b),d:cut?wall.thickness:.022,h:cut?.025:Math.min(o.height,height-o.sill),
      rot:Math.atan2(b.y-a.y,b.x-a.x),color:"#68b7d8",alpha:cut?1:.76,kind:"opening",id:o.id,floor});
    }else if(o.type==="door"){
     boxFaces(model,project,faces,{x:mid.x,y:mid.y,z:z0,w:G.length(a,b),d:wall.thickness*1.04,h:.024,
      rot:Math.atan2(b.y-a.y,b.x-a.x),color:"#b88c60",kind:"opening",id:o.id,floor});
    }
    t=Math.max(t,tb);
   }
   boxOnWall(model,project,faces,wall,t,1,z0,height,floor);
  }
  for(const f of furniture)furnitureFaces(model,project,faces,f,z0,floor);
  for(const q of measurements){
   const a=project([q.a.x,q.a.y,z0+.05]),b=project([q.b.x,q.b.y,z0+.05]);
   notes.push({a,b,text:G.formatLength(G.length(q.a,q.b),opts.unit||"m")});
  }
 }
 // Draw each slab before its contents, even when its centre is nearer the camera.
 const layer=f=>f.kind==="slab"?0:f.kind==="shadow"?1:2;
 faces.sort((a,b)=>a.floor-b.floor||layer(a)-layer(b)||b.depth-a.depth);
 let drewFloorGrid=false;
 const slabGrid=()=>{
  if(drewFloorGrid)return;drewFloorGrid=true;
  const gx0=bounds.cx-(bounds.width+1)/2,gx1=bounds.cx+(bounds.width+1)/2,gy0=bounds.cy-(bounds.height+1)/2,gy1=bounds.cy+(bounds.height+1)/2;
  const gStep=Math.max(bounds.width,bounds.height)>16?2:1,col=C("rgba(116,84,48,.13)","rgba(116,84,48,.14)");
  for(let x=Math.ceil(gx0/gStep)*gStep;x<gx1;x+=gStep){const a=project([x,gy0,.002]),b=project([x,gy1,.002]);if(a.valid&&b.valid)line(ctx,a,b,col,.7);}
  for(let y=Math.ceil(gy0/gStep)*gStep;y<gy1;y+=gStep){const a=project([gx0,y,.002]),b=project([gx1,y,.002]);if(a.valid&&b.valid)line(ctx,a,b,col,.7);}
 };
 for(const f of faces){
  if(f.floor===0&&layer(f)>0)slabGrid();
  if(f.kind==="shadow"){
   ctx.save();ctx.shadowColor="#51371e55";ctx.shadowBlur=7;
   polygon(ctx,f.poly,f.color,null);ctx.restore();continue;
  }
  const active=opts.selected&&opts.selected.kind===f.kind&&opts.selected.id===f.id;
  const hovered=!active&&opts.hover&&opts.hover.kind===f.kind&&opts.hover.id===f.id&&f.kind==="furniture";
  polygon(ctx,f.poly,f.color,active?"#ef922c":hovered?"#4fe3c1":"#3e39374d",active?1.9:hovered?1.5:.7);
  if((f.kind==="furniture"||f.kind==="wall")&&f.poly.every(p=>p.valid))hits.push({poly:f.poly,kind:f.kind,id:f.id,depth:f.depth,floor:f.floor,alpha:f.alpha});
 }
 if(!drewFloorGrid)slabGrid();
 for(const {a,b,text} of notes){
  line(ctx,a,b,C("#176955","#12684d"),2,[5,5]);
  pill(ctx,text,(a.x+b.x)/2,(a.y+b.y)/2-8,C("#9af5ce","#12684d"));
 }
 return hits;
}
function draw(canvas,ctx,model,opts){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return [];
 ctx.clearRect(0,0,w,h);
 if(opts.mode==="3d"){
  const bg=ctx.createRadialGradient(w*.5,h*.45,0,w*.5,h*.45,Math.max(w,h)*.72);
  if(light()){bg.addColorStop(0,"#fafbf6");bg.addColorStop(1,"#f5f6f1");}
  else{bg.addColorStop(0,"#0d192b");bg.addColorStop(1,"#0a1524");}
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  return paint3D(ctx,w,h,model,opts);
 }
 const glow=ctx.createRadialGradient(w*.3,h*.02,0,w*.3,h*.02,Math.max(w,h)*1.15);
 if(light()){glow.addColorStop(0,"#fbfcf8");glow.addColorStop(1,"#eef1ea");}
 else{glow.addColorStop(0,"#0e1c2e");glow.addColorStop(.55,"#080f1b");glow.addColorStop(1,"#05080e");}
 ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 paint2D(ctx,w,h,model,opts);if(opts.planDecorations)drawPlanDecorations(ctx,w,h,model,opts);return [];
}
function projectPoint(canvas,model,orbit,xyz){
 return projectFactory(canvas.clientWidth,canvas.clientHeight,G.getBounds(model),{orbit})(xyz);
}
function fitOrbit(canvas,model,orbit){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return {...orbit};
 const b=G.getBounds(model),floorH=Number(model.floorHeight)||3;
 const top=Math.max(1,((model.floorCount||1)-1)*floorH,...model.walls.map(v=>(Number(v.floor)||0)*floorH+v.height),...model.furniture.map(v=>(Number(v.floor)||0)*floorH+v.h));
 const fitted={...orbit,targetZ:top/2,distance:.24},pad=Math.max(b.width,b.height)>18?2.4:1.0;
 const points=[];for(const x of [b.minX-pad,b.maxX+pad])for(const y of [b.minY-pad,b.maxY+pad])for(const z of [-.25,top])points.push([x,y,z]);
 const margin=Math.min(32,Math.min(w,h)*.09);
 for(let i=0;i<70;i++){const project=projectFactory(w,h,b,{orbit:fitted});if(points.map(project).every(p=>p.valid&&p.x>=margin&&p.x<=w-margin&&p.y>=margin&&p.y<=h-margin))break;fitted.distance*=1.12;}
 return fitted;
}
root.EasyHomeRenderer={draw,catalogPreview,toWorld,screenToFloor,projectPoint,fitOrbit,planLabelLayout};
})(window);
