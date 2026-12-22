const test=require("node:test");
const assert=require("node:assert/strict");
const G=require("../core.js");

test("new plans start completely empty with metric defaults",()=>{
 const m=G.empty("我的新圖則");
 assert.equal(m.schema,"easy-home-3d");
 assert.equal(m.version,1);
 assert.deepEqual(m.walls,[]);
 assert.deepEqual(m.openings,[]);
 assert.deepEqual(m.furniture,[]);
 assert.equal(m.wallHeight,2.7);
});
test("walls retain their real-world lengths",()=>{
 const w=G.wall([0,0],[3,4]);
 assert.equal(G.length(w.a,w.b),5);
 assert.equal(G.distancePointSegment({x:0,y:3},{x:0,y:0},{x:4,y:0}).distance,3);
});
test("rotated furniture hitbox reflects rotation",()=>{
 const f={x:0,y:0,w:2,d:1,rotation:Math.PI/2};
 const poly=G.furnitureCorners(f);
 assert.equal(G.inPoly({x:0,y:.8},poly),true);
 assert.equal(G.inPoly({x:.8,y:0},poly),false);
});
test("demo has generic rooms, door, window and editable furniture",()=>{
 const m=G.demo();
 assert.equal(m.walls.length,6);
 assert.equal(m.openings.length,3);
 assert.equal(m.furniture.length,4);
 assert.ok(G.getBounds(m).width>5.9);
});
test("plan backups retain dimensions, lock and openings",()=>{
 const m=G.demo();
 m.furniture[0].locked=true;m.furniture[0].h=1.1;
 const encoded=G.fileExport(m),copy=G.fileImport(encoded);
 assert.equal(copy.furniture[0].locked,true);
 assert.equal(copy.furniture[0].h,1.1);
 assert.equal(copy.openings.length,3);
 assert.equal(copy.walls[0].id,m.walls[0].id);
});
test("untrusted import schema is rejected and unsafe names remain data",()=>{
 assert.throws(()=>G.fileImport('{"obj":"surprise"}'),/格式/);
 const m=G.demo();
 m.furniture[0].name='<img src=x onerror=alert(1)>';
 const restored=G.fileImport(G.fileExport(m));
 assert.equal(restored.furniture[0].name,m.furniture[0].name);
});
test("malformed objects are bounded on import",()=>{
 const m=G.demo();
 m.furniture[0].w=100000;m.furniture[0].x=-1000000;
 const safe=G.sanitize(m);
 assert.equal(safe.furniture[0].w,15);
 assert.equal(safe.furniture[0].x,-1000);
});
test("deleting wall must allow dependent door/window cleanup",()=>{
 const m=G.demo();
 const removed=m.walls[0].id;m.walls=m.walls.filter(w=>w.id!==removed);
 m.openings=m.openings.filter(o=>o.wallId!==removed);
 assert.doesNotThrow(()=>G.sanitize(m));
});
test("all catalog items have positive dimensions and valid colours",()=>{
 for(const c of G.catalog){assert.ok(c.w>0&&c.d>0&&c.h>0);assert.match(c.color,/^#[0-9a-f]{6}$/i);}
});
test("file import rejects huge payloads",()=>{
 assert.throws(()=>G.fileImport(" ".repeat(3000001)),/3 MB/);
});

test("furniture clearances include wall thickness",()=>{
 const walls=[G.wall([0,0],[5,0],{thickness:.2})];
 const f={x:2,y:1.5,w:1,d:1,rotation:0};
 const gaps=G.furnitureClearances(f,walls);
 assert.equal(gaps.length,1);
 assert.equal(gaps[0].distance,.9);
});
test("segment collision reports zero distance",()=>{
 const a={x:0,y:0},b={x:2,y:2},c={x:0,y:2},d={x:2,y:0};
 assert.equal(G.segmentDistance(a,b,c,d),0);
});

test("home wizard generates a complete, buildable plan with no geometry issues",()=>{
 for(const opts of [{width:8,depth:6,bedrooms:2},{width:10,depth:7,bedrooms:3},{width:6,depth:5,bedrooms:1},{width:4,depth:4,bedrooms:1}]){
  const m=G.home(opts);
  assert.ok(m.walls.length>=7);
  assert.ok(m.openings.length>=8);
  assert.ok(m.furniture.length>=3);
  assert.ok(m.openings.some(o=>o.type==="door"));
  assert.ok(m.openings.some(o=>o.type==="window"));
  assert.deepEqual(G.validate(m),[]);
  assert.deepEqual(G.validate(G.fileImport(G.fileExport(m))),[]);
 }
});
test("two-floor house keeps floors independent and survives JSON backup",()=>{
 const m=G.house({name:"兩層屋",width:10,depth:7,bedrooms:3});
 assert.equal(m.floorCount,2);assert.equal(m.floorHeight,3);
 assert.ok(m.walls.some(w=>w.floor===1));assert.ok(m.walls.some(w=>w.floor===0));
 assert.ok(m.furniture.some(f=>f.name.indexOf("樓梯")>=0));
 assert.deepEqual(G.validate(m),[]);
 const copy=G.fileImport(G.fileExport(m));
 assert.equal(copy.floorCount,2);assert.equal(copy.floorHeight,3);
 assert.equal(copy.walls.filter(w=>w.floor===1).length,m.walls.filter(w=>w.floor===1).length);
 assert.deepEqual(G.validate(copy),[]);
 const ground=G.getBounds(m,0),upper=G.getBounds(m,1);
 assert.ok(ground.width>5&&upper.width>5);
});
test("old one-floor plans load as floor zero and validate per floor",()=>{
 const old=G.demo();delete old.floorCount;delete old.floorHeight;
 for(const key of ["walls","openings","furniture","measurements"])for(const v of old[key])delete v.floor;
 const safe=G.sanitize(old);
 assert.equal(safe.floorCount,1);
 assert.ok(safe.walls.every(w=>w.floor===0));
 assert.ok(G.validate(safe).every(i=>i.severity!=="error"));
});

test("sanitize caps window height above sill and validate reports impossible openings",()=>{
 const m=G.demo(),wall=m.walls[1];
 m.openings=[{id:"bad-window",wallId:wall.id,type:"window",offset:1,width:1,height:2.4,sill:1.6}];
 const safe=G.sanitize(m);
 assert.ok(safe.openings[0].sill+safe.openings[0].height<=safe.walls[1].height+.0001);
 const broken=G.demo();broken.openings[0].sill=2.4;broken.openings[0].height=1.2;
 assert.ok(G.validate(broken).some(i=>i.code==="opening-too-tall"));
});
test("validate catches overlapping openings, dangling walls and furniture collisions",()=>{
 const m=G.empty("問題圖則");
 m.walls=[G.wall([0,0],[5,0]),G.wall([0,0],[0,3])];
 m.openings=[
  {id:"d1",wallId:m.walls[0].id,type:"door",offset:1.5,width:.9,height:2.1,sill:0},
  {id:"d2",wallId:m.walls[0].id,type:"door",offset:2.0,width:.9,height:2.1,sill:0}
 ];
 m.furniture=[
  {id:"f1",type:"custom",name:"A",x:1,y:1,w:1,d:1,h:1,rotation:0,color:"#72bca6"},
  {id:"f2",type:"custom",name:"B",x:1.3,y:1,w:1,d:1,h:1,rotation:0,color:"#72bca6"}
 ];
 const codes=G.validate(m).map(i=>i.code);
 assert.ok(codes.includes("opening-overlap"));
 assert.ok(codes.includes("open-end"));
 assert.ok(codes.includes("furniture-overlap"));
});
test("rotated furniture overlap uses oriented bounding boxes",()=>{
 const a={x:0,y:0,w:2,d:1,rotation:Math.PI/2},b={x:1.6,y:0,w:1,d:1,rotation:0};
 assert.equal(G.furnitureOverlap(a,b),false);
 assert.equal(G.furnitureOverlap(a,{...b,x:.8}),true);
});

test("imageLooksComplete rejects truncated and CRC-damaged trace files",()=>{
 const zlib=require("node:zlib");
 const table=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
 const crc=buf=>{let c=-1;for(const b of buf)c=table[(c^b)&255]^(c>>>8);return (c^-1)>>>0;};
 const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const body=Buffer.concat([Buffer.from(type,"ascii"),data]);const sum=Buffer.alloc(4);sum.writeUInt32BE(crc(body));return Buffer.concat([len,body,sum]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(1,0);ihdr.writeUInt32BE(1,4);ihdr[8]=8;ihdr[9]=6;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",zlib.deflateSync(Buffer.from([0,255,0,0,255]))),chunk("IEND",Buffer.alloc(0))]);
 assert.equal(G.imageLooksComplete(png,"image/png"),true);
 assert.equal(G.imageLooksComplete(png.subarray(0,png.length-8),"image/png"),false);
 const damaged=Buffer.from(png);damaged[png.length-20]^=1;
 assert.equal(G.imageLooksComplete(damaged,"image/png"),false);
 assert.equal(G.imageLooksComplete(Buffer.from([0xff,0xd8,0xff,0xd9]),"image/jpeg"),false);
 assert.equal(G.imageLooksComplete(Buffer.concat([Buffer.from([0xff,0xd8]),Buffer.alloc(40,1),Buffer.from([0xff,0xd9])]),"image/jpeg"),false);
 const jpeg=Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCABAAEADASEAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8z7LSOny1vWWkdPlrSEj1MuxGxv2Wj9PlrestI6fLXbBn6dl2I2N+y0jp8tb1lpHT5a7oSP07LsRsb1lo/T5a37LSOny13Qkfp+XYjY+YbLSOny1vWWkdPlr46Ej/ADsy7EbG/ZaR0+Wt6y0fp8td8JH6fl2I2N6y0jp8tb9lpHT5a7YM/TsuxGxvWWkdPlrfstH6fLXdCR+n5diNj5hstH6fLW9ZaR0+WvjoSP8AOzLsRsb9lpHT5a3rLSOny13wkfp+XYjY3rLR+ny1v2WkdPlrtgz9Oy7EbG9ZaR0+Wt+y0jp8td0JH6dl2I2PmGy0jp8tb1lo/T5a+Pgz/O3LsRsb9lpHT5a3rLSOny12wkfp2XYjY3rLSOny1v2Wj9PlrvhI/T8uxGxvWWkdPlrfstI6fLXbBn6dl2I2PmGy0jp8tb1lpHT5a+Pgz/O3LsRsb9lo/T5a3rLSOny12wkfp2XYjY3rLSOny1v2WkdPlrvhI/T8uxGxvWWj9PlrestI6fLXbBn6dl2I2PmKy0jp8tb1lpHT5a+PhI/zty7EbG/ZaR0+Wt6y0fp8td0Gfp2XYjY3rLSOny1v2WkdPlrthI/TsuxGxvWWkdPlrestH6fLXfCR+n5diNj5istH6fLW9ZaR0+WvjoSP87MuxGxvWWkdPlrfstI6fLXdBn6fl2I2N6y0fp8tb9lpHT5a7YSP07LsRsb1lpHT5a3rLSOny13wkfp+XYjY+YrLSOny1vWWj9Plr46Ej/OzLsRsb1lpHT5a37LSOny13Qkfp+XYjY3rLSOny1v2Wj9Plrugz9Oy7EbG9ZaR0+Wt6y0jp8tdsJH6dl2I2P/Z","base64");
 assert.equal(G.imageLooksComplete(jpeg,"image/jpeg"),true);
 const jpegDamaged=Buffer.from(jpeg);for(let i=400;i<500;i+=3)jpegDamaged[i]^=0xff;
 assert.equal(G.imageLooksComplete(jpegDamaged,"image/jpeg"),false);
 const riff=Buffer.alloc(4);riff.writeUInt32LE(12);
 const vp8=Buffer.concat([Buffer.from("VP8 ","ascii"),Buffer.alloc(4)]);vp8.writeUInt32LE(0,4);
 const webp=Buffer.concat([Buffer.from("RIFF","ascii"),riff,Buffer.from("WEBP","ascii"),vp8]);
 assert.equal(G.imageLooksComplete(webp,"image/webp"),true);
 assert.equal(G.imageLooksComplete(webp.subarray(0,webp.length-2),"image/webp"),false);
});

test("the starter layout has no furniture collisions or door swing warnings",()=>{
 const demo=G.demo();
 assert.deepEqual(G.validate(demo),[]);
 assert.deepEqual(G.doorSwingWarnings(demo),[]);
});
test("clipText truncates without splitting surrogate pairs or emoji grapheme clusters (#127)",()=>{
 const hasLoneSurrogate=s=>/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
 for(const probe of ["A".repeat(79)+"🏠B","A".repeat(79)+"🇬🇧","A".repeat(78)+"👍🏻","A".repeat(77)+"🧑‍🧑‍🧒‍🧒","A".repeat(76)+"🏠","A".repeat(85)]){
  const out=G.clipText(probe,80);
  assert.ok(out.length<=80);
  assert.equal(hasLoneSurrogate(out),false);
 }
 assert.equal(G.clipText("A".repeat(79)+"🏠",80),"A".repeat(79));
 assert.equal(G.clipText("A".repeat(79)+"🇬🇧",80),"A".repeat(79));
 assert.equal(G.clipText("A".repeat(78)+"👍🏻",80),"A".repeat(78));
 assert.equal(G.clipText("A".repeat(76)+"🏠",80),"A".repeat(76)+"🏠");
 assert.equal(G.home({name:"A".repeat(79)+"🏠B"}).name,"A".repeat(79));
});
test("validate warns when furniture sits outside wall bounds (#129)",()=>{
 const m=G.demo();
 m.furniture[0].x=8.5;
 assert.ok(G.validate(m).some(i=>i.code==="furniture-outside"&&i.ids.includes(m.furniture[0].id)));
});
test("scan import warns on missing RoomPlan dimensions and truncated OBJ instead of staying silent (#158)",()=>{
 const ident=[1,0,0,0,0,1,0,0,0,0,1,0,3,1.35,2,1];
 const noDims={walls:[{transform:ident,identifier:"w1"}],doors:[],windows:[],objects:[]};
 const scan=G.parseLidarScan(JSON.stringify(noDims),"room.json");
 assert.deepEqual(scan.warnings,["scan-missing-dimensions"]);
 const plan=G.extractFloorPlanFromScan(scan,{mode:"walls"});
 assert.deepEqual(plan.stats.warnings,["scan-missing-dimensions"]);
 const withDims={walls:[{transform:ident,dimensions:[6,2.7,.13],identifier:"w1"}],doors:[],windows:[],objects:[]};
 assert.deepEqual(G.parseLidarScan(JSON.stringify(withDims),"room.json").warnings,[]);
 const truncated=["v 0 0 0","v 6 0 0","v 6 0 4","v 0 0 4","v 0 2.7 0","v 6 2.7 0","v 6 2.7 4","v 0 2.7 4","v 3.0 1.2 0.0v 2.0 1."].join("\n");
 assert.deepEqual(G.parseLidarScan(truncated,"cut.obj").warnings,["scan-malformed-lines"]);
 const intact=["v 0 0 0","v 6 0 0","v 6 0 4","v 0 0 4","f 1 2 3 4"].join("\n");
 assert.deepEqual(G.parseLidarScan(intact,"ok.obj").warnings,[]);
 assert.throws(()=>G.parseLidarScan("{bad","x.json"),e=>!/Expected property name/.test(e.message));
 assert.throws(()=>G.parseLidarScan('{"foo":1}',"x.json"),/不支援的 JSON 掃描格式|Unsupported JSON scan format/);
});
test("LiDAR downsampling does not alias with periodic vertex order (#156)",()=>{
 // 160k vertices in a 4-cycle: left wall, floor, floor, right wall. A stride
 // downsample to 120k skips every index === 3 (mod 4) and deletes the right
 // wall; reservoir sampling must keep all four walls.
 const lines=["# units: m"];
 const rnd=(()=>{let s=42;return()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};})();
 for(let i=0;i<40000;i++){
  const y=(rnd()*4).toFixed(3),h=(0.4+rnd()*1.8).toFixed(3),x=(rnd()*6).toFixed(3);
  lines.push(`v 0 ${h} ${y}`);           // left wall x=0
  lines.push(`v ${x} 0 ${y}`);           // floor
  lines.push(`v ${x} 2.6 ${y}`);         // ceiling
  lines.push(`v 6 ${h} ${y}`);           // right wall x=6 (index 3 mod 4)
  lines.push(`v ${x} ${h} 0`);           // front wall z=0
  lines.push(`v ${x} ${h} 4`);           // back wall z=4
 }
 const scan=G.parseLidarScan(lines.join("\n"),"periodic.obj");
 assert.equal(scan.rawCount,240000);
 const plan=G.extractFloorPlanFromScan(scan,{mode:"walls"});
 assert.ok(plan&&plan.walls.length>=4,`expected >=4 walls, got ${plan&&plan.walls.length}`);
 assert.equal(plan.stats.fallbackEnvelope,false);
});
test("unit values round-trip through ft-in without float tails",()=>{
 for(const m of [8,6,4,24,2.7]){
  const back=G.parseUnit(G.unitValue(m,"ft-in"),"ft-in");
  assert.equal(G.unitValue(back,"m"),String(m));
  assert.equal(G.unitValue(back,"cm"),String(m*100));
  assert.equal(G.unitValue(back,"mm"),String(m*1000));
 }
 assert.equal(G.unitValue(1.2345678,"m"),"1.234568");
 assert.equal(G.unitValue(1.2345678,"mm"),"1234.568");
});
test("RoomPlan walls with non-positive length are skipped at parse so preview matches import (#167)",()=>{
 const wallJson=(id,x,z,len,rot=0)=>({identifier:id,transform:[Math.cos(rot),0,Math.sin(rot),0,0,1,0,0,-Math.sin(rot),0,Math.cos(rot),0,x,1.35,z,1],dimensions:[len,2.7,.13]});
 const room={walls:[wallJson("s",4,0,-8),wallJson("e",8,3,6,Math.PI/2),wallJson("n",4,6,8),wallJson("w",0,3,6,Math.PI/2)],
  doors:[{identifier:"d1",parentIdentifier:"s",transform:[1,0,0,0,0,1,0,0,0,0,1,0,2.5,1.05,0,1],dimensions:[1,2.1,.05]}],
  windows:[{identifier:"win1",parentIdentifier:"n",transform:[1,0,0,0,0,1,0,0,0,0,1,0,4,1.5,6,1],dimensions:[1.5,1.2,.05]}],
  objects:[]};
 const parsed=G.parseLidarScan(JSON.stringify(room),"negwall.json");
 assert.ok(parsed&&parsed.capturedRoom);
 assert.equal(parsed.capturedRoom.walls.length,3);
 assert.equal(parsed.capturedRoom.openings.length,1);
 assert.equal(parsed.capturedRoom.openings[0].type,"window");
 const clean=G.parseLidarScan(JSON.stringify({...room,walls:room.walls.map(w=>w.identifier==="s"?{...w,dimensions:[8,2.7,.13]}:w)}),"clean.json");
 assert.equal(clean.capturedRoom.walls.length,4);
 assert.equal(clean.capturedRoom.openings.length,2);
});
