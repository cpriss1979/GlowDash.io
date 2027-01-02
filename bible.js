(function(){
 const books=[['Genesis',50],['Exodus',40],['Leviticus',27],['Numbers',36],['Deuteronomy',34],['Joshua',24],['Judges',21],['Ruth',4],['1 Samuel',31],['2 Samuel',24],['1 Kings',22],['2 Kings',25],['1 Chronicles',29],['2 Chronicles',36],['Ezra',10],['Nehemiah',13],['Esther',10],['Job',42],['Psalms',150],['Proverbs',31],['Ecclesiastes',12],['Song of Solomon',8],['Isaiah',66],['Jeremiah',52],['Lamentations',5],['Ezekiel',48],['Daniel',12],['Hosea',14],['Joel',3],['Amos',9],['Obadiah',1],['Jonah',4],['Micah',7],['Nahum',3],['Habakkuk',3],['Zephaniah',3],['Haggai',2],['Zechariah',14],['Malachi',4],['Matthew',28],['Mark',16],['Luke',24],['John',21],['Acts',28],['Romans',16],['1 Corinthians',16],['2 Corinthians',13],['Galatians',6],['Ephesians',6],['Philippians',4],['Colossians',4],['1 Thessalonians',5],['2 Thessalonians',3],['1 Timothy',6],['2 Timothy',4],['Titus',3],['Philemon',1],['Hebrews',13],['James',5],['1 Peter',5],['2 Peter',3],['1 John',5],['2 John',1],['3 John',1],['Jude',1],['Revelation',22]];
 const chapters=books.flatMap(([name,n],b)=>Array.from({length:n},(_,i)=>({id:b+':'+(i+1),ref:name+' '+(i+1),book:b,chapter:i+1}))),valid=new Set(chapters.map(c=>c.id));
 const topics={Healing:['Psalm 147:3','Jeremiah 17:14','James 5:15'],Promises:['2 Corinthians 1:20','Joshua 21:45','Hebrews 10:23'],Prayer:['Matthew 6:9-13','Philippians 4:6-7','1 Thessalonians 5:17'],Love:['1 Corinthians 13','John 13:34-35','1 John 4:7-8'],Growth:['2 Peter 3:18','Colossians 2:6-7','John 15:5'],Peace:['John 14:27','Philippians 4:6-7','2 Thessalonians 3:16'],Worry:['1 Peter 5:7','Matthew 6:25-34','Psalm 56:3'],Rest:['Matthew 11:28-30','Psalm 23','Hebrews 4'],Joy:['Psalm 118:24','Philippians 4:4','1 Thessalonians 5:16'],Hope:['Romans 15:13','Psalm 42:11','Isaiah 40:31'],Strength:['Philippians 4:13','Isaiah 41:10','Psalm 46:1'],Wisdom:['James 1:5','Proverbs 3:5-6','Proverbs 2'],Gratitude:['1 Thessalonians 5:18','Psalm 100','Colossians 3:15-17'],Forgiveness:['1 John 1:9','Ephesians 4:32','Psalm 103:8-12'],Family:['Colossians 3:12-21','Psalm 127','1 Corinthians 13'],Grief:['Psalm 34:18','Matthew 5:4','Revelation 21:4'],Faith:['Hebrews 11:1','Proverbs 3:5-6','Mark 9:24']};
 const teachings=[{name:'Casting Your Cares on God',topics:['Worry','Faith'],ref:'1 Peter 5:5-7',summary:'This teaching connects bringing worries to God with humility and dependence on Him.',url:'https://www.gty.org/blogs/print/B121129/casting-your-cares-on-god'},{name:'The Only Source of Peace',topics:['Peace','Hope'],ref:'2 Thessalonians 3:16, 18',summary:'MacArthur describes the peace in Paul’s prayer as a gracious gift from God, rather than something secured by easy circumstances.',url:'https://www.gty.org/blogs/print/B121204/the-only-source-of-peace'},{name:'Entering into God’s Rest',topics:['Rest','Faith'],ref:'Hebrews 4',summary:'This study distinguishes spiritual rest through faith in Christ from physical comfort or a trouble-free life.',url:'https://www.gty.org/resources/study-guides/print/1609/entering-into-gods-rest'}];
 const verses=[['Psalm 56:3','Whenever I am afraid, I will trust in You.'],['Philippians 4:13','I can do all things through Christ who strengthens me.'],['1 Thessalonians 5:16','Rejoice always,'],['Psalm 118:24','This is the day the LORD has made; We will rejoice and be glad in it.'],['Proverbs 17:22','A merry heart does good, like medicine, But a broken spirit dries the bones.'],['1 Peter 5:7','casting all your care upon Him, for He cares for you.']];
 let tab='Read',query='',result='',topic='',planDay=null,controller=null;
 function model(){state.bible??={favorites:[],readChapters:[],topicsViewed:[],notes:{},awards:{},plan:{start:localDate(new Date()),mode:'mixed'}};const m=state.bible;m.favorites??=[];m.readChapters??=[];m.topicsViewed??=[];m.notes??={};m.awards??={};return m}
 function dayNumber(date){const [y,m,d]=date.split('-').map(Number);return Math.floor(Date.UTC(y,m-1,d)/86400000)}
 const planCache={};
 function plan(mode){if(planCache[mode])return planCache[mode];function split(arr,day){return arr.slice(Math.floor(day*arr.length/365),Math.floor((day+1)*arr.length/365))}return planCache[mode]=Array.from({length:365},(_,d)=>mode==='mixed'?[...split(chapters.filter(c=>c.book<39),d),...split(chapters.filter(c=>c.book>=39),d)]:split(chapters,d))}
 function progress(){const m=model(),read=new Set(m.readChapters.filter(id=>valid.has(id))),days=plan(m.plan.mode).filter(arr=>arr.every(c=>read.has(c.id))).length,finished=books.filter((_,b)=>chapters.filter(c=>c.book===b).every(c=>read.has(c.id))).length;return {read,days,finished}}
 function rules(){const m=model(),p=progress();return [...[1,5,10,25,50,100,250,500,1189].map((n,i)=>[['First Light','Growing Understanding','Ten Chapters','Rooted in Scripture','Fifty Chapters','Hundred Chapter Journey','Deep Roots','Living Library','Whole Bible'][i],['🌱','🌿','⭐','🌳','🌸','☀️','🪷','📖','🏆'][i],'Confirm reading '+n+' distinct chapter'+(n===1?'':'s')+'.',p.read.size>=n]),...[7,30,90,180,365].map((n,i)=>[['Seven Reading Days','Thirty Reading Days','Ninety Reading Days','Halfway Through','A Year of Reading'][i],'📚','Complete '+n+' assigned reading days. No streak required.',p.days>=n]),...[1,5,10].map((n,i)=>[['First Book','Five Books','Ten Books'][i],'📜','Confirm every chapter in '+n+' Bible book'+(n===1?'':'s')+'.',p.finished>=n]),['A Verse to Keep','💗','Save one favorite passage.',m.favorites.length>=1],['Treasured Words','💎','Save 5 favorite passages.',m.favorites.length>=5],['Seeking Wisdom','🧭','Explore 3 different topic guides.',new Set(m.topicsViewed).size>=3]]}
 function award(){const m=model();let changed=false;rules().forEach((r,i)=>{if(r[3]&&!m.awards[i]&&!m.resetBadges?.includes(i)){m.awards[i]=new Date().toISOString();changed=true}});return changed}
 function saveBible(){award();save()}
 function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
 function button(label,fn,cls='secondary'){const b=el('button',label,cls);b.type='button';b.onclick=fn;return b}
 function panel(title){const p=el('section',undefined,'card bible-panel');p.append(el('h2',title));return p}
 function link(label,url){const a=el('a',label,'bible-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 const openTranslations={KJV:'kjv',WEB:'web',ASV:'asv',BSB:'bsb',BBE:'bbe'};
 const readingTranslations=['NKJV',...Object.keys(openTranslations),'NLT','NIV'];
 function translation(){return readingTranslations.includes(model().translation)?model().translation:'NKJV'}
 function passageURL(ref,version=translation()){return 'https://www.biblegateway.com/passage/?search='+encodeURIComponent(ref)+'&version='+version}
 function favorite(ref){const m=model();if(!m.favorites.some(f=>f.ref.toLowerCase()===ref.toLowerCase())){m.favorites.push({id:crypto.randomUUID(),ref,added:new Date().toISOString()});saveBible();notify('Passage saved to favorites');if(tab==='Read')paint()}else notify('Already in favorites')}
 function referenceRow(ref){const row=el('div',undefined,'bible-reference');row.append(button(ref,()=>openPassage(ref),'bible-ref-button'),button('♡ Save',()=>favorite(ref),'link'));return row}
 function textOnly(html){const d=document.createElement('div');d.innerHTML=String(html||'');return d.textContent||''}
 function configKey(){return 'bible-private-config:'+dashboardActivePrefix}
 function privateConfig(){try{return JSON.parse(localStorage.getItem(configKey())||'null')}catch{return null}}
 async function api(path,config,signal){const res=await fetch('https://rest.api.bible/v1/'+path,{headers:{'api-key':config.key},signal});if(!res.ok)throw Error(res.status===401?'The key was not accepted. Check your private connection.':res.status===403?'This account does not have access to the requested NKJV content.':res.status===429?'The Bible service request limit was reached. Try again later.':'The Bible service could not load this passage ('+res.status+').');return res.json()}
 function translationInput(label,choices,current){
  const control=el('select');for(const name of choices)control.add(new Option(name||'Off',name));
  control.value=current;const wrapper=el('label',label);wrapper.append(control);return [wrapper,control];
 }
 function studyEntry(book,chapter,verse=''){
  return (model().study??={})[book+' '+chapter+(verse?':'+verse:'')];
 }
 function setStudy(book,chapter,verse,value){
  const notes=model().study??={},key=book+' '+chapter+(verse?':'+verse:'');
  if(value.text||value.color)notes[key]=value;else delete notes[key];
  save();
 }
 function verseLine(verse){
  const line=el('p',undefined,'bible-verse-line');
  const book=({'Psalm':'Psalms','Song of Songs':'Song of Solomon','Revelation of John':'Revelation'})[verse.book_name]||verse.book_name,chapter=verse.chapter,number=verse.verse;
  const content=el('span',number+' '+verse.text.trim());
  const existing=studyEntry(book,chapter,number);
  line.dataset.passage=book+' '+chapter+':'+number;
  const highlight=button(existing?.color?'Unhighlight':'Highlight',()=>{
   const saved=studyEntry(book,chapter,number)||{};
   const color=saved.color?'':'Gold';
   setStudy(book,chapter,number,{...saved,color});
   // Keep comparison columns and the notebook in sync without discarding a draft.
   const dialog=line.closest('dialog');
   for(const row of dialog.querySelectorAll('.bible-verse-line')){
    if(row.dataset.passage!==line.dataset.passage)continue;
    if(color)row.dataset.highlight=color;else delete row.dataset.highlight;
    const control=row.querySelector('button');
    control.textContent=color?'Unhighlight':'Highlight';
    control.setAttribute('aria-pressed',String(Boolean(color)));
   }
   const key=[book,String(chapter),String(number)].join(':');
   const draft=studyDrafts().get(key);
   if(draft)draft.color=color;
   if(key===[studySelection.book,studySelection.chapter,studySelection.verse].join(':')){
    dialog.querySelector('.sn-note-color').value=color;
   }
  },'link');
  highlight.setAttribute('aria-label','Toggle highlight for '+book+' '+chapter+':'+number);
  highlight.setAttribute('aria-pressed',String(Boolean(existing?.color)));
  if(existing?.color)line.dataset.highlight=existing.color;
  line.append(content,highlight);return line;
 }
 async function loadVersion(host,ref,version,signal){
  host.replaceChildren(el('h3',version),link('Open in Bible Gateway ↗',passageURL(ref,version)));
  if(openTranslations[version]){
   const status=el('p','Loading passage…');host.append(status);
   try{
    const response=await fetch('https://bible-api.com/'+encodeURIComponent(ref)+'?translation='+openTranslations[version],{signal});
    if(!response.ok)throw Error(response.status===429?'Too many passage requests. Try again shortly.':'Passage unavailable. Try a reference like John 3:16.');
    const data=await response.json();
    if(signal.aborted||!host.isConnected)return;
    if(!data.verses?.length)throw Error('No verses were returned for this reference.');
    status.remove();host.append(...data.verses.map(verseLine),el('small',(data.translation_name||version)+' · Bible API'));
   }catch(error){if(!signal.aborted&&host.isConnected)status.textContent=error.message;}
   return;
  }
  if(version!=='NKJV'){host.append(el('p','Open this translation at Bible Gateway.'));return;}
  const local=verses.find(v=>v[0].toLowerCase()===ref.toLowerCase());
  const config=privateConfig();
  if(!config){
   if(local)host.append(el('blockquote',local[1]),el('small','NKJV © 1982 Thomas Nelson. All rights reserved.'));
   else host.append(el('p','To read NKJV here, set up the private NKJV connection below.'));
   return;
  }
  const status=el('p','Loading NKJV…');host.append(status);
  try{
   const response=await api('bibles/'+encodeURIComponent(config.bibleId)+'/search?query='+encodeURIComponent(ref)+'&limit=10',config,signal);
   if(signal.aborted||!host.isConnected)return;
   const data=response.data||{},items=data.passages||data.verses||[];
   if(!items.length)throw Error('No matching NKJV passage found.');
   status.remove();
   for(const item of items)host.append(el('h4',item.reference||ref),el('p',textOnly(item.content||item.text)));
   host.append(el('small',data.copyright?textOnly(data.copyright):'NKJV © 1982 Thomas Nelson. All rights reserved.'));
  }catch(error){if(!signal.aborted&&host.isConnected)status.textContent=error.message;}
 }
 function showPassage(host,ref){
  controller?.abort();controller=new AbortController();const signal=controller.signal;
  const alternate=model().compare||'';
  const primary=translation();
  const versions=alternate&&alternate!==primary?[primary,alternate]:[primary];
  host.replaceChildren(el('h3',ref),button('Save to favorites',()=>favorite(ref),'link'));
  const columns=el('div',undefined,'bible-compare-grid');
  host.append(columns);
  for(const version of versions){const column=el('section');columns.append(column);void loadVersion(column,ref,version,signal)}
 }
 function studyPage(root){
  const p=panel('Study notebook');
  if(tab==='Notes')p.firstChild.remove();
  const book=el('select'),chapter=el('select'),verse=el('input'),notes=el('textarea'),color=el('select');
  for(const [name] of books)book.add(new Option(name,name));
  book.value=studySelection.book;
  verse.type='number';verse.min=1;verse.max=176;verse.step=1;
  verse.value=studySelection.verse;
  for(const option of ['','Gold','Rose','Blue','Green'])color.add(new Option(option||'No highlight',option));
  color.className='sn-note-color';
  notes.rows=5;notes.maxLength=12000;
  const labelled=(label,control)=>{const wrap=el('label',label);wrap.append(control);return wrap};
  const message=el('p');message.setAttribute('role','status');
  const controls=el('div',undefined,'bible-study-controls');
  controls.append(labelled('Book',book),labelled('Chapter',chapter),labelled('Verse (optional)',verse),labelled('Highlight',color));
  const noteKey=()=>[book.value,chapter.value,verse.value].join(':');
  notes.oninput=color.onchange=()=>studyDrafts().set(noteKey(),{text:notes.value,color:color.value});
  function loadNote(){
   const data=studyDrafts().get(noteKey())||studyEntry(book.value,chapter.value,verse.value)||{};
   notes.value=data.text||'';color.value=data.color||'';message.textContent='';
  }
  function setChapters(selected){
   chapter.replaceChildren();
   const max=books.find(([name])=>name===book.value)[1];
   for(let n=1;n<=max;n++)chapter.add(new Option(String(n),String(n)));
   chapter.value=String(Math.min(max,Number(selected)||1));
  }
  function change(){
   studySelection={book:book.value,chapter:chapter.value,verse:verse.value};loadNote();
  }
  setChapters(studySelection.chapter);loadNote();
  chapter.onchange=verse.onchange=change;
  book.onchange=()=>{verse.value='';setChapters(1);change()};
  const actions=el('div',undefined,'bible-actions');
  actions.append(button('Save study note',()=>{
   if(!verse.reportValidity())return;
   studyDrafts().delete(noteKey());
   setStudy(book.value,chapter.value,verse.value,{text:notes.value.trim(),color:color.value});
   message.textContent='Study note saved.';drawSaved();
  }),button('Delete study note',()=>{
   if(!confirm('Delete the note and highlight for this passage?'))return;
   studyDrafts().delete(noteKey());
   setStudy(book.value,chapter.value,verse.value,{});loadNote();drawSaved();
  }),button('Open passage',()=>{
   if(verse.reportValidity())openPassage(book.value+' '+chapter.value+(verse.value?':'+verse.value:''));
  }));
  const saved=el('details');saved.append(el('summary','Saved notes and highlights'));
  const list=el('div');saved.append(list);
  function drawSaved(){
   list.replaceChildren();
   for(const key of Object.keys(model().study||{})){
    const match=/^(.+) (\d+)(?::(\d+))?$/.exec(key);
    if(!match||!books.some(([name])=>name===match[1]))continue;
    list.append(button(key,()=>{book.value=match[1];setChapters(match[2]);verse.value=match[3]||'';change();notes.focus()},'link'));
   }
   if(!list.children.length)list.append(el('p','No study notes or highlights yet.'));
  }
  drawSaved();
  p.append(controls,labelled('Study notes',notes),actions,message,saved);root.append(p);
 }
 let studySelection={book:'Genesis',chapter:'1',verse:''};
 function daily(container){
  const day=dayNumber(localDate(new Date()));
  const [ref,text]=verses[((day%verses.length)+verses.length)%verses.length];
  const actions=el('div',undefined,'sn-links');
  actions.append(button('♡ Save verse',()=>favorite(ref),'link'),
   link('Read in '+translation()+' ↗',passageURL(ref)));
  const copy=el('div',undefined,'sn-copy');
  copy.append(el('blockquote',text),button(ref+' · NKJV',()=>openPassage(ref)),actions,
   el('small','NKJV © 1982 Thomas Nelson. All rights reserved.'));
  container.append(copy);
 }
 function teaching(root){const p=panel('John MacArthur · study notes');p.append(el('p','Short source-based summaries, not quotations or a complete verse-by-verse commentary. Open the original teaching for context.'));const list=topic?teachings.filter(t=>t.topics.includes(topic)):teachings;for(const t of list.length?list:teachings){const a=el('article',undefined,'bible-study');a.append(el('h3',t.name),el('small',t.ref),el('p',t.summary),link('Read original at Grace to You ↗',t.url));p.append(a)}p.append(link('Browse more John MacArthur teaching ↗','https://www.gty.org/'),link('MacArthur Study Bible resources ↗','https://studybible.org/'));root.append(p)}
 function connection(root){const details=el('details',undefined,'bible-connection');details.append(el('summary','Private NKJV connection (optional)'));const f=el('form'),key=el('input');key.type='password';key.autocomplete='off';key.required=true;const label=el('label','API.Bible key');label.append(key);const status=el('p');status.setAttribute('role','status');f.append(el('p','An API.Bible account with NKJV access is required. This key stays in this browser under your dashboard profile; it is not included in dashboard sync or backups. Never put it in GitHub.'),label);const submit=el('button','Connect NKJV');submit.type='submit';f.append(submit,button('Remove connection',()=>{localStorage.removeItem(configKey());status.textContent='Private connection removed. Source links still work.'}),status,link('API.Bible translation access ↗','https://www.api.bible/bibles'));f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;status.textContent='Checking available translations…';try{const config={key:key.value.trim()},response=await api('bibles',config);const matches=(response.data||[]).filter(b=>/\bNKJV\b/i.test(b.abbreviation||'')||/New King James Version/i.test(b.name||''));if(!matches.length)throw Error('No NKJV translation is available to this key. Check the account’s translation access.');config.bibleId=matches[0].id;localStorage.setItem(configKey(),JSON.stringify(config));key.value='';status.textContent='NKJV connected on this browser. Search for a passage to read it here.'}catch(e){status.textContent=e.message}finally{submit.disabled=false}};details.append(f);root.append(details)}
 function readPage(root){const p=panel(tab==='Topics'?'Topics':'Study Scripture');const [preference,version]=translationInput('Reading translation',readingTranslations,translation());
 const [compareLabel,compare]=translationInput('Compare with',['',...['NKJV',...Object.keys(openTranslations)].filter(name=>name!==translation())],model().compare||'');
 version.onchange=()=>{model().translation=version.value;if(model().compare===version.value)model().compare='';save();paint()};
 compare.onchange=()=>{model().compare=compare.value;save();paint()};
 const translations=el('div',undefined,'bible-study-controls');translations.append(preference,compareLabel);p.append(translations,el('small','KJV, WEB, ASV, BSB and BBE read here. Full NKJV uses your private connection. NLT and NIV open at Bible Gateway.'));
 const f=el('form',undefined,'bible-search');const search=el('input');search.type='search';search.required=true;search.maxLength=160;search.value=query;search.placeholder='John 3:16, Psalm 23, peace, hope…';search.setAttribute('aria-label','Bible reference or topic');const submit=el('button','Search');submit.type='submit';f.append(search,submit);f.onsubmit=e=>{e.preventDefault();const q=search.value.trim();if(!q)return;query=q;const alias={anxiety:'Worry',stress:'Rest',thankful:'Gratitude',sadness:'Grief'};const match=alias[q.toLowerCase()]||Object.keys(topics).find(t=>t.toLowerCase()===q.toLowerCase());if(match){tab='Topics';result='';topic=match;const m=model();if(!m.topicsViewed.includes(match))m.topicsViewed.push(match);saveBible();paint()}else{topic='';openPassage(q)}};p.append(f);const chips=el('div',undefined,'bible-actions');for(const t of Object.keys(topics))chips.append(button(t,()=>{topic=t;query=t;const m=model();if(!m.topicsViewed.includes(t))m.topicsViewed.push(t);saveBible();paint()},t===topic?'primary':'secondary'));if(tab==='Topics')p.append(chips);if(topic){p.append(el('h3',topic+' · passages to explore'));topics[topic].forEach(ref=>p.append(referenceRow(ref)))}const reader=el('section');reader.id='biblePassage';p.append(reader);root.append(p);
 if(result&&tab==='Study'){
  const c=chapterFor(result);
  if(c){
   const done=progress().read.has(c.id);
   p.insertBefore(button(done?'Mark chapter unread':'Mark chapter read',()=>toggleChapter(c,!done)),reader);
  }
  showPassage(reader,result);
 }
 if(tab==='Study')studyPage(root); }
 function planPage(root){const m=model(),f=el('form',undefined,'bible-plan-settings'),date=el('input');date.type='date';date.required=true;date.value=m.plan.start;const mode=el('select');mode.add(new Option('Old & New Testament mix','mixed'));mode.add(new Option('Straight through Genesis to Revelation','straight'));mode.value=m.plan.mode;const dl=el('label','Start date');dl.append(date);const ml=el('label','Reading order');ml.append(mode);const submit=el('button','Save plan settings');submit.type='submit';f.append(dl,ml,submit);f.onsubmit=e=>{e.preventDefault();m.plan={start:date.value,mode:mode.value};planDay=null;saveBible();paint()};const help=el('p','Start any day. Confirm chapters after reading; opening a link never marks it complete. Change the schedule without losing confirmed chapters. The mix distributes New Testament chapters across the year; some days contain only Old Testament chapters.');const today=dayNumber(localDate(new Date()))-dayNumber(m.plan.start),day=planDay??Math.max(0,Math.min(364,today));const selector=el('select');selector.setAttribute('aria-label','Choose reading day');for(let i=0;i<365;i++)selector.add(new Option('Day '+(i+1),i));selector.value=day;selector.onchange=()=>{planDay=Number(selector.value);paint()};const actions=el('div',undefined,'bible-actions');actions.append(button('← Previous',()=>{planDay=Math.max(0,day-1);paint()}),selector,button('Next →',()=>{planDay=Math.min(364,day+1);paint()}),button('Today',()=>{planDay=null;paint()}));planContent(root,help,f,actions,day,today);
 const progressData=progress();
 const booksPanel=el('details',undefined,'card bible-bookshelf');
 booksPanel.append(el('summary','Bible bookshelf · '+progressData.read.size+' of 1,189 chapters read'));
 booksPanel.open=state.redesignFolds?.['bible-bookshelf']??false;
 booksPanel.addEventListener('toggle',()=>{if(booksPanel.isConnected){(state.redesignFolds??={})['bible-bookshelf']=booksPanel.open;save()}});
 for(const [label,start,end] of [['Old Testament',0,39],['New Testament',39,66]]){
 const group=el('section');group.append(el('h3',label));const grid=el('div',undefined,'bible-books');
 books.slice(start,end).forEach(([name,total],offset)=>{const book=start+offset,read=chapters.filter(c=>c.book===book&&progressData.read.has(c.id)).length;
 const b=button(name+' · '+read+'/'+total,()=>{const chapter=chapters.find(c=>c.book===book&&!progressData.read.has(c.id))||chapters.find(c=>c.book===book);openPassage(chapter.ref)});
 if(read)b.classList.add('bible-book-progress');grid.append(b)});group.append(grid);booksPanel.append(group)}root.append(booksPanel)}
 function favoritesPage(root){const m=model(),p=panel('Favorite passages');const f=el('form',undefined,'bible-search'),ref=el('input');ref.required=true;ref.maxLength=160;ref.placeholder='Add a reference, e.g. Romans 8:28';ref.setAttribute('aria-label','Favorite Bible reference');const submit=el('button','Save favorite');submit.type='submit';f.append(ref,submit);f.onsubmit=e=>{e.preventDefault();if(ref.value.trim()){favorite(ref.value.trim());paint()}};p.append(f);if(!m.favorites.length)p.append(el('p','Save a verse or passage to keep it here.'));for(const item of m.favorites){const a=el('article',undefined,'bible-study'),note=el('textarea');note.rows=3;note.value=m.notes[item.id]||'';note.placeholder='What does this passage mean to you?';note.setAttribute('aria-label','Note for '+item.ref);a.append(el('h3',item.ref),button('Read passage',()=>openPassage(item.ref)),button('Remove favorite',()=>{if(confirm('Remove this favorite and its note?')){m.favorites=m.favorites.filter(f=>f.id!==item.id);delete m.notes[item.id];saveBible();paint()}},'link'),note,button('Save note',()=>{m.notes[item.id]=note.value;saveBible();notify('Note saved')}));p.append(a)}root.append(p)}
 function heroCard(home=false){const hero=panel('A quiet place in the Word');hero.classList.add('bible-hero');if(home){const [ref,text]=verses[((dayNumber(localDate(new Date()))%verses.length)+verses.length)%verses.length];hero.append(el('blockquote',text),el('small',ref+' · NKJV'));}else hero.append(el('p','Read, reflect, keep favorite passages, and grow at your own pace.'));const tabs=el('div',undefined,'bible-tabs');for(const t of ['Read','Plan','Favorites','Topics','Study']){const b=button(t,()=>{tab=t;if(home){result=topic=query='';planDay=null;go('Bible');}else paint()});b.setAttribute('aria-pressed',String(!home&&t===tab));tabs.append(b)}hero.append(tabs);return hero}
 const drafts=new WeakMap();
 function studyDrafts(){
  if(!drafts.has(state))drafts.set(state,new Map());
  return drafts.get(state);
 }
 let bookIndex=0, filter='All', previous='', owner;
 function navigate(next){
  controller?.abort();
  tab=next;
  paint();
 }
 function journey(){
  planDay=null;
  filter='All';
  navigate('Plan');
 }
 function chapterFor(ref){
  const key=ref.split(':')[0].trim().replace(/^Psalm /i,'Psalms ').toLowerCase();
  return chapters.find(c=>c.ref.toLowerCase()===key);
 }
 function openPassage(ref){
  previous=['Plan','Chapters','Topics','Favorites','Notes'].includes(tab)?tab:'';
  result=query=ref;
  topic='';
  const c=chapterFor(ref);
  if(c)studySelection={book:books[c.book][0],chapter:String(c.chapter),verse:ref.split(':')[1]?.match(/^\d+/)?.[0]||''};
  navigate('Study');
 }
 function toggleChapter(c,read){
  const dialog=document.querySelector('.sn-dialog');
  const scroll=dialog?.scrollTop||0;
  const m=model(),set=new Set(m.readChapters);
  if(read)set.add(c.id);else set.delete(c.id);
  m.readChapters=[...set];
  saveBible();
  paint();
  document.querySelector('.sn-dialog').scrollTop=scroll;
 }
 function chapterRow(c,read){
  const row=el('div',undefined,'sn-chapter');
  row.classList.toggle('sn-read',read);
  const mark=button(read?'✓ Read':'Unread',()=>toggleChapter(c,!read));
  mark.setAttribute('aria-label','Mark '+c.ref+(read?' unread':' read'));
  mark.title=mark.getAttribute('aria-label');
  row.append(button(tab==='Chapters'?String(c.chapter):c.ref,()=>openPassage(c.ref)),mark);
  return row;
 }
 function progressHeader(root){
  const data=progress(), count=data.read.size,total=chapters.length;
  const stats=el('div',undefined,'sn-stats');
  stats.append(el('strong',count+' chapters read'),el('strong',(total-count)+' remaining'),el('strong',(count*100/total).toFixed(1)+'% complete'));
  const bar=el('progress');bar.max=total;bar.value=count;bar.ariaLabel='Reading progress';
  root.append(stats,bar,el('p',data.days+' / 365 reading days · '+data.finished+' / 66 books'));
  return data.read;
 }
 function tracker(root){
  const read=progressHeader(root);
  const actions=el('div',undefined,'bible-actions'),select=el('select');
  select.ariaLabel='Choose book';
  books.forEach(([name,total],i)=>select.add(new Option(name+' · '+chapters.filter(c=>c.book===i&&read.has(c.id)).length+'/'+total,i)));
  select.value=bookIndex;
  select.onchange=()=>{bookIndex=Number(select.value);paint()};
  actions.append(button('← Reading plan',()=>navigate('Plan')),select);
  for(const name of ['All','Read','Unread']){
   const b=button(name,()=>{filter=name;paint()});
   b.setAttribute('aria-pressed',String(filter===name));actions.append(b);
  }
  const grid=el('div',undefined,'sn-grid');
  for(const c of chapters.filter(c=>c.book===bookIndex)){
   const done=read.has(c.id);
   if(filter==='All'||done===(filter==='Read'))grid.append(chapterRow(c,done));
  }
  root.append(actions,el('p','Select a number to open Scripture. Select the status below it to change your progress.'),grid);
  if(!grid.children.length)root.append(el('p','No chapters match this filter.'));
 }
 function planContent(root,help,f,actions,day,today){
  const read=progressHeader(root),days=plan(model().plan.mode);
  const remaining=days[day].filter(c=>!read.has(c.id));
  const next=remaining[0]||days.slice(day+1).concat(days.slice(0,day)).flat().find(c=>!read.has(c.id));
  const tools=el('div',undefined,'bible-actions');
  if(next)tools.append(button('Continue Reading · '+next.ref,()=>openPassage(next.ref),'sn-primary'));
  tools.append(button('Track chapters',()=>{bookIndex=next?.book??0;navigate('Chapters')}));
  const settings=el('details');
  settings.append(el('summary','Plan settings'),help,f);
  root.append(tools,el('h3','Reading plan · Day '+(day+1)),actions);
  if(today<0)root.append(el('p','Your plan starts '+displayUSDate(model().plan.start)+'.'));
  root.append(el('p',remaining.length?remaining.length+' of '+days[day].length+' assigned chapters remaining · select Unread to mark as read.':'All assigned chapters completed.'));
  for(const c of [...remaining,...days[day].filter(c=>read.has(c.id))])root.append(chapterRow(c,read.has(c.id)));
  root.append(settings);

 }
 function sanctuary(root){
  const assets='./assets/enchanted-forest/scripture/';
  function art(file,cls){
   const img=el('img',undefined,cls);img.src=assets+file;img.alt='';img.decoding='async';img.draggable=false;return img;
  }
  const main=el('div',undefined,'sn-main'),hero=el('div',undefined,'sn-hero');
  const left=el('div',undefined,'sn-book'),center=el('div',undefined,'sn-center'),right=el('div',undefined,'sn-side');
  const label=el('div','Scripture','sn-banner');label.setAttribute('aria-hidden','true');
  hero.append(left,art('open-bible.webp','sn-bible-art'));
  main.append(hero,center);root.append(label,main,right);
  for(const corner of ['upper-left','upper-right','lower-left','lower-right']){
   root.append(art('ornaments/'+corner+'.webp','sn-ornament sn-'+corner));
  }
  function card(col,cls,title){
   const box=el('section',undefined,'sn-art sn-'+cls);
   box.append(el('h2',title));col.append(box);return box;
  }
  left.append(el('div','Bible','sn-script'));
  const form=el('form'),input=el('input'),find=el('button','Search');
  input.type='search';input.maxLength=160;input.placeholder='Search Scripture';input.ariaLabel='Search Scripture';
  form.append(input,find);
  form.onsubmit=e=>{
   e.preventDefault();
   const ref=input.value.trim();
   if(!ref){result=query=topic='';navigate('Study');return}
   const alias={anxiety:'Worry',stress:'Rest',thankful:'Gratitude',sadness:'Grief'};
   const match=alias[ref.toLowerCase()]||Object.keys(topics).find(t=>t.toLowerCase()===ref.toLowerCase());
   if(match)explore(match);else openPassage(ref);
  };
  find.textContent='⌕';
  find.ariaLabel='Search';
  left.append(form,button('Topics',()=>{result=topic=query='';navigate('Topics')}));
  const {days,read}=progress();
  const percent=(100*read.size/chapters.length).toFixed(1);
  const planLink=button('',journey,'sn-journey');
  planLink.ariaLabel='My Reading Journey';
  const bar=el('progress');
  bar.max=chapters.length;bar.value=read.size;
  planLink.append(el('strong','Reading Plan'),el('span',days+' of 365 days ('+percent+'%)'),bar,
   el('span',(365-days)+' days remaining'));
  center.append(planLink);
  function explore(name){
   topic=query=name;result='';
   if(!model().topicsViewed.includes(name))model().topicsViewed.push(name);
   saveBible();navigate('Topics');
  }
  const tiles=el('div',undefined,'sn-topics');
  for(const name of ['Faith','Prayer','Hope','Love','Healing','Wisdom','Strength','Promises']){
   const tile=button(name,()=>explore(name));
   tile.prepend(art('topics/'+name.toLowerCase()+'.webp','sn-topic-icon'));tiles.append(tile);
  }
  center.append(tiles);
  const favorites=button('Favorites',()=>navigate('Favorites'));
  favorites.ariaLabel='Manage favorites';
  left.append(favorites);
  const notes=card(right,'notes','Study Notebook');
  notes.append(art('study-notebook-and-pen.webp','sn-notebook-art'));
  const preview=el('div',undefined,'sn-note-preview');
  const entries=Object.entries(model().study||{});
  preview.append(el('h3','My Notes ('+entries.length+')'));
  for(const [ref,value] of entries.reverse().slice(0,4)){
   preview.append(button(ref+'   '+(value.text||value.color||''),()=>{
    openNote(ref);
   }));
  }
  if(!entries.length)preview.append(el('p','No study notes yet.'));
  notes.append(preview,button('✎  Open notebook',()=>navigate('Notes'),'sn-primary'));
  daily(card(right,'verse','Scripture of the Day'));
 }
 function openNote(ref){
  const c=chapterFor(ref);
  if(c)studySelection={book:books[c.book][0],chapter:String(c.chapter),verse:ref.split(':')[1]||''};
  navigate('Notes');
 }
 function paint(){
  if(page!=='Bible')return;
  if(owner&&owner!==state){tab='Read';query=result=topic='';planDay=null;studySelection={book:'Genesis',chapter:'1',verse:''}}
  owner=state;
  const host=document.getElementById('content');
  const root=el('div',undefined,'sanctuary');
  host.replaceChildren(root);
  sanctuary(root);
  if(tab==='Read')return;
  const dialog=el('dialog',undefined,'sn-dialog');
  const head=el('header'),title={Plan:'My Reading Journey',Chapters:'Chapter tracking',Study:'Scripture reader',Notes:'Study Notebook',Topics:'Topics',Favorites:'Favorites'}[tab];
  dialog.ariaLabel=title;
  head.append(el('h2',title),button('Close',()=>navigate('Read')));
  dialog.oncancel=e=>{e.preventDefault();navigate('Read')};
  root.append(dialog);dialog.append(head);
  const body=el('div',undefined,'sn-body');dialog.append(body);
  if(tab==='Plan')planPage(body);
  if(tab==='Chapters')tracker(body);
  if(tab==='Notes')studyPage(body);
  if(tab==='Favorites')favoritesPage(body);
  if(tab==='Topics'||tab==='Study'){
   if(tab==='Study'&&previous)body.append(button('← Back',()=>navigate(previous)));
   readPage(body);
   connection(body);
   const study=el('details');study.append(el('summary','Teaching and resources'));teaching(study);body.append(study);
  }
  dialog.showModal();
 }
 function badges(){if(page!=='Badges')return;const m=model(),key=JSON.stringify(m.awards),old=document.getElementById('bibleBadges');if(old?.dataset.status===key)return;const p=panel('Bible badges · '+Object.keys(m.awards).length+'/20');p.classList.add('achievement-collection');p.id='bibleBadges';p.dataset.status=key;p.append(el('p','Reading milestones are based on chapters you confirm. No missed-day penalties.'));const grid=el('div',undefined,'achievement-grid');rules().forEach(([name,icon,desc],i)=>{const a=el('article',undefined,'achievement-tile '+(m.awards[i]?'earned':'locked')),medal=el('div',icon,'achievement-medal');medal.style.setProperty('--medal',['#8fbd97','#e2bd62','#a79ad4','#83bacc','#d797ae'][i%5]);a.append(medal,el('h3',name),el('p',desc),el('small',m.awards[i]?'Earned':'🔒 Locked'));grid.append(a)});p.append(grid);if(old)old.replaceWith(p);else document.getElementById('content').append(p)}
 const prior=render;render=function(){const bible=page==='Bible';if(bible)page='Quick notes';try{prior()}finally{if(bible)page='Bible'}if(bible){document.body.dataset.glowPage='Bible';document.getElementById('title').textContent='Bible';document.getElementById('appPageTitle').textContent='Bible';document.getElementById('description').textContent='';document.querySelectorAll('aside nav button').forEach(b=>{const active=(b.getAttribute('onclick')||'')==="go('Bible')";b.classList.toggle('active',active);b.removeAttribute('aria-current');if(active)b.setAttribute('aria-current','page')});paint()}else {tab='Read';controller?.abort();if(page==='Overview'||page==='Home'){const homeHero=heroCard(true);homeHero.id='homeBibleHero';document.getElementById('homeBibleHero')?.remove();document.getElementById('content').prepend(homeHero)}}if(award())save();badges()};
 window.resetBibleBadges=()=>{const m=model();m.resetBadges=rules().flatMap((rule,i)=>rule[3]?[i]:[]);m.awards={}};
 window.BiblePlanMath={books,chapters,plan,dayNumber};render();
})();
