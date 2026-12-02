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
