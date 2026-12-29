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

const {style,styles,ink}=context.window.GlowHome.layoutGeometry;
test('per-shortcut styles are independent, preserve unrelated records, and ignore unknown routes',()=>{
  const input={Calendar:{shape:'circle',background:'custom',color:'#FFAACD',opacity:65,border:'dashed',borderColor:'#112233',borderWidth:3},Finances:{shape:'image'},Unknown:{shape:'rectangle'}};
  const original=plain(input),result=plain(styles(input));
  assert.deepEqual(result.Calendar,{shape:'circle',background:'custom',color:'#ffaacd',opacity:65,border:'dashed',borderColor:'#112233',borderWidth:3});
  assert.equal(result.Finances.shape,'image');
  assert.equal(result.Finances.background,'transparent');
  assert.equal(result.Finances.border,'none');
  assert.equal(result.Unknown,undefined);
  assert.deepEqual(input,original);
  assert.equal(style(undefined).shape,'rounded');
  assert.equal(style(undefined).background,'theme');
});
test('circle geometry keeps equal dimensions without imposing a grid or changing other shortcuts',()=>{
  const saved={Calendar:{x:31,y:67,w:260,h:150,cw:800,z:3},Finances:{x:345,y:29,w:234,h:122,cw:800,z:4}};
  const result=plain(resolve(['Calendar','Finances'],saved,800,'Standard',{Calendar:{shape:'circle'},Finances:{shape:'rectangle'}}));
  assert.equal(result.Calendar.x,31);assert.equal(result.Calendar.y,67);
  assert.equal(result.Calendar.w,150);assert.equal(result.Calendar.h,150);
  assert.deepEqual(result.Finances,saved.Finances);
  const compact=plain(bounds(saved.Calendar,90,'circle'));
  assert.equal(compact.w,90);assert.equal(compact.h,90);assert.equal(compact.x,0);
});
test('style normalization rejects invalid CSS values and bounds opacity and borders',()=>{
  const s=style({shape:'unknown',background:'url(x)',color:'red; background:url(x)',opacity:-17,border:'arbitrary',borderColor:'#f00',borderWidth:99});
  assert.equal(s.shape,'rounded');assert.equal(s.background,'theme');assert.equal(s.color,'#e9def7');
  assert.equal(s.opacity,0);assert.equal(s.border,'theme');assert.equal(s.borderColor,'#b89ad9');assert.equal(s.borderWidth,8);
  assert.equal(ink(style({background:'custom',color:'#eeeeee'})).ink,'#171225');
  assert.equal(ink(style({background:'custom',color:'#121212'})).ink,'#ffffff');
  assert.equal(ink(style({background:'transparent'})).ink,'#ffffff');
});
