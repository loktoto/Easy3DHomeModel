const test=require('node:test'),assert=require('node:assert/strict'),G=require('../core.js');
test('strict import reports four supplied corrections; legacy sanitizer unchanged',()=>{
 const m=G.demo();m.furniture[0].w=-5;m.furniture[0].type='unknown';m.walls[0].a.x='42';m.floorCount=99;
 const raw=JSON.stringify(m);assert.throws(()=>G.fileImport(raw,{rejectCorrections:true}),e=>['furniture[0].w','furniture[0].type','walls[0].a.x','floorCount'].every(s=>e.message.includes(s)));
 assert.equal(G.fileImport(raw).furniture[0].w,.1);
});
test('strict import accepts valid generated plans and missing legacy defaults',()=>{
 for(const m of [G.empty(),G.demo(),G.home({width:10,depth:8,bedrooms:3}),G.house({width:10,depth:8,bedrooms:3,floors:2})])assert.deepEqual(G.fileImport(G.fileExport(m),{rejectCorrections:true}),G.sanitize(m));
 const m=G.empty();delete m.floorHeight;assert.equal(G.fileImport(JSON.stringify(m),{rejectCorrections:true}).floorHeight,3);
});
