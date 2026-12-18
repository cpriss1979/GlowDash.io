window.RoseDiary = (() => {
  // Unsaved work follows its owner across ordinary dashboard repaints.
  const sessions = new WeakMap();
  const dateOf = key => new Date(key+"T12:00:00");
  const fullDate = key => dateOf(key).toLocaleDateString("en-US",{dateStyle:"full"});
  const moods = ["Happy","Calm","Grateful","Hopeful","Tired","Sad","Anxious","Other"];

  async function thumbnail(file,wide) {
    const bitmap=await createImageBitmap(file);
    try {
      const canvas=document.createElement("canvas");
      canvas.width=wide?460:180;
      canvas.height=wide?270:150;
      const scale=Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height);
      const w=bitmap.width*scale,h=bitmap.height*scale;
      canvas.getContext("2d").drawImage(bitmap,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
      return canvas.toDataURL("image/jpeg",.76);
    } finally {bitmap.close()}
  }

  function paint(root,{node,button,line,menu,compact,change,day,id,now,preview}) {
    const owner=state;
    const session=sessions.get(owner)||{date:day(),month:day().slice(0,7)};
    sessions.set(owner,session);
    const entries=()=>owner.journal||[];
    const current=()=>session.edit!=null&&entries().find(x=>x.id===session.edit);
    const record=current();
    const draft=session.draft||{title:record?.title||"",text:record?.text||"",mood:record?.mood||"",date:session.date};
    const date=session.date;
    const thanks=owner.journalGratitude?.[date]||[];
    const diary=node("section",undefined,"rose-diary");
    const book=node("div",undefined,"rose-book");
    const left=node("section",undefined,"rose-left"), right=node("section",undefined,"rose-right");
    book.append(left,right);
    diary.append(book);
    root.append(diary);
    const active=()=>owner===state&&diary.isConnected;
    function select(key,entry){
      if(!active())return;
      if(session.draft&&!confirm("Discard unsaved diary changes?"))return;
      Object.assign(session,{list:null,date:key,month:key.slice(0,7),edit:entry?.id,draft:null});
      render();
      const editor=root.querySelector(".rose-right");
      if(entry&&editor?.offsetTop>0)editor.scrollIntoView({block:"start"});
    }
    function commit(label,mutate){
      if(!active())return;
      change(label,mutate);
    }
    const newEntry=button("",()=>{select(date);root.querySelector(".rose-title")?.focus()});
    newEntry.ariaLabel="New entry";newEntry.type="button";
    newEntry.className="rose-new";
    const form=node("form",undefined,"rose-writing");
    const title=node("input",undefined,"rose-title"),writing=node("textarea");
    title.placeholder="Entry title";title.value=draft.title;title.setAttribute("aria-label","Entry title");
    writing.placeholder="Dear diary…";writing.value=draft.text;writing.required=true;
    writing.setAttribute("aria-label","Writing");
    const chosen=node("label",undefined,"rose-date");
    const picker=node("input");picker.type="date";picker.dataset.usDatePicker="true";
    picker.value=date;picker.setAttribute("aria-label","Entry date");
    picker.onclick=()=>picker.showPicker?.();
    picker.onchange=()=>{if(picker.value)select(picker.value);else picker.value=date};
    chosen.append(picker);
    const mood=node("select");mood.setAttribute("aria-label","Feeling");
    mood.add(new Option("Select feeling",""));
    for(const name of new Set([...moods,draft.mood].filter(Boolean)))mood.add(new Option(name,name));
    mood.value=draft.mood;
    function remember(){
      Object.assign(draft,{title:title.value,text:writing.value,mood:mood.value});
      session.draft=draft;
    }
    title.oninput=writing.oninput=mood.onchange=remember;
    const tools=node("div",undefined,"rose-format");
    function preference(key,value){
      commit("writing preference",()=>{(owner.journalWriting??={})[key]=value});
    }
    const prefs=owner.journalWriting||{};
    for(const [label,key,values] of [
      ["Font","fontFamily",["RoseScript","serif","sans-serif","cursive"]],
      ["Size","fontSize",["18px","16px","20px","24px"]],
      ["Spacing","lineHeight",["1.5","1.8","2"]]
    ]){
      const control=node("select");control.setAttribute("aria-label",label);
      for(const v of new Set([...values,prefs[key]].filter(Boolean)))control.add(new Option(v==="RoseScript"?"Diary":v,v));
      control.value=prefs[key]||values[0];
      writing.style.setProperty(key.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()),control.value,"important");
      control.onchange=()=>preference(key,control.value);
      tools.append(control);
    }
    const color=node("input");color.type="color";color.value=prefs.color||"#102560";
    color.setAttribute("aria-label","Writing color");color.onchange=()=>preference("color",color.value);
    writing.style.setProperty("color",color.value,"important");
    tools.append(color);
    const submit=node("button","Save Entry");submit.type="submit";
    const access=button("Favorite entries",()=>showList("favorites"));
    access.type="button";access.className="rose-access";
    const actions=line(access,submit);actions.className="rose-actions";
    const feeling=node("div",undefined,"rose-feeling");
    const leaf=node("span");
    leaf.innerHTML='<svg viewBox="0 0 40 40" width="100%" aria-hidden="true"><path d="M3 38Q9 23 26 15M10 28C2 9 27 9 37 3Q32 30 10 28Z" fill="none" stroke="#762819" stroke-width="1.8"/></svg>';
    const favorite=()=>draft.pinned??record?.pinned??record?.favorite??false;
    const heart=button("",()=>{
      const value=!favorite();
      if(record)commit("pin",()=>{record.pinned=value;if("favorite" in record)record.favorite=value});
      else {draft.pinned=value;remember();updateHeart()}
    });
    function updateHeart(){
      heart.textContent=favorite()?"♥":"♡";
      heart.setAttribute("aria-pressed",String(favorite()));
    }
    heart.className="rose-heart";heart.type="button";heart.ariaLabel="Favorite entry";updateHeart();
    feeling.append(leaf,mood,heart,newEntry);
    tools.setAttribute("role","group");
    tools.setAttribute("aria-label","Writing preferences");
    for(const [i,name] of ["Font","Size","Spacing","Ink"].entries()){
      const field=node("label",name);
      field.append(tools.firstElementChild);
      tools.append(field);
    }
    const divider=node("div","────  ♡  ────","rose-title-divider");
    divider.setAttribute("aria-hidden","true");
    form.append(feeling,title,divider,writing,actions);
    form.onsubmit=e=>{
      e.preventDefault();
      if(!active()||!writing.value.trim())return;
      if(session.edit&&!current()){alert("This entry is no longer available. Start a new entry to save your writing.");return}
      const values={date,title:title.value,text:writing.value,mood:mood.value,updatedAt:now()};
      const savedId=session.edit||id();
      const previous={...session};
      commit("journal entry",()=>{
        if(current())Object.assign(current(),values);
        else (owner.journal??=[]).push({id:savedId,pinned:favorite(),...values});
        Object.assign(session,{edit:savedId,date:values.date,month:values.date.slice(0,7),draft:null});
      });
      if(active())Object.assign(session,previous);
    };
    const name=String(owner.profile?.displayName||owner.myGlow?.name||window.DashboardSyncBridge?.accountDisplayName||"").trim().split(/\s+/)[0];
    const headingText=name?name+"’s Journal":"My Journal";
    const script=node("div",headingText,"rose-script");
    script.title=headingText;
    left.append(script);
    const extra=node("details",undefined,"rose-extra");
    extra.append(node("summary","Additional diary photo"));

    const strip=node("div",undefined,"rose-strip");
    left.append(strip);
    for(let i=0;i<4;i++){
      const photo=node("label",undefined,"rose-photo"),file=node("input");
      file.type="file";file.accept="image/jpeg,image/png,image/webp";
      file.setAttribute("aria-label","Replace diary photo "+(i+1));
      const src=owner.journalPhotos?.[i];
      if(src?.startsWith("data:image/jpeg;base64,")){
        const image=node("img");image.src=src;image.alt="Diary photo "+(i+1);photo.append(image);
      }else photo.append(node("span",i===3?"＋ Photo":"＋"));
      file.onchange=async()=>{
        if(!file.files.length)return;
        try{
          const data=await thumbnail(file.files[0],i===3);
          if(active())commit("diary photo",()=>{(owner.journalPhotos??={})[i]=data});
        }catch{if(active())alert("Unable to read that image. Choose a JPEG, PNG or WebP photo.")}
      };
      photo.append(file);
      const slot=node("div",undefined,"rose-slot");
      slot.append(photo);
      if(src){
        const remove=button("×",()=>{
          if(confirm("Remove this diary photo?"))commit("remove diary photo",()=>{delete owner.journalPhotos[i]});
        });
        remove.ariaLabel="Remove diary photo "+(i+1);
        slot.append(remove);
      }
      (i===3?extra:strip).append(slot);
    }

    const calendar=node("section",undefined,"rose-calendar");
    const first=dateOf(session.month+"-01");
    const move=delta=>{
      session.month=localDate(new Date(first.getFullYear(),first.getMonth()+delta,1)).slice(0,7);
      render();
    };
    const prev=button("‹",()=>move(-1)),next=button("›",()=>move(1));
    prev.setAttribute("aria-label","Previous month");next.setAttribute("aria-label","Next month");
    chosen.prepend(node("strong",first.toLocaleDateString("en-US",{month:"long",year:"numeric"})));
    calendar.append(line(prev,chosen,next));
    const grid=node("div",undefined,"rose-days");
    for(const name of ["Su","Mo","Tu","We","Th","Fr","Sa"])grid.append(node("b",name));
    for(let i=0;i<first.getDay();i++)grid.append(node("span"));
    const count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    const marked=new Set(entries().filter(x=>!x.archived).map(x=>x.date));
    for(let i=1;i<=count;i++){
      const key=session.month+"-"+String(i).padStart(2,"0");
      const cell=button(String(i),()=>{
        const matches=entries().filter(x=>x.date===key&&!x.archived);
        if(matches.length>1)showList(key);
        else select(key,matches[0]);
      });
      cell.setAttribute("aria-label",fullDate(key)+(marked.has(key)?", saved entries":""));
      cell.setAttribute("aria-pressed",String(key===date));
      if(marked.has(key))cell.classList.add("has-writing");
      grid.append(cell);
    }
    calendar.append(grid);
    function showList(filter){
      session.list=filter;
      render();
    }
    right.append(form);
    left.append(calendar,tools);

    // Keep legacy slots and checkbox metadata intact. Only explicit edits change records.
    const gratitude=node("section",undefined,"rose-thanks");
    const list=node("div",undefined,"rose-blessings");
    function editBlessing(index){
      const item=thanks[index];
      const dialog=node("dialog",undefined,"rose-list rose-blessing-editor");
      const heading=item?"Edit blessing":"Add a blessing";
      dialog.ariaLabel=heading;
      const editor=node("form"), field=node("textarea");
      field.ariaLabel="Blessing";
      field.required=true;
      field.value=item?.text||"";
      const save=node("button","Save blessing");
      save.type="submit";
      const controls=line(button("Cancel",()=>dialog.close()),save);
      function update(remove){
        if(!active()||date!==session.date)return;
        const records=owner.journalGratitude?.[date]||[];
        if(item&&records[index]!==item)return;
        commit("blessing",()=>{
          const next=records.slice();
          if(remove)next.splice(index,1);
          else if(item)next[index]={...item,text:field.value.trim()};
          else next.push({text:field.value.trim()});
          (owner.journalGratitude??={})[date]=next;
        });
        const updated=root.querySelector(".rose-blessings");
        if(updated)updated.scrollTop=item?listScroll:updated.scrollHeight;
      }
      const listScroll=list.scrollTop;
      if(item)controls.prepend(button("Delete",()=>{
        if(confirm("Delete this blessing?"))update(true);
      }));
      editor.onsubmit=e=>{
        e.preventDefault();
        if(field.value.trim())update(false);
        else field.focus();
      };
      editor.append(node("h3",heading),field,controls);
      dialog.append(editor);
      dialog.onclose=()=>dialog.remove();
      diary.append(dialog);
      dialog.showModal();
      field.focus();
    }
    thanks.forEach((item,index)=>{
      if(!item?.text?.trim())return;
      const note=button(item.text,()=>editBlessing(index));
      note.className="rose-blessing";
      note.title="Edit blessing";
      note.style.cssText=writing.style.cssText;
      list.append(note);
    });
    const add=button("",()=>editBlessing());
    add.className="rose-add-blessing";
    add.ariaLabel="+ Add a blessing";
    gratitude.append(node("h3","In every thing give thanks"),node("small","1 Thessalonians 5:18"),list,add);
    left.append(gratitude);

    function row(x){
      const edit=()=>{select(x.date,x);root.querySelector(".rose-writing textarea")?.focus()};
      const pinned=x.pinned??x.favorite;
      const options=menu([
        ["Edit",edit],
        ["Change date",()=>{
          const field=node("input");
          field.type="date";field.value=x.date;field.ariaLabel="Move entry to date";
          field.onchange=()=>{
            if(field.value)commit("journal date",()=>{
              x.date=field.value;
              if(session.edit===x.id){
                session.date=x.date;session.month=x.date.slice(0,7);
              }
            });
          };
          if(session.draft){alert("Save your diary changes first.");return}
          options.replaceWith(field);
          field.focus();
        }],
        [pinned?"Unpin":"Pin",()=>commit("pin",()=>{x.pinned=!pinned;if("favorite" in x)x.favorite=x.pinned})],
        [x.archived?"Restore":"Archive",()=>commit("archive",()=>{x.archived=!x.archived})],
        ["Delete",()=>{
          if(!confirm("Delete this journal entry?"))return;
          commit("delete",()=>{
            owner.journal=entries().filter(item=>item!==x);
            if(session.edit===x.id){session.edit=null;session.draft=null;}
          });
        }]
      ],(x.title||"Journal entry")+" options");
      const item=compact({...x,title:(pinned?"♥ ":"")+(x.title||"Journal entry")},[x.date,x.mood,preview(x.text||"")].filter(Boolean).join(" · "),options);
      const copy=item.querySelector(".mr-copy");
      copy.querySelector("strong").onclick=edit;
      copy.prepend(button("Open",edit));
      return item;
    }
    if(!session.list)return;
    const dialog=node("dialog",undefined,"rose-list");
    const filter=session.list;
    const favorites=filter==="favorites";
    const heading=favorites?"Favorite entries":filter==="all"?"Entries":fullDate(filter);
    dialog.setAttribute("aria-label",heading);
    function dismiss(){
      session.list=null;
      dialog.close();
      access.focus();
    }
    const close=button("Close",dismiss);
    dialog.oncancel=dismiss;

    dialog.append(line(node("h3",heading),close));
    if(favorites)dialog.append(button("All entries",()=>showList("all")));
    else if(filter!=="all")dialog.append(button("New entry for this date",()=>select(filter)),button("All entries",()=>showList("all")));
    const sorted=entries().filter(x=>favorites?(x.pinned??x.favorite):filter==="all"||x.date===filter)
      .sort((a,b)=>Number(!!(b.pinned??b.favorite))-Number(!!(a.pinned??a.favorite))||String(b.date).localeCompare(String(a.date)));
    const saved=sorted.filter(x=>!x.archived);
    const archived=sorted.filter(x=>x.archived);
    if(!saved.length)dialog.append(node("p",favorites?"No favorites yet":"No saved entries"));
    const archive=node("details",undefined,"rose-archive");
    archive.open=!!session.archive;
    archive.ontoggle=()=>{if(active())session.archive=archive.open};
    archive.append(node("summary","Archived entries · "+archived.length),...archived.map(row));
    dialog.append(...saved.map(row));
    if(!favorites)dialog.append(archive);
    if(filter==="all")dialog.append(extra);
    // The dashboard injects Undo into the first action host after paint.
    const undoHost=node("div",undefined,"rose-actions");
    dialog.append(undoHost);
    diary.prepend(dialog);
    dialog.showModal();
  }
  return {paint};
})();
