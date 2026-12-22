const test=require('node:test'),assert=require('node:assert/strict'),G=require('../core.js');
test('strict import reports supplied corrections; legacy sanitizer is unchanged',()=>{
 const m=G.demo();m.furniture[0].w=-5;m.furniture[0].type='unknown';m.walls[0].a.x='42';m.floorCount=99;
 const raw=JSON.stringify(m);assert.throws(()=>G.fileImport(raw,{rejectCorrections:true}),e=>['furniture[0].w','furniture[0].type','walls[0].a.x','floorCount'].every(s=>e.message.includes(s)));
 assert.equal(G.fileImport(raw).furniture[0].w,.1);
});
test('strict import round-trips every generated plan, including one-floor wizard exports',()=>{
 for(const m of [G.empty(),G.demo(),G.home({width:10,depth:8,bedrooms:3}),G.house({width:10,depth:8,bedrooms:3,floors:2})])
  assert.deepEqual(G.fileImport(G.fileExport(m),{rejectCorrections:true}),G.sanitize(m));
 const exported=JSON.parse(G.fileExport(G.home({width:8,depth:6,bedrooms:1})));
 assert.ok(exported.project.furniture.every(f=>Object.hasOwn(f,'floor')));
 assert.ok(exported.project.openings.every(o=>Object.hasOwn(o,'floor')));
});
test('strict import rejects missing legacy defaults instead of silently filling them',()=>{
 const m=G.empty();delete m.floorHeight;
 assert.throws(()=>G.fileImport(JSON.stringify(m),{rejectCorrections:true}),/floorHeight: \(missing\) → 3/);
 assert.equal(G.fileImport(JSON.stringify(m)).floorHeight,3);
});
test('strict import rejects all user-data fields that would silently change',()=>{
 const m=G.house({name:'Custom plan',width:11,depth:7,bedrooms:2,floors:2});
 delete m.name;
 delete m.furniture[0].id;delete m.furniture[0].name;delete m.furniture[0].rotation;delete m.furniture[0].locked;delete m.furniture[0].floor;delete m.furniture[0].color;
 delete m.walls[0].id;delete m.walls[0].height;delete m.walls[0].thickness;delete m.walls[0].floor;
 const door=m.openings.find(o=>o.type==='door'),window=m.openings.find(o=>o.type==='window');
 delete door.id;delete door.height;delete window.sill;
 assert.throws(()=>G.fileImport(JSON.stringify(m),{rejectCorrections:true}),e=>
  ['name','furniture[0].id','furniture[0].name','furniture[0].rotation','furniture[0].locked','furniture[0].floor','furniture[0].color',
   'walls[0].id','walls[0].height','walls[0].thickness','walls[0].floor','openings[0].id','openings[0].height','openings[1].sill']
   .every(s=>e.message.includes(s)));
});
test('strict import rejects furniture far outside the house footprint',()=>{
 const raw=JSON.parse(G.fileExport(G.home({width:11,depth:7,bedrooms:2})));
 raw.project.furniture[0].x=500;
 assert.throws(()=>G.fileImport(JSON.stringify(raw),{rejectCorrections:true}),/furniture\[0\]\.x.*outside house bounds/);
 raw.project.furniture[0].x=5;
 assert.doesNotThrow(()=>G.fileImport(JSON.stringify(raw),{rejectCorrections:true}));
});
test('strict import validates y-axis against y wall bounds so tall narrow wizard plans round-trip (#130)',()=>{
 const tall=G.home({width:6,depth:20,bedrooms:2});
 assert.doesNotThrow(()=>G.fileImport(G.fileExport(tall),{rejectCorrections:true}));
 const wide=JSON.parse(G.fileExport(G.home({width:19,depth:11,bedrooms:2})));
 wide.project.furniture[0].y=20;
 assert.throws(()=>G.fileImport(JSON.stringify(wide),{rejectCorrections:true}),/furniture\[0\]\.y.*outside house bounds/);
});
test('strict import accepts legacy one-floor plans omitting floor while still rejecting multi-floor plans (#125)',()=>{
 const legacy=JSON.parse(G.fileExport(G.demo())).project;
 for(const key of ['walls','furniture','measurements'])for(const item of legacy[key])delete item.floor;
 const imported=G.fileImport(JSON.stringify(legacy),{rejectCorrections:true});
 assert.equal(imported.floorCount,1);
 assert.ok(imported.walls.every(w=>w.floor===0));
 assert.ok(imported.furniture.every(f=>f.floor===0));
 const twoFloor=JSON.parse(G.fileExport(G.house({width:10,depth:7,bedrooms:2}))).project;
 delete twoFloor.walls[0].floor;
 assert.throws(()=>G.fileImport(JSON.stringify(twoFloor),{rejectCorrections:true}),/walls\[0\]\.floor: \(missing\)/);
});
test('strict import rejects wall endpoints far outside the house footprint (#150)',()=>{
 const base=()=>JSON.parse(G.fileExport(G.home({width:9,depth:7,bedrooms:2})));
 const ay=base();ay.project.walls[0].a.y=250;
 assert.throws(()=>G.fileImport(JSON.stringify(ay),{rejectCorrections:true}),/walls\[0\]\.a\.y.*outside house bounds/);
 const bx=base();bx.project.walls[0].b.x=-30;
 assert.throws(()=>G.fileImport(JSON.stringify(bx),{rejectCorrections:true}),/walls\[0\]\.b\.x.*outside house bounds/);
 const ax=base();ax.project.walls[0].a.x=-999;
 assert.throws(()=>G.fileImport(JSON.stringify(ax),{rejectCorrections:true}),/walls\[0\]\.a\.x.*outside house bounds/);
 assert.doesNotThrow(()=>G.fileImport(JSON.stringify(base()),{rejectCorrections:true}));
 // A short wall just outside the footprint within the 5 m margin still imports.
 const near=base();near.project.walls.push({id:'extra-wall',a:{x:9,y:7},b:{x:12,y:7},height:2.7,thickness:.13,floor:0});
 assert.doesNotThrow(()=>G.fileImport(JSON.stringify(near),{rejectCorrections:true}));
});
test('strict import allows hand-drawn rooms with negative wall coordinates while rejecting out-of-plan furniture (#129)',()=>{
 const m=G.empty('Centered room');
 m.walls=[G.wall([-2,-2],[2,-2]),G.wall([2,-2],[2,2]),G.wall([2,2],[-2,2]),G.wall([-2,2],[-2,-2])];
 m.furniture=[{id:'f1',type:'custom',name:'Chair',x:-0.8,y:-0.5,w:.6,d:.6,h:.8,rotation:0,locked:false,color:'#72bca6',floor:0}];
 assert.doesNotThrow(()=>G.fileImport(G.fileExport(m),{rejectCorrections:true}));
 const demo=JSON.parse(G.fileExport(G.demo())).project;
 demo.furniture[0].x=-2;
 assert.throws(()=>G.fileImport(JSON.stringify(demo),{rejectCorrections:true}),/outside plan area/);
});
test('strict import rejects null array elements with a clean message, not a TypeError (#155)',()=>{
 for(const key of ['walls','openings','furniture','measurements']){
  const m=G.home({width:9,depth:7,bedrooms:2});m[key].push(null);
  assert.throws(()=>G.fileImport(JSON.stringify(m),{rejectCorrections:true}),e=>!/TypeError|Cannot read properties/.test(e.message)&&e.message.includes(key+'.length'),key);
  assert.doesNotThrow(()=>G.fileImport(JSON.stringify(m)),key+' legacy');
 }
});
