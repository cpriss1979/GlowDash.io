import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context={window:{},document:{querySelector(){return null;}}};
vm.runInNewContext(fs.readFileSync(new URL('../fairy-navigation.js',import.meta.url),'utf8'),context);
const {categories,destinations,routesFor}=context.window.BookNavigation;
const plain=x=>JSON.parse(JSON.stringify(x));

test('seven categories contain every existing group exactly once',()=>{
  assert.deepEqual(plain(categories.map(c=>c.label)),['Sanctuary','Planning','Finances','Scripture','Personal','Focus & Unwind','My Glow']);
  const mapped=categories.flatMap(c=>c.groups);
  assert.equal(mapped.length,destinations.length);
  assert.deepEqual([...mapped].sort(),[...destinations.map(d=>d[0])].sort());
});
test('every existing page route remains reachable through the seven categories',()=>{
  const existing=destinations.flatMap(g=>g.slice(1));
  const routes=categories.flatMap(routesFor);
  assert.deepEqual([...routes].sort(),[...existing].sort());
  for(const required of ['Overview','Calendar','Finances','Bible','Daily priorities','Projects','Journal','Blog','Brain Dump','Habit Tracker','Chores','Recipes','Shopping List','Meal Planner','Wish List','Gift Planner','Exercise','Bookmarks','Badges','Focus timer','Time for You','Games','Packing Checklist','Collections','Sharing','Quick notes'])assert.ok(routes.includes(required),required);
});
test('only installed, approved book artwork is referenced',()=>{
  for(const category of categories){
    if(category.cover)assert.ok(fs.existsSync(new URL('../assets/enchanted-forest/'+category.cover,import.meta.url)),category.cover);
  }
  assert.ok(fs.existsSync(new URL('../assets/enchanted-forest/book-stack.webp',import.meta.url)));
});

test('all page links render together, activate exact routes, and dismiss the popup',()=>{
  // Exercise the actual handlers with an isolated DOM-shaped fixture.
  class Element {
    constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.style={setProperty(){}};this.textContent='';this.isOpen=false;this.classList={add(){}};}
    append(...nodes){this.children.push(...nodes)}
    replaceChildren(...nodes){this.children=nodes}
    setAttribute(key,value){this.attrs[key]=value}
    matches(selector){return selector===':popover-open'&&this.isOpen}
    showPopover(){this.isOpen=true}
    hidePopover(){this.isOpen=false}
    contains(target){return target===this||this.children.some(child=>child.contains(target))}
    getBoundingClientRect(){return {left:4,top:600,width:120,height:80}}
    querySelector(){return null}
  }
  const visited=[],actions=[];
  context.document.createElement=tag=>new Element(tag);
  const events={};context.document.addEventListener=(name,fn)=>{events[name]=fn;};
  context.document.getElementById=()=>({scrollTop:0});
  Object.assign(context,{page:'Overview',go:route=>visited.push(route),innerWidth:1440,innerHeight:900,requestAnimationFrame:()=>{},DashboardThemes:{open:()=>actions.push('Themes')},DashboardMobileUI:{openSettings:()=>actions.push('Settings')}});
  Object.assign(context.window,{addEventListener(){},removeEventListener(){},scrollTo(){}});
  const {nav,menu}=context.window.BookNavigation.createNavigation();
  const trigger=nav.children[0];
  const open=()=>trigger.onclick({preventDefault(){},stopPropagation(){}});
  const descendants=node=>[node,...node.children.flatMap(descendants)];
  const named=name=>descendants(menu).find(el=>el.tagName==='button'&&el.textContent===name);
  const rows=()=>descendants(menu).filter(el=>el.className==='woodland-book-row');
  open();assert.equal(rows().length,7);assert.equal(trigger.attrs['aria-expanded'],'true');
  const routes=categories.flatMap(routesFor);
  assert.deepEqual(descendants(menu).filter(el=>el.dataset.route).map(el=>el.dataset.route).sort(),[...routes].sort());
  open(); // toggle closed before exercising every destination independently
  for(const route of routes){
    open();
    descendants(menu).find(el=>el.dataset.route===route).onclick();
    assert.equal(visited.at(-1),route);
    assert.equal(menu.hidden,true);assert.equal(trigger.attrs['aria-expanded'],'false');
  }
  assert.deepEqual(visited,[...routes]);
  open();named('Themes').onclick();assert.deepEqual(actions,['Themes']);
  open();named('Settings').onclick();assert.deepEqual(actions,['Themes','Settings']);
  open();named('×').onclick();assert.equal(menu.hidden,true);
  open();events.click({target:new Element('div')});assert.equal(menu.hidden,true);
  open();events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(menu.hidden,true);
  open();open();assert.equal(menu.hidden,true);
});
