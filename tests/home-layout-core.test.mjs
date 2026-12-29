import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context={window:{},addEventListener(){}};
vm.runInNewContext(fs.readFileSync(new URL('../home-redesign.js',import.meta.url),'utf8'),context);
const {bounds,resolve}=context.window.GlowHome.layoutGeometry;
const plain=x=>JSON.parse(JSON.stringify(x));
const routes=context.window.GlowHome.sections.map(s=>s[0]);
test('all Home shortcuts have non-overlapping default geometry at desktop and compact widths',()=>{
  for(const width of [1100,340,144,90]){
    const result=plain(resolve(routes,{},width));
    assert.equal(Object.keys(result).length,23);
    const items=Object.values(result);
    for(const a of items){
      assert.ok(a.x>=0&&a.x+a.w<=width&&a.y>=0);
      for(const b of items)if(a!==b)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    }
  }
});
test('saved positions, dimensions and layering survive rendering; hidden records remain untouched',()=>{
  const saved={Calendar:{x:37,y:51,w:244,h:165,cw:800,z:5},Finances:{x:310,y:25,w:200,h:120,cw:800,z:2}};
  const before=plain(saved);
  const result=plain(resolve(['Calendar','Quick notes'],saved,800));
  assert.deepEqual(result.Calendar,saved.Calendar);
  assert.equal(result.Finances,undefined);
  assert.ok(result['Quick notes']);
  assert.deepEqual(saved,before);
  assert.deepEqual(plain(resolve([],saved,800)),{});
});
test('responsive projection and malformed geometry stay bounded without rewriting records',()=>{
  const saved={x:600,y:500,w:300,h:145,cw:1000,z:7};
  const small=plain(bounds(saved,320));
  assert.ok(small.x>=0&&small.x+small.w<=320);
  assert.equal(small.h,145);assert.equal(small.z,7);
  assert.deepEqual(plain(bounds(saved,1000)),saved);
  const invalid=plain(bounds({x:Infinity,y:-90,w:-1,h:NaN,z:-4},320));
  assert.ok(invalid.x>=0&&invalid.x+invalid.w<=320&&invalid.y>=0&&invalid.h>=104&&invalid.z>=1);
});
