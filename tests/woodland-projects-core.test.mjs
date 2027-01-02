import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../master-redesign.js",import.meta.url),"utf8");
const implementation=source.slice(source.indexOf("  const projectViews ="),source.indexOf("  function notes(root"));
class E{
 constructor(tag,text,cls){this.tag=tag;this.textContent=text||"";this.className=cls||"";this.children=[];this.attrs={};this.value="";this.classList={add:(...names)=>this.className+=" "+names.join(" ")}}
 append(...items){this.children.push(...items)} replaceChildren(...items){this.children=items}
 get lastElementChild(){return this.children.at(-1)}
 setAttribute(k,v){this.attrs[k]=v} add(item){this.append(item)} focus(){}
 querySelector(q){return all(this,e=>q.startsWith(".")?e.className?.split(" ").includes(q.slice(1)):q==='[aria-pressed="true"]'?e.attrs?.["aria-pressed"]==="true":false)[0]||null}
}
const all=(el,p)=>[...(p(el)?[el]:[]),...(el.children||[]).flatMap(x=>all(x,p))];
const cls=(root,c)=>all(root,e=>e.className?.split(" ").includes(c));
const text=(root,t)=>all(root,e=>e.textContent===t)[0];
function setup(projects=[]){
 let uuid=0,pending,saved,confirmDelete=true;
 const root=new E("main");
 const env={state:{projects,notes:[{id:"untouched"}]},query:"",node:(...a)=>new E(...a),id:()=>String(++uuid),now:()=>"2027-01-02",dateText:x=>x,titleOf:x=>x.title||x.name||"Untitled",
  data:k=>env.state[k],isArchived:x=>Boolean(x.archived||x.noteArchived),isPinned:x=>Boolean(x.pinned),
  matched:x=>(x.title||x.name||"").toLowerCase().includes(env.query.toLowerCase()),
  button:(t,fn,primary)=>Object.assign(new E("button",t,primary?"primary":"secondary"),{onclick:fn}),
  line:(...children)=>{const r=new E("div","","mr-line");r.append(...children);return r},
  search:(placeholder,draw)=>Object.assign(new E("input"),{oninput:v=>{env.query=v;draw()}}),
  Option:class{constructor(label,value){this.textContent=label;this.value=value;this.children=[]}},
  editForm:(title,defs,submit)=>{pending={title,defs,submit}},
  change:(label,fn)=>{fn();saved=JSON.stringify(env.state);render()},
  menu:actions=>{const e=new E("details","","mr-menu");actions.forEach(([t,fn])=>e.append(env.button(t,fn)));return e},
  genericActions:(list,x,edit)=>env.menu([["Edit",edit],["Archive",()=>env.change("Archive",()=>{x.archived=!x.archived})]]),
  compact:(x,detail,actions)=>{const r=new E("article","","mr-row");r.append(new E("div",x.title,"mr-copy"),actions);return r},
  archive:(list,row)=>{let e=new E("details","Archived","mr-disclosure");e.append(...list.filter(env.isArchived).map(row));return e},
  confirm:()=>confirmDelete,
 };
 vm.createContext(env);vm.runInContext(implementation+"\nthis.renderProjects=projects;",env);
 function render(){root.replaceChildren();env.renderProjects(root)}
 const submit=values=>{const p=pending;pending=null;p.submit(Object.assign(Object.fromEntries(p.defs.map(d=>[d[0],d[3]??""])),values))};
 render();return{root,env,render,submit,pending:()=>pending,saved:()=>saved,deny:()=>confirmDelete=false};
}
test("Projects empty layout has no injected projects and contains separate artwork",()=>{
 const t=setup();assert.equal(t.env.state.projects.length,0);
 assert.ok(text(t.root,"No projects yet"));assert.ok(text(t.root,"Your project details will appear here."));
 for(const img of all(t.root,e=>e.tag==="img"))assert.ok(fs.existsSync(new URL("../"+img.src,import.meta.url)));
});
test("Projects selection, filters, original fields, steps, archive, and serialized state",()=>{
 const t=setup([{id:"legacy",title:"Existing",category:"Work",status:"In progress",progress:45,notes:"Keep notes",customField:"Keep me"}]);
 assert.equal(cls(t.root,"wp-project-row").length,1);
 assert.equal(text(t.root,"45%").textContent,"45%");
 cls(t.root,"wp-add-step")[0].onclick();t.submit({title:"First"});
 cls(t.root,"wp-add-step")[0].onclick();t.submit({title:"Second"});
 let check=all(t.root,e=>e.tag==="input"&&e.type==="checkbox")[0];check.checked=true;check.onchange();
 assert.equal(t.env.state.projects[0].progress,45);assert.ok(text(t.root,"50%"));assert.ok(text(t.root,"Keep notes"));
 const stepMenu=cls(t.root,"wp-step")[0].children[1];
 text(stepMenu,"Edit").onclick();t.submit({title:"Edited step"});assert.ok(text(t.root,"Edited step"));
 t.deny();text(cls(t.root,"wp-step")[0].children[1],"Delete").onclick();assert.equal(t.env.state.projects[0].woodlandSteps.length,2);
 const category=all(t.root,e=>e.attrs?.["aria-label"]==="Category")[0];category.value="Church";category.onchange();
 assert.ok(text(t.root,"No matching projects"));
 text(t.root,"+ Add project").onclick();assert.equal(t.pending().defs.find(d=>d[0]==="category")[3],"Church");
 t.submit({title:"New project",status:"Planning",progress:10});assert.equal(t.env.state.projects.length,2);
 assert.ok(text(t.root,"New project"));
 text(cls(t.root,"wp-detail-heading")[0],"Archive").onclick();
 assert.equal(t.env.state.projects.filter(x=>x.archived).length,1);
 const snapshot=JSON.parse(t.saved());assert.equal(snapshot.projects[0].customField,"Keep me");assert.equal(snapshot.projects[0].notes,"Keep notes");assert.deepEqual(snapshot.notes,[{id:"untouched"}]);
 t.env.state=snapshot;t.render();assert.ok(text(t.root,"Existing"));assert.equal(cls(t.root,"wp-step").length,2);
});
