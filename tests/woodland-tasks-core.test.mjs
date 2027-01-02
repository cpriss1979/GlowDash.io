import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../bre-planner.js',import.meta.url),'utf8');
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.className='';this.value='';this.classList={add:(...names)=>{this.className+=' '+names.join(' ')}}}
 append(...children){this.children.push(...children)}
 prepend(...children){this.children.unshift(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(key,value){this.attributes[key]=value}
 add(child){this.append(child)}
 focus(){}
}
const all=(el,pred)=>[...(pred(el)?[el]:[]),...el.children.flatMap(child=>all(child,pred))];
const byClass=(el,name)=>all(el,e=>e.className.split(' ').includes(name));
function setup(){
 const content=new Element('main');let saved,edit,allowDelete=true,id=0;
 const context={document:{createElement:tag=>new Element(tag)},window:{},content,state:{priorities:[],projects:[{id:'unchanged'}]},page:'Daily priorities',fieldsFor(){},kind:{},render(){},setInterval(){},addEventListener(){},crypto:{randomUUID:()=>String(++id)},localDate:()=> '2027-01-02',save(){saved=JSON.stringify(context.state)},editEntry(...args){edit=args},Option:class{constructor(text,value){this.text=text;this.value=value;this.children=[];this.className=''}},confirm:()=>allowDelete};
 vm.runInNewContext(source,context);
 const panel=key=>byClass(content,'bre-quadrant').find(e=>e.dataset.quadrant===key);
 const form=key=>byClass(panel(key),'bre-quadrant-add')[0];
 const add=(key,value)=>{const f=form(key);f.children[0].value=value;f.onsubmit({preventDefault(){}})};
 return {content,context,panel,form,add,saved:()=>saved,edited:()=>edit,setDelete:v=>allowDelete=v};
}
test('Tasks starts empty with approved artwork and all original quadrant labels',()=>{
 const t=setup();
 assert.equal(byClass(t.content,'bre-task').length,0);
 assert.deepEqual(byClass(t.content,'bre-axis-top').map(e=>e.textContent),['Urgent','Not urgent']);
 assert.deepEqual(byClass(t.content,'bre-axis-side').map(e=>e.textContent),['Important','Not important']);
 for(const key of ['do','schedule','delegate','delete']){
  const imgs=all(t.panel(key),e=>e.tagName==='img');
  assert.equal(imgs.length,2);
  for(const [i,img] of imgs.entries()){
   assert.equal(img.src,'assets/enchanted-forest/tasks/'+key+(i?'-corner':'')+'.png');
   assert.equal(img.alt,'');assert.equal(img.draggable,false);
   const bytes=fs.readFileSync(new URL('../'+img.src,import.meta.url));
   assert.equal(bytes[25],6); // RGBA PNG
  }
 }
});
test('Existing handlers add, edit, move, complete, reopen, delete, preserve drafts and serialized records',()=>{
 const t=setup();
 for(const key of ['do','schedule','delegate','delete'])t.add(key,key);
 t.add('do','   ');assert.equal(t.context.state.priorities.length,4);
 t.form('delete').children[0].value='unfinished draft';
 byClass(t.panel('do'),'bre-task-title')[0].onclick();assert.deepEqual(t.edited(),['priorities','1']);
 let move=all(t.panel('do'),e=>e.tagName==='select')[0];move.value='schedule';move.onchange();
 assert.equal(byClass(t.panel('schedule'),'bre-task').length,2);
 assert.equal(t.form('delete').children[0].value,'unfinished draft');
 let check=byClass(t.panel('schedule'),'bre-task')[0].children[0];check.checked=true;check.onchange();
 assert.equal(byClass(t.panel('schedule'),'bre-task').length,1);
 const toggle=all(byClass(t.content,'bre-board-heading')[0],e=>e.tagName==='input')[0];toggle.checked=true;toggle.onchange();
 assert.equal(byClass(t.panel('schedule'),'bre-task').length,2);
 check=byClass(t.panel('schedule'),'bre-task')[0].children[0];check.checked=false;check.onchange();
 assert.equal(t.context.state.priorities[0].done,false);
 let del=byClass(t.panel('schedule'),'pl-actions')[0].children[1];t.setDelete(false);del.onclick();assert.equal(t.context.state.priorities.length,4);
 t.setDelete(true);del.onclick();assert.equal(t.context.state.priorities.length,3);
 assert.deepEqual(JSON.parse(t.saved()).projects,[{id:'unchanged'}]);
 t.context.state=JSON.parse(t.saved());t.context.render();
 assert.equal(byClass(t.content,'bre-task').length,3);
});
