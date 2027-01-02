/* Master redesign: uses the existing per-login dashboard state and save pipeline. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)];
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const button = (text, fn, primary = false) => {
    const b = node("button", text, primary ? "primary" : "secondary");
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const line = (...children) => {
    const d = node("div", undefined, "mr-line");
    d.append(...children.filter(Boolean));
    return d;
  };
  const id = () => crypto.randomUUID(),
    now = () => new Date().toISOString(),
    day = () => localDate(new Date());
  const data = (k) => (state[k] ??= []),
    planning = () =>
      (state.dashboardPlanning ??= {
        recipes: [],
        meals: {},
        trips: [],
        mealItems: {},
        mealCalories: {},
      });
  const titleOf = (x) => x.title || x.name || "Untitled",
    dateText = (d) =>
      d
        ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString()
        : "",
    preview = (t) => String(t || "").slice(0, 130);
  let query = "",
    view = "",
    opened = null,
    week = 0,
    selectedCollection = null,
    selectedTrip = null,
    lastPage = "",
    lastOwner = null;
  const aliases = {
    "Grocery List": "Shopping List",
    "Focus & Unwind": "Focus timer",
    "Little Joys": "Time for You",
    Notes: "Quick notes",
    Tasks: "Daily priorities",
    "Packing Checklists": "Packing Checklist",
    Scripture: "Bible",
    "My Glow": "Blog",
  };
  const names = {
    Blog: "My Glow",
    Finances: "Finance",
    Overview: "Home",
    "Quick notes": "Notes",
    "Daily priorities": "Tasks",
    "Shopping List": "Grocery List",
    "Time for You": "Little Joys",
    "Packing Checklist": "Packing Checklists",
  };
  const undoByOwner = new WeakMap();
  function comparable(value) {
    const copy =
      typeof value === "string" ? JSON.parse(value) : structuredClone(value);
    delete copy.redesignFolds;
    return JSON.stringify(copy);
  }
  function change(label, fn) {
    const owner = state,
      before = JSON.stringify(owner);
    try {
      fn();
      save();
      undoByOwner.set(owner, { label, before, after: JSON.stringify(owner) });
      render();
    } catch (err) {
      Object.keys(owner).forEach((k) => delete owner[k]);
      Object.assign(owner, JSON.parse(before));
      alert(err.message);
    }
  }
  function undo() {
    const entry = undoByOwner.get(state);
    if (!entry) return;
    if (comparable(state) !== comparable(entry.after)) {
      alert(
        "A later change was saved. Use the record’s edit controls to correct it.",
      );
      return;
    }
    const folds = state.redesignFolds;
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, JSON.parse(entry.before));
    if (folds) state.redesignFolds = folds;
    undoByOwner.delete(state);
    save();
    render();
  }
  function removeItem(list, x, label = "item") {
    if (confirm("Delete this " + label + "?"))
      change("Delete " + label, () => list.splice(list.indexOf(x), 1));
  }
  function menu(actions, label = "Options") {
    const d = node("details", undefined, "mr-menu");
    const s = node("summary", "⋯");
    s.setAttribute("aria-label", label);
    d.append(s);
    const box = node("div", undefined, "mr-menu-items");
    actions.forEach(([text, fn]) =>
      box.append(
        button(text, () => {
          d.open = false;
          fn();
        }),
      ),
    );
    d.append(box);
    return d;
  }
  function disclosure(label, key, children = [], open = false) {
    const d = node("details", undefined, "mr-disclosure");
    d.dataset.mrFold = key;
    d.open = state.redesignFolds?.[key] ?? open;
    d.append(node("summary", label), ...children);
    d.addEventListener("toggle", () => {
      if (d.isConnected && !(query && ["Projects","Quick notes"].includes(page))) {
        (state.redesignFolds ??= {})[key] = d.open;
        save();
      }
    });
    return d;
  }
  function panel(title, desc, action) {
    const p = node("section", undefined, "card mr-panel");
    const head = line(node("h2", title), action);
    head.classList.add("mr-heading");
    p.append(head);
    if (desc) p.append(node("p", desc, "mr-description"));
    return p;
  }
  function empty(text = "Nothing here yet.") {
    return node("p", text, "mr-empty");
  }
  function search(placeholder, refresh) {
    const q = node("input");
    q.type = "search";
    q.placeholder = placeholder;
    q.setAttribute("aria-label", placeholder);
    q.value = query;
    q.oninput = () => {
      query = q.value;
      refresh();
    };
    return q;
  }
  function tabs(options, chosen, fn) {
    const nav = node("div", undefined, "mr-segment");
    nav.setAttribute("role", "group");
    options.forEach((value) => {
      const [k, label] = Array.isArray(value) ? value : [value, value];
      const b = button(label, () => fn(k));
      b.setAttribute("aria-pressed", String(chosen === k));
      nav.append(b);
    });
    return nav;
  }
  function field(label, type, value, options) {
    const l = node("label", label),
      i = node(
        type === "textarea"
          ? "textarea"
          : type === "select"
            ? "select"
            : "input",
      );
    if (type === "select") {
      for (const opt of options || []) {
        const [v, t] = Array.isArray(opt) ? opt : [opt, opt];
        i.add(new Option(t, v));
      }
    } else if (type !== "textarea") i.type = type;
    i.value = value ?? "";
    if (type === "checkbox") i.checked = Boolean(value);
    l.append(i);
    return [l, i];
  }
  function editForm(title, defs, submit, saveLabel = "Save") {
    const owner = state,
      d = node("dialog", undefined, "mr-dialog"),
      f = node("form"),
      fields = {},
      grid = node("div", undefined, "mr-fields");
    d.setAttribute("aria-label", title);
    for (const [
      key,
      label,
      type = "text",
      value = "",
      opts,
      required = false,
    ] of defs) {
      const [l, i] = field(label, type, value, opts);
      i.name = key;
      i.required = required;
      if (type === "textarea") {
        i.rows = 5;
        l.classList.add("mr-wide");
      }
      if (type === "number") {
        i.step = "any";
      }
      fields[key] = i;
      grid.append(l);
    }
    const status = node("p", "", "mr-error");
    status.setAttribute("role", "alert");
    const saveButton = node("button", saveLabel, "primary");
    saveButton.type = "submit";
    f.append(
      grid,
      status,
      line(
        button("Cancel", () => d.close()),
        saveButton,
      ),
    );
    f.onsubmit = (ev) => {
      ev.preventDefault();
      if (owner !== state) {
        status.textContent =
          "Your signed-in dashboard changed. Reopen this form.";
        return;
      }
      const values = Object.fromEntries(
        Object.entries(fields).map(([k, i]) => [
          k,
          i.type === "checkbox"
            ? i.checked
            : i.type === "number"
              ? i.value === ""
                ? ""
                : Number(i.value)
              : i.value.trim(),
        ]),
      );
      try {
        submit(values);
        d.close();
      } catch (e) {
        status.textContent = e.message;
      }
    };
    d.append(node("h2", title), f);
    d.addEventListener("close", () => d.remove(), { once: true });
    document.body.append(d);
    d.showModal();
    return { dialog: d, fields, form: f };
  }
  function editRecord(list, x, title, defs, normalize = (v) => v) {
    return editForm(title, defs, (v) =>
      change(title, () => {
        const values = normalize(v);
        if (x) Object.assign(x, values, { updatedAt: now() });
        else list.push({ id: id(), ...values, createdAt: now() });
      }),
    );
  }
  function isArchived(x) {
    return Boolean(x.archived || x.noteArchived);
  }
  function isPinned(x) {
    return Boolean(x.pinned || x.notePinned);
  }
  function genericActions(list, x, edit, extra = []) {
    return menu(
      [
        ["Open", () => readRecord(x)],
        ["Edit", edit],
        ...extra,
        [
          isPinned(x) ? "Unpin" : "Pin",
          () =>
            change("Pin", () => {
              x.pinned = !isPinned(x);
              if (list === state.notes) x.notePinned = x.pinned;
            }),
        ],
        [
          isArchived(x) ? "Restore" : "Archive",
          () =>
            change("Archive", () => {
              x.archived = !isArchived(x);
              if (list === state.notes) x.noteArchived = x.archived;
            }),
        ],
        ["Delete", () => removeItem(list, x)],
      ],
      titleOf(x) + " options",
    );
  }
  function readRecord(x) {
    const d = node("dialog", undefined, "mr-dialog");
    d.append(
      node("h2", titleOf(x)),
      node("p", x.text || x.description || x.notes || ""),
      button("Close", () => d.close()),
    );
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  }
  function compact(x, detail, actions, check) {
    const r = node("article", undefined, "mr-row");
    if (check) r.append(check);
    const copy = node("div", undefined, "mr-copy");
    copy.append(node("strong", titleOf(x)));
    if (detail) copy.append(node("small", detail));
    r.append(copy);
    if (actions) r.append(actions);
    return r;
  }
  function archive(list, renderRow, label = "Archived") {
    const rows = list.filter(isArchived);
    return disclosure(label + " · " + rows.length, "archive:" + page, [
      ...rows.map(renderRow),
    ]);
  }
  function matched(x) {
    return (titleOf(x) + " " + (x.text || x.description || x.notes || ""))
      .toLowerCase()
      .includes(query.toLowerCase());
  }
  const arranging = new WeakMap();
  function arrange(grid, key, entries) {
    grid.classList.add("mr-canvas");
    const owner = state, layouts = state.redesignLayouts?.[key] || {};
    let editing = arranging.get(owner) === key;
    grid.classList.toggle("mr-arranging", editing);
    const toggle = button("Arrange " + (key === "home" ? "Home" : "posts"), () => {
      editing = !editing; arranging.set(owner, editing ? key : null); grid.classList.toggle("mr-arranging", editing);
      toggle.textContent = editing ? "Done arranging" : "Arrange " + (key === "home" ? "Home" : "posts");
    });
    if (editing) toggle.textContent = "Done arranging";
    grid.before(toggle);
    toggle.dataset.arrangeControl = key;
    const width = Math.max(1, grid.clientWidth || 900);
    const columns = Math.max(1, Math.floor(width / 290));
    function extent() {
      grid.style.height = Math.max(260, ...entries.map(([id, el]) => parseFloat(el.style.top) + parseFloat(el.style.height) + 20)) + "px";
    }
    const occupied = [];
    [...entries].sort((a,b)=>Number(Boolean(layouts[b[0]]))-Number(Boolean(layouts[a[0]]))).forEach(([id, el], i) => {
      const saved = layouts[id] || {};
      const scale = saved.cw ? Math.min(1, width / saved.cw) : 1;
      const w = Math.min(width, (saved.w ? saved.w * scale : Math.floor(width / columns) - 14)), h = saved.h || (key === "home" ? 170 : 220);
      const x = Math.max(0, Math.min(saved.x != null ? saved.x * scale : (i % columns) * (width / columns), width - w));
      let y = saved.y ?? Math.floor(i / columns) * 234;
      while (!layouts[id] && occupied.some(r => x < r.x+r.w+12 && x+w+12 > r.x && y < r.y+r.h+12 && y+h+12 > r.y)) {
        y = Math.max(...occupied.filter(r => x < r.x+r.w+12 && x+w+12 > r.x && y < r.y+r.h+12 && y+h+12 > r.y).map(r=>r.y+r.h+14));
      }
      occupied.push({x,y,w,h});
      Object.assign(el.style, {left:x+"px", top:y+"px", width:w+"px", height:h+"px", zIndex:String(saved.z || 1)});
      const move = button("Move", () => {}), resize = button("Resize", () => {});
      move.className = "mr-move"; resize.className = "mr-resize";
      move.setAttribute("aria-label", "Move " + id); resize.setAttribute("aria-label", "Resize " + id);
      const position = button("Size & position", () => {
        editForm("Arrange " + id, [
          ["x","Left (px)","number",parseFloat(el.style.left)],
          ["y","Top (px)","number",parseFloat(el.style.top)],
          ["w","Width (px)","number",parseFloat(el.style.width)],
          ["h","Height (px)","number",parseFloat(el.style.height)],
          ["z","Layer (higher is in front)","number",Number(el.style.zIndex)||1]
        ], values => {
          if(owner !== state || !el.isConnected) return;
          if(Object.values(values).some(v=>v==="" || !Number.isFinite(v))) throw Error("Enter a number in every field.");
          const w=Math.max(Math.min(100,width),Math.min(width,values.w));
          Object.assign(el.style,{left:Math.max(0,Math.min(width-w,values.x))+"px",top:Math.max(0,values.y)+"px",width:w+"px",height:Math.max(80,values.h)+"px",zIndex:String(Math.max(1,Math.min(100,Math.round(values.z))))});
          persist();
        });
      });
      position.className="mr-position";
      el.append(move, resize, position);
      function persist() {
        if (owner !== state) return;
        change("Arrange " + key, () => {
          state.redesignLayouts ??= {}; state.redesignLayouts[key] ??= {};
          for (const [entryId, item] of entries) state.redesignLayouts[key][entryId] = {x:parseFloat(item.style.left), y:parseFloat(item.style.top), w:parseFloat(item.style.width), h:parseFloat(item.style.height),cw:width,z:Number(item.style.zIndex)||1};
        });
      }
      for (const [handle, sizing] of [[move,false],[resize,true]]) {
        handle.onclick = e => {e.preventDefault(); e.stopPropagation();};
        handle.onpointerdown = e => {
          if (!editing || e.button !== 0) return;
          e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId);
          const start = {x:e.clientX,y:e.clientY,left:parseFloat(el.style.left),top:parseFloat(el.style.top),w:parseFloat(el.style.width),h:parseFloat(el.style.height)};
          handle.onpointermove = ev => {
            if (owner !== state) return;
            const dx=ev.clientX-start.x, dy=ev.clientY-start.y;
            if (sizing) {el.style.width=Math.max(Math.min(100,width),Math.min(width-start.left,start.w+dx))+"px";el.style.height=Math.max(80,start.h+dy)+"px";}
            else {el.style.left=Math.max(0,Math.min(width-start.w,start.left+dx))+"px";el.style.top=Math.max(0,start.top+dy)+"px";}
            extent();
          };
          handle.onpointerup = () => {handle.onpointermove=null; handle.onpointerup=null; persist();};
          handle.onpointercancel = () => {handle.onpointermove=null; render();};
        };
        handle.onkeydown = e => {
          if (!editing || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) return;
          e.preventDefault(); e.stopPropagation();
          const dx=e.key==="ArrowLeft"?-20:e.key==="ArrowRight"?20:0, dy=e.key==="ArrowUp"?-20:e.key==="ArrowDown"?20:0;
          if(sizing){el.style.width=Math.max(Math.min(100,width),Math.min(width-parseFloat(el.style.left),parseFloat(el.style.width)+dx))+"px";el.style.height=Math.max(80,parseFloat(el.style.height)+dy)+"px";}
          else {el.style.left=Math.max(0,Math.min(width-parseFloat(el.style.width),parseFloat(el.style.left)+dx))+"px";el.style.top=Math.max(0,parseFloat(el.style.top)+dy)+"px";}
          persist();
        };
      }
    });
    extent();
  }
  function home(root) { window.GlowHome.render(root); }
  const projectViews = new WeakMap();
  function projects(root) {
    const list = data("projects"), owner = state,
      categories = ["Work","Church","Technology","Home","Personal","Learning","Uncategorized"],
      statuses = ["Planning","In progress","Paused","Complete"];
    const prefs = projectViews.get(owner) || {category:"",status:"",selected:null};
    projectViews.set(owner,prefs);
    const categoryOf=x=>categories.includes(x.category)?x.category:"Uncategorized";
    const statusOf=x=>x.status||"Planning";
    const stepsOf=x=>Array.isArray(x.woodlandSteps)?x.woodlandSteps:[];
    const manualProgress=x=>x.status==="Complete"?100:Math.max(0,Math.min(100,Number(x.progress)||0));
    const progressOf=x=>stepsOf(x).length?Math.round(100*stepsOf(x).filter(s=>s.done).length/stepsOf(x).length):manualProgress(x);
    const art=(kind,cls)=>{
      const img=node("img",undefined,cls);img.src="./assets/enchanted-forest/projects/"+kind+".webp";
      img.alt="";img.setAttribute("aria-hidden","true");img.draggable=false;return img;
    };
    function editor(x, category) {
      editForm(x?"Edit project":"Add project",[
        ["title","Name","text",x?.title||x?.name,[],true],
        ["description","Description","textarea",x?.description],
        ["category","Category","select",x?.category||category||"Uncategorized",categories],
        ["status","Status","select",x?.status||"Planning",statuses],
        ["progress","Progress","number",x?.progress||0],
        ["date","Due date","date",x?.date],
        ["notes","Notes","textarea",x?.notes],
      ],v=>change(x?"Edit project":"Add project",()=>{
        const values={...v,progress:v.status==="Complete"?100:Math.max(0,Math.min(100,v.progress))};
        if(x)Object.assign(x,values,{updatedAt:now()});
        else {
          const item={id:id(),...values,createdAt:now()};list.push(item);
          prefs.selected=item.id;
        }
        // Ensure the record just saved is visible, without changing any stored preferences.
        if(prefs.category&&prefs.category!==categoryOf(values))prefs.category="";
        if(prefs.status&&prefs.status!==statusOf(values))prefs.status="";
        if(query&&!matched(values))query="";
      }));
    }
    function stepEditor(x,step) {
      editForm(step?"Edit step":"Add step",[["title","Step","text",step?.title,[],true]],v=>{
        if(!v.title)throw Error("Enter a step.");
        change(step?"Edit step":"Add step",()=>{
          if(step)step.title=v.title;
          else (x.woodlandSteps??=[]).push({id:id(),title:v.title,done:false});
          x.updatedAt=now();
        });
      });
    }
    const p=node("section",undefined,"pl-projects woodland-projects");
    const tools=line(search("Search projects",draw));
    tools.classList.add("pl-tools","wp-tools");
    const filter=(name,values,emptyLabel,key)=>{
      const select=node("select");select.setAttribute("aria-label",name);
      select.add(new Option(emptyLabel,""));for(const value of values)select.add(new Option(value,value));
      select.value=prefs[key];select.onchange=()=>{prefs[key]=select.value;draw()};
      return select;
    };
    tools.append(filter("Category",categories,"All categories","category"),
      button("+ Add project",()=>editor(null,prefs.category),true));
    const grid=node("div",undefined,"wp-grid");
    const sidebar=node("section",undefined,"wp-paper wp-sidebar");
    const heading=line(node("h2","My projects"),filter("Status",statuses,"All statuses","status"));
    heading.classList.add("wp-list-heading");
    const rows=node("div",undefined,"wp-list");
    sidebar.append(heading,rows);
    const details=node("section",undefined,"wp-paper wp-details");
    details.setAttribute("aria-label","Project details");
    grid.append(sidebar,details);
    const other=node("div",undefined,"wp-archive");
    p.append(tools,grid,other);
    function progress(x,cls){
      const line=node("div",undefined,cls),meter=node("progress");
      meter.max=100;meter.value=progressOf(x);meter.setAttribute("aria-label",titleOf(x)+" progress");
      line.append(meter,node("span",progressOf(x)+"%"));return line;
    }
    function archiveRow(x){
      const r=compact(x,categoryOf(x)+" · "+statusOf(x)+" · "+manualProgress(x)+"%",genericActions(list,x,()=>editor(x)));
      const meter=node("progress");meter.max=100;meter.value=manualProgress(x);
      meter.setAttribute("aria-label",titleOf(x)+" progress");r.querySelector(".mr-copy").append(meter);
      return r;
    }
    function draw(){
      const active=list.filter(x=>!isArchived(x));
      const filtered=active.filter(x=>matched(x)&&(!prefs.category||categoryOf(x)===prefs.category)&&(!prefs.status||statusOf(x)===prefs.status));
      if(!filtered.some(x=>x.id===prefs.selected))prefs.selected=filtered[0]?.id??null;
      rows.replaceChildren();details.replaceChildren();
      if(!filtered.length){
        const e=node("div",undefined,"wp-empty");
        if(!active.length)e.append(art("project-journal","wp-empty-art"),node("h3","No projects yet"),node("p","Choose + Add project to get started."));
        else e.append(node("h3","No matching projects"),node("p","Try a different search or filter."));
        rows.append(e);
      } else for(const x of filtered){
        const b=button("",()=>{prefs.selected=x.id;draw();rows.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true})});b.className="wp-project-row";
        b.setAttribute("aria-pressed",String(x.id===prefs.selected));
        const copy=node("div",undefined,"wp-row-copy");
        copy.append(node("strong",titleOf(x)),node("span",categoryOf(x),"wp-category"),progress(x,"wp-row-progress"));
        if(isPinned(x))copy.append(node("small","Pinned"));
        b.append(art("project-journal","wp-row-art"),copy);rows.append(b);
      }
      const x=filtered.find(x=>x.id===prefs.selected);
      details.append(node("span",undefined,"wp-ribbon"));
      const inner=node("div",undefined,"wp-detail-scroll");
      if(!x){
        const e=node("div",undefined,"wp-empty wp-detail-empty");
        e.append(node("span",undefined,"wp-flourish"),node("p","Your project details will appear here."));inner.append(e);
      }else{
        const header=line(node("h2",titleOf(x)),genericActions(list,x,()=>editor(x)));header.classList.add("wp-detail-heading");
        const steps=stepsOf(x),done=steps.filter(s=>s.done).length;
        const summary=line(node("p",steps.length?done+" of "+steps.length+" steps complete":statusOf(x)+" · "+manualProgress(x)+"% complete"));
        summary.classList.add("wp-progress-summary");
        inner.append(header,summary,progress(x,"wp-detail-progress"));
        const metadata=node("p",[categoryOf(x),statusOf(x),x.date?"Due "+dateText(x.date):"",steps.length?"Manual progress: "+manualProgress(x)+"%":""].filter(Boolean).join(" · "),"wp-meta");
        inner.append(metadata);
        if(x.description)inner.append(node("p",x.description,"wp-description"));
        inner.append(node("span",undefined,"wp-flourish"),node("h3","Checklist"));
        const checklist=node("div",undefined,"wp-checklist");
        for(const step of steps){
          const row=node("div",undefined,"wp-step"),label=node("label"),check=node("input");
          check.type="checkbox";check.checked=Boolean(step.done);check.setAttribute("aria-label","Complete "+step.title);
          check.onchange=()=>{if(owner!==state)return;change("Update step",()=>{step.done=check.checked;x.updatedAt=now()})};
          const text=node("span",step.title);label.append(check,text);
          if(step.done)label.classList.add("wp-step-done");
          row.append(label,menu([["Edit",()=>stepEditor(x,step)],["Delete",()=>{if(confirm("Delete this step?"))change("Delete step",()=>{x.woodlandSteps=steps.filter(s=>s!==step);x.updatedAt=now()})}]],"Options for "+step.title));
          checklist.append(row);
        }
        inner.append(checklist,button("+ Add step",()=>stepEditor(x)));
        inner.lastElementChild.className="wp-add-step secondary";
        inner.append(node("span",undefined,"wp-flourish"),node("h3","Notes"));
        const notes=node("p",x.notes||"No notes yet.","wp-notes");
        inner.append(notes,button("Edit notes",()=>editor(x)));
        inner.lastElementChild.className="wp-edit-notes secondary";
      }
      details.append(inner,art("botanical-pen","wp-pen"));
    }
    draw();
    other.append(archive(list,archiveRow)); // Shared archive launcher owns this view; keep all records available.
    root.append(p);
  }
  function notes(root, brain = false) {
    const list = data("notes"),
      belongs = (x) => (x.noteSection === "brain-dump") === brain;
    const p = panel(
      brain ? "Brain Dump" : "Notes",
      brain
        ? "A place to clear your mind."
        : "Keep a thought, idea, or reminder.",
    );
    const editor = node("form", undefined, brain ? "mr-brain" : "mr-notepad"),
      title = node("input"),
      text = node("textarea"),
      status = node("p", "", "mr-save-status");
    status.setAttribute("role", "status");
    title.placeholder = "Title";
    title.setAttribute("aria-label", "Note title");
    text.placeholder = brain
      ? "Write whatever is on your mind…."
      : "Start writing…";
    text.setAttribute("aria-label", brain ? "Brain dump" : "Note");
    text.rows = 10;
    let editing = null;
    const owner = state;
    const draft = brain ? state.brainDumpDraft : null;
    text.value = draft?.text || "";
    function load(x) {
      editing = x;
      if(!brain)editor.querySelector("h3").textContent="Edit Note";
      title.value = x?.title || "";
      text.value = x?.text || "";
      text.focus();
    }
    if (!brain) {
      p.className="pl-notes";p.replaceChildren();
      editor.className="pl-editor";
      editor.append(node("h3","New Note"),node("p","Keep a thought, idea, or reminder."),title);
      PlannerGlass.decorate(editor,4,"Unpinned");
    }
    editor.append(text, status);
    if (brain) {
      text.oninput = () => {
        if (owner !== state) return;
        status.textContent = "Saving…";
        state.brainDumpDraft = {
          ...(state.brainDumpDraft || {}),
          text: text.value,
        };
        save();
        status.textContent = "Draft saved";
      };
      editor.append(
        menu([
          [
            "Clear draft",
            () => {
              if (text.value && !confirm("Clear this unsaved draft?")) return;
              text.value = "";
              delete state.brainDumpDraft;
              save();
              status.textContent = "Draft cleared";
            },
          ],
        ]),
      );
    }
    const submit = node(
      "button",
      brain ? "Save brain dump" : "Save note",
      "primary",
    );
    submit.type = "submit";
    editor.append(brain?submit:line(submit));
    editor.onsubmit = (e) => {
      e.preventDefault();
      if (owner !== state || !text.value.trim()) return;
      change(brain ? "Save brain dump" : "Save note", () => {
        const values = {
          title: brain
            ? editing?.title || text.value.trim().slice(0, 45)
            : title.value.trim() || "Untitled note",
          text: text.value,
          updatedAt: now(),
        };
        if (editing) Object.assign(editing, values);
        else
          list.push({
            id: id(),
            ...values,
            ...(brain ? { noteSection: "brain-dump" } : {}),
          });
        if (brain) delete state.brainDumpDraft;
      });
    };
    p.append(editor);
    const area = node("div");
    function draw() {
      area.replaceChildren();
      const entries = list.filter(belongs).filter(matched);
      function row(x) {
        const extra = brain
          ? [
              [
                "Convert to Note",
                () =>
                  change("Convert to Note", () =>
                    list.push({
                      ...x,
                      id: id(),
                      noteSection: undefined,
                      archived: false,
                    }),
                  ),
              ],
              [
                "Convert to Task",
                () =>
                  change("Convert to Task", () =>
                    data("priorities").push({
                      id: id(),
                      title: preview(x.text),
                      date: day(),
                      done: false,
                    }),
                  ),
              ],
            ]
          : [];
        return compact(
          x,
          preview(x.text) +
            " · " +
            dateText(x.updatedAt || x.noteUpdated || x.date) +
            (isPinned(x) ? " · Pinned" : ""),
          genericActions(list, x, () => load(x), extra),
        );
      }
      if(!brain){
        ["Pinned","Unpinned","Archived"].forEach((label,i)=>{
          const group=entries.filter(x=>(isArchived(x)?2:isPinned(x)?0:1)===i);
          const section=disclosure(label+" · "+group.length,["notes-pinned:false","notes-normal:false","notes-archive:false"][i],group.map(row));
          PlannerGlass.decorate(section.firstChild,[0,2,3][i],label);
          if(query)section.open=!!group.length;
          area.append(section);
        });
        return;
      }
      area.append(node("h3", brain ? "Saved brain dumps" : "My notes"));
      area.append(
        disclosure(
          (brain ? "Pinned brain dumps" : "Pinned notes") +
            " · " +
            entries.filter((x) => isPinned(x) && !isArchived(x)).length,
          "notes-pinned:" + brain,
          entries.filter((x) => isPinned(x) && !isArchived(x)).map(row),
        ),
      );
      const normal = entries.filter((x) => !isArchived(x) && !isPinned(x));
      const pinned = area.querySelector('[data-mr-fold="notes-pinned:' + brain + '"]');
      const normalFold = disclosure("Other notes · " + normal.length, "notes-normal:" + brain,
        normal.length ? normal.map(row) : [empty("Your saved writing will appear here.")], !pinned.open);
      if (pinned.open) normalFold.open = false;
      pinned.addEventListener("toggle", () => { if (pinned.open) normalFold.open = false; });
      normalFold.addEventListener("toggle", () => { if (normalFold.open) pinned.open = false; });
      area.append(normalFold);
      area.append(
        disclosure(
          brain ? "Archived brain dumps" : "Archived notes",
          "notes-archive:" + brain,
          entries.filter((x) => isArchived(x)).map(row),
        ),
      );
    }
    p.append(search("Search " + (brain ? "brain dumps" : "notes"), draw), area);
    draw();
    root.append(p);
  }
  // Only retain retrieval state during the current visit, never in account data.
  let thoughts;
  function brainDump(root) {
    const owner = state, list = data("notes");
    const ui = thoughts;
    const panel = node("section", undefined, "ocean-thoughts");
    const editor = node("form"), writing = node("div", undefined, "ocean-writing");
    writing.contentEditable = "plaintext-only";
    writing.setAttribute("role", "textbox");
    writing.setAttribute("aria-multiline", "true");
    writing.dataset.placeholder = "Write whatever is on your mind…";
    writing.setAttribute("aria-label", "Brain dump");
    writing.innerText = owner.brainDumpDraft?.text || "";
    const status = node("span", ui.message, "ocean-status");
    status.setAttribute("role", "status");
    ui.message = "";
    const submit = node("button", "Save");
    submit.type = "submit";
    const actions = line(submit, status);
    actions.classList.add("ocean-save");
    editor.append(writing, node("div", undefined, "ocean-divider"), actions);
    const saved = node("details", undefined, "ocean-saved");
    // Exclude this session-only disclosure from the dashboard fold preferences.
    saved.dataset.mrFold = "ocean-session";
    saved.open = ui.open;
    saved.ontoggle = () => { if (panel.isConnected) ui.open = saved.open; };
    const summary = node("summary", "Saved Thoughts");
    const find = node("input"), filter = node("select"), rows = node("div");
    find.type = "search";
    find.placeholder = "Search saved thoughts…";
    find.setAttribute("aria-label", "Search saved thoughts");
    find.value = ui.search;
    filter.setAttribute("aria-label", "Filter saved thoughts");
    for (const option of ["All", "Pinned", "Active", "Archived"]) filter.add(new Option(option, option));
    filter.value = ui.filter;
    const clear = button("Clear draft", () => {
      if (owner !== state || !confirm("Clear your unsaved draft?")) return;
      delete owner.brainDumpDraft;
      save();
      writing.replaceChildren();
      clear.hidden = true;
      status.textContent = "Draft cleared";
      writing.focus();
    });
    clear.hidden = !writing.innerText;
    const tools = line(find, filter, clear);
    tools.classList.add("ocean-tools");
    saved.append(summary, tools, rows);
    panel.append(node("h2", "A place to clear your mind."), editor, saved);
    root.append(panel);
    writing.oninput = () => {
      if (owner !== state || !panel.isConnected) return;
      clear.hidden = !writing.innerText;
      owner.brainDumpDraft = {...owner.brainDumpDraft, text: writing.innerText};
      save();
      status.textContent = "Draft saved";
    };
    editor.onsubmit = event => {
      event.preventDefault();
      if (owner !== state || !panel.isConnected) return;
      const text = writing.innerText;
      if (!text.trim()) { writing.focus(); return; }
      change("Save thought", () => {
        const draft = owner.brainDumpDraft;
        list.push({id:id(), noteSection:"brain-dump", text,
          title:draft?.title || text.trim().slice(0,45), updatedAt:now(),
          ...(draft?.color ? {noteColor:draft.color} : {})});
        delete owner.brainDumpDraft;
        ui.message = "Thought saved";
      });
    };
    function edit(x) {
      const f = editForm("Edit thought", [["text","Thought","textarea",x.text,[],true]], v => {
        if (!v.text) throw Error("Enter a thought.");
        if (!list.includes(x) || list !== state.notes) throw Error("Reopen this thought to edit it.");
        change("Edit thought", () => {
          if (x.title === x.text?.trim().slice(0,45)) x.title = v.text.slice(0,45);
          x.text = v.text;
          x.updatedAt = now();
        });
      });
      f.fields.text.focus();
    }
    function draw() {
      ui.search = find.value;
      ui.filter = filter.value;
      const q = find.value.trim().toLowerCase();
      const entries = list.filter(x => x.noteSection === "brain-dump");
      summary.textContent = "Saved Thoughts · " + entries.length;
      rows.replaceChildren();
      const date = x => x.updatedAt || x.noteUpdated || x.date || x.createdAt;
      const visible = entries.reverse().filter(x => {
        if (ui.filter === "Pinned" && !isPinned(x)) return false;
        if (ui.filter === "Active" && isArchived(x)) return false;
        if (ui.filter === "Archived" && !isArchived(x)) return false;
        return [x.title,x.text,date(x),dateText(date(x))].join(" ").toLowerCase().includes(q);
      }).sort((a,b) => Number(isPinned(b))-Number(isPinned(a)) ||
        (Date.parse(date(b)) || 0)-(Date.parse(date(a)) || 0));
      for (const x of visible) {
        const row = node("article"), copy = node("div");
        const flags = [dateText(date(x)) || "Undated", isPinned(x) && "Pinned", isArchived(x) && "Archived"];
        copy.append(node("small",flags.filter(Boolean).join(" · ")));
        if (x.title && !x.text?.trim().startsWith(x.title)) copy.append(node("strong",x.title));
        copy.append(node("p",preview(x.text) + (x.text?.length > 130 ? "…" : "")));
        row.append(copy, genericActions(list,x,()=>edit(x),[
          ["Convert to Note",()=>change("Convert to Note",()=>{
            list.push({...x,id:id(),noteSection:undefined,archived:false,noteArchived:false});
            ui.message = "Copied to Notes";
          })],
          ["Convert to Task",()=>change("Convert to Task",()=>{
            data("priorities").push({id:id(),title:preview(x.text || x.title),date:day(),done:false});
            ui.message = "Copied to Tasks";
          })],
        ]));
        rows.append(row);
      }
      if (!visible.length) rows.append(node("p", entries.length ? "No matching thoughts." : "No saved thoughts yet."));
    }
    find.oninput = filter.onchange = draw;
    draw();
    if (!ui.open || status.textContent === "Thought saved") writing.focus({preventScroll:true});
  }
  function grocery(root) {
    const list = data("shoppingList");
    const p = panel(
      "Grocery List",
      "Items to buy for the house",
      button("+ Add item", () => editor(), true),
    );
    function editor(x) {
      editRecord(
        list,
        x,
        x ? "Edit grocery item" : "Add grocery item",
        [
          ["title", "Item name", "text", x?.title, [], true],
          ["quantity", "Quantity", "number", x?.quantity || 1],
          ["store", "Store", "text", x?.store],
          ["notes", "Notes", "textarea", x?.notes],
        ],
        (v) => ({ ...v, quantity: Math.max(1, v.quantity) }),
      );
    }
    const current = view === "In My Cart" ? "In My Cart" : "To Buy";
    p.append(
      tabs(["To Buy", "In My Cart"], current, (v) => {
        view = v;
        render();
      }),
    );
    const entries = list.filter(
      (x) =>
        !x.archived &&
        Boolean(x.flagged || x.flag || x.purchased) ===
          (current === "In My Cart"),
    );
    for (const x of entries) {
      const c = node("input");
      c.type = "checkbox";
      c.checked = current === "In My Cart";
      c.setAttribute(
        "aria-label",
        (c.checked ? "Return to To Buy: " : "Move to In My Cart: ") + x.title,
      );
      c.onchange = () =>
        change("Move grocery item", () => {
          x.flagged = c.checked;
          x.flag = c.checked;
          x.purchased = c.checked;
        });
      p.append(
        compact(
          x,
          (x.quantity || 1) + " · " + (x.store || ""),
          menu([
            ["Edit", () => editor(x)],
            ["Delete", () => removeItem(list, x, "grocery item")],
          ]),
          c,
        ),
      );
    }
    if (!entries.length)
      p.append(
        empty(
          current === "To Buy"
            ? "Add the groceries you need."
            : "Checked items appear here.",
        ),
      );
    root.append(p);
  }
  function journal(root) {
    window.RoseDiary.paint(root, {node,button,line,menu,compact,change,day,id,now,preview});
  }
  function monthGrid(base, chosen, pick, extra) {
    const wrap = node("div");
    const prev = () => {
        base.setDate(1);
        base.setMonth(base.getMonth() - 1);
        pick(localDate(base));
      },
      next = () => {
        base.setDate(1);
        base.setMonth(base.getMonth() + 1);
        pick(localDate(base));
      };
    wrap.append(
      line(
        button("Previous month", prev),
        node(
          "strong",
          base.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          }),
        ),
        button("Next month", next),
      ),
    );
    const grid = node("div", undefined, "mr-month" + (extra ? " mr-month-events" : ""));
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((d) =>
      grid.append(node("small", d)),
    );
    const y = base.getFullYear(),
      m = base.getMonth();
    for (let i = 0; i < new Date(y, m, 1).getDay(); i++)
      grid.append(node("span", undefined, "mr-date-blank"));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
      const iso = localDate(new Date(y, m, d)),
        b = button(String(d), () => pick(iso));
      b.classList.add("mr-date");
      if (iso === chosen) b.classList.add("mr-selected");
      if (iso === day()) b.classList.add("mr-today");
      const x = extra?.(iso);
      if (x) b.append(typeof x === "string" ? node("span", x, "mr-dot") : x);
      grid.append(b);
    }
    while ((grid.children.length - 7) % 7) grid.append(node("span", undefined, "mr-date-blank"));
    wrap.append(grid);
    return wrap;
  }
  function calendar(root) {
    const p = node("section", undefined, "pl-calendar");
    const mode = ["Year","Month","Week","Day"].includes(view)?view:"Month";
    const date = new Date(selected+"T12:00:00"), year=date.getFullYear(), m=date.getMonth();
    const week = shift(selected,-date.getDay());
    function pick(d) {
      selected=d;
      month=new Date(d+"T12:00:00");
      render();
    }
    function move(n) {
      if(mode==="Year") pick(localDate(new Date(year+n,0,1)));
      else if(mode==="Month") pick(localDate(new Date(year,m+n,1)));
      else pick(shift(selected,n*(mode==="Week"?7:1)));
    }
    const fmt=(d,options)=>new Date(d+"T12:00:00").toLocaleDateString("en-US",options);
    const stamp=d=>fmt(d,{month:"short",day:"numeric",year:"numeric"});
    const chooser=node("label",mode==="Week"?stamp(week)+" – "+stamp(shift(week,6)):
      mode==="Year"?String(year):mode==="Month"?fmt(selected,{month:"long",year:"numeric"}):stamp(selected),"pl-date");
    const input=node("input");
    input.type=mode==="Month"?"month":mode==="Year"?"number":"date";
    input.dataset.usDatePicker="true";
    input.setAttribute("aria-label","Choose "+mode.toLowerCase());
    input.value=mode==="Year"?year:mode==="Month"?selected.slice(0,7):selected;
    if(mode==="Year"){
      chooser.textContent="";
      input.min=1000;input.max=9999;
      input.onkeydown=e=>{if(e.key==="Enter")input.blur()};
    }else input.onclick=()=>input.showPicker?.();
    input.onchange=()=>{if(input.value&&input.validity.valid)pick(input.value+(mode==="Year"?"-01-01":mode==="Month"?"-01":""))};
    chooser.append(input);
    const arrow=n=>{
      const b=button(n<0?"‹":"›",()=>move(n));
      b.setAttribute("aria-label",(n<0?"Previous ":"Next ")+mode.toLowerCase());return b;
    };
    const tools=line(tabs(["Day","Week","Month","Year"],mode,v=>{
      if(v===mode)return;
      view=v;pick(v==="Year"?day():selected);
    }),line(arrow(-1),button("Today",()=>{view="Day";pick(day())}),chooser,arrow(1)),button("+ Add event",()=>eventEditor(),true));
    tools.classList.add("pl-tools");
    p.append(tools);
    const periodTitle = mode==="Year" ? String(year) : mode==="Month" ? fmt(selected,{month:"long",year:"numeric"}) : mode==="Week" ? stamp(week)+" – "+stamp(shift(week,6)) : fmt(selected,{weekday:"long",month:"long",day:"numeric",year:"numeric"});
    p.append(node("h2",periodTitle,"pl-period-title"));
    const eventsOn=d=>data("events").filter(x=>repeatsOn(x,d)).sort((a,b)=>(a.time||"").localeCompare(b.time||""));
    const untimed=x=>x.allDay||!x.time;
    function eventButton(x){
      const b=button((untimed(x)?"":calendarTimeRange(x)+" · ")+x.title,()=>eventEditor(x));
      b.className="pl-event";b.style.setProperty("--edge",x.color||"var(--accent,#9267cf)");return b;
    }
    const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
    if(mode==="Year"||mode==="Month"){
      const mini=mode==="Year", grid=node("div",undefined,mini?"pl-year":"pl-month");
      for(let i=mini?0:m;i<=(mini?11:m);i++){
        const first=new Date(year,i,1), offset=first.getDay(), count=new Date(year,i+1,0).getDate();
        const box=mini?button("",()=>{view="Month";pick(localDate(first))}):grid;
        if(mini){
          box.append(node("strong",fmt(localDate(first),{month:"long",year:"numeric"})));
          grid.append(box);
        }
        box.style.setProperty("--weeks",6);
        days.forEach(d=>box.append(node("b",mini?d.slice(0,2):d)));
        for(let j=1-offset;j<= (mini?count:42-offset);j++){
          if(j<1||j>count){
            const filler=mini?node("span"):node("span",new Date(year,i,j).getDate(),"pl-adjacent-date");
            filler.setAttribute("aria-hidden","true");
            box.append(filler);continue
          }
          const d=localDate(new Date(year,i,j)), items=eventsOn(d);
          const cell=mini?node("span",j):button("",()=>{view="Day";pick(d)});
          if(!mini){
            cell.setAttribute("aria-label",stamp(d));
            cell.append(node("strong",j));
            for(const x of items){
              const tag=node("span",x.title,"pl-event");
              tag.style.setProperty("--edge",x.color||"var(--accent,#9267cf)");cell.append(tag);
            }
          }else if(items.length)cell.className="pl-mark";
          if(d===day())cell.setAttribute("aria-current","date");
          box.append(cell);
        }
      }
      p.append(grid);
    }else if(mode==="Week"){
      const grid=node("div",undefined,"pl-week");
      const dates=days.map((_,i)=>shift(week,i)), lists=dates.map(eventsOn);
      grid.append(node("b",""));
      dates.forEach((d,i)=>{
        const b=button(days[i]+" "+fmt(d,{month:"short",day:"numeric"}),()=>{view="Day";pick(d)});
        if(d===day())b.setAttribute("aria-current","date");grid.append(b);
      });
      for(let h=-1;h<24;h++){
        const label=node("b",h<0?"All-day":calendarClockLabel(h+":00"));
        grid.append(label);
        for(const list of lists){
          const cell=node("div");
          cell.append(...list.filter(x=>untimed(x)?h===-1:Number(x.time.split(":")[0])===h).map(eventButton));
          grid.append(cell);
        }
        if(h===8)requestAnimationFrame(()=>grid.scrollTop=label.offsetTop-grid.children[0].offsetHeight-grid.children[8].offsetHeight);
      }
      p.append(grid);
    }else{
      const list=eventsOn(selected);
      for(const [heading,allDay] of [["All-day",true],["Timed events",false]]){
        const items=list.filter(x=>!!untimed(x)===allDay);
        p.append(node("h3",heading),...(items.length?items.map(eventButton):[empty(allDay?"No all-day events.":"No timed events.")]));
      }
    }
    const surface=p.querySelector(".pl-month,.pl-week,.pl-year");
    if(surface)requestAnimationFrame(()=>{
      if(!surface.isConnected)return;
      const top=surface.getBoundingClientRect().top+window.scrollY;
      surface.style.setProperty("--space","calc(100dvh - "+(top+80)+"px)");
    });
    const schedule = disclosure(
      "All Entries",
      "calendar-entries",
      data("events").map((x) =>
        compact(
          x,
          dateText(x.date) + " · " + (x.time || "All day"),
          menu([
            ["Edit", () => eventEditor(x)],
            ["Delete", () => removeItem(data("events"), x, "event")],
          ]),
        ),
      ),
    );
    p.append(schedule);
    root.append(p);
  }
  function shift(date, n) {
    const d = new Date(date + "T12:00:00");
    d.setDate(d.getDate() + n);
    return localDate(d);
  }
  function repeatsOn(x, d) {
    if (x.archived || !x.date || d < x.date) return false;
    const end = x.endDate || x.date,
      span = Math.max(
        0,
        Math.round((Date.parse(end) - Date.parse(x.date)) / 864e5),
      ),
      offset = Math.round((Date.parse(d) - Date.parse(x.date)) / 864e5),
      repeat = x.repeat || (x.repeatYearly ? "yearly" : "once");
    if (repeat === "daily") return true;
    if (repeat === "weekly") return offset % 7 <= span;
    if (repeat === "monthly" || repeat === "yearly") {
      const current = new Date(d + "T12:00:00"),
        original = new Date(x.date + "T12:00:00");
      for (let i = 0; i < 2; i++) {
        const y = current.getFullYear() - (repeat === "yearly" ? i : 0),
          m =
            repeat === "yearly" ? original.getMonth() : current.getMonth() - i;
        const last = new Date(y, m + 1, 0).getDate(),
          start = localDate(new Date(y, m, Math.min(original.getDate(), last)));
        if (start >= x.date && d >= start && d <= shift(start, span))
          return true;
      }
      return false;
    }
    return x.date <= d && end >= d;
  }
  function eventEditor(x) {
    const f = editForm(
      x ? "Edit event" : "Add event",
      [
        ["title", "Title", "text", x?.title, [], true],
        ["date", "Date from", "date", x?.date || selected || day(), [], true],
        [
          "endDate",
          "Date to",
          "date",
          x?.endDate || x?.date || selected || day(),
          [],
          true,
        ],
        ["allDay", "All-day", "checkbox", x?.allDay ?? !x?.time],
        ["time", "Time from", "time", x?.time],
        ["endTime", "Time to", "time", x?.endTime],
        ["location", "Location", "text", x?.location],
        ["notes", "Notes", "textarea", x?.notes],
        [
          "repeat",
          "Repeat",
          "select",
          x?.repeat || (x?.repeatYearly ? "yearly" : "once"),
          [
            ["once", "Does not repeat"],
            ["daily", "Daily"],
            ["weekly", "Weekly"],
            ["monthly", "Monthly"],
            ["yearly", "Yearly"],
          ],
        ],
        ["color", "Event color", "color", x?.color || "#8874b6"],
      ],
      (v) => {
        if (v.endDate < v.date)
          throw Error("Date to must be on or after Date from.");
        if (
          !v.allDay &&
          v.date === v.endDate &&
          v.time &&
          v.endTime &&
          v.endTime < v.time
        )
          throw Error("Time to must be after Time from.");
        change("Save event", () => {
          const values = {
            ...v,
            allDay: v.allDay || !v.time,
            repeatYearly: v.repeat === "yearly",
          };
          if (values.allDay) {
            values.time = "";
            values.endTime = "";
          }
          if (x) Object.assign(x, values);
          else data("events").push({ id: id(), ...values });
        });
      },
    );
    const timed = () => {
      for (const key of ["time", "endTime"])
        f.fields[key].disabled = f.fields.allDay.checked;
    };
    f.fields.allDay.onchange = timed;
    timed();
    if (x)
      f.form.append(
        button("Delete event", () => {
          f.dialog.close();
          removeItem(data("events"), x, "event");
        }),
      );
  }
  function blog(host) {
    const root = MyGlow.paint(host, {node,button,change,editForm,id,dateText,image,
      reset:()=>{opened=null;view="";},
      read:x=>{opened=x.id;},create:mode=>editor(null,mode)});

    const list = data("blogPosts"),
      p = panel(
        "My Blog",
        "Your stories, thoughts, and discoveries.",
        button("+ New post", () => editor(), true),
      );
    function editor(x,mode) {
      const text =
        x?.blocks
          ?.filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("\n\n") ||
        x?.text ||
        "";
      const oldImage =
        x?.image || x?.blocks?.find((b) => b.type === "image")?.src || "";
      const f = editForm(
        x ? "Edit post" : "New post",
        [
          ["title", "Title", "text", x?.title, [], mode!=="image" && !(x && !x.title)],
          ["date", "Date", "date", x?.date?.slice(0, 10) || day()],
          ["article", "Article", "textarea", text, [], mode!=="image" && !(oldImage && !text)],
          [
            "image",
            "Image URL",
            "url",
            oldImage.startsWith("data:") ? "" : oldImage,
          ],
          [
            "category",
            "Category",
            "select",
            x?.category || "Personal",
            [...new Set(["Personal","Faith","Technology","Family","Other",...list.map(x=>x.category).filter(Boolean)])],
          ],
          [
            "tags",
            "Tags",
            "text",
            Array.isArray(x?.tags) ? x.tags.join(", ") : x?.tags,
          ],
          ["draft", "Save as draft", "checkbox", x?.draft ?? true],
        ],
        (v) => {
          if((mode==="both"||mode==="image")&&!v.image)throw Error("Choose an image or enter its URL.");
          if(!v.article&&!v.image&&!oldImage)throw Error("Add text or an image.");
          const blocks = structuredClone(x?.blocks || []);
          const body = blocks.filter(block=>block.type==="text");
          if (!body.length && v.article) blocks.unshift({type:"text",text:v.article});
          else if (v.article !== text.trim()) {
            // Preserve interleaved photo positions and metadata across edits.
            const parts=v.article.split(/\n\n/);
            body.forEach((block,i)=>{
              block.text=i===body.length-1?parts.slice(i).join("\n\n"):parts[i]||"";
            });
          }
          const first=blocks.find(block=>block.type==="image");
          if(first && v.image && (!x?.image || first.src===x.image))first.src=v.image;
          const updated={
            ...x,id:x?.id||id(),title:v.title,date:v.date,category:v.category,
            tags:v.tags.split(",").map(t=>t.trim()).filter(Boolean),
            draft:v.draft,image:v.image||oldImage,blocks,updatedAt:now(),
          };
          if(x?.text!==undefined)updated.text=v.article;
          const bundle=DashboardSyncBridge.snapshot();
          bundle.state.blogPosts=x?list.map(post=>post===x?updated:post):[...list,updated];
          if(JSON.stringify(updated).length>JSON.stringify(x||{}).length)DashboardSyncCore.encode(bundle);
          change(v.draft ? "Save draft" : "Publish post", () => {
            if(x)Object.assign(x,updated);
            else list.push(updated);
          });
        },
        x && !x.draft ? "Publish" : "Save draft",
      );
      const publish = button("Publish", () => {
        f.fields.draft.checked = false;
        f.form.requestSubmit();
      });
      f.form.append(publish);
      f.fields.draft.onchange = () => {
        publish.hidden=!f.fields.draft.checked;
        f.form.querySelector("[type=submit]").textContent=publish.hidden?"Publish":"Save draft";
      };
      f.fields.draft.onchange();
      f.dialog.classList.add("mg-dialog");
      const [label,upload]=field("Upload image","file");
      if(mode==="text"){
        f.fields.image.parentElement.hidden=true;
        label.hidden=true;
      }
      if(mode==="image"){
        f.fields.article.parentElement.hidden=true;
        f.fields.title.placeholder="Optional";
      }
      upload.accept="image/png,image/jpeg,image/webp";
      const preview=node("img");
      preview.alt="Post preview";
      if(oldImage){preview.src=oldImage;f.form.prepend(preview)}
      upload.onchange=async()=>{
        if(!upload.files.length)return;
        const submit=f.form.querySelector("[type=submit]");
        publish.disabled=submit.disabled=true;
        try{
          const src=await MyGlow.resize(upload.files[0],720);
          preview.src=src;
          f.form.prepend(preview);
          f.fields.image.type="hidden";
          f.fields.image.value=src;
          f.fields.image.parentElement.hidden=true;
        }catch(e){alert(e.message)}
        finally{publish.disabled=submit.disabled=false}
      };
      f.form.querySelector(".mr-fields").append(label);

    }
    function read(x) {
      opened = x.id;
      render();
    }
    if(!root)return;
    if (opened) {
      const x = list.find((x) => x.id === opened);
      if (x) {
        p.append(
          button("Back to My Blog", () => {
            opened = null;
            render();
          }),
          node("h2", x.title),
          node("small", dateText(x.date || x.createdAt)),
          button("Edit", () => editor(x)),
        );
        if (x.image && !x.blocks?.some(b=>b.src===x.image)) p.append(image(x.image, x.title));
        if (!x.blocks?.some(b=>b.type==="text") && x.text) p.append(node("p",x.text,"mr-article"));
        for (const b of x.blocks || []) {
          if (b.type === "text") p.append(node("p", b.text, "mr-article"));
          else if (b.type === "image")
            p.append(image(b.src, b.caption || x.title));
        }
        root.append(p);
        return;
      }
    }
    const current = view || "All posts";
    p.append(
      tabs(
        [...new Set(["All posts","Personal","Faith","Technology","Family","Other",...list.map(x=>x.category).filter(Boolean)])],
        current,
        (v) => {
          view = v;
          render();
        },
      ),
    );
    const grid = node("div", undefined, "mr-blog-grid");
    const entries = [];
    for (const x of list.filter(
      (x) => !x.archived && (current === "All posts" || x.category === current),
    )) {
      const c = node("article", undefined, "mr-blog-card"),
        photo = x.image || x.blocks?.find((b) => b.type === "image")?.src;
      if (photo) c.append(image(photo, x.title));
      c.append(
        node(
          "small",
          dateText(x.date || x.createdAt) + (x.draft ? " · Draft" : ""),
        ),
        node("h3", x.title),
        node(
          "p",
          preview(
            x.blocks
              ?.filter((b) => b.type === "text")
              .map((b) => b.text)
              .join(" ") || x.text,
          ),
        ),
        button("Read post →", () => read(x)),
        genericActions(list, x, () => editor(x), [["Image", () => editor(x)]]),
      );
      grid.append(c);
      entries.push([x.id,c]);
    }
    p.append(
      grid,
      archive(list, (x) =>
        compact(
          x,
          dateText(x.date),
          genericActions(list, x, () => editor(x)),
        ),
      ),
    );
    root.append(p);
    arrange(grid, "blog", entries);
  }
  function image(src, alt) {
    const img = node("img");
    if (/^(https?:|data:image\/|\.\/)/.test(src || "")) img.src = src;
    img.alt = alt || "";
    img.loading = "lazy";
    return img;
  }
  function addPhotoPicker(editor, key) {
    const [l, i] = field("Upload image", "file");
    i.accept = "image/*";
    i.onchange = async () => {
      const file = i.files?.[0];
      if (!file) return;
      if (file.size > 3e6) {
        alert("Choose an image smaller than 3 MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        editor.fields[key].type = "text";
        editor.fields[key].value = reader.result;
      };
      reader.readAsDataURL(file);
    };
    editor.form.querySelector(".mr-fields").append(l);
  }
  function habits(root) {
    const list=data("habits"), filter=view||"All Habits";
    function editor(x) {
      const start=HabitGlass.instant(x?.start||day());
      const date=Number.isFinite(+start)?localDate(start):day();
      const time=Number.isFinite(+start)?start.toTimeString().slice(0,5):"00:00";
      const f=editForm(x?"Edit Habit":"Add Habit",[
        ["name","Name","text",x?.name,[],true],
        ["mode","Goal","select",x?(x.mode==="build"?"build":"stop"):(filter==="Breaking"?"stop":"build"),[["build","Build"],["stop","Break"]]],
        ["type","Category","text",x?.type||"Personal"],
        ["icon","Illustration","select",x?HabitGlass.illustration(x):"Automatic",["Automatic",...HabitGlass.icons]],
        ["start","Start date","date",date,[],true],
        ["time","Start time","time",time,[],true],
        ["cost","Cost saved ($)","number",x?.cost??0],
        ["period","Rate","select",x?.period||"daily",["daily","weekly","monthly"]],
        ["notes","Notes","textarea",x?.notes],
      ],v=>{
        if(!v.name)throw Error("Enter a habit name.");
        const {time:clock,...values}=v;
        values.start=x?.start&&v.start===date&&clock===time?x.start:v.start+"T"+clock+":00";
        values.cost=Math.max(0,Number(v.cost));
        change("Save habit",()=>{
          if(x)Object.assign(x,values);
          else list.push({id:id(),...values,checks:[]});
          if(filter!=="All Habits")view=v.mode==="build"?"Building":"Breaking";
        });
      },"Save habit");
      f.dialog.classList.add("hg-dialog");
      const categories=node("datalist");categories.id="hg-categories";
      for(const label of new Set(["Health","Faith","Personal","Home","Work","Finance","Other","Smoking / vaping","Alcohol","Food / drinks","Shopping / spending","Subscriptions","Gambling","Screen time","Exercise","Hydration","Reading","Prayer","Sleep",...list.map(h=>h.type).filter(Boolean)]))
        categories.append(new Option(label,label));
      f.form.append(categories);f.fields.type.setAttribute("list",categories.id);
      f.fields.cost.min="0";
      f.fields.mode.onchange=()=>{
        for(const k of ["cost","period"])f.fields[k].closest("label").hidden=f.fields.mode.value==="build";
      };
      f.fields.mode.onchange();f.fields.name.focus();
    }
    HabitGlass.paint(root,{node,button,line,menu,change,editForm,removeItem,id,day,now,shift,dateText,filter,
      setFilter:value=>{view=value;render()},editor,list});
  }
  function chores(root) {
    const list = data("chores"),
      period = ["Daily", "Weekly", "Monthly", "Yearly"].includes(view)
        ? view
        : "Daily";
    const p = panel("Chores", "");
    p.append(
      tabs(["Daily", "Weekly", "Monthly", "Yearly"], period, (v) => {
        view = v;
        render();
      }),
    );
    function editor(x) {
      editRecord(list, x, x ? "Edit chore" : "Add chore", [
        ["title", "Name", "text", x?.title, [], true],
        [
          "period",
          "Frequency",
          "select",
          x?.period || period.toLowerCase(),
          ["daily", "weekly", "monthly", "yearly"],
        ],
        ["category", "Category", "text", x?.category],
        ["assigned", "Assigned person", "text", x?.assigned],
        ["due", "Due date", "date", x?.due],
        ["notes", "Notes", "textarea", x?.notes],
      ]);
    }
    const form = node("form", undefined, "mr-line"),
      input = node("input");
    input.placeholder = "Add a chore…";
    input.required = true;
    input.setAttribute("aria-label", "Add a chore");
    const b = node("button", "+ Add chore", "primary");
    form.append(
      input,
      b,
      disclosure("Optional settings", "chore-add-options", [
        button("Add with details", () => editor()),
      ]),
    );
    form.onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim())
        change("Add chore", () =>
          list.push({
            id: id(),
            title: input.value.trim(),
            period: period.toLowerCase(),
          }),
        );
    };
    p.append(form);
    function cycle(x) {
      if (x.period === "yearly") return day().slice(0, 4);
      if (x.period === "monthly") return day().slice(0, 7);
      if (x.period === "weekly") {
        const d = new Date();
        return shift(day(), -(d.getDay() + 6) % 7);
      }
      return day();
    }
    const visible = list.filter(
      (x) => !x.archived && x.period === period.toLowerCase(),
    );
    const completed = visible.filter((x) => x.checked === cycle(x)).length;
    const progress = node("progress");
    progress.max = visible.length || 1;
    progress.value = completed;
    p.append(
      node("p", completed + " of " + visible.length + " completed"),
      progress,
    );
    function row(x) {
      const check = node("input");
      check.type = "checkbox";
      check.checked = x.checked === cycle(x);
      check.setAttribute("aria-label", "Complete " + x.title);
      check.onchange = () =>
        change("Complete chore", () => {
          x.checked = check.checked ? cycle(x) : "";
          if (check.checked) {
            (x.history ??= []).push({ date: day(), done: true });
            let due = x.due || day();
            if (x.period === "daily") due = shift(due, 1);
            else if (x.period === "weekly") due = shift(due, 7);
            else {
              const d = new Date(due + "T12:00:00");
              d.setMonth(d.getMonth() + (x.period === "yearly" ? 12 : 1));
              due = localDate(d);
            }
            x.nextDue = due;
          }
        });
      const r = compact(
        x,
        [
          x.category,
          x.assigned,
          x.nextDue
            ? "Next " + dateText(x.nextDue)
            : x.due
              ? dateText(x.due)
              : "",
        ]
          .filter(Boolean)
          .join(" · "),
        menu([
          ["Edit / frequency / assignment", () => editor(x)],
          [
            "Skip this occurrence",
            () => change("Skip chore", () => (x.checked = cycle(x))),
          ],
          ["Move schedule", () => editor(x)],
          [
            isArchived(x) ? "Restore" : "Archive",
            () => change("Archive chore", () => (x.archived = !x.archived)),
          ],
          ["Delete", () => removeItem(list, x, "chore")],
        ]),
        check,
      );
      r.classList.toggle("mr-done", check.checked);
      return r;
    }
    p.append(...visible.map(row), archive(list, row));
    root.append(p);
  }
  function recipeEditor(x) {
    const list = (planning().recipes ??= []);
    const ed = editForm(
      x ? "Edit recipe" : "Add recipe",
      [
        ["title", "Name", "text", x?.title, [], true],
        ["image", "Image URL", "url", x?.image],
        ["description", "Description", "textarea", x?.description],
        [
          "ingredients",
          "Ingredients (one per line)",
          "textarea",
          Array.isArray(x?.ingredients)
            ? x.ingredients.join("\n")
            : x?.ingredients,
        ],
        [
          "instructions",
          "Instructions",
          "textarea",
          x?.instructions || x?.method,
        ],
        ["prep", "Prep (minutes)", "number", x?.prep],
        ["cook", "Cook (minutes)", "number", x?.cook],
        ["servings", "Servings", "number", x?.servings || 1],
        ["calories", "Calories per serving", "number", x?.calories],
        ["category", "Category", "text", x?.category],
        [
          "tags",
          "Tags",
          "text",
          Array.isArray(x?.tags) ? x.tags.join(", ") : x?.tags,
        ],
        ["source", "Source", "url", x?.source],
        ["favorite", "Favorite", "checkbox", x?.favorite],
        ["notes", "Notes", "textarea", x?.notes],
      ],
      (v) =>
        change("Save recipe", () => {
          if (x) Object.assign(x, v);
          else list.push({ id: id(), ...v });
        }),
      "Save recipe",
    );
    addPhotoPicker(ed, "image");
  }
  function groceryIngredients(recipe) {
    change("Add ingredients to Grocery List", () => {
      const list = data("shoppingList"),
        ingredients = Array.isArray(recipe.ingredients)
          ? recipe.ingredients
          : String(recipe.ingredients || "").split(/[\n;]/);
      for (const raw of ingredients) {
        const name = String(raw).trim();
        if (
          name &&
          !list.some(
            (x) =>
              !x.archived &&
              x.title.trim().toLowerCase() === name.toLowerCase(),
          )
        )
          list.push({ id: id(), title: name, quantity: 1, flag: false });
      }
    });
  }
  let mealReturn = false;
  function recipes(root) {
    const list = (planning().recipes ??= []),
      p = panel(
        "Recipes",
        "Keep favorite meals and new ideas together.",
        button("+ Add recipe", () => recipeEditor(), true),
      );
    if (mealReturn)
      p.append(button("Back to Meal Planner", () => go("Meal Planner")));
    p.append(
      menu(
        [
          ["Save recipe link", () => recipeEditor()],
          [
            "Browse free recipes",
            () =>
              window.open("https://www.budgetbytes.com/", "_blank", "noopener"),
          ],
          ["Meal Planner", () => go("Meal Planner")],
        ],
        "Recipe tools",
      ),
    );
    const area = node("div");
    const filter = view || "All recipes";
    p.append(
      search("Search recipes by name or ingredient", draw),
      tabs(
        ["All recipes", "Favorites", "Quick meals", "Saved links"],
        filter,
        (v) => {
          view = v;
          render();
        },
      ),
      area,
    );
    function draw() {
      area.replaceChildren();
      const entries = list.filter(
        (x) =>
          !x.archived &&
          (x.title + " " + x.ingredients)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (filter !== "Favorites" || x.favorite) &&
          (filter !== "Quick meals" ||
            Number(x.prep || 0) + Number(x.cook || 0) <= 30) &&
          (filter !== "Saved links" || x.source),
      );
      const grid = node("div", undefined, "mr-recipe-grid");
      for (const x of entries) {
        const card = node("article", undefined, "mr-recipe");
        if (x.image) card.append(image(x.image, x.title));
        else
          card.append(
            node(
              "div",
              { Breakfast: "🥣", Lunch: "🥗", Dinner: "🍲", Dessert: "🍰" }[
                x.category
              ] || ["🍲", "🥗", "🍝", "🥘"][Math.abs(list.indexOf(x)) % 4],
              "mr-food-placeholder",
            ),
          );
        card.append(
          node("h3", x.title),
          node(
            "small",
            (x.category || "Recipe") +
              " · Prep " +
              (x.prep || "—") +
              " / Cook " +
              (x.cook || "—") +
              " min",
          ),
          button("View recipe →", () => read(x)),
          menu([
            ["Open", () => read(x)],
            ["Edit", () => recipeEditor(x)],
            ["Grocery List", () => groceryIngredients(x)],
            [
              "Meal Planner",
              () => {
                go("Meal Planner");
                mealEditor(null, x);
              },
            ],
            [
              "Favorite",
              () => change("Favorite recipe", () => (x.favorite = !x.favorite)),
            ],
            [
              "Archive",
              () => change("Archive recipe", () => (x.archived = true)),
            ],
            ["Delete", () => removeItem(list, x, "recipe")],
          ]),
        );
        grid.append(card);
      }
      area.append(grid);
      if (!entries.length)
        area.append(empty("Add your first recipe, or save a recipe link."));
    }
    function read(x) {
      const d = node("dialog", undefined, "mr-dialog");
      d.append(node("h2", x.title));
      if (x.image) d.append(image(x.image, x.title));
      d.append(
        node("p", x.description || ""),
        node("h3", "Ingredients"),
        node(
          "p",
          Array.isArray(x.ingredients)
            ? x.ingredients.join("\n")
            : x.ingredients,
          "mr-article",
        ),
        node("h3", "Instructions"),
        node("p", x.instructions || x.method || "", "mr-article"),
        line(
          button("Add ingredients to Grocery List", () =>
            groceryIngredients(x),
          ),
          button("Add to Meal Planner", () => {
            d.close();
            go("Meal Planner");
            mealEditor(null, x);
          }),
          button("Close", () => d.close()),
        ),
      );
      d.onclose = () => d.remove();
      document.body.append(d);
      d.showModal();
    }
    draw();
    p.append(
      archive(list, (x) =>
        compact(
          x,
          x.category,
          genericActions(list, x, () => recipeEditor(x)),
        ),
      ),
    );
    root.append(p);
  }
  const mealNames = [
    "Breakfast",
    "Morning snack",
    "Lunch",
    "Afternoon snack",
    "Dinner",
    "Evening snack",
    "Drinks",
  ];
  function weekStart() {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + week * 7);
    return localDate(d);
  }
  function mealEditor(existing, recipe, date = weekStart(), meal = "Dinner") {
    const recipes = (planning().recipes ??= []);
    const ed = editForm(
      existing ? "Edit meal" : "Add meal",
      [
        [
          "recipe",
          "Recipe Box",
          "select",
          recipe?.id || "",
          [
            ["", "Manual food / drink"],
            ...recipes.filter((x) => !x.archived).map((x) => [x.id, x.title]),
          ],
        ],
        [
          "name",
          "Food or drink",
          "text",
          existing?.name || recipe?.title || "",
          [],
          true,
        ],
        ["date", "Day", "date", existing?.date || date, [], true],
        ["meal", "Meal", "select", existing?.meal || meal, mealNames],
        [
          "calories",
          "Calories per serving",
          "number",
          existing?.calories ?? existing?.cal ?? recipe?.calories ?? 0,
        ],
        ["servings", "Servings", "number", existing?.servings || 1],
        [
          "grocery",
          "Add recipe ingredients to Grocery List",
          "checkbox",
          false,
        ],
      ],
      (v) => {
        if (v.servings <= 0 || v.calories < 0)
          throw Error("Use positive servings and nonnegative calories.");
        change("Save meal", () => {
          const m = planning();
          m.mealItems ??= {};
          if (existing) {
            const old = m.mealItems[existing.date]?.[existing.meal] || [];
            m.mealItems[existing.date][existing.meal] = old.filter((x) =>
              existing.id
                ? x.id !== existing.id
                : !(
                    x.name === existing.name &&
                    (x.cal ?? x.calories) ===
                      (existing.cal ?? existing.calories)
                  ),
            );
          }
          if (existing && m.meals?.[existing.date])
            delete m.meals[existing.date][existing.meal];
          if (existing && m.mealCalories?.[existing.date])
            delete m.mealCalories[existing.date][existing.meal];
          const item = {
            id: existing?.id || id(),
            name: v.name,
            cal: v.calories,
            calories: v.calories,
            servings: v.servings,
            recipeId: v.recipe,
          };
          ((m.mealItems[v.date] ??= {})[v.meal] ??= []).push(item);
          if (v.grocery) {
            const r = recipes.find((x) => x.id === v.recipe);
            if (r) {
              const list = data("shoppingList");
              for (const raw of String(r.ingredients || "").split("\n"))
                if (
                  raw.trim() &&
                  !list.some(
                    (x) => x.title.toLowerCase() === raw.trim().toLowerCase(),
                  )
                )
                  list.push({ id: id(), title: raw.trim(), quantity: 1 });
            }
          }
        });
      },
    );
    ed.fields.recipe.onchange = () => {
      const x = recipes.find((x) => x.id === ed.fields.recipe.value);
      if (x) {
        ed.fields.name.value = x.title;
        ed.fields.calories.value = x.calories || 0;
      }
    };
    ed.form.append(
      button("Copy another day", () => {
        const from = prompt("Copy meals from date (YYYY-MM-DD)");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(from || "")) return;
        change("Copy meal day", () => {
          const m = planning();
          (m.mealItems ??= {})[ed.fields.date.value] = structuredClone(
            m.mealItems[from] || {},
          );
          for (const items of Object.values(m.mealItems[ed.fields.date.value]))
            for (const x of items) x.id = id();
        });
        ed.dialog.close();
      }),
    );
  }
  function meals(root) {
    const m = planning(),
      start = weekStart(),
      p = panel("Meal Planner", "Week of " + dateText(start));
    p.append(
      line(
        button("Previous week", () => {
          week--;
          render();
        }),
        button("This week", () => {
          week = 0;
          render();
        }),
        button("Next week", () => {
          week++;
          render();
        }),
        menu(
          [
            [
              "Recipe Box",
              () => {
                mealReturn = true;
                go("Recipes");
              },
            ],
            [
              "Calorie Log",
              () => {
                mealReturn = true;
                go("Calorie Log");
              },
            ],
          ],
          "Meal Planner tools",
        ),
      ),
    );
    const wrap = node("div", undefined, "mr-table-scroll"),
      table = node("table", undefined, "mr-meals"),
      thead = node("thead"),
      tr = node("tr");
    tr.append(node("th", "Meal"));
    for (let i = 0; i < 7; i++) {
      const d = shift(start, i),
        th = node(
          "th",
          new Date(d + "T12:00:00").toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          }),
        );
      if (d === day()) th.classList.add("mr-today");
      tr.append(th);
    }
    thead.append(tr);
    table.append(thead);
    const tbody = node("tbody");
    let count = 0,
      total = 0;
    for (const meal of mealNames) {
      const row = node("tr");
      row.append(node("th", meal));
      for (let i = 0; i < 7; i++) {
        const date = shift(start, i),
          td = node("td"),
          items = m.mealItems?.[date]?.[meal] || [],
          legacy = items.length ? "" : m.meals?.[date]?.[meal];
        if (legacy) {
          td.append(
            node("p", legacy),
            menu([
              [
                "Edit",
                () =>
                  editForm(
                    "Edit meal",
                    [["name", "Meal", "text", legacy, [], true]],
                    (v) =>
                      change("Edit meal", () => (m.meals[date][meal] = v.name)),
                  ),
              ],
              [
                "Remove",
                () => {
                  if (confirm("Remove this meal?"))
                    change("Remove meal", () => delete m.meals[date][meal]);
                },
              ],
            ]),
          );
          count++;
          total += Number(m.mealCalories?.[date]?.[meal] || 0);
        }
        for (const x of items) {
          count++;
          total += Number(x.calories ?? x.cal ?? 0) * Number(x.servings || 1);
          const item = { ...x, date, meal };
          td.append(
            line(
              node(
                "span",
                (x.name || x.title) +
                  " · " +
                  Number(x.calories ?? x.cal ?? 0) * Number(x.servings || 1) +
                  " cal",
              ),
              menu([
                ["Edit / move / servings / calories", () => mealEditor(item)],
                [
                  "Grocery List",
                  () => {
                    const r = m.recipes?.find((r) => r.id === x.recipeId);
                    if (r) groceryIngredients(r);
                    else go("Shopping List");
                  },
                ],
                [
                  "Copy",
                  () =>
                    mealEditor(
                      null,
                      { title: x.name, calories: x.calories },
                      date,
                      meal,
                    ),
                ],
                [
                  "Remove",
                  () => {
                    if (confirm("Remove this meal?"))
                      change("Remove meal", () => {
                        m.mealItems[date][meal] = items.filter((y) => y !== x);
                        if (m.meals?.[date]) delete m.meals[date][meal];
                        if (m.mealCalories?.[date])
                          delete m.mealCalories[date][meal];
                      });
                  },
                ],
              ]),
            ),
          );
        }
        td.append(
          button("+ Add meal", () => mealEditor(null, null, date, meal)),
        );
        row.append(td);
      }
      tbody.append(row);
    }
    table.append(tbody);
    wrap.append(table);
    p.append(
      wrap,
      node(
        "p",
        Math.round(total) +
          " planned calories · " +
          Math.round(total / 7) +
          " average per day · " +
          count +
          " meals planned",
      ),
    );
    root.append(p);
  }
  const fieldTypes = [
    "Text",
    "Number",
    "Currency",
    "Date",
    "Dropdown",
    "Checkbox",
    "Rating",
    "Photo",
    "URL",
    "Notes",
  ];
  function collections(root) {
    const list = data("customCollections");
    const p = panel(
      "Collections",
      "A home for whatever you collect.",
      button("+ New collection", () => collectionEditor(), true),
    );
    function collectionEditor(x) {
      editForm(
        x ? "Edit collection" : "New collection",
        [
          ["name", "Name", "text", x?.name, [], true],
          ["description", "Description", "textarea", x?.description],
          ["image", "Image / icon URL", "url", x?.image],
          [
            "type",
            "Type / optional template",
            "select",
            x?.type || "Blank",
            [
              "Blank",
              "Pokémon",
              "Books",
              "Perfume",
              "Beauty",
              "Shoes",
              "Decorations",
              "Coins",
              "Recipes",
              "Keepsakes",
            ],
          ],
          [
            "display",
            "Display style",
            "select",
            x?.display || "List",
            ["Photo grid", "List", "Table", "Gallery"],
          ],
        ],
        (v) =>
          change("Save collection", () => {
            if (x) Object.assign(x, v);
            else
              list.push({
                id: id(),
                ...v,
                fields:
                  v.type === "Pokémon"
                    ? [
                        { id: id(), name: "Set", type: "Text" },
                        { id: id(), name: "Card number", type: "Text" },
                        { id: id(), name: "Value", type: "Currency" },
                      ]
                    : [],
                items: [],
              });
          }),
      );
    }
    const collection = list.find((x) => x.id === selectedCollection);
    if (!collection) {
      if (!list.filter((x) => !x.archived).length)
        p.append(empty("Create your first collection to get started."));
      for (const x of list.filter((x) => !x.archived))
        p.append(
          compact(
            x,
            (x.items?.length || 0) + " items · " + x.type,
            menu([
              [
                "Open",
                () => {
                  selectedCollection = x.id;
                  render();
                },
              ],
              ["Edit", () => collectionEditor(x)],
              [
                "Archive",
                () => {
                  if (confirm("Archive this collection?"))
                    change("Archive collection", () => (x.archived = true));
                },
              ],
              ["Delete", () => removeItem(list, x, "collection")],
            ]),
          ),
        );
      const pokemon = data("pokemonCards");
      if (pokemon.length)
        p.append(
          disclosure(
            "Existing Pokémon cards · " + pokemon.length,
            "legacy-pokemon",
            [
              button("Open saved Pokémon collection", () => {
                const host = node("div");
                p.append(host);
                window.DashboardLegacyPokemon?.paint(host);
              }),
            ],
          ),
        );
      const legacy = data("collectibles");
      if (legacy.length)
        p.append(
          disclosure(
            "Existing collection items · " + legacy.length,
            "legacy-collection",
            [
              node(
                "p",
                "Your previous items are preserved. Import them into a named collection when ready.",
              ),
              button("Import existing items", () =>
                editForm(
                  "Name this collection",
                  [["name", "Name", "text", "My collection", [], true]],
                  (v) =>
                    change("Import existing collection", () => {
                      list.push({
                        id: id(),
                        name: v.name,
                        type: "Legacy",
                        fields: [{ id: "notes", name: "Notes", type: "Notes" }],
                        items: legacy.map((x) => ({
                          ...structuredClone(x),
                          name: x.title || x.name,
                          values: { notes: x.notes || "" },
                        })),
                      });
                    }),
                ),
              ),
            ],
          ),
        );
      p.append(
        archive(list, (x) =>
          compact(
            x,
            "",
            genericActions(list, x, () => collectionEditor(x)),
          ),
        ),
      );
      root.append(p);
      return;
    }
    p.append(
      button("Back to collections", () => {
        selectedCollection = null;
        render();
      }),
      node("h3", collection.name),
      node("p", collection.description || ""),
    );
    collection.fields ??= [];
    collection.items ??= [];
    function editField(x) {
      editForm(
        x ? "Edit field" : "Add custom field",
        [
          ["name", "Field name", "text", x?.name, [], true],
          ["type", "Field type", "select", x?.type || "Text", fieldTypes],
          [
            "options",
            "Dropdown choices (comma-separated)",
            "text",
            x?.options || "",
          ],
        ],
        (v) =>
          change("Save field", () => {
            if (x) Object.assign(x, v);
            else collection.fields.push({ id: id(), ...v });
          }),
      );
    }
    const fields = disclosure(
      "Manage custom fields",
      "collection-fields:" + collection.id,
      [button("+ Add field", () => editField())],
    );
    for (const x of collection.fields)
      fields.append(
        compact(
          x,
          x.type,
          menu([
            ["Rename / edit", () => editField(x)],
            [
              "Move up",
              () =>
                change("Reorder fields", () => {
                  const i = collection.fields.indexOf(x);
                  if (i > 0)
                    [collection.fields[i - 1], collection.fields[i]] = [
                      x,
                      collection.fields[i - 1],
                    ];
                }),
            ],
            [
              "Move down",
              () =>
                change("Reorder fields", () => {
                  const i = collection.fields.indexOf(x);
                  if (i < collection.fields.length - 1)
                    [collection.fields[i + 1], collection.fields[i]] = [
                      x,
                      collection.fields[i + 1],
                    ];
                }),
            ],
            [
              "Remove",
              () => {
                if (
                  confirm(
                    "Remove this field from the view? Stored values will be kept.",
                  )
                )
                  change(
                    "Remove field",
                    () =>
                      (collection.fields = collection.fields.filter(
                        (y) => y !== x,
                      )),
                  );
              },
            ],
          ]),
        ),
      );
    function itemEditor(x) {
      const defs = [
        ["name", "Name", "text", x?.name, [], true],
        ["image", "Photo URL", "url", x?.image],
      ];
      for (const f of collection.fields)
        defs.push([
          f.id,
          f.name,
          {
            Number: "number",
            Currency: "number",
            Rating: "number",
            Date: "date",
            Dropdown: "select",
            Checkbox: "checkbox",
            URL: "url",
            Photo: "url",
            Notes: "textarea",
          }[f.type] || "text",
          x?.values?.[f.id],
          f.options?.split(",").map((s) => s.trim()),
        ]);
      editForm(x ? "Edit item" : "Add item", defs, (v) =>
        change("Save collection item", () => {
          const values = { ...v };
          delete values.name;
          delete values.image;
          if (x) Object.assign(x, { name: v.name, image: v.image, values });
          else
            collection.items.push({
              id: id(),
              name: v.name,
              image: v.image,
              values,
            });
        }),
      );
    }
    const listHost = node("div");
    function draw() {
      listHost.replaceChildren();
      listHost.className = ["Photo grid", "Gallery"].includes(
        collection.display,
      )
        ? "mr-recipe-grid"
        : "";
      const shown = collection.items.filter(
        (x) =>
          !x.archived &&
          JSON.stringify(x).toLowerCase().includes(query.toLowerCase()),
      );
      const value = (x, f) => {
        const v = x.values?.[f.id];
        if (f.type === "Checkbox") return v ? "Yes" : "No";
        if (f.type === "Currency") return money(Number(v || 0));
        return String(v ?? "");
      };
      const table =
        collection.display === "Table"
          ? node("table", undefined, "mr-collection-table")
          : null;
      if (table) {
        const head = node("tr");
        head.append(
          node("th", "Name"),
          ...collection.fields.map((f) => node("th", f.name)),
          node("th", "Actions"),
        );
        table.append(head);
      }
      for (const x of shown) {
        const actions = genericActions(collection.items, x, () =>
          itemEditor(x),
        );
        if (table) {
          const row = node("tr");
          row.append(
            node("td", x.name),
            ...collection.fields.map((f) => node("td", value(x, f))),
          );
          const cell = node("td");
          cell.append(actions);
          row.append(cell);
          table.append(row);
        } else {
          const r = compact(
            x,
            collection.fields
              .map((f) => f.name + ": " + value(x, f))
              .join(" · "),
            actions,
          );
          if (x.image) r.prepend(image(x.image, x.name));
          for (const f of collection.fields.filter((f) => f.type === "Photo"))
            if (x.values?.[f.id]) r.prepend(image(x.values[f.id], f.name));
          listHost.append(r);
        }
      }
      if (table) {
        const scroll = node("div", undefined, "mr-table-scroll");
        scroll.append(table);
        listHost.append(scroll);
      }
      for (const f of collection.fields.filter((f) =>
        ["Currency", "Number"].includes(f.type),
      ))
        listHost.append(
          node(
            "p",
            f.name +
              " total: " +
              shown.reduce((n, x) => n + Number(x.values?.[f.id] || 0), 0),
          ),
        );
    }
    p.append(
      fields,
      button("+ Add item", () => itemEditor(), true),
      search("Filter this collection", draw),
      listHost,
      archive(collection.items, (x) =>
        compact(
          x,
          "",
          genericActions(collection.items, x, () => itemEditor(x)),
        ),
      ),
    );
    draw();
    root.append(p);
  }
  function packing(root) {
    const list = (planning().trips ??= []),
      p = panel(
        "Packing Checklists",
        "Pack a little at a time.",
        button("+ New checklist", () => editor(), true),
      );
    function editor(x) {
      editForm(
        x ? "Trip details" : "New checklist",
        [
          ["title", "Trip name", "text", x?.title, [], true],
          [
            "template",
            "Trip type / template",
            "select",
            x?.template || "Blank",
            [
              "Blank",
              "Weekend",
              "Long trip",
              ...data("packingTemplates").map((x) => x.title),
            ],
          ],
          ["start", "Start date", "date", x?.start],
          ["end", "End date", "date", x?.end],
        ],
        (v) => {
          if (v.start && v.end && v.end < v.start)
            throw Error("End date must be after start date.");
          change("Save checklist", () => {
            if (x) Object.assign(x, v);
            else {
              const template = data("packingTemplates").find(
                (x) => x.title === v.template,
              );
              const items =
                template?.items ||
                (["Weekend", "Long trip"].includes(v.template)
                  ? [
                      "ID and wallet",
                      "Keys",
                      "Phone and charger",
                      "Medications",
                      "Toiletries",
                      "Clothing",
                    ]
                  : []);
              list.push({
                id: id(),
                ...v,
                items: items.map((x) =>
                  typeof x === "string"
                    ? {
                        id: id(),
                        title: x,
                        category: "Essentials",
                        checked: false,
                      }
                    : { ...x, id: id(), checked: false },
                ),
              });
            }
          });
        },
      );
    }
    function tripRow(x) {
      const done = x.items.filter((x) => x.checked).length;
      return compact(
        x,
        done + " of " + x.items.length + " packed",
        menu([
          [
            "Open",
            () => {
              selectedTrip = x.id;
              render();
            },
          ],
          ["Rename / trip details", () => editor(x)],
          [
            "Duplicate",
            () =>
              change("Duplicate checklist", () =>
                list.push({
                  ...structuredClone(x),
                  id: id(),
                  title: x.title + " copy",
                }),
              ),
          ],
          [
            "Save as custom template",
            () =>
              change("Save packing template", () =>
                data("packingTemplates").push({
                  title: x.title,
                  items: structuredClone(x.items),
                }),
              ),
          ],
          [
            isArchived(x) ? "Restore" : "Archive",
            () => {
              if (confirm("Archive or restore this checklist?"))
                change("Archive checklist", () => (x.archived = !x.archived));
            },
          ],
          ["Delete", () => removeItem(list, x, "checklist")],
        ]),
      );
    }
    const trip = list.find((x) => x.id === selectedTrip);
    if (trip) {
      p.append(
        button("Back to checklists", () => {
          selectedTrip = null;
          render();
        }),
        tripRow(trip),
      );
      const progress = node("progress");
      progress.max = trip.items.length || 1;
      progress.value = trip.items.filter((x) => x.checked).length;
      p.append(progress);
      const categories = [
        "Essentials",
        "Clothing",
        "Toiletries",
        "Medications",
        "Electronics",
        "Travel documents",
        "Food and drinks",
        "Custom",
        ...new Set(trip.items.map((x) => x.category).filter(Boolean)),
      ];
      for (const category of new Set(categories)) {
        const items = trip.items.filter(
          (x) => (x.category || "Essentials") === category,
        );
        const form = node("form", undefined, "mr-line"),
          input = node("input");
        input.placeholder = "Add item…";
        input.required = true;
        input.setAttribute("aria-label", "Add item to " + category);
        form.append(input, node("button", "+ Add item"));
        form.onsubmit = (e) => {
          e.preventDefault();
          change("Add packing item", () =>
            trip.items.push({
              id: id(),
              title: input.value.trim(),
              category,
              checked: false,
            }),
          );
        };
        const section = disclosure(
          category + " · " + items.length,
          "pack:" + trip.id + ":" + category,
          [form],
          true,
        );
        for (const x of items) {
          const c = node("input");
          c.type = "checkbox";
          c.checked = x.checked;
          c.setAttribute("aria-label", "Packed " + x.title);
          c.onchange = () => change("Pack item", () => (x.checked = c.checked));
          const r = compact(
            x,
            "",
            menu([
              [
                "Edit",
                () =>
                  editRecord(trip.items, x, "Edit packing item", [
                    ["title", "Name", "text", x.title, [], true],
                    [
                      "category",
                      "Category",
                      "select",
                      category,
                      [...new Set(categories)],
                    ],
                  ]),
              ],
              ["Delete", () => removeItem(trip.items, x, "packing item")],
            ]),
            c,
          );
          r.classList.toggle("mr-done", c.checked);
          section.append(r);
        }
        p.append(section);
      }
      p.append(
        button("Clear completed", () => {
          if (confirm("Remove completed packing items?"))
            change(
              "Clear packed items",
              () => (trip.items = trip.items.filter((x) => !x.checked)),
            );
        }),
      );
      if (trip.items.length && trip.items.every((x) => x.checked))
        p.append(
          node("strong", "Fully packed"),
          button("Archive", () => {
            if (confirm("Archive this fully packed checklist?"))
              change("Archive checklist", () => {
                trip.archived = true;
                selectedTrip = null;
              });
          }),
        );
    } else {
      p.append(
        ...list.filter((x) => !x.archived).map(tripRow),
        archive(list, tripRow),
      );
      if (!list.length)
        p.append(empty("Create a checklist for your next trip."));
    }
    root.append(p);
  }
  function timerModel() {
    if (!state.masterFocus) {
      const old = state.pomodoro || {};
      state.masterFocus = {
        mode: old.mode || "focus",
        minutes: { focus: 25, short: 5, long: 15, custom: 20, ...old.minutes },
        remaining: old.remaining ?? 25 * 60000,
        end: old.end || 0,
        sessions: [],
        cycles: old.sessions || 0,
        settings: {
          sound: false,
          notifications: false,
          flash: false,
          vibration: false,
          autoStart: false,
          continuePages: true,
          mini: true,
        },
      };
    }
    return state.masterFocus;
  }
  function timer(root) {
    const t = timerModel(),
      p = panel("Focus Timer", "One thing at a time.");
    p.classList.add("mr-focus");
    const modes = [
      ["focus", "Focus"],
      ["short", "Short break"],
      ["long", "Long break"],
      ["custom", "Custom"],
    ];
    p.append(
      tabs(modes, t.mode, (v) =>
        change("Timer mode", () => {
          t.mode = v;
          t.end = 0;
          t.remaining = t.minutes[v] * 60000;
        }),
      ),
    );
    const ring = node("div", undefined, "mr-timer-ring"),
      output = node("output", "", "mr-clock");
    output.dataset.focusClock = "";
    output.setAttribute("aria-label", "Time remaining");
    ring.append(output);
    p.append(ring);
    timerOptions(p, t, modes);
    const controls = line(
      button(
        t.end
          ? "Pause"
          : t.remaining === t.minutes[t.mode] * 60000
            ? "Start"
            : "Resume",
        () =>
          change("Timer", () => {
            if (t.end) {
              t.remaining = Math.max(0, t.end - Date.now());
              t.end = 0;
            } else {
              t.remaining = t.remaining || t.minutes[t.mode] * 60000;
              t.end = Date.now() + t.remaining;
              t.started = now();
              t.sessionDuration = t.remaining;
            }
          }),
        true,
      ),
      button("Reset", () =>
        change("Reset timer", () => {
          t.end = 0;
          t.remaining = t.minutes[t.mode] * 60000;
        }),
      ),
      button("Skip", () =>
        change("Skip timer", () => {
          t.end = 0;
          t.mode =
            t.mode === "focus"
              ? t.cycles % 4 === 0 && t.cycles
                ? "long"
                : "short"
              : "focus";
          t.remaining = t.minutes[t.mode] * 60000;
        }),
      ),
    );
    p.append(controls);
    root.append(p);
    tickTimer();
  }
  function unwind(root) {
    const t = timerModel();
    const scene = node("section", undefined, "fu-page");
    const appearance = state.redesignAppearance;
    if (appearance?.studio?.images?.Body?.mode !== "custom" && !(appearance?.studio?.regions || appearance?.regions)?.Body && document.body.dataset.dashboardTheme !== "oz")
      scene.classList.add("fu-palace");
    scene.innerHTML = `
      <div class="fu-banner"><h1>Focus &amp; Unwind</h1>Focus, Play, Relax — Your Time, Your Way.</div>
      <div class="fu-row">
        <section class="fu-frame">
          <h2>Focus Timer</h2>
          <div class="fu-clock">
            <button aria-label="Subtract a minute">−</button>
            <output data-focus-clock aria-label="Time remaining" aria-live="off"></output>
            <button aria-label="Add a minute">+</button>
          </div>
          <div class="fu-minutes"></div>
          <div class="fu-controls"><button>Start</button><button>Reset</button></div>
          <details><summary>Timer options &amp; history</summary></details>
        </section>
        <button class="fu-frame">
          <h2>Little Joys</h2><span>Find a little peace</span>
          <img src="./assets/focus-unwind/garden.png" alt="">
        </button>
        <button class="fu-frame">
          <h2>Games</h2><span>Play and explore</span>
          <img src="./assets/focus-unwind/play.webp" alt="">
        </button>
      </div>`;
    const [joy, games] = scene.querySelectorAll("button.fu-frame");
    joy.onclick = () => go("Time for You");
    games.onclick = () => { go("Games"); document.getElementById("glowPlayTab")?.click(); };
    const presets = scene.querySelector(".fu-minutes");
    const [minus, plus, start, reset] = scene.querySelectorAll("section button");
    const duration = () => t.minutes[t.mode];
    function update() {
      start.textContent = t.end ? "Pause" : t.remaining && t.remaining < duration()*60000 ? "Resume" : "Start";
      for (const b of presets.querySelectorAll("button")) {
        b.disabled = !!t.end;
        b.setAttribute("aria-pressed", Number(b.value) === duration());
      }
      input.disabled = !!t.end;
      input.value = duration();
      minus.disabled = !!t.end || duration() <= 1;
      plus.disabled = !!t.end || duration() >= 240;
      tickTimer();
    }
    function setMinutes(value) {
      if (t.end) return;
      if (Number.isInteger(value) && value >= 1 && value <= 240) {
        t.mode = "focus";
        t.minutes.focus = value;
        t.remaining = value * 60000;
        save();
      }
      update();
    }
    for (const n of [5,15,25,30,60]) {
      const b = button(n + " min", () => setMinutes(n));
      b.value = n;
      presets.append(b);
    }
    const input = node("input");
    input.type = "number";
    input.min = 1;
    input.max = 240;
    input.setAttribute("aria-label", "Custom minutes");
    input.onchange = () => setMinutes(input.valueAsNumber);
    input.title = "Custom minutes (1–240)";
    presets.append(input);
    minus.onclick = () => setMinutes(duration()-1);
    plus.onclick = () => setMinutes(duration()+1);
    start.onclick = () => {
      if (t.end) {
        t.remaining = Math.max(0, t.end - Date.now());
        t.end = 0;
      } else {
        t.flexible = true;
        t.remaining ||= duration()*60000;
        t.sessionDuration = duration()*60000;
        t.end = Date.now() + t.remaining;
        t.started = now();
      }
      save();
      update();
    };
    reset.onclick = () => {
      t.end = 0;
      t.remaining = duration()*60000;
      save();
      update();
    };
    timerOptions(scene.querySelector("details"), t);

    root.append(scene);
    update();
  }
  function timerOptions(p, t, modes) {
    const task = node("select");
    task.setAttribute("aria-label", "Choose something to focus on");
    task.add(new Option("Choose a task (optional)", ""));
    for (const [key, label] of [
      ["priorities", "Task"],
      ["projects", "Project"],
      ["chores", "Chore"],
      ["notes", "Brain Dump"],
    ])
      for (const x of data(key).filter(
        (x) =>
          !x.archived &&
          !x.done &&
          (key !== "notes" || x.noteSection === "brain-dump"),
      ))
        task.add(new Option(label + " · " + titleOf(x), key + ":" + x.id));
    task.value = t.task || "";
    task.onchange = () => {
      t.task = task.value;
      save();
    };
    const quick = node("input");
    quick.placeholder = "Or enter a quick task";
    quick.setAttribute("aria-label", "Quick focus task");
    quick.value = t.quick || "";
    quick.onchange = () => {
      t.quick = quick.value;
      save();
    };
    p.append(line(task, quick));
    const sessions = t.sessions.filter((x) => x.date === day()),
      dates = [
        ...new Set(
          t.sessions.filter((x) => x.mode === "focus").map((x) => x.date),
        ),
      ];
    let streak = 0,
      d = dates.includes(day()) ? day() : shift(day(), -1);
    while (dates.includes(d)) {
      streak++;
      d = shift(d, -1);
    }
    p.append(
      node(
        "p",
        sessions.filter((x) => x.mode === "focus").length +
          " sessions today · " +
          Math.round(
            sessions
              .filter((x) => x.mode === "focus")
              .reduce((n, x) => n + x.duration / 60000, 0),
          ) +
          " minutes focused · " +
          streak +
          " day streak",
      ),
    );
    const settings = disclosure("Timer settings", "focus-settings");
    for (const [key, label] of modes || []) {
      const [l, i] = field(label + " minutes", "number", t.minutes[key]);
      i.min = 1;
      i.max = 240;
      i.onchange = () => {
        if (!i.checkValidity()) return;
        t.minutes[key] = Number(i.value);
        if (t.mode === key && !t.end) t.remaining = t.minutes[key] * 60000;
        save();
        tickTimer();
      };
      settings.append(l);
    }
    for (const [key, label] of [
      ["sound", "Sounds"],
      ["notifications", "Browser notification"],
      ["flash", "Flash"],
      ["vibration", "Vibration"],
      ["autoStart", "Auto-start cycles"],
      ["continuePages", "Continue across pages"],
      ["mini", "Mini timer"],
    ]) {
      if (!modes && ["continuePages", "autoStart"].includes(key)) continue;
      const [l, i] = field(label, "checkbox", t.settings[key]);
      i.onchange = async () => {
        if (key === "notifications" && i.checked && "Notification" in window) {
          const permission = await Notification.requestPermission();
          i.checked = permission === "granted";
        }
        t.settings[key] = i.checked;
        save();
        tickTimer();
      };
      settings.append(l);
    }
    p.append(
      settings,
      disclosure(
        "Session history · " + t.sessions.length,
        "focus-history",
        t.sessions
          .slice()
          .reverse()
          .map((x) =>
            compact(
              { title: x.task || "Focus session" },
              dateText(x.at) +
                " · " +
                Math.round(x.duration / 60000) +
                " min · " +
                x.mode,
            ),
          ),
      ),
    );
  }
  function tickTimer() {
    if (document.body.classList.contains("fb-account-locked")) return;
    const t = state.masterFocus;
    if (!t) return;
    let left = t.end ? Math.max(0, t.end - Date.now()) : t.remaining;
    if (t.end && left === 0) {
      const finished = t.mode;
      const [taskKey, taskId] = (t.task || "").split(":");
      const task =
        t.quick ||
        (state[taskKey] || []).find((x) => x.id === taskId)?.title ||
        "";
      t.sessions.push({
        id: id(),
        date: day(),
        at: now(),
        mode: finished,
        duration: t.sessionDuration || t.minutes[finished] * 60000,
        task,
      });
      if (finished === "focus") t.cycles++;
      if (t.flexible) {
        t.remaining = 0;
        t.end = 0;
      } else {
        t.mode =
          finished === "focus"
            ? t.cycles % 4 === 0
              ? "long"
              : "short"
            : "focus";
        t.remaining = t.minutes[t.mode] * 60000;
        t.end = t.settings.autoStart ? Date.now() + t.remaining : 0;
        if (t.end) {
          t.started = now();
          t.sessionDuration = t.remaining;
        }
      }
      if (
        t.settings.notifications &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        new Notification("Focus Timer", {
          body: t.flexible ? "Timer complete." :
            finished === "focus"
              ? "Focus session complete. Time for a break."
              : "Break complete.",
        });
      if (t.settings.vibration) navigator.vibrate?.([150, 80, 150]);
      if (t.settings.flash) {
        document.body.classList.add("mr-timer-flash");
        setTimeout(
          () => document.body.classList.remove("mr-timer-flash"),
          1000,
        );
      }
      if (t.settings.sound) {
        try {
          const Audio = window.AudioContext || window.webkitAudioContext,
            ctx = new Audio(),
            osc = ctx.createOscillator(),
            gain = ctx.createGain();
          gain.gain.value = 0.05;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.3);
          osc.onended = () => ctx.close();
        } catch {}
      }
      save();
      if (page === "Focus timer") render();
      left = t.remaining;
    }
    const seconds = Math.ceil(left / 1000),
      label =
        String(Math.floor(seconds / 60)).padStart(2, "0") +
        ":" +
        String(seconds % 60).padStart(2, "0");
    all("[data-focus-clock]").forEach((n) => (n.textContent = label));
    all(".mr-timer-ring").forEach((n) =>
      n.style.setProperty(
        "--timer-progress",
        (1 - left / (t.minutes[t.mode] * 60000)) * 360 + "deg",
      ),
    );
    let mini = $("#masterMiniTimer");
    if (
      t.settings.mini &&
      (t.end || (t.remaining > 0 && t.remaining !== t.minutes[t.mode] * 60000)) &&
      page !== "Focus timer"
    ) {
      if (!mini) {
        mini = button("", () => go("Focus timer"));
        mini.id = "masterMiniTimer";
        document.body.append(mini);
      }
      mini.textContent =
        (t.mode === "focus" ? "Focus" : "Break") + " · " + label;
    } else mini?.remove();
  }
  setInterval(tickTimer, 500);
  function normalizeLabels() {
    const map = {
      "Shopping List": "Grocery List",
      Shopping: "Wishes & Gifts",
      "Packing Checklist": "Packing Checklists",
      "Your projects": "Projects",
      "Your Bible bookshelf": "Bible bookshelf",
      "Recipe box": "Recipes",
      "Edit entry": "Journal entry",
    };
    const elements = all(
      "aside :is(button,summary,span),#content :is(h1,h2,h3,summary),#appPageTitle,#title",
    );
    for (const n of elements)
      for (const child of [...n.childNodes])
        if (child.nodeType === 3 && map[child.textContent.trim()])
          child.textContent = map[child.textContent.trim()];
  }
  function polishOriginal() {
    normalizeLabels();
    if (page === "Exercise") {
      all("#content .card").forEach((p, i) => {
        if (p.dataset.mrDone) return;
        p.dataset.mrDone = "1";
        const h = p.querySelector("h2");
        if (!h) return;
        const title = h.textContent;
        const d = disclosure(title, "exercise:" + i);
        h.remove();
        d.append(...p.childNodes);
        p.append(d);
      });
      all("#content p").forEach((n) => {
        if (/Work toward a (lower|higher) weight/.test(n.textContent))
          n.textContent = n.textContent.replace(
            /Work toward a (lower|higher) weight/,
            "Progress toward goal",
          );
      });
    }
    if (page === "Time for You") {
      const browse = all("#content details").find((x) =>
        /Browse ideas/.test(x.querySelector("summary")?.textContent || ""),
      );
      if (browse && !browse.dataset.mrFold) {
        browse.dataset.mrFold = "joy-browse";
        browse.open = state.redesignFolds?.["joy-browse"] ?? false;
      }
      all(".joy-tile").forEach((tile) => {
        if (tile.dataset.mrMenu) return;
        const actions = [...tile.querySelectorAll("button")].filter(
          (b) => !/Choose/.test(b.textContent),
        );
        if (actions.length) {
          const d = menu(actions.map((b) => [b.textContent, () => b.click()]));
          tile.append(d);
          actions.forEach((b) => (b.hidden = true));
        }
        tile.dataset.mrMenu = "1";
      });
    }
    if (mealReturn && page === "Calorie Log" && !$("#mrMealBack")) {
      const b = button("Back to Meal Planner", () => go("Meal Planner"));
      b.id = "mrMealBack";
      $("#content").prepend(b);
    }
  }
  // Theme-independent disclosure persistence also covers existing Finance and Bible sections.
  document.addEventListener(
    "toggle",
    (event) => {
      const d = event.target;
      if (
        !(d instanceof HTMLDetailsElement) ||
        !d.isConnected ||
        d.closest(".mr-menu,.bre-task-menu,.finance-add-menu,.cf-row-menu,.cf-add-menu") ||
        d.dataset.mrFold
      )
        return;
      if (d.closest("#content") && d.querySelector(":scope > summary")) {
        const key =
          "legacy:" +
          page +
          ":" +
          (d.id ||
            d.querySelector("summary").textContent.replace(/\s*·.*$/, ""));
        (state.redesignFolds ??= {})[key] = d.open;
        save();
      }
    },
    true,
  );
  function restoreFolds() {
    all(
      "#content details:not(.mr-menu):not(.cf-row-menu):not(.cf-add-menu)",
    ).forEach((d) => {
      if (d.dataset.mrFold) return;
      const s = d.querySelector(":scope > summary");
      if (!s) return;
      const key =
        "legacy:" + page + ":" + (d.id || s.textContent.replace(/\s*·.*$/, ""));
      if (Object.hasOwn(state.redesignFolds || {}, key))
        d.open = state.redesignFolds[key];
    });
  }
  function exercise(root) {
    const m = (state.exercisePlanner ??= {}),
      library = window.DashboardWorkoutLibrary?.workouts || [],
      p = panel("Exercise", "Movement and progress at your pace.");
    const weight = disclosure("Weight check-in", "weight-checkin", [], true),
      f = node("form", undefined, "mr-line");
    const inputs = {};
    for (const [key, label, type, value] of [
      ["current", "Current weight", "number", m.current],
      ["target", "Goal weight", "number", m.target],
      ["date", "Date", "date", day()],
    ]) {
      const [l, i] = field(label, type, value);
      i.required = true;
      if (type === "number") {
        i.min = 0.1;
        i.step = 0.1;
      }
      f.append(l);
      inputs[key] = i;
    }
    const submit = node("button", "Save", "primary");
    f.append(submit);
    f.onsubmit = (e) => {
      e.preventDefault();
      change("Save weight check-in", () => {
        m.history ??= [];
        const v = {
          date: inputs.date.value,
          weight: Number(inputs.current.value),
        };
        m.history = m.history.filter((x) => x.date !== v.date);
        m.history.push(v);
        m.history.sort((a, b) => b.date.localeCompare(a.date));
        m.current = String(m.history[0].weight);
        m.target = inputs.target.value;
      });
    };
    weight.append(f);
    const history = [...(m.history || [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    if (m.current && m.target) {
      const first = history[0]?.weight || Number(m.current),
        current = Number(m.current),
        goal = Number(m.target),
        progress = Math.abs(goal - first)
          ? Math.min(
              100,
              Math.max(
                0,
                100 * (1 - Math.abs(goal - current) / Math.abs(goal - first)),
              ),
            )
          : 100;
      weight.append(
        node(
          "p",
          "Current " +
            current +
            " · Goal " +
            goal +
            " · Change since first check-in " +
            (current - first).toFixed(1) +
            " · Remaining difference " +
            Math.abs(goal - current).toFixed(1),
        ),
      );
      const bar = node("progress");
      bar.max = 100;
      bar.value = progress;
      bar.setAttribute("aria-label", "Progress toward goal");
      weight.append(bar);
    }
    weight.append(
      disclosure(
        "Weight history · " + history.length,
        "weight-history",
        history
          .slice()
          .reverse()
          .map((x) =>
            compact(
              { title: dateText(x.date) },
              x.weight + " lb",
              menu([
                [
                  "Edit",
                  () =>
                    editForm(
                      "Edit weight check-in",
                      [
                        ["date", "Date", "date", x.date, [], true],
                        ["weight", "Weight", "number", x.weight, [], true],
                      ],
                      (v) => {
                        if (v.weight <= 0)
                          throw Error("Enter a positive weight.");
                        change("Edit weight check-in", () => {
                          Object.assign(x, v);
                          m.history.sort((a, b) =>
                            b.date.localeCompare(a.date),
                          );
                          m.current = String(m.history[0]?.weight || "");
                        });
                      },
                    ),
                ],
                [
                  "Delete",
                  () => {
                    if (confirm("Delete this weight check-in?"))
                      change("Delete check-in", () => {
                        m.history = m.history.filter((y) => y !== x);
                        m.current = String(m.history[0]?.weight || "");
                      });
                  },
                ],
              ]),
            ),
          ),
      ),
    );
    p.append(weight);
    const currentView =
        view === "Workout library" ? "Workout library" : "My routine",
      routine = disclosure(currentView, "exercise-routine", [], true);
    routine.append(
      tabs(["My routine", "Workout library"], currentView, (v) => {
        view = v;
        render();
      }),
    );
    const categories = [
      "All",
      "Yoga",
      "Stretching",
      "Legs",
      "Arms and shoulders",
      "Core and stomach",
      "Cardio",
      "Back",
      "Glutes and thighs",
      "Balance",
      "Full body",
    ];
    const [cl, category] = field(
      "Category",
      "select",
      state.exerciseCategory || "All",
      categories,
    );
    category.onchange = () => {
      state.exerciseCategory = category.value;
      save();
      draw();
    };
    const host = node("div", undefined, "mr-recipe-grid");
    routine.append(cl, search("Search workouts and exercises", draw), host);
    function draw() {
      host.replaceChildren();
      const selected = m.workouts || [];
      const matches = (w) =>
        category.value === "All" ||
        (w.categories || []).some(
          (c) =>
            c.replace("&", "and").toLowerCase() ===
            category.value.toLowerCase(),
        );
      const list = library.filter(
        (w) =>
          (currentView === "Workout library" || selected.includes(w.id)) &&
          matches(w) &&
          (w.name + " " + w.steps.join(" "))
            .toLowerCase()
            .includes(query.toLowerCase()),
      );
      for (const w of list) {
        const c = node("article", undefined, "mr-recipe");
        if (w.image)
          c.append(
            image(
              "https://assets.nhs.uk/nhsuk-cms/images/" +
                w.image +
                ".width-320.jpg",
              w.alt || w.name,
            ),
          );
        else c.append(node("div", "◌", "mr-food-placeholder"));
        c.append(
          node("h3", w.name),
          node("small", (w.categories || []).join(" · ")),
          node("p", w.steps.join(" ")),
          button(
            selected.includes(w.id) ? "In my routine" : "Add to routine",
            () =>
              change("Update routine", () => {
                m.workouts = selected.includes(w.id)
                  ? selected.filter((x) => x !== w.id)
                  : [...selected, w.id];
              }),
          ),
          menu([
            [
              "Completed today",
              () =>
                editForm(
                  "Record workout",
                  [["minutes", "Minutes", "number", 10, [], true]],
                  (v) => {
                    if (v.minutes <= 0)
                      throw Error("Enter minutes greater than zero.");
                    change("Record workout", () => {
                      (m.activity ??= []).push({
                        id: id(),
                        name: w.name,
                        date: day(),
                        minutes: v.minutes,
                      });
                    });
                  },
                ),
            ],
            [
              "Remove from routine",
              () => {
                if (confirm("Remove this workout from your routine?"))
                  change(
                    "Remove workout",
                    () => (m.workouts = selected.filter((x) => x !== w.id)),
                  );
              },
            ],
          ]),
        );
        host.append(c);
      }
      if (!list.length)
        host.append(
          empty(
            "Choose exercises in the Workout library to build your routine.",
          ),
        );
    }
    draw();
    p.append(
      routine,
      disclosure("Exercise guidance", "exercise-guidance", [
        node(
          "p",
          "Build up at your pace. Choose movement you enjoy and can repeat comfortably.",
        ),
      ]),
    );
    const recent = m.activity || [],
      week = shift(day(), -6);
    p.append(
      disclosure("Recent activity", "workout-activity", [
        node(
          "p",
          recent
            .filter((x) => x.date >= week)
            .reduce((n, x) => n + x.minutes, 0) + " minutes this week",
        ),
        ...recent
          .slice()
          .reverse()
          .map((x) =>
            compact(
              x,
              dateText(x.date) + " · " + x.minutes + " minutes,",
              menu([["Delete", () => removeItem(recent, x, "workout record")]]),
            ),
          ),
      ]),
    );
    root.append(p);
  }
  function joys(root) {
    const api = window.DashboardJoy;
    if (!api) { root.append(empty("Reopen Little Joys to load your ideas.")); return; }
    const m = api.model();
    const categories = ["Beauty and style", "Cozy", "Creative", "Music", "Outdoors", "Relaxation", "Social", "Spiritual", "Personal", "Play"];
    const categoryName = x => ({beauty:"Beauty and style",rest:"Relaxation",faith:"Spiritual",outside:"Outdoors",outdoors:"Outdoors",creative:"Creative",music:"Music",social:"Social",play:"Play",cozy:"Cozy",personal:"Personal",spiritual:"Spiritual"}[String(x.category).toLowerCase()] || x.category || "Personal");
    const minutes = x => x.minutes || (x.kind === "short" ? 10 : 30);
    const metadata = x => categoryName(x) + " · " + minutes(x) + " minutes";
    const active = () => m.activities.filter(x => x.enabled !== false && !x.hidden);
    const p = panel("Little Joys", "Choose something small that could make today feel better.");
    p.classList.add("mr-joy-page");
    const feature = node("article", undefined, "mr-joy-feature"), host = node("div", undefined, "mr-joy-grid");
    let featured = active().find(x=>x.id===m.featuredIdea) || active()[0];
    function editor(x) {
      editForm(x ? "Edit idea" : "Add an idea", [
        ["name","Idea title","text",x?.name,[],true],
        ["description","Description","textarea",x?.description],
        ["category","Category","select",x ? categoryName(x) : "Personal",categories],
        ["minutes","Time length","select",String(x ? minutes(x) : 10),[["5","Quick break"],["10","10 minutes"],["30","30 minutes"],["60","Longer"]]],
        ["image","Optional image or icon","text",x?.image]
      ], v => change("Save idea",()=>{
        const values={...v,minutes:Number(v.minutes),kind:Number(v.minutes)<=10?"short":"long"};
        if(x) Object.assign(x,values); else m.activities.push({id:id(),...values,enabled:true,custom:true});
      }), "Save idea");
    }
    function choose(x) {
      change("Choose idea",()=>{
        m.featuredIdea=x.id;
        m.pending={activityId:x.id,name:x.name,kind:x.kind,category:x.category,before:null,startedAt:now()};
        (m.history ??= []).push({id:id(),at:now(),type:"chosen",activity:x.name,activityId:x.id,category:x.category,kind:x.kind});
      });
    }
    function actions(x) { return menu([
      ["Choose",()=>choose(x)],
      ["Choose with optional check-in",()=>api.choose(x)],
      [x.favorite?"Unfavorite":"Add to favorites",()=>change("Favorite idea",()=>x.favorite=!x.favorite)],
      ["Edit",()=>editor(x)],
      ["Duplicate",()=>change("Duplicate idea",()=>m.activities.push({...structuredClone(x),id:id(),name:x.name+" copy",custom:true,hidden:false}))],
      [x.custom?"Delete":"Hide idea",()=>{if(x.custom){if(confirm("Delete this custom idea?"))change("Delete idea",()=>m.activities.splice(m.activities.indexOf(x),1));}else change("Hide idea",()=>x.hidden=true);}]
    ],"Options for "+x.name); }
    function card(x) {
      const c=node("article",undefined,"mr-joy-card");
      c.append(actions(x),node("h3",x.name),node("small",metadata(x)));
      if(x.description)c.append(node("p",x.description));
      c.append(button("Choose",()=>choose(x)));return c;
    }
    function show(x) {
      feature.replaceChildren();featured=x;
      if(!x){feature.append(empty("Add an idea to get started."));return;}
      const chosen=m.pending?.activityId===x.id;
      feature.append(actions(x),node("small",metadata(x)),node("h3",x.name));
      if(x.description)feature.append(node("p",x.description));
      if(chosen){const status=node("p","Chosen — added to Activity history.","mr-save-status");status.setAttribute("role","status");feature.append(status);}
      feature.append(line(button(chosen?"Do it again":"Choose this idea",()=>choose(x),true),
        chosen?button("Choose another",surprise):null,
        chosen?button(x.favorite?"Unfavorite":"Mark as favorite",()=>change("Favorite idea",()=>x.favorite=!x.favorite)):null,
        chosen?button("I did this",()=>api.completePending()):null,
        chosen?button("Let this one go",()=>change("Cancel chosen idea",()=>m.pending=null)):null));
      if(m.pending && !chosen) feature.append(line(node("small","In progress: "+m.pending.name),button("Complete activity",()=>api.completePending())));
    }
    function surprise(){const list=active().filter(x=>x!==featured);const x=list[Math.floor(Math.random()*list.length)]||active()[0];if(x){m.featuredIdea=x.id;save();}show(x);}
    const favoritesList=m.activities.filter(x=>x.favorite&&!x.hidden);
    const favorites=disclosure("Favorites · "+favoritesList.length,"joy-favorites",favoritesList.length?favoritesList.map(x=>compact({...x,title:"♡ "+x.name},metadata(x),actions(x))):[empty("No favorite ideas yet.")]);
    p.querySelector(".mr-heading").append(line(button("Surprise me",surprise,true),button("Favorites",()=>{favorites.open=true;favorites.scrollIntoView({behavior:"smooth",block:"nearest"});}),button("Add an idea",()=>editor())));
    const browse=disclosure("Browse ideas","joy-browse",[],false);
    const [fl,filter]=field("Time","select","",[["","Any time"],["5","Quick break"],["10","10 minutes"],["30","30 minutes"],["60","Longer"]]);
    const [cl,cat]=field("Category","select","",[["","All categories"],...new Set([...categories,...m.activities.map(categoryName)])]);
    function draw(){host.replaceChildren();const list=active().filter(x=>[x.name,x.description,categoryName(x)].join(" ").toLowerCase().includes(query.toLowerCase())&&(!cat.value||categoryName(x)===cat.value)&&(!filter.value||(filter.value==="5"?minutes(x)<=5:filter.value==="60"?minutes(x)>30:minutes(x)===Number(filter.value))));host.append(...(list.length?list.map(card):[empty("No ideas match your filters.")]));}
    filter.onchange=draw;cat.onchange=draw;
    const searchLabel=node("label","Search ideas");searchLabel.append(search("Search ideas",draw));
    browse.append(searchLabel,line(fl,cl),host);
    const hidden=m.activities.filter(x=>x.hidden);
    if(hidden.length)browse.append(disclosure("Hidden ideas · "+hidden.length,"joy-hidden",hidden.map(x=>compact(x,"",button("Restore",()=>change("Restore idea",()=>x.hidden=false))))));
    const records=[...m.completed.map(x=>({...x,displayDate:x.completedAt,status:"Completed"})),...m.history.filter(x=>x.type==="chosen").map(x=>({...x,name:x.activity,displayDate:x.at,status:"Chosen"}))].sort((a,b)=>String(b.displayDate).localeCompare(String(a.displayDate)));
    const history=disclosure("Activity history · "+records.length,"joy-history",records.length?records.map(x=>compact(x,dateText(x.displayDate)+" · "+categoryName(x)+" · "+x.status,menu([["View activity",()=>{const idea=m.activities.find(a=>a.id===x.activityId||a.name===x.name);if(idea){show(idea);feature.scrollIntoView({behavior:"smooth"});}}]]))):[empty("Choose an idea and it will appear here.")]);
    p.append(feature,browse,favorites,history);show(featured);draw();root.append(p);
  }
  const renderers = {
    Overview: home,
    Projects: projects,
    "Quick notes": (r) => notes(r),
    "Brain Dump": brainDump,
    "Shopping List": grocery,
    Journal: journal,
    Calendar: calendar,
    Blog: blog,
    "Habit Tracker": habits,
    Chores: chores,
    Recipes: recipes,
    "Meal Planner": meals,
    Collections: collections,
    "Packing Checklist": packing,
    "Focus timer": unwind,
    Exercise: exercise,
    "Time for You": joys,
  };
  const previousGo = go;
  go = function (p) {
    p = aliases[p] || p;
    return previousGo(p);
  };
  const previousRender = render;
  render = function () {
    const target = page,
      changed = lastPage !== target || lastOwner !== state;
    if (changed) {
      if(target==="Habit Tracker")HabitGlass.reset();
      thoughts = {open:false,search:"",filter:"All",message:""};
      PlannerGlass.close(null);
      if (lastOwner !== state) {
        selectedCollection = null;
        selectedTrip = null;
        week = 0;

        mealReturn = false;
      }
      if (
        lastPage === "Focus timer" &&
        state.masterFocus &&
        !state.masterFocus.flexible &&
        !state.masterFocus.settings.continuePages &&
        state.masterFocus.end
      ) {
        state.masterFocus.remaining = Math.max(
          0,
          state.masterFocus.end - Date.now(),
        );
        state.masterFocus.end = 0;
        save();
      }
      query = "";
      view = "";
      opened = null;
      lastPage = target;
      lastOwner = state;
    }
    const managed = renderers[target];
    if (managed) page = "Quick notes";
    try {
      previousRender();
    } finally {
      page = target;
    }
    if (managed) {
      const root = $("#content");
      root.replaceChildren();
      root.classList.add("mr-content");
      managed(root);
      const action = undoByOwner.get(state);
      if (action && target !== "Overview") {
        const undoButton = button("Undo " + action.label, undo);
        undoButton.classList.add("mr-page-undo");
        const host=root.querySelector(".hg-nav,.ocean-tools,.mg-actions,.rose-actions,.pl-tools,.pl-editor .mr-line,.mr-heading");
        if(host)host.append(undoButton);else root.prepend(undoButton);
      }
    } else $("#content")?.classList.remove("mr-content");
    document.body.dataset.glowPage = target;
    const label = target === 'Finances' && window.dashboardFinanceTitle ? window.dashboardFinanceTitle() : names[target] || target;
    for (const selector of ["#appPageTitle", "#title"]) {
      const n = $(selector);
      if (n) n.textContent = label;
    }
    if ($("#description")) $("#description").textContent = "";
    window.DashboardSidebar?.organize();
    all("aside [data-page]").forEach((b) => {
      b.classList.toggle("active", b.dataset.page === target);
    });
    polishOriginal();
    for(const h of all("#content .mr-heading>h2,#content>h1,#content>.card>h2,#content>.card>.cardhead>h2")){
      if([label,target].includes(h.textContent.trim())){
        const parent=h.parentElement;h.remove();
        if(parent.matches(".mr-heading,.cardhead")&&!parent.children.length&&!parent.textContent.trim())parent.remove();
      }
    }
    restoreFolds();
    applyRegions();
    tickTimer();
    return undefined;
  };
  window.MasterRedesign = {
    render,
    change,
    undo,
    eventEditor,
    version: "2026-11-27",
  };
  window.addEventListener("dashboard:account-changing", () => {
    all("dialog.mr-dialog[open]").forEach((d) => d.close());
    $("#masterMiniTimer")?.remove();
  });
  window.addEventListener("dashboard:data-applied", () => {
    lastOwner = null;
    render();
  });
  const regionNames = [
    "Sidebar",
    "Top bar",
    "Bottom bar",
    "Body",
    "Containers",
    "Accent", "Accent end", "Dashboard title", "Username", "Time", "Date",
  ];
  const regionSheet = node("style");
  regionSheet.id = "masterRegionStyles";
  document.head.append(regionSheet);
  function captureTheme() {
    const b = getComputedStyle(document.body),
      main = $("body > main"),
      bar = $("#appMobileHeader"),
      side = $("body > aside");
    const prop = (name, fallback) =>
      b.getPropertyValue(name).trim() || fallback;
    const panel = prop(
        "--theme-page-panel",
        prop("--panel-color", prop("--card-bg", "#f4edff")),
      ),
      ink = prop("--theme-panel-text", prop("--ink", "#302344")),
      accent = prop("--theme-active-start", prop("--accent", "#7362ac"));
    const read = (n) => {
      const c = getComputedStyle(n || document.body);
      return {
        background: c.background,
        color: c.color,
        border: c.borderColor,
      };
    };
    return {
      Sidebar: read(side),
      "Top bar": read(bar),
      "Bottom bar": read($(".glow-bottom-nav") || bar),
      Body: { background: prop("--theme-background", "#f4edff"), color: ink },
      Containers: {
        background: panel,
        color: readable(panel),
        border: prop("--line", "#ada0c4"),
        accent,
      },
      Text: { color: ink },
      Accent: { color: accent },
      "Accent end": { color: prop("--theme-active-end", accent) },
      "Dashboard title": { color: read($("#appPageTitle")).color },
      Username: { color: read($(".peter-profile-name")).color },
      Time: { color: read($(".peter-profile-time")).color },
      Date: { color: read($(".peter-profile-date")).color },
      theme: document.body.dataset.dashboardTheme,
    };
  }
  function sampleTheme(theme, custom) {
    const old = regionSheet.textContent;
    regionSheet.textContent = "";
    const result = window.DashboardThemeCatalog.preview(
      theme,
      custom,
      captureTheme,
    );
    regionSheet.textContent = old;
    return result;
  }
  function readable(background) {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f4edff";
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1, 1);
    const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0,3).map(v => {
      v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    });
    const l = rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
    return l > .179 ? "#161822" : "#ffffff";
  }
  // Read the theme's artwork before Home surfaces are painted over it.
  function applyHomeArtwork() {
    const body = document.body;
    const candidates = [
      getComputedStyle(body),
      document.querySelector('#appMobileHeader') && getComputedStyle(document.querySelector('#appMobileHeader'), '::before'),
      document.querySelector('#appMobileHeader') && getComputedStyle(document.querySelector('#appMobileHeader')),
      document.querySelector('body > aside') && getComputedStyle(document.querySelector('body > aside')),
    ];
    const source = candidates.find(c => c && /url\(/i.test(c.backgroundImage) && !/svg|gradient/i.test(c.backgroundImage) && /\.(?:png|jpe?g|webp|avif|gif)|data:image\/(?:png|jpeg|webp)/i.test(c.backgroundImage));
    const oz = body.dataset.dashboardTheme === 'oz' && !body.hasAttribute('data-midnight-glitter');
    const image = oz ? 'url("./oz-landscape.webp")' : source?.backgroundImage;
    body.toggleAttribute('data-home-artwork', Boolean(image));
    body.style.setProperty('--home-artwork', image || 'none');
    body.style.setProperty('--home-artwork-size', oz ? 'cover' : source?.backgroundSize || 'cover');
    body.style.setProperty('--home-artwork-position', oz ? 'center 34%' : source?.backgroundPosition || 'center');
    body.style.setProperty('--home-artwork-repeat', oz ? 'no-repeat' : source?.backgroundRepeat || 'no-repeat');
  }
  function applyRegions() {
    if (window.GlowThemeStudio.apply() && !state.redesignAppearance.studio.inheritLegacy) {
      regionSheet.textContent = "";
      for (const key of ["--mr-panel","--mr-ink","--mr-line","--mr-accent","--mr-action-ink"]) document.body.style.removeProperty(key);
      return;
    }
    const selectedTheme = state.redesignAppearance?.selectedTheme;
    if (selectedTheme && window.DashboardThemeCatalog.get().theme !== selectedTheme)
      window.DashboardThemeCatalog.setSparkles({theme: selectedTheme, custom: state.redesignAppearance.custom});
    applyHomeArtwork();
    const saved = state.redesignAppearance?.regions;
    if (!saved) {
      regionSheet.textContent = "";
      for (const key of ["--mr-panel","--mr-line","--mr-accent","--mr-action-ink"]) document.body.style.removeProperty(key);
      const bg = getComputedStyle(document.body).getPropertyValue("--theme-page-panel").trim() || "#f4edff";
      document.body.style.setProperty("--mr-ink", readable(bg));
      return;
    }
    const rule = (selector, p) => {
      if (!p) return "";
      return (
        selector +
        "{" +
        (p.background ? "background:" + p.background + "!important;" : "") +
        (p.color ? "color:" + p.color + "!important;" : "") +
        (p.border ? "border-color:" + p.border + "!important;" : "") +
        "}"
      );
    };
    const colors = saved.Containers || {},
      ink = readable(colors.background || getComputedStyle(document.body).getPropertyValue("--theme-page-panel").trim() || "#f4edff");
    const safeColor = (v, fallback) =>
      CSS.supports("color", v || "") ? v : fallback;
    document.body.style.setProperty(
      "--mr-panel",
      safeColor(colors.background, "#f4edff"),
    );
    document.body.style.setProperty("--mr-ink", safeColor(ink, readable(safeColor(colors.background, "#f4edff"))));
    document.body.style.setProperty(
      "--mr-line",
      safeColor(colors.border, "#ada0c4"),
    );
    document.body.style.setProperty(
      "--mr-accent",
      safeColor(saved.Accent?.color || colors.accent, "#7362ac"),
    );
    document.body.style.setProperty("--mr-action-ink", readable(safeColor(saved.Accent?.color || colors.accent, "#7362ac")));
    regionSheet.textContent =
      rule(
        "html body.glow-redesign:is(body,#masterTheme):is(body,#masterColors):is(body,#masterAreas)>aside",
        saved.Sidebar,
      ) +
      rule(
        "html body.glow-redesign:is(body,#masterTheme):is(body,#masterColors):is(body,#masterAreas) #appMobileHeader",
        saved["Top bar"],
      ) +
      rule(
        "html body.glow-redesign:is(body,#masterTheme):is(body,#masterColors):is(body,#masterAreas) .glow-bottom-nav,html body.glow-redesign .app-bottom-nav",
        saved["Bottom bar"],
      ) +
      rule(
        "html body.glow-redesign:is(body,#masterTheme):is(body,#masterColors):is(body,#masterAreas)>main",
        saved.Body,
      ) +
      rule("html body.glow-redesign .peter-profile-time", saved.Time) +
      rule("html body.glow-redesign .peter-profile-date", saved.Date) +
      rule("html body.glow-redesign #appPageTitle,html body.glow-redesign #title", saved["Dashboard title"] || saved["Shell text"]) +
      rule("html body.glow-redesign .peter-profile-name", saved.Username) +
      (saved.Accent ? "html body.glow-redesign>aside button.active,html body.glow-redesign>aside button[aria-current=page]{background:linear-gradient(120deg," + safeColor(saved.Accent.color,"#7362ac") + "," + safeColor(saved["Accent end"]?.color,saved.Accent.color) + ")!important}" : "");
  }
  function openThemes() {
    window.GlowThemeStudio.open(captureTheme);
  }
  if (window.DashboardThemes) window.DashboardThemes.open = openThemes;
  document.getElementById("dashboardThemes")?.remove();
  // Keep shell theme controls pointing at the unified editor.
  document.addEventListener(
    "click",
    (event) => {
      const b = event.target.closest("button");
      if (
        b &&
        (/^(Themes|Theme Studio)$/.test(b.textContent.trim()) ||
          b.getAttribute("aria-label") === "Themes")
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openThemes();
      }
    },
    true,
  );
  render();
})();
