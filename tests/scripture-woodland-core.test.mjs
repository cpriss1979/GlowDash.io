import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const here=path.dirname(fileURLToPath(import.meta.url));
const repo=existsSync(path.join(here,'bible.js'))?here:path.dirname(here);
const source=readFileSync(path.join(repo,'bible.js'),'utf8');
const names=['Faith','Prayer','Hope','Love','Healing','Wisdom','Strength','Promises'];
const assetRoot='assets/enchanted-forest/scripture/';
class Node {
 constructor(tag,text,cls){this.tagName=tag;this.textContent=text??'';this.className=cls??'';this.children=[];this.style={};this.attributes={}}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
 setAttribute(k,v){this.attributes[k]=v}
}
const walk=(node)=>[node,...node.children.flatMap(walk)];
function fixture(){
 const root=new Node('div'),saved={study:{'John 3:16':{text:'Original note'},'Psalm 23':{color:'Green'}},topicsViewed:[],favorites:[]};
 let events=[],saves=0;
 const context={root,el:(...args)=>new Node(...args),button:(text,onclick,cls='secondary')=>Object.assign(new Node('button',text,cls),{onclick}),model:()=>saved,saveBible:()=>saves++,progress:()=>({days:5,read:new Set(['0:1','0:2'])}),chapters:Array(1189),topics:Object.fromEntries(names.map(n=>[n,[]])),navigate:t=>events.push(t),openPassage:r=>events.push(r),openNote:r=>events.push(r),journey:()=>events.push('Plan'),daily:node=>node.append(new Node('span','Daily verse')),result:'',query:'',topic:''};
 const snippet=source.slice(source.indexOf(' function sanctuary(root){'),source.indexOf(' function openNote(ref){'));
 vm.runInNewContext(snippet+'\nsanctuary(root);',context);
 return {root,saved,events,get saves(){return saves}};
}
test('woodland landing renders fourteen independent local artwork files without modifying saved records',()=>{
 const f=fixture(),nodes=walk(f.root),images=nodes.filter(n=>n.tagName==='img');
 assert.equal(images.length,14); assert.ok(images.every(n=>n.alt===''&&n.src.startsWith('./'+assetRoot)&&existsSync(path.join(repo,n.src))));
 assert.equal(new Set(images.map(n=>n.src)).size,14);
 assert.equal(f.saved.study['John 3:16'].text,'Original note');assert.equal(f.saves,0);assert.deepEqual(f.saved.topicsViewed,[]);
 assert.equal(nodes.find(n=>n.tagName==='progress').value,2);
});
test('each topic, search, favorites, notebook and reading plan still uses original destinations',()=>{
 const f=fixture(),nodes=walk(f.root),buttons=nodes.filter(n=>n.tagName==='button');
 for(const name of names)buttons.find(b=>b.textContent===name).onclick();
 assert.deepEqual(f.saved.topicsViewed,names);assert.equal(f.saves,8);assert.ok(f.events.every(e=>e==='Topics'));
 buttons.find(b=>b.ariaLabel==='Manage favorites').onclick();
 buttons.find(b=>b.ariaLabel==='My Reading Journey').onclick();
 buttons.find(b=>b.textContent.includes('Open notebook')).onclick();
 buttons.find(b=>b.textContent.includes('Original note')).onclick();
 const form=nodes.find(n=>n.tagName==='form'),input=nodes.find(n=>n.tagName==='input');input.value='John 3:16';form.onsubmit({preventDefault(){}});
 assert.deepEqual(f.events.slice(-5),['Favorites','Plan','Notes','John 3:16','John 3:16']);
 assert.equal(f.saved.study['John 3:16'].text,'Original note');
});
