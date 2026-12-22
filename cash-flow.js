(function(){
'use strict';
const C=window.CashFlowCore,T=window.FinanceTools,frequencies={once:'One time',weekly:'Weekly',biweekly:'Every two weeks',monthly:'Monthly',bimonthly:'Every two months',quarterly:'Quarterly',annually:'Annually'},tabs=['Overview','Income','Bills','Transactions','Forecast'];
const widgetSavings=new URLSearchParams(location.search).get('widget')==='money-tracker';
let tab=widgetSavings?'Savings':'Overview',horizon=0,m=null,filters={frequency:''},billMonth='',calendarDay='',baseline=null,baselineOwner=null,backupOwner=null,undoing=false,historyLimit=24;const folded=new Map();let redoStack=[],redoOwner=null;let backupText='',backupProblem='';
const today=()=>localDate(new Date()), dollars=n=>n===null||n===undefined?'Not set':money(n/100), name=accountName, uid=()=>crypto.randomUUID();
const minDate='1900-01-01',maxDate='2199-12-31';
function e(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;if(tag==='button')n.className=(n.className+' cf-control').trim();return n}
function viewOwner(account){
 if(!account)return '';
 if(m.groups.some(group=>group.id===account.ownerId))return account.ownerId;
 const name=account.name.trim().replace(/(?:\s*[-–—]\s*|\s+)(?:checking|savings)$/i,'').replace(/[’']s$/i,'').trim().toLowerCase();
 const candidates=m.groups.filter(group=>group.name.trim().toLowerCase()===name);
 return candidates.length===1?candidates[0].id:'';
}
function financeOwnerKey(a){if(!a)return 'unassigned';const owner=viewOwner(a);if(owner)return 'group:'+owner;const base=accountPairLabel(a);const matching=m.groups.find(g=>g.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')===base);return matching?'group:'+matching.id:'name:'+base}
function ownerOptions(){
 const accounts=orderedScopeAccounts(), groups=new Map();
 for(const a of accounts){const key=financeOwnerKey(a);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a)}
 const people=[...groups].map(([key,items])=>{const g=m.groups.find(x=>'group:'+x.id===key);const label=g?.name||items[0].name.replace(/\s*[-–—]?\s*(checking|savings)\s*$/i,'').replace(/[’']s$/,'');return [key,label]});
 for(const g of m.groups)if(!people.some(([id])=>id==='group:'+g.id))people.push(['group:'+g.id,g.name]);
 return [['','All Accounts'],...people];
}
function orderedScopeAccounts(){
 const accounts=activeAccounts();
 const groupOrder=new Map(m.groups.map((g,i)=>[g.id,i]));
 return [...accounts].sort((a,b)=>(groupOrder.get(viewOwner(a))??m.groups.length)-(groupOrder.get(viewOwner(b))??m.groups.length)||Number(a.type==='savings')-Number(b.type==='savings'));
}
function ownerAccent(account){
 const custom=/^#[0-9a-f]{6}$/i.test(account?.accent||'')?account.accent:null;
 const label=(m.groups.find(g=>g.id===viewOwner(account))?.name||account?.name||'').toLowerCase();
 return [custom||(/crystal/.test(label)?'#f7dcef':'#dceafe'),'#1b2451'];
}
function applyOwnerAccent(node,account){
 if(!account)return node;
 const [bg,fg]=ownerAccent(account);node.style.setProperty('--finance-person-bg',bg);node.style.setProperty('--finance-person-fg',fg);node.classList.add('finance-person-accent');return node;
}
function financeGlyph(kind){
 const paths={user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',users:'<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',checking:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20m-16 5h4"/>',savings:'<path d="M4 10c1-5 12-7 15 0l3 1v5h-3l-1 4h-3v-3H9v3H6l-1-4H3v-5zM10 7h4"/><circle cx="16" cy="11" r=".5"/>',check:'<path d="m4 12 5 5L20 6"/>'};
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('viewBox','0 0 24 24');n.setAttribute('fill','none');n.setAttribute('stroke','currentColor');n.setAttribute('stroke-width','1.7');n.setAttribute('aria-hidden','true');n.classList.add('finance-glyph');n.innerHTML=paths[kind]||'';return n;
}
function financeSearch(placeholder,initial,onInput){const label=e('label',undefined,'finance-search finance-unified-control');const search=input('financeSearch','search',initial,false);search.placeholder=placeholder;search.setAttribute('aria-label',placeholder);search.oninput=()=>onInput(search.value);label.append(financeGlyph('search'),search);return label}
let scheduleKind='',scheduleSearch='',removedSearch='',archiveSearch='',archiveTab='Months',removedType='All',removedPeriod='';
function scopeChooser(){
 const nav=e('nav',undefined,'finance-user-nav');nav.setAttribute('aria-label','Finance users');
 for(const [id,label] of ownerOptions()){const button=b(label,()=>{selectOwner(id);periodOffset=0;render()});button.setAttribute('aria-pressed',String(id===selectedOwner()));nav.append(button)}return nav;
}

function accountView(account){return account?'account:'+account.id:''}
function accountLabel(account){
 const type=account.type==='savings'?'Savings':'Checking';
 const label=account.name.trim().replace(/(?:\s*[-–—]\s*|\s+)(?:checking|savings)$/i,'');
 const actual=account.name.trim();
 if(/(?:checking|savings)$/i.test(actual)&&!actual.toLowerCase().endsWith(type.toLowerCase()))return actual+' · '+type;
 return label.toLowerCase()===type.toLowerCase()?type:label+' '+type;
}
function scopedChecking(){
 const checking=activeAccounts().filter(a=>a.type==='checking'&&matchesOwner(a.id));
 return checking.length===1?checking[0].id:'';
}
const preferenceKey = () => (typeof dashboardActivePrefix==='string'?dashboardActivePrefix:'')+'finance-planner-owner';
const ownerPreferences = new Map();
function selectedOwner(){
 const key=preferenceKey();
 try{
  const saved=ownerPreferences.has(key)?ownerPreferences.get(key):localStorage.getItem(key);
  const legacy=activeAccounts().find(account=>accountView(account)===saved);
  const view=m.groups.some(group=>group.id===saved)?'group:'+saved:
   legacy?financeOwnerKey(legacy):saved;
  return ownerOptions().some(([id])=>id===view)?view:'';
 }catch{return ''}
}
function selectOwner(id){
 if(id?.startsWith('account:')){const a=m.accounts.find(a=>accountView(a)===id);id=a?financeOwnerKey(a):''}
 const key=preferenceKey();
 ownerPreferences.set(key,id);
 try{localStorage.setItem(key,id)}catch{}
}
function matchesOwner(id){
 const owner=selectedOwner();
 const account=m.accounts.find(a=>a.id===id);
 return !owner||(owner.startsWith('account:')?id===owner.slice(8):Boolean(account)&&financeOwnerKey(account)===owner);
}
function matchesTransaction(item){
 return item.kind==='transfer'?matchesOwner(item.from)||matchesOwner(item.to):matchesOwner(item.account);
}
let billView='All bills', billSearch='', showAllAttention=false;
const historyFilters={from:'',to:'',search:'',type:'',status:''};
function searchField(label,value,apply){
 const control=input('search','search',value,false);
 control.onchange=()=>{apply(control.value.trim().toLowerCase());render()};
 control.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();control.blur()}};
 return field(label,control);
}
function compactList(title,items,open=true){
 const section=group(title,items,open);
 section.classList.add('cf-compact-list');
 return section;
}
function compactRow(title,amount,lines,actions,key,details=[]){
 const item=e('article',undefined,'cf-record cf-transaction-row');tint(item,key);
 const copy=e('div',undefined,'cf-transaction-copy');copy.append(e('strong',title),e('strong',dollars(amount),'cf-amount'));
 for(const text of lines.filter(Boolean))copy.append(e('span',text));item.append(copy);
 const menu=e('details',undefined,'cf-row-menu');menu.append(e('summary','⋯'));
 const contents=e('div',undefined,'cf-row-menu-items');contents.append(e('strong','Manage'),row(...actions));
 if(details.filter(Boolean).length)contents.append(e('strong','Details'),...details.filter(Boolean).map(text=>e('p',text)));
 menu.append(contents);if(['Income','Archive','Activity'].includes(tab)){const direct=row(...actions);direct.classList.add('finance-direct-actions');item.append(direct);if(details.filter(Boolean).length){const extra=e('details');extra.append(e('summary','Details'),...details.filter(Boolean).map(text=>e('p',text)));item.append(extra)}}else item.append(menu);return item;
}
function needsBill(item){
 if(item.status==='pending')return true;
 if(item.status!=='planned')return false;
 const deadline=item.due||item.preferred||item.date;
 return !item.due||deadline<=C.add(today(),3)||
  ((item.estimatedAmount||item.certainty==='estimated')&&deadline<=C.add(today(),7));
}
let workbookPopupHost=null;
function workbookPopup(title,build){
 closeFinanceCalendar();const returnFocus=document.activeElement;
 const oldPopup=document.getElementById('wbFinancePopup');if(oldPopup){oldPopup.close();oldPopup.remove()}
 const dialog=e('dialog',undefined,'wb-finance-popup');dialog.id='wbFinancePopup';const nativeClose=dialog.close.bind(dialog);dialog.close=()=>{if(financeCalendar?.panel.closest('dialog')===dialog)closeFinanceCalendar();nativeClose()};dialog.setAttribute('aria-label',title);let dirty=false;dialog.addEventListener('input',()=>dirty=true);dialog.addEventListener('change',()=>dirty=true);const canClose=()=>!dirty||!dialog.querySelector('form')||confirm('Discard unsaved changes?');dialog.addEventListener('cancel',event=>{if(!canClose())event.preventDefault()});
 const close=b('Close',()=>{if(canClose())dialog.close()},'wb-popup-close');close.setAttribute('aria-label','Close');close.title='Close';dialog.append(close);
 const host=e('div',undefined,'wb-popup-body');dialog.append(host);document.body.append(dialog);
 dialog.addEventListener('close',()=>{if(financeCalendar?.panel.closest('dialog')===dialog)closeFinanceCalendar();observer.disconnect();dialog.remove();if(!document.querySelector('#wbFinancePopup')&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true})},{once:true});
 const observer=new MutationObserver(()=>{if(host.dataset.editor==='true'&&!host.querySelector('.cf-inline-form'))dialog.close()});
 observer.observe(host,{childList:true,subtree:true});dialog.showModal();
 const previous=workbookPopupHost;workbookPopupHost=host;
 try{build(host)}catch(error){host.append(e('p',error.message,'cf-error'))}finally{workbookPopupHost=previous}
 return dialog;
}
function workbookReconcile(id){workbookPopup('Reconcile',()=>reconcileForm(id))}
function workbookBill(item){
 workbookPopup(item.name,host=>{
  const rule=m.bills.find(r=>r.id===item.ruleId&&!r.deleted);
  occurrenceForm(item);
  if(rule){const actions=row(b('Edit recurring schedule',()=>workbookPopup('Edit recurring schedule',()=>billForm(rule))),b('Delete recurring schedule',()=>{
   financeConfirm('Delete the recurring schedule for '+rule.name+'? This stops future repeats; recorded transactions stay.',()=>{document.getElementById('wbFinancePopup')?.close();removeRule(rule)});
  }));actions.classList.add('wb-rule-actions');host.prepend(actions)}
 });
}
function workbookSchedules(root){
 const nextScheduleDate=(rule,isIncome)=>{const anchor=today();return C.events(m,C.add(anchor,1100),{byDue:!isIncome}).filter(x=>x.ruleId===rule.id&&x.status==='planned'&&(x.scheduled||x.date)>=anchor).sort((a,b)=>(a.scheduled||a.date).localeCompare(b.scheduled||b.date))[0]?.scheduled||''};
 const scheduleActionCell=(rule,isIncome)=>{
  const actions=e('td');
  actions.className='wb-schedule-actions';
  actions.append(
   b('Edit',()=>workbookPopup('Edit recurring schedule',()=>isIncome?incomeForm(rule):billForm(rule)),'secondary'),
   b('Delete',()=>financeConfirm('Delete the recurring schedule for '+rule.name+'? This stops future repeats; recorded transactions stay.',()=>{document.getElementById('wbFinancePopup')?.close();removeRule(rule)}) ,'secondary')
  );
  for(const button of actions.children)minimalBillAction(button,button.textContent);
  return actions;
 };
 const scheduleTable=(items,isIncome)=>{
  const table=e('table',undefined,'wb-table wb-schedule-table');
  table.innerHTML='<thead><tr><th>Name</th><th>Amount</th><th>Repeats</th><th>Next date</th><th>Actions</th></tr></thead>';
  const body=e('tbody');
  for(const rule of [...items].sort((a,b)=>(nextScheduleDate(a,isIncome)||'9999').localeCompare(nextScheduleDate(b,isIncome)||'9999')||a.name.localeCompare(b.name))){
   const tr=e('tr');
   tr.append(e('td',rule.name),e('td',dollars(rule.amount)),e('td',frequencies[rule.frequency]||rule.frequency),e('td',dateLabel(nextScheduleDate(rule,isIncome))));
   const actions=scheduleActionCell(rule,isIncome);
   const skipped=C.skippedScheduleDates(m,rule,billMonth);
   if(skipped.length){const review=b('Skipped ('+skipped.length+')',()=>workbookPopup('Skipped schedule dates',host=>{
    const target=host||workbookPopupHost;
    const panel=e('section',undefined,'cf-dialog cf-inline-form');panel.append(e('p','These dates were marked removed or skipped in the schedule. Re-enable only dates you still expect. This does not record a payment or deposit.'));
    for(const occurrence of skipped){panel.append(row(e('span',dateLabel(occurrence.scheduled)+' · '+dollars(rule.amount)),b('Re-enable',()=>financeConfirm('Re-enable '+rule.name+' for '+dateLabel(occurrence.scheduled)+' as a planned entry? Your cleared balance will not change.',()=>{safeAction('Re-enable scheduled occurrence',()=>C.enableScheduleDate(m,rule.id,occurrence.id));document.getElementById('wbFinancePopup')?.close()},'Re-enable'))));}
    placeFinanceEditor(panel,target);
   }));actions.append(review);}
   tr.append(actions);
   body.append(tr);
  }
  if(!items.length){
   const tr=e('tr'),cell=e('td','No schedules here yet.');
   cell.colSpan=5;tr.append(cell);body.append(tr);
  }
  table.append(body);
  const scroll=e('div',undefined,'wb-scroll');scroll.append(table);
  return scroll;
 };
 const filterRules=(source,isIncome,search,frequency)=>source.filter(r=>!r.deleted&&!r.archived&&(!r.stop||r.stop>today())&&r.frequency!=='once'&&matchesOwner(r.account)&&(!frequency||r.frequency===frequency)&&[r.name,name(r.account)].join(' ').toLowerCase().includes(search));
 const appendAccountGroups=(host,items,isIncome,emptyLabel)=>{
  const groups=new Map();
  const order=activeAccounts().filter(a=>matchesOwner(a.id));
  for(const account of order){
   const bucket=items.filter(rule=>rule.account===account.id);
   if(bucket.length)groups.set(account.id,{account,bucket});
  }
  const unassigned=items.filter(rule=>!groups.has(rule.account));
  if(unassigned.length){groups.set('',{account:{name:'Unassigned account'},bucket:unassigned});}
  if(!groups.size){host.append(e('p',emptyLabel,'wb-schedule-empty'));return;}
  const multi=true;
  for(const {account,bucket} of groups.values()){
   if(multi){
    const heading=e('div',undefined,'wb-schedule-account-heading');
    const chip=e('span',account.name,'cf-account-label');
    if(account.id)applyOwnerAccent(heading,account);
    heading.append(chip);
    host.append(heading);
   }
   host.append(scheduleTable(bucket,isIncome));
  }
 };
 const build=host=>{
  host.classList.add('wb-schedule-manager');
  const search=financeSearch('Search schedules…',scheduleSearch,v=>{scheduleSearch=v;fill()});
  root.querySelector('.finance-toolbar').append(search);
  const billsSection=e('section',undefined,'wb-schedule-block');
  const billsHead=e('div',undefined,'wb-schedule-section-head');
  billsHead.append(e('h3','Recurring bills'),b('+ Add Schedule',()=>workbookPopup('Add bill schedule',()=>billForm())));
  billsSection.append(billsHead);
  const incomeSection=e('section',undefined,'wb-schedule-block');
  const incomeHead=e('div',undefined,'wb-schedule-section-head');
  incomeHead.append(e('h3','Recurring income'),b('+ Add Schedule',()=>workbookPopup('Add income schedule',()=>incomeForm())));
  incomeSection.append(incomeHead);
  host.append(...(scheduleKind==='income'?[incomeSection]:scheduleKind==='bills'?[billsSection]:[billsSection,incomeSection]));
  function fill(){
   const query=scheduleSearch.trim().toLowerCase();
   const billsList=filterRules(m.bills,false,query,'');
   const incomeList=filterRules(m.income,true,query,'');
   billsSection.querySelectorAll(':scope > :not(.wb-schedule-section-head)').forEach(node=>node.remove());
   incomeSection.querySelectorAll(':scope > :not(.wb-schedule-section-head)').forEach(node=>node.remove());
   appendAccountGroups(billsSection,billsList,false,'No recurring bill schedules yet.');
   appendAccountGroups(incomeSection,incomeList,true,'No recurring income schedules yet.');
  }
  fill();
 };
 if(root){const host=e('div',undefined,'wb-schedule-manager');root.append(host);build(host)}else navigateFinance('Schedules');
}


let financeTrigger;
function b(label,fn,cls='secondary'){
 const n=e('button',label,cls);
 if(/^(?:Add\b|[+＋])/.test(label))n.classList.add('finance-add-button');
 if(/^Delete(?: |$)/.test(label))n.className+=' cf-destructive';
 n.type='button';
 n.onclick=event=>{
  const previous=financeTrigger;
  financeTrigger=n;
  try{return fn(event)}finally{financeTrigger=previous}
 };
 return n;
}
function placeFinanceEditor(editor,host){
 if(workbookPopupHost){workbookPopupHost.dataset.editor="true";workbookPopupHost.append(editor);return;}
 const content=document.getElementById('content');
 const popup=document.getElementById('wbFinancePopup');
 if(popup?.open){const body=popup.querySelector('.wb-popup-body');body.dataset.editor='true';body.replaceChildren(editor);return;}
 if(content.classList.contains('coastal-finance')){workbookPopup('Finance editor',body=>{body.dataset.editor='true';body.append(editor)});return;}
 const existing=content.querySelector('.cf-inline-form');
 const trigger=financeTrigger;
 if(trigger&&existing?.contains(trigger)){
  existing.replaceWith(editor);
  return;
 }
 existing?.remove();
 if(host){
  host.prepend(editor);
  return;
 }
 if(trigger&&content.contains(trigger)){
  const billRow=trigger.closest('.cf-bill-row');
  if(billRow){editor.classList.add('cf-bill-editor');billRow.append(editor);return;}
  const anchor=trigger.closest('.cf-actions,.cf-payday-line')||trigger;
  anchor.after(editor);
  return;
 }
 const toolbar=content.querySelector('.cf-toolbar');
 if(toolbar)toolbar.after(editor);else content.prepend(editor);
}
function redrawFinanceInPlace(){
 const x=0,y=window.scrollY;
 render();
 if(window.scrollX!==x||window.scrollY!==y)window.scrollTo({left:x,top:y,behavior:'instant'});
}
function card(title){const p=e('section',undefined,'card cf-card');p.append(e('h2',title));return p}
function row(...nodes){const d=e('div',undefined,'cf-actions');d.append(...nodes);return d}
function field(label,node){const l=e('label',label);l.append(node.type==='date'?financeDateField(node,label):node);return l}
function input(key,type,value='',required=true){const n=e('input');n.name=key;n.type=type;n.value=value??'';n.required=required;if(type==='date'){n.min=minDate;n.max=maxDate;n.dataset.usDatePicker='true'}if(type==='text')n.maxLength=180;return n}
function number(key,value='',min=0,required=true){const n=input(key,'number',value,required);n.step='0.01';n.min=min;n.max=1e9;return n}
function select(key,choices,value){const n=e('select');n.name=key;for(const [v,label] of choices)n.add(new Option(label,v));n.value=value;return n}
function accountOwner(account){return account?.ownerId||''}
function accountName(id){const account=m.accounts.find(a=>a.id===id);return account?accountLabel(account):'Unassigned account'}
function accountAccent(account){
 return /^#[0-9a-f]{6}$/i.test(account?.accent||'')?account.accent:
  '#a287cf';
}
const activeAccounts = () => m.accounts.filter(a=>!a.deleted);
const acct=(value,blank=false)=>select('account',[...(blank?[['','Choose an account']]:[]),...activeAccounts().filter(a=>a.type!=='savings').map(a=>[a.id,name(a.id)])],value);
function check(key,value){const n=input(key,'checkbox','',false);n.checked=!!value;return n}
function hiddenFinanceField(key,val){const n=input(key,'hidden',val??'',false);return n}
function inlineCheck(label,key,value){const wrap=e('label',undefined,'cf-inline-check');wrap.append(check(key,value),e('span',label));return wrap}
function financeChecks(...checks){const wrap=e('div',undefined,'cf-inline-check-row cf-wide');wrap.append(...checks);return wrap}
function note(key,value=''){const n=e('textarea');n.name=key;n.value=value;n.rows=3;n.maxLength=2000;return n}
function cents(v){return Math.round(Number(v)*100)}
function snapshot(){const {audit=[],...data}=m;return {...T.copy(data),hiddenHistory:Object.fromEntries(audit.filter(entry=>entry.deleted).map(entry=>[entry.id,true]))}}
function safetyBackup(){if(backupOwner===state)return;try{const key=(typeof dashboardActivePrefix==='string'?dashboardActivePrefix:'')+'finance-before-pastel-v1';const saved=localStorage.getItem(key);if(saved)JSON.parse(saved);const text=saved||JSON.stringify(state,null,2);if(!saved)localStorage.setItem(key,text);backupText=text;backupOwner=state;backupProblem=''}catch(err){throw Error('The safety backup could not be stored. Use Export dashboard backup, free device storage, then try again. No change has been saved.')}}
function commit(label='Finance update'){
 if(baselineOwner!==state)throw Error('Account changed. Reopen Finances.');
 const delta=T.changes(baseline,snapshot());if(label==='Removed recovery records')redoStack=[];
 if(delta.length&&!undoing){redoStack=[];m.audit??=[];m.audit.push({id:uid(),at:new Date().toISOString(),label,changes:delta})}
 state.cashFlow=m;
 // Finish the durable local write before notifying sync or closing an editor.
 // A notification/render failure must not roll memory back after storage succeeded.
 window.localStorage.setItem((typeof dashboardActivePrefix==='string'?dashboardActivePrefix:'')+'myday-v1',JSON.stringify(state));
 baseline=snapshot();
 const saved=document.getElementById('saved');if(saved)saved.textContent='Saved on this device · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
 try{if(!dashboardSuppressStorageSync)window.DashboardSyncBridge?.onChange?.()}catch(error){const status=document.getElementById('fbSyncStatus');if(status)status.textContent='Saved on this device; sync needs attention. '+error.message;}
 try{redrawFinanceInPlace()}catch(error){console.error('Finance saved; view refresh failed.',error);if(saved)saved.textContent='Saved on this device. Reopen Finance to refresh the view.';}
}
function safeAction(label,fn){safetyBackup();const before=T.copy(m),previous=state.cashFlow;try{fn();commit(label)}catch(error){T.restoreModel(m,before);state.cashFlow=previous;throw error}}
// Native confirm is not consistently supported by desktop web views.
function financeConfirm(message,action,verb='Delete'){const owner=state,model=m;const old=document.getElementById('financeConfirmDialog');if(old)return;const d=e('dialog',undefined,'wb-finance-popup finance-confirm-dialog');d.id='financeConfirmDialog';d.setAttribute('aria-label','Confirm '+verb.toLowerCase());const cancel=b('Cancel',()=>d.close()),yes=b(verb,()=>{if(owner!==state||model!==m){d.close();alert('The dashboard changed. Please try again.');return}d.close();try{action()}catch(err){alert(err.message||'Unable to delete this item.')}} ,'primary');d.append(e('h2',verb==='Delete'?'Confirm deletion':'Confirm '+verb.toLowerCase()),e('p',message),row(cancel,yes));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();cancel.focus();}
function group(title,items,open=true){const d=e('details',undefined,'cf-group'),key=tab+'|'+title;d.open=folded.has(key)?folded.get(key):open;d.append(e('summary',title+' · '+items.length));d.addEventListener('toggle',()=>folded.set(key,d.open));const grid=e('div',undefined,'cf-record-grid');items.forEach(n=>grid.append(n));if(!items.length)grid.append(e('p','Nothing here.'));d.append(grid);return d}
function tint(n,key){const account=m.accounts.find(a=>a.id===key);if(account){n.dataset.cfOwner=accountOwner(account);if(account.accent)n.style?.setProperty('--cf-account-accent',accountAccent(account));}let h=0;for(const ch of String(key))h=(h*31+ch.charCodeAt(0))>>>0;n.dataset.pastel=String(h%5);return n}
function tile(title,amount,lines,actions=[],key=title){const n=record(title,'',...actions);n.children[0].append(e('strong',dollars(amount),'cf-amount'));for(const text of lines.filter(Boolean))n.children[0].append(e('p',text));return tint(n,key)}
function statusLabel(x){return x.status==='cleared'?'Cleared':x.status==='pending'?'Pending':'Planned'}
function dateLabel(d){return d?d.slice(5,7)+'/'+d.slice(8,10)+'/'+d.slice(0,4):'Unknown'}
function form(title,fields,submit,host,afterSave){const owner=state,model=m,d=e('section',undefined,'cf-dialog cf-inline-form'),f=e('form'),error=e('p',undefined,'cf-error');error.setAttribute('role','alert');const grid=e('div',undefined,'cf-fields');for(const item of fields){const notes=item.querySelector?.('textarea[name=notes]');if(notes){const details=e('details',undefined,'finance-notes');details.open=!!notes.value;details.append(e('summary','Notes (optional)'),item);grid.append(details)}else grid.append(item)}const s=e('button','Save','primary');s.type='submit';let submitted=false;f.append(grid,error,row(b('Cancel',()=>d.close()),s));d.append(e('h2',title),f);d.addEventListener('close',()=>d.remove(),{once:true});d.close=()=>{if(!submitted&&f.dataset.dirty==='true'&&!confirm('Discard unsaved changes?'))return;d.remove();syncMoneyAction()};f.addEventListener('input',()=>f.dataset.dirty='true');placeFinanceEditor(d,host);syncMoneyAction(title==='Record a deposit'?'in':title==='Record a purchase'?'out':title==='Transfer money'?'transfer':'');
 const first=f.querySelector('input:not([type="checkbox"]):not([type="hidden"]),select,textarea');
 first?.focus({preventScroll:true});
 f.onsubmit=ev=>{ev.preventDefault();if(submitted)return;if(owner!==state||model!==m){error.textContent='The dashboard changed. Close this form and reopen it.';return}try{safeAction(title,()=>submit(f.elements));submitted=true;s.disabled=true;d.close();afterSave?.()}catch(err){error.textContent=err.message;error.scrollIntoView?.({block:'nearest'});}};return f}
function value(f,key){return f[key].value.trim()}
function ensureChecking(id){if(!activeAccounts().some(a=>a.id===id&&a.type!=='savings'))throw Error('Choose a checking account for bills and income rules.');}
function reqName(f){const v=value(f,'name');if(!v)throw Error('Enter a name.');return v}
function accountForm(a,kind='checking',suggested='',afterSave){form(a?'Edit account':'Add bank account',[
 field('Account name',input('name','text',a?.name||suggested)),field('Account group (optional)',select('owner',[['','No group'],...m.groups.map(g=>[g.id,g.name])],a?.ownerId??(selectedOwner().startsWith('group:')?selectedOwner().slice(6):''))),field('New group name (optional)',input('group','text','',false)),field('Account accent',input('accent','color',accountAccent(a))),field('Account type',select('type',[['checking','Checking'],['savings','Savings']],a?.type||kind)),field('Cleared starting balance ($)',number('opening',a?.opening==null?'':a.opening/100,-1e9)),field('Balance as of (end of day)',input('asOf','date',a?.asOf||today())),field('Minimum balance cushion ($)',number('cushion',(a?.cushion||0)/100))
 ],f=>{if(value(f,'asOf')>today())throw Error('Use today or a past date.');if(a&&f.type.value==='savings'&&[...m.bills,...m.income].some(r=>!r.deleted&&!r.archived&&r.account===a.id))throw Error('Reassign or archive active income/bill rules before changing this account to Savings.');const accountName=reqName(f),groupName=value(f,'group');
 let ownerId=f.owner.value;
 if(groupName){
  let group=m.groups.find(g=>g.name.toLowerCase()===groupName.toLowerCase());
  if(!group){group={id:uid(),name:groupName};m.groups.push(group)}
  ownerId=group.id;
 }
 const next={id:a?.id||uid(),type:f.type.value,ownerId,accent:f.accent.value,name:accountName,opening:cents(f.opening.value),asOf:value(f,'asOf'),cushion:cents(f.cushion.value)};next.balanceVersion=a&&a.opening===next.opening&&a.asOf===next.asOf?a.balanceVersion||C.balanceKey(a):uid();if(a)Object.assign(a,next);else m.accounts.push(next)},null,afterSave)}
function incomeForm(r,frequency='monthly',accountId=''){
 if(!activeAccounts().some(a=>a.type==='checking')){
  accountForm(null,'checking','',()=>incomeForm(r,frequency));
  return;
 }
 const pattern=C.weekdayRule(r?.rule)||{ordinal:4,weekday:3,offset:-5};
 const cadence=select('frequency',Object.entries(frequencies),r?.frequency||frequency);
 const rule=select('rule',[['fixed','Same day number'],['last','Last calendar day'],['weekday','Weekday pattern']],C.weekdayRule(r?.rule)?'weekday':r?.rule||'fixed');
 const ordinal=select('ordinal',[['1','First'],['2','Second'],['3','Third'],['4','Fourth'],['0','Last']],String(pattern.ordinal));
 const weekday=select('weekday',['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((name,index)=>[String(index),name]),String(pattern.weekday));
 const offset=select('offset',Array.from({length:13},(_,index)=>{
  const days=index-6;
  return [String(days),days===0?'On that weekday':Math.abs(days)+' day'+(Math.abs(days)===1?'':'s')+(days<0?' before':' after')];
 }),String(pattern.offset));
 const ruleField=field('Monthly calendar rule',rule);
 const details=[field('Week of the month',ordinal),field('Anchor weekday',weekday),field('Payday offset',offset)];
 const preview=e('p');
 preview.setAttribute('aria-live','polite');
 const start=input('start','date',r?.start||today());
 const getRule=()=>rule.value==='weekday'?'weekday:'+ordinal.value+':'+weekday.value+':'+offset.value:rule.value;
 function updateFields(){
  const monthly=cadence.value==='monthly';
  ruleField.hidden=!monthly;
  for(const detail of details)detail.hidden=!monthly||rule.value!=='weekday';
  preview.hidden=!start.value;
  if(!preview.hidden){
   const anchor=start.value>today()?start.value:today();const candidate={start:start.value,frequency:cadence.value,rule:monthly?getRule():'fixed'};let dates;try{if(r){const model=T.copy(m),copy=model.income.find(x=>x.id===r.id);C.reviseSchedule(model,copy,candidate,today());dates=C.events(model,C.add(anchor,1100)).filter(x=>x.ruleId===r.id&&x.status==='planned'&&(x.scheduled||x.date)>=anchor).map(x=>x.scheduled||x.date).sort().slice(0,3)}else dates=C.occurrences(candidate,C.add(anchor,1100)).filter(d=>d>=anchor).slice(0,3)}catch{dates=C.occurrences(candidate,C.add(anchor,1100)).filter(d=>d>=anchor).slice(0,3)};
   preview.textContent='Next dates · '+dates.map(dateLabel).join(' · ');
  }
 }
 for(const control of [cadence,rule,ordinal,weekday,offset,start]){control.onchange=updateFields;control.addEventListener('input',updateFields);}
 form(r?'Edit Recurring Income':frequency==='once'?'Expected Deposit':'Add Recurring Income',[
  field('Name',input('name','text',r?.name)),field('Account',acct(r?.account||accountId||scopedChecking(),true)),
  field('Deposit amount ($)',number('amount',r?r.amount/100:'',.01)),field('First eligible date',start),
  field('Frequency',cadence),ruleField,...details,preview
 ],f=>{
  ensureChecking(f.account.value);
  let schedule=cadence.value==='monthly'?getRule():'fixed';
  if(r?.rule==='rick'&&schedule==='weekday:4:3:-5')schedule='rick';
  updateRule(m.income,r,{name:reqName(f),account:f.account.value,amount:cents(f.amount.value),
   frequency:cadence.value,rule:schedule,start:start.value});
 });
 updateFields();
}
function updateRule(list,r,next){
 if(!next.start)throw Error('Choose a schedule date.');
 if(!r){if(next.frequency!=='once')next.originalStart=next.start;list.push({id:uid(),...next});return}
 C.reviseSchedule(m,r,next,today());
}
function billForm(r){
 const certainty=r?.certainty||'unknown',start=r?.start||'',preferred=start?C.add(start,r.offset||0):'';
 const a=acct(r?.account||scopedChecking(),true);
 const billEditor=form(r?'Edit Recurring Bill':'Add Recurring Bill',[
 field('Bill name',input('name','text',r?.name)),field('Responsible account',a),field('Amount ($)',number('amount',r?r.amount/100:'',.01)),field('Frequency',select('frequency',Object.entries(frequencies),r?.frequency||'monthly')),hiddenFinanceField('certainty',certainty),field('First due date',input('due','date',start||today())),hiddenFinanceField('preferred',preferred),financeChecks(inlineCheck('Amount is an estimate','estimatedAmount',r?.estimatedAmount),inlineCheck('Autopay','autopay',r?.autopay)),field('Notes',note('notes',r?.notes))
 ],f=>{
 ensureChecking(f.account.value);
 const due=f.due.value,preferredDate=due?C.add(due,r?.offset||0):f.preferred.value;
 const confidence=due?(f.certainty.value==='estimated'?'estimated':f.certainty.value==='unknown'&&r?.start===due?'unknown':'verified'):'unknown';
 const anchor=due||preferredDate,offset=due&&preferredDate?C.day(preferredDate)-C.day(due):0;
 if(Math.abs(offset)>366)throw Error('Preferred payment date must be within one year of the due date.');
 const next={name:reqName(f),account:f.account.value,amount:cents(f.amount.value),frequency:f.frequency.value,start:anchor,offset,certainty:confidence,autopay:f.autopay.checked,estimatedAmount:f.estimatedAmount.checked,notes:value(f,'notes')};
 updateRule(m.bills,r,next)
 });if(!r)billMode(billEditor.closest('.cf-inline-form'),true)
}
function transferToSavings(checkingId){
 const checking=activeAccounts().find(account=>account.id===checkingId);
 const savings=activeAccounts().filter(account=>account.type==='savings');
 if(!savings.length){
  const existingIds=new Set(activeAccounts().map(account=>account.id));
  accountForm(null,'savings','',()=>{
   const added=activeAccounts().find(account=>!existingIds.has(account.id)&&account.type==='savings');
   if(added)transferForm(null,{from:checkingId,to:added.id},true);
  });
  return;
 }
 const paired=savingsForChecking(checking,savings);
 transferForm(null,{from:checkingId,to:paired.length===1?paired[0].id:''},true);
}
function transferForm(r,preset,savingsOnly=false){const t=r||preset||{},id=r?.id||uid(),choices=activeAccounts().map(a=>[a.id,name(a.id)]);const fromChoices=savingsOnly?choices.filter(([id])=>id===t.from):[['','Select source account'],...choices];
 const toChoices=savingsOnly?[['','Choose a savings account'],...activeAccounts().filter(a=>a.type==='savings').map(a=>[a.id,name(a.id)])]:[['','Select destination account'],...choices];
 const defaultTo=t.to||'';
 const repairAccounts=r?.status==='completed'?activeAccounts().filter(a=>[r.from,r.to].includes(a.id)&&a.asOf===r.date&&!C.transferSideApplied(a,r)):[];
 const f=form('Transfer money',[
 field('FROM',select('from',fromChoices,t.from||scopedChecking()||'')),field('TO',select('to',toChoices,defaultTo)),field('Amount ($)',number('amount',t.amount?t.amount/100:'',.01)),field('Date',input('date','date',t.date||today())),field('Status',select('status',[['completed','Completed'],['pending','Pending'],['planned','Planned']],t.status||'completed')),field('Description',input('name','text',t.name||'Money moved')),
 ...(r?[field('Historical correction: this move is already included in any starting balance dated after the transfer',check('historical',false))]:[]),
 ...repairAccounts.map((a,i)=>field('Apply this transfer to '+name(a.id)+' only if its starting balance does NOT already include it',check('repairSide'+i,false))),
 e('p','Records a transfer between accounts. Does not move money at your bank. Starting balances retain their existing date rules.','cf-wide')
 ],fields=>{const next={id,name:reqName(fields),from:fields.from.value,to:fields.to.value,amount:cents(fields.amount.value),date:fields.date.value,status:fields.status.value};const repairSides=repairAccounts.filter((a,i)=>fields['repairSide'+i]?.checked&&next.date===r.date&&next.from===r.from&&next.to===r.to).map(a=>a.id);C.recordTransfer(m,next,today(),{repairSides,historical:!!fields.historical?.checked})});f.querySelector('button[type=submit]').textContent='Save transfer';
 const route=e('p',undefined,'cf-transfer-route');
 route.setAttribute('aria-live','polite');
 const updateRoute=()=>{route.textContent=name(f.elements.from.value)+' → '+(f.elements.to.value?name(f.elements.to.value):'Choose a savings account')};
 f.elements.from.addEventListener('change',()=>{
  if(f.elements.from.value===f.elements.to.value)f.elements.to.value=choices.find(([id])=>id!==f.elements.from.value)?.[0]||'';
  updateRoute();
 });
 f.elements.to.addEventListener('change',updateRoute);
 f.prepend(route);
 updateRoute()}
function occurrenceForm(o,host){
 const bill=o.kind==='bill';
 const rule=bill?m.bills.find(item=>item.id===o.ruleId&&!item.deleted&&!item.archived&&item.frequency!=='once'&&(!item.stop||(o.scheduled||o.due||o.date)<item.stop)):null;
 const fields=[
 field('Name',input('name','text',o.name)),field('Amount ($)',number('amount',o.amount/100,.01)),field('Account',acct(o.account,bill)),...(bill?[field('Due date',input('due','date',o.due,false)),hiddenFinanceField('certainty',o.certainty||'unknown')]:[]),
 (bill?hiddenFinanceField('preferred',o.preferred||o.date):field('Deposit date',input('preferred','date',o.preferred||o.date,true))),field(bill?'Recorded / cleared date':'Posting date',input('posted','date',o.posted||'',false)),...(bill?[hiddenFinanceField('paymentDate',o.paymentDate||o.posted||'')]:[]),...(bill?[financeChecks(inlineCheck('Amount is an estimate','estimatedAmount',o.estimatedAmount),inlineCheck('Paid / sent','paid',o.paid||o.status==='pending'||o.status==='cleared'),inlineCheck('Cleared at the bank','cleared',o.cleared||o.status==='cleared'))]:[field('Deposit status',select('status',[['planned','Planned'],['pending','Pending'],['cleared','Received / cleared']],o.status))]),
 ...(!bill?[separateDepositField(),field('Already included in starting balance (historical deposit)',check('includedOpening',o.status==='cleared'&&o.date<=(m.accounts.find(a=>a.id===o.account)?.asOf||'')&&o.afterBalances?.[o.account]!==C.balanceKey(m.accounts.find(a=>a.id===o.account))))]:[]),field('Notes',note('notes',o.notes||'')),
 ...(rule?[field('Apply date, amount, or account change to',select('scope',[['one','This bill only'],['future','This and future bills']],'one'))]:[])];
 const editor=form(bill?'Edit bill':'Edit deposit',fields,f=>{
 const status=bill?(f.cleared.checked?'cleared':f.paid.checked?'pending':'planned'):f.status.value;
 if(!bill||f.account.value||status!=='planned')ensureChecking(f.account.value);
 const posting=status==='planned'?'':(f.posted.value||(bill?f.paymentDate.value:''));
 if((bill&&status!=='planned'||!bill&&status==='cleared')&&(!posting||posting>today()))throw Error('Enter the actual payment or posting date (today or earlier).');
 const preferred= bill&&f.due.value!== (o.due||'') ? (f.due.value||f.preferred.value) : f.preferred.value;
 const next={...o,name:reqName(f),account:f.account.value,amount:cents(f.amount.value),preferred,posted:posting,date:status==='planned'||!bill&&status==='pending'?(preferred||f.due?.value||''):posting,due:bill?f.due.value||null:null,certainty:bill?(f.due.value?(f.certainty.value==='estimated'?'estimated':'verified'):'unknown'):null,paid:bill&&(f.paid.checked||status==='cleared'),cleared:bill&&f.cleared.checked,status,estimatedAmount:bill&&f.estimatedAmount.checked,
  afterBalances:status==='cleared'&&(o.status!=='cleared'||o.account!==f.account.value||o.date!==posting)?{}:o.afterBalances,notes:value(f,'notes')};
 if(bill&&status!=='planned'){
  const paidOn=f.paymentDate.value||posting;
  if(paidOn>posting)throw Error('Payment date must be on or before the recorded or cleared date.');
  next.paymentDate=paidOn;
 }else if(bill){
  delete next.paymentDate;delete next.afterBalances;
  // A linked bank transaction remains a real transaction if the bill is reopened.
  delete next.linkedTransactionId;
 }
 if(!bill){
  // An edited deposit date replaces any old expected-date override.
  next.expectedDate=preferred;
  next.cleared=status==='cleared';
  if(status==='cleared'){
   const account=m.accounts.find(a=>a.id===next.account);
   if(!account)throw Error('Choose a valid deposit account.');
   if(f.includedOpening.checked&&posting>account.asOf)throw Error('A deposit after the starting balance date cannot already be included.');
   if(posting<=account.asOf&&!f.includedOpening.checked&&!(o.status==='cleared'&&o.account===next.account&&C.cashDate(o)===posting&&o.afterBalances?.[account.id]===C.balanceKey(account)))throw Error('This deposit is on or before the end-of-day starting balance. Verify it against the bank and select the historical deposit checkbox if already included.');
   if(f.includedOpening.checked)next.afterBalances={};
   
   checkDuplicateDeposit(next,f.separateDeposit.checked);
  }else{if(o.status==='cleared'&&o.linkedTransactionId)throw Error('This deposit is linked to an actual bank transaction. Keep it received, or delete it explicitly and restore the appropriate entry.');delete next.afterBalances;delete next.linkedTransactionId;}
 }
 if(next.linkedTransactionId){const linked=m.ledger?.find(x=>x.id===next.linkedTransactionId);if(linked)Object.assign(linked,{account:next.account,amount:next.amount,date:next.date,posted:next.posted,afterBalances:next.afterBalances});}
 if(rule&&f.scope.value==='future'&&(next.due!==o.due||next.account!==o.account||next.amount!==o.amount||next.name!==o.name||next.estimatedAmount!==o.estimatedAmount||next.notes!==o.notes)){
  T.splitBillRule(m,C,rule,o,next,uid());
 }else m.overrides[o.id]=next;
 if(bill&&status==='planned'&&o.linkedTransactionId){const linked=m.ledger?.find(x=>x.id===o.linkedTransactionId&&x.linkedBillId===o.id);if(linked){linked.deleted=false;delete linked.linkedBillId;}}
 },host);
 // A received deposit takes effect on its deposit date, including past months.
 if(!bill){
  const f=editor.elements;
  const fillPosting=()=>{if(f.status.value==='cleared'&&!f.posted.value){const date=f.preferred.value||today();f.posted.value=date>today()?today():date;
    const row=f.posted.nextElementSibling;
    if(row?.classList.contains('us-date-row')){
     const text=row.querySelector('input[type=text]'),picker=row.querySelector('input[type=date]');
     if(text){text.value=dateLabel(f.posted.value);text.setCustomValidity('');}
     if(picker)picker.value=f.posted.value;
    }
   }};
  f.status.addEventListener('change',fillPosting);
  f.posted.max=today();
 }
 // Paid and cleared states should never require typing the same date twice.
 if(bill){const f=editor.elements;const fillDates=()=>{if(f.cleared.checked)f.paid.checked=true;if(f.paid.checked||f.cleared.checked){if(!f.paymentDate.value)f.paymentDate.value=f.posted.value||((o.due||o.scheduled||'').slice(0,7)<today().slice(0,7)?'':today());if(!f.posted.value)f.posted.value=f.paymentDate.value;}};f.paid.addEventListener('change',()=>{if(!f.paid.checked)f.cleared.checked=false;fillDates()});f.cleared.addEventListener('change',fillDates);f.paymentDate.addEventListener('change',()=>{if(f.paymentDate.value&&(f.paid.checked||f.cleared.checked)&&(!f.posted.value||f.posted.value<f.paymentDate.value))f.posted.value=f.paymentDate.value;});}
}
function removeRule(r){safeAction('Delete rule',()=>{r.deleted=true;r.archived=true})}
function toggleArchive(rule){
 safeAction(rule.archived?'Restore rule':'Archive rule',()=>{
  rule.archived=!rule.archived;
  if(m.bills.includes(rule)){
   if(rule.archived)rule.archivedOn=today();
   else delete rule.archivedOn;
  }
 });
}
function badge(s){const n=e('span',s,'cf-status');n.dataset.status=s;return n}
function record(title,description,...actions){const n=e('article',undefined,'cf-record');const copy=e('div');copy.append(e('h3',title),e('p',description));n.append(copy,row(...actions));return tint(n,title)}
function balanceTags(ids){return Object.fromEntries(ids.map(id=>{const a=m.accounts.find(a=>a.id===id);return [id,C.balanceKey(a)]}))}
function syncMoneyAction(kind=''){
 document.querySelectorAll('[data-money-action]').forEach(button=>{const active=button.dataset.moneyAction===kind;button.classList.toggle('primary',active);button.setAttribute('aria-pressed',String(active))});
}
function moneyActions(account){
 const menu=e('details',undefined,'cf-add-menu');menu.append(e('summary','+ Add'));
 menu.append(row(b('Income',()=>{menu.open=false;depositForms()}),b('Expense',()=>{menu.open=false;moneyForm('out',null,account)}),b('Transfer',()=>{menu.open=false;transferForm(null,account?{from:account}:null)})));
 return menu;
}
function peopleSettings(){
 const panel=e('details');panel.append(e('summary','Manage people'));
 const personForm=person=>form(person?'Rename person':'Add person',[field('Name',input('name','text',person?.name||''))],fields=>{
  const name=reqName(fields);if(m.groups.some(g=>g.id!==person?.id&&g.name.toLowerCase()===name.toLowerCase()))throw Error('That person already exists.');
  if(person)person.name=name;else m.groups.push({id:uid(),name});
 });
 panel.append(b('Add person',()=>personForm()));
 for(const person of m.groups)panel.append(record(person.name,'',b('Rename',()=>personForm(person)),b('Remove person',()=>{
  if(!confirm('Remove '+person.name+' from the people list? Their accounts and financial activity will be kept as unassigned accounts.'))return;
  safeAction('Remove finance person',()=>{for(const account of m.accounts)if(viewOwner(account)===person.id)account.ownerId='';m.groups=m.groups.filter(g=>g.id!==person.id);selectOwner('')});
 })));
 return panel;
}
function moneyForm(direction,existing,chosen){const id=existing?.id||uid(),account=existing?.account||chosen||scopedChecking()||(activeAccounts().length===1?activeAccounts()[0].id:'');
 const scheduled=existing?[]:C.events(m,C.add(today(),90)).filter(o=>o.kind===(direction==='in'?'income':'bill')&&o.status!=='cleared'&&matchesOwner(o.account));
 const pick=select('source',[['','New transaction'],...scheduled.map(o=>[o.id,o.name+' · '+o.date+' · '+dollars(o.amount)])],'');
 const f=form(direction==='in'?'Record a deposit':'Record a purchase',[
 field('Account',select('account',activeAccounts().filter(a=>existing||matchesOwner(a.id)).map(a=>[a.id,name(a.id)]),account)),field('Amount ($)',number('amount',existing?existing.amount/100:'',.01)),
 ...(!existing?[field('Apply to a scheduled '+(direction==='in'?'deposit':'bill')+' (optional)',pick)]:[]),field('Description',input('name','text',existing?.name||(direction==='in'?'Money added':''))),field('Date',input('date','date',existing?.date||(direction==='in'&&billMonth<today().slice(0,7)?T.monthEnd(billMonth):today()))),...(direction==='in'?[separateDepositField(),field('Already included in starting balance (historical deposit)',check('includedOpening',!!existing&&existing.date<= (m.accounts.find(a=>a.id===existing.account)?.asOf||'')&&existing.afterBalances?.[existing.account]!==C.balanceKey(m.accounts.find(a=>a.id===existing.account))))]:[]),...(direction==='out'?[field('Bank status',select('bankStatus',[['cleared','Cleared'],['pending','Pending']],existing?.status==='pending'?'pending':'cleared'))]:[]),field('Notes',note('notes',existing?.notes||''))
 ],fields=>{
  if(fields.date.value>today())throw Error('Use today or an earlier date for money already recorded. Plan future items under Income or Bills.');
  const a=activeAccounts().find(a=>a.id===fields.account.value);if(!a)throw Error('Choose an active account first.');if(a.opening===null)throw Error('Set this account’s starting balance first.');
  const amount=cents(fields.amount.value),src=fields.source?.value,bankStatus=direction==='out'?fields.bankStatus.value:'cleared';if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Enter a positive amount.');const included=direction==='in'&&fields.includedOpening?.checked;if(direction==='in'&&fields.date.value<a.asOf&&!included)throw Error('This date precedes the starting balance. If it is already included in that balance, check the historical deposit box.');if(included&&fields.date.value>a.asOf)throw Error('A deposit after the starting balance date cannot already be included.');
  if(src){const item=C.events(m,C.add(today(),90)).find(o=>o.id===src);if(!item||item.status==='cleared')throw Error('That item was already recorded. Reopen the form.');if(item.account!==a.id)throw Error('The account must match the scheduled item.');if(direction==='in')checkDuplicateDeposit({...item,date:fields.date.value,posted:fields.date.value,amount,status:'cleared'},fields.separateDeposit.checked);m.overrides[src]={...item,amount,name:reqName(fields),date:fields.date.value,posted:fields.date.value,...(direction==='out'?{paymentDate:fields.date.value}:{}),preferred:item.preferred||item.date,status:bankStatus,paid:direction==='out',cleared:bankStatus==='cleared',notes:value(fields,'notes'),afterBalances:{}};return}
  const next={id,direction,account:a.id,amount,name:reqName(fields),date:fields.date.value,status:bankStatus,notes:value(fields,'notes'),afterBalances:included?{}:existing&&existing.account===a.id&&existing.date===fields.date.value&&existing.status!=='pending'?existing.afterBalances:{}};
  if(direction==='in')checkDuplicateDeposit({...next,kind:'money-in'},fields.separateDeposit.checked);
  m.ledger??=[];const i=m.ledger.findIndex(x=>x.id===id);if(i<0)m.ledger.push(next);else m.ledger[i]={...m.ledger[i],...next}
 });if(!existing)pick.onchange=()=>{const item=scheduled.find(x=>x.id===pick.value);if(item){f.elements.account.value=item.account;f.elements.amount.value=item.amount/100;f.elements.name.value=item.name;f.elements.notes.value=item.notes||''}};
}
function plannedPurchaseForm(existing){
 const end=C.add(today(),366);
 const deposits=C.events(m,end).filter(item=>item.kind==='income'&&
  activeAccounts().some(account=>account.id===item.account&&account.type==='checking')&&
  (item.id===existing?.afterDepositId||item.status!=='cleared'&&(item.expectedDate||item.date)>=today()));
 if(!deposits.length){
  const panel=e('section',undefined,'cf-dialog cf-inline-form');
  panel.append(e('h2','Plan a purchase'),e('p','Add an expected deposit to choose when the purchase should happen.'),
   row(b('Add expected deposit',()=>incomeForm(null,'once'),'primary'),b('Cancel',()=>panel.remove())));
  placeFinanceEditor(panel);return;
 }
 const days=input('delay','number',existing?.daysAfterDeposit||0);
 days.min=0;days.max=365;days.step=1;
 form(existing?'Edit planned purchase':'Plan a purchase',[
  field('Purchase name',input('name','text',existing?.name)),
  field('Expected deposit',select('deposit',[['','Choose a deposit'],...deposits.map(item=>[
   item.id,item.name+' · '+dateLabel(item.expectedDate||item.date)+' · '+name(item.account)
  ])],existing?.afterDepositId||'')),
  field('Amount ($)',number('amount',existing?existing.amount/100:'',.01)),
  field('Days after deposit (0 = same day)',days),field('Notes',note('notes',existing?.notes))
 ],f=>{
  const deposit=deposits.find(item=>item.id===f.deposit.value);
  if(!deposit)throw Error('Choose an expected deposit.');
  const delay=Number(f.delay.value);
  if(!Number.isInteger(delay)||delay<0||delay>365)throw Error('Enter 0 to 365 whole days.');
  const entry={id:existing?.id||uid(),account:deposit.account,direction:'out',amount:cents(f.amount.value),
   name:reqName(f),afterDepositId:deposit.id,daysAfterDeposit:delay,notes:value(f,'notes')};
  m.ledger??=[];
  if(existing)Object.assign(existing,entry);else m.ledger.push(entry);
 },host,()=>{tab='Overview';render()});
}
function plannedPurchases(root){
 const purchases=(m.ledger||[]).filter(item=>item.afterDepositId&&!item.deleted&&matchesOwner(item.account));
 if(!purchases.length)return;
 const dates=new Map(C.events(m,C.add(today(),366)).filter(item=>item.afterDepositId).map(item=>[item.id,item.date]));
 const panel=card('Planned purchases');
 panel.append(compactList('After a deposit',purchases.map(item=>compactRow(item.name,item.amount,
  [dates.has(item.id)?dateLabel(dates.get(item.id)):'Linked deposit unavailable',name(item.account),'Planned'],
  [b('Edit',()=>plannedPurchaseForm(item)),b('Delete',()=>safeAction('Delete planned purchase',()=>{item.deleted=true}),'link')],item.account,[item.notes]))));
 root.append(panel);
}
function editEvent(o){if(o.reconciliationId){const record=(m.reconciliations||[]).find(x=>x.id===o.reconciliationId);if(record){form('Edit reconciliation',[field('Notes',note('notes',record.notes||''))],f=>{record.notes=value(f,'notes');for(const entry of m.ledger||[])if(entry.reconciliationId===record.id)entry.notes=record.notes;});}else alert('This is a recorded reconciliation adjustment. Delete it to reverse the adjustment, or use Undo last action.');return}if(o.kind==='transfer')transferForm(m.transfers.find(t=>t.id===o.id));else if(['money-in','money-out'].includes(o.kind)){const entry=m.ledger.find(t=>t.id===o.id);if(entry?.afterDepositId)plannedPurchaseForm(entry);else moneyForm(o.direction,entry);}else occurrenceForm(o)}
function historyDate(item){return item.kind==='bill'?(item.paymentDate||item.posted||item.date):C.cashDate(item)}
function transactionTouchesAccount(item,id){
 return item.kind==='transfer'?item.from===id||item.to===id:item.account===id;
}
function historyEnd(){
 return [C.add(today(),90),...m.transfers.filter(t=>!t.deleted).map(t=>t.date)].sort().at(-1);
}
function newestFirst(a,b){
 return historyDate(b).localeCompare(historyDate(a))||a.id.localeCompare(b.id);
}
function savingsActivity(account,events){
 const rows=events.filter(item=>transactionTouchesAccount(item,account.id));
 const details=e('details',undefined,'cf-group');
 const key='Savings activity|'+account.id;
 details.open=folded.get(key)||false;
 details.addEventListener('toggle',()=>folded.set(key,details.open));
 details.append(e('summary','Savings activity · '+rows.length));
 if(!rows.length)details.append(e('p','No activity for this account yet.'));
 for(const item of rows.slice(0,historyLimit)){
  const route=item.kind==='transfer'?name(item.from)+' → '+name(item.to):name(item.account);
  details.append(tile(item.name,item.amount,[dateLabel(historyDate(item)),route,item.notes],
   [badge(item.status),b('Edit',()=>editEvent(item)),b('Delete',()=>deleteEvent(item),'link')],account.id));
 }
 if(rows.length>historyLimit)details.append(b('Show more transactions',()=>{
  historyLimit+=24;
  render();
  const current=document.getElementById(details.id);
  if(current){current.open=true;current.querySelector('summary')?.focus()}
 }));
 details.id='cf-savings-activity-'+account.id;
 return details;
}
function orderedAccounts(){
 const accounts=activeAccounts().filter(a=>matchesOwner(a.id));
 const owner=a=>accountOwner(a)||a.name.replace(/\b(checking|savings)\b.*$/i,'').trim().toLowerCase();
 const owners=[...new Set(accounts.map(owner))];
 return accounts.sort((a,b)=>owners.indexOf(owner(a))-owners.indexOf(owner(b))||Number(a.type==='savings')-Number(b.type==='savings'));
}
function history(root){
 const p=card('Transactions'),ids=new Set(m.accounts.map(a=>a.id));
 p.classList.add('finance-transactions-compact');
 {
  const controls=row(searchField('Search transactions',historyFilters.search,v=>{historyFilters.search=v;historyLimit=24}));
  controls.append(financeRangeField(historyFilters.from,historyFilters.to,(from,to)=>{historyFilters.from=from;historyFilters.to=to;historyLimit=24;render()}));
  for(const [key,label,options] of [
   ['type','Transaction type',[['','All types'],['bill','Bill payments'],['deposit','Deposits'],['transfer','Transfers'],['money-out','Purchases']]],
   ['status','Status',[['','All statuses'],['planned','Planned'],['pending','Pending'],['cleared','Cleared']]]
  ]){
   const control=select(key,options,historyFilters[key]);
   control.onchange=()=>{historyFilters[key]=control.value;historyLimit=24;render()};
   controls.append(field(label,control));
  }
  p.append(controls);
 }
 const visible=item=>matchesTransaction(item)&&
  (!historyFilters.from||historyDate(item)>=historyFilters.from)&&(!historyFilters.to||historyDate(item)<=historyFilters.to)&&
  (!historyFilters.type||(historyFilters.type==='deposit'?['income','money-in'].includes(item.kind):item.kind===historyFilters.type))&&(!historyFilters.status||item.status===historyFilters.status)&&
  [item.name,item.notes,name(item.account),name(item.from),name(item.to)].join(' ').toLowerCase().includes(historyFilters.search);
 const rows=C.events(m,historyEnd()).filter(visible).filter(o=>(o.status!=='planned'||o.kind==='transfer')&&(o.kind==='transfer'?(ids.has(o.from)||ids.has(o.to)):ids.has(o.account))).sort(newestFirst);
 const selection=financeSelection();
 p.append(row(b('Record purchase',()=>moneyForm('out',null,scopedChecking())),b('Record deposit',depositForms),b('Transfer',()=>transferForm(null,{from:scopedChecking()}))));const bulk=row(b('Delete all transactions',()=>financeConfirm('Delete all '+rows.length+' transactions matching the current filters? Balances will change. This can be undone.',()=>safeAction('Delete filtered transactions',()=>rows.forEach(removeEvent)))),b('Delete user transactions',()=>{const owners=ownerOptions().filter(([id])=>id&&!id.startsWith('account:'));const picker=select('person',owners,owners[0]?.[0]);workbookPopup('Delete user transactions',()=>form('Delete user transactions',[field('Person',picker)],f=>{const ids=new Set(activeAccounts().filter(a=>financeOwnerKey(a)===f.person.value).map(a=>a.id));const list=C.events(m,historyEnd()).filter(o=>o.status!=='planned'&&(ids.has(o.account)||ids.has(o.from)||ids.has(o.to)));if(!confirm('Delete '+list.length+' transactions for this person, including transfers involving their accounts? Balances will change.'))throw Error('Cancelled.');list.forEach(removeEvent)}))}));p.append(e('p',rows.length+' transactions · newest first'),selection.top,bulk);p.append(compactList('Transactions & planned moves',rows.slice(0,historyLimit).map(o=>selection.attach(compactRow(o.name,['bill','money-out'].includes(o.kind)?-o.amount:o.kind==='transfer'&&selectedOwner().startsWith('account:')&&selectedOwner()==='account:'+o.from?-o.amount:o.amount,[dateLabel(historyDate(o)),o.kind==='transfer'?name(o.from)+' → '+name(o.to):name(o.account),statusLabel(o)], [minimalBillAction(b('Edit',()=>editEvent(o)),'Edit'),...(o.kind==='bill'&&o.status==='pending'?[minimalBillAction(b('Clear',()=>payment(o,true)),'Clear')]:[]),minimalBillAction(b('Delete',()=>deleteEvent(o),'link'),'Delete')],o.account||o.from,[o.notes]),o)),true));if(rows.length>historyLimit)p.append(b('Show more transactions',()=>{historyLimit+=24;render()}));p.append(selection.bar);root.append(p);
 {const audit=e('details',undefined,'cf-change-history');audit.id='cfAudit';audit.append(e('summary','Saved changes'));const entries=[...(m.audit||[])].filter(entry=>!entry.deleted&&!entry.purged).reverse();audit.append(compactList('Entries',entries.map(x=>{const n=record(x.label,new Date(x.at).toLocaleString(),badge(x.recovered?'Restored':x.undone?'Undone':'Saved'),...(!x.undone?[b('Reverse change',()=>{if(confirm('Reverse '+x.label+'?'))undoChange(x)})]:[]),b('Delete history entry',()=>{
  financeConfirm('Remove this saved change from the undo history? Its transactions and balances will stay as they are.',()=>safeAction('Delete history entry',()=>{x.deleted=true}));
 },'link'));const details=e('details');details.append(e('summary','Original / new values'));for(const op of x.changes)details.append(e('p',op.key+' · '+(op.after?.name||op.before?.name||op.id)+'\nBefore: '+JSON.stringify(op.before)+'\nAfter: '+JSON.stringify(op.after)));for(const op of x.changes){
 const current=savedRecord(op);
 if(current&&!current.deleted&&!current.skipped&&!current.reconciliationId&&['accounts','groups','income','bills','overrides','transfers','ledger','goals','budgetName','reconciliations'].includes(op.key))
  details.append(b('Edit '+(current.name||op.key),()=>editSavedRecord(op,current)));
 }n.append(details);return n}),false));p.append(audit)}
}

function savings(root){
 const report=C.forecast(m,today(),horizon),p=card('Savings');
 const selected=report.savings.filter(account=>matchesOwner(account.id));
 const configured=selected.every(account=>account.configured);
 p.append(e('strong','Total Savings · '+(configured?dollars(selected.reduce((total,account)=>total+account.current,0)):'Set starting balances'),'cf-savings-balance'),
  e('p','Separate from everyday spending and bill coverage. Move money into checking when needed.'));
 const grid=e('div',undefined,'cf-payday-grid cf-savings-grid');
 const events=C.events(m,historyEnd()).filter(item=>item.status!=='planned'||item.kind==='transfer').sort(newestFirst);
 for(const account of selected){
  const accountCard=savingsBalanceCard(account);
  accountCard.append(savingsActivity(account,events));
  grid.append(accountCard);
 }
 p.append(grid,b('Create savings account',()=>accountForm(null,'savings')));root.append(p);
 if(!selectedOwner()&&state.savingsEntries?.length){
  const remaining=state.savingsEntries.filter(entry=>!m.overrides['legacy-savings|'+entry.id]?.skipped)
   .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const old=e('details',undefined,'cf-old-savings');
  old.append(e('summary','Earlier savings records · '+remaining.length),e('p','Preserved separately; not replayed into current balances.'));
  for(const x of remaining){
   old.append(record(dateLabel(x.date)+' · '+x.kind,(state.people?.find(p=>p.id===x.person)?.name||'')+' · '+money(Number(x.amount))+(x.note?' · '+x.note:''),
    b('Delete',()=>safeAction('Delete earlier savings entry',()=>{m.overrides['legacy-savings|'+x.id]={id:'legacy-savings|'+x.id,skipped:true,legacyId:x.id}}),'link')));
  }
  root.append(old);
 }

}
function savingsDisclosure(label,key){
 const details=e('details',undefined,'cf-savings-disclosure');
 const viewKey=tab+'|'+selectedOwner()+'|'+key;
 details.open=folded.get(viewKey)||false;
 details.append(e('summary',label));
 details.addEventListener('toggle',()=>{if(details.isConnected)folded.set(viewKey,details.open)});
 return details;
}
function accountFunds(account,source,editable){
 const records=(source.goals||[]).filter(g=>!g.deleted&&g.account===account.id);
 const goals=savingsDisclosure('Savings Goals','funds|'+account.id);
 if(editable)goals.append(b('+ Add Goal',()=>goalForm(null,account.id),'primary'));
 const fundList=e('div',undefined,'bre-fund-grid');
 const funds=records.filter(g=>!g.archived);
 for(const g of funds){
  const allocated=g.reserved||0;
  const n=e('article',undefined,'bre-fund');
  n.style.setProperty('--paper-color',/^#[a-f0-9]{6}$/i.test(g.color)?g.color:'#ffe9f2');
  n.append(e('h3',[g.emoji,g.name].filter(Boolean).join(' ')),
   e('strong',dollars(allocated)+' of '+dollars(g.target)+' · '+(g.target>0?Math.round(allocated/g.target*100):0)+'%'));
  const progress=e('progress');progress.max=g.target;progress.value=Math.min(g.target,allocated);
  progress.setAttribute('aria-label',g.name+' savings progress');
  n.append(progress);
  if(editable)n.append(row(b('Allocate Funds',()=>fundAmount(g,false)),b('Release',()=>fundAmount(g,true)),b('Edit',()=>goalForm(g)),minimalBillAction(b('Delete',()=>financeConfirm('Delete '+g.name+'? Allocations will be released; the savings balance stays unchanged.',()=>safeAction('Delete savings goal',()=>{g.deleted=true;g.reserved=0}))),'Delete')));
  fundList.append(n);
 }
 if(!funds.length)fundList.append(e('p','No savings goals yet.'));
 goals.append(fundList);
 const archive=e('details');const archived=records.filter(g=>g.archived);
 archive.append(e('summary','Archived funds ('+archived.length+')'));
 for(const g of archived)if(!editable)archive.append(e('p',g.name));else archive.append(row(e('span',g.name),b('Edit or restore',()=>goalForm(g)),
  b('Delete',()=>financeConfirm('Delete '+g.name+'?',()=>safeAction('Delete savings fund',()=>{g.deleted=true})),'link')));
 if(archived.length)goals.append(archive);
 return goals;
}
function reservedFor(account,except,source=m){
 return (source.goals||[]).filter(g=>!g.archived&&!g.deleted&&g.account===account&&g.id!==except)
  .reduce((total,g)=>total+(g.reserved||0),0);
}
function assertFundBalance(account,amount,except){
 const balance=C.forecast(m,today(),0).savings.find(a=>a.id===account);
 if(!balance?.configured)throw Error('Set a starting balance for this savings account first.');
 const available=Math.max(0,balance.current-reservedFor(account,except));
 if(amount>available)throw Error('This account has '+dollars(available)+' available for this fund.');
}
function fundAmount(goal,release){
 form(release?'Release from '+goal.name:'Set aside for '+goal.name,[field('Amount ($)',number('amount','',.01))],f=>{
  const amount=cents(f.amount.value),prior=goal.reserved||0;
  if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Enter a positive amount.');
  if(release&&amount>prior)throw Error('This fund only has '+dollars(prior)+' set aside.');
  if(!release)assertFundBalance(goal.account,prior+amount,goal.id);
  goal.reserved=prior+(release?-amount:amount);
 });
}
function goalForm(g,accountId){
 const choices=activeAccounts().filter(a=>a.type==='savings').map(a=>[a.id,name(a.id)]);
 if(!choices.length){alert('Create a savings account first.');return}
 form(g?'Edit Savings Goal':'Add Savings Goal',[
  field('Goal name',input('name','text',g?.name)),
  field('Savings account',select('account',choices,g?.account||accountId||choices[0][0])),
  field('Target ($)',number('target',g?g.target/100:'',.01)),
  field('Starting amount set aside ($)',number('reserved',(g?.reserved||0)/100)),
  field('Card color',input('color','color',g?.color||'#ffe9f2')),
  field('Emoji sticker',input('emoji','text',g?.emoji||'',false)),
  field('Archive fund and release its money',check('archived',g?.archived))
 ],f=>{
  const archived=f.archived.checked;
  const next={id:g?.id||uid(),name:reqName(f),account:f.account.value,target:cents(f.target.value),
   reserved:archived?0:cents(f.reserved.value),color:f.color.value,emoji:f.emoji.value.trim().slice(0,24),archived};
  if(next.target<=0)throw Error('Enter a positive target.');
  if(!Number.isSafeInteger(next.reserved)||next.reserved<0)throw Error('Enter a valid amount to set aside.');
  if(next.reserved&&(next.account!==g?.account||next.reserved>(g?.reserved||0)))assertFundBalance(next.account,next.reserved,next.id);
  m.goals??=[];
  if(g)Object.assign(g,next);else m.goals.push(next);
 });
}

function budgetNameForm() {
 const owner=state,originalName=m.budgetName;
 const dialog=e('dialog',undefined,'cf-dialog wb-finance-popup');
 const title=e('h2','Rename budget');
 title.id='cf-budget-name-title';
 dialog.setAttribute('aria-labelledby',title.id);
 const editor=e('form');
 const budgetName=input('budgetName','text',originalName||'My budget');
 budgetName.autofocus=true;
 const error=e('p',undefined,'cf-error');
 error.setAttribute('role','alert');
 const submit=e('button','Save name','primary');
 submit.type='submit';
 editor.append(field('Budget name',budgetName),error,row(submit,b('Cancel',()=>dialog.close())));
 editor.onsubmit=event=>{
  event.preventDefault();
  const nextName=budgetName.value.trim();
  if(!nextName){error.textContent='Enter a budget name.';return}
  if(owner!==state||m.budgetName!==originalName){
   error.textContent='The budget changed while you were editing. Close this window and reopen Rename budget.';
   return;
  }
  try{
   safeAction('Budget name',()=>{m.budgetName=nextName});
   dialog.close();
  }catch(err){
   error.textContent=err.message;
  }
 };
 dialog.append(title,editor);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 budgetName.select();
}
function navigateFinance(next){closeFinanceCalendar();if(next==='Activity')next='Transactions';if(next==='Reconcile'){reconcileSelected=activeAccounts().find(a=>accountView(a)===selectedOwner())?.id||activeAccounts().find(a=>matchesOwner(a.id))?.id||''}tab=next;render();window.scrollTo(0,0)}
function financeLink(label,action){const link=e('a',label,'finance-text-link');link.href='#';link.onclick=event=>{event.preventDefault();action()};return link}
function financeAddMenu(){
 const menu=e('details',undefined,'finance-add-menu');const trigger=e('summary','+');trigger.title='Add finance item';trigger.setAttribute('aria-label','Add finance item');menu.append(trigger);const list=e('div',undefined,'finance-add-options');
 for(const [label,action] of [['Bill',addBill],['Expected Deposit',()=>incomeForm(null,'once',scopedChecking())],['Received Income',()=>moneyForm('in',null,scopedChecking())],['Purchase',()=>moneyForm('out',null,scopedChecking())],['Transfer',()=>transferForm(null,{from:scopedChecking()})]])list.append(b(label,()=>{menu.open=false;workbookPopup(label,action)}));
 menu.append(list);return menu;
}
function banner(){
 const p=e('header',undefined,'cf-simple-toolbar finance-toolbar');
 p.append(scopeChooser());
 const previous=b('‹',()=>changeMonth(C.add(billMonth+'-01',-1).slice(0,7)),'finance-month-step');previous.setAttribute('aria-label','Previous month');
 const next=b('›',()=>changeMonth(C.add(T.monthEnd(billMonth),1).slice(0,7)),'finance-month-step');next.setAttribute('aria-label','Next month');
 p.append(previous,monthPicker(),next,financeMainTabs());
 return p;
}
function financeTitleLinks(){
 const nav=e('nav',undefined,'finance-title-links');nav.setAttribute('aria-label','Finance');
 if(!tabs.includes(tab))nav.append(financeLink('← Finance',()=>navigateFinance('Overview')));else nav.hidden=true;
 return nav;
}
function financeMainTabs(){
 const nav=e('nav',undefined,'finance-main-tabs');nav.setAttribute('aria-label','Finance sections');
 for(const label of ['Overview','Income','Bills','Transactions','Forecast']){
  const item=b(label,()=>navigateFinance(label));item.setAttribute('aria-current',tab===label?'page':'false');nav.append(item);
 }
 return nav;
}
function financeCompactAddButtons(root){
 for(const button of root.querySelectorAll('button')){
  const label=button.textContent.trim();
  if(!/^(?:\+\s*)?Add\b/i.test(label))continue;
  button.setAttribute('aria-label',label.replace(/^\+\s*/,''));
  button.title=label.replace(/^\+\s*/,'');
  button.textContent='+';
  button.classList.add('finance-plus-button');
 }
}
function financeMonthControls(section){
 const previous=b('←',()=>changeMonth(C.add(billMonth+'-01',-1).slice(0,7)));
 const next=b('→',()=>changeMonth(C.add(T.monthEnd(billMonth),1).slice(0,7)));
 const current=financeLink('This month',()=>changeMonth(today().slice(0,7)));
 previous.setAttribute('aria-label','Previous '+section.toLowerCase()+' month');
 next.setAttribute('aria-label','Next '+section.toLowerCase()+' month');
 const nextGroup=row(next,current);nextGroup.classList.add('wb-month-next');
 const controls=row(previous,monthPicker(),nextGroup);
 controls.classList.add('wb-month-controls');controls.setAttribute('aria-label',section+' month');
 return controls;
}
function updateFinanceViewport(){
 const root=document.getElementById('content'),header=document.getElementById('appMobileHeader'),main=root?.closest('main');
 if(!root||!main)return;
 const headerHeight=header?.getBoundingClientRect().height||0;
 const padding=getComputedStyle(main);
 const topPadding=parseFloat(padding.paddingTop)||0;
 root.style.setProperty('--finance-footer-inset',(parseFloat(padding.paddingLeft)||0)+'px');
 const bottomPadding=parseFloat(padding.paddingBottom)||0;
 main.style.setProperty('--finance-main-left',Math.max(0,main.getBoundingClientRect().left+window.scrollX)+'px');
 root.style.setProperty('--finance-header-height',headerHeight+'px');
 root.style.setProperty('--finance-content-min-height',Math.max(0,window.innerHeight-(root.getBoundingClientRect().top+window.scrollY)-0)+'px');
 root.style.setProperty('--finance-viewport-offset',(headerHeight+topPadding+bottomPadding)+'px');
 root.style.setProperty('--finance-bottom-inset',document.body.classList.contains('app-mobile')?Math.max(0,bottomPadding-20)+'px':'0px');
}
window.addEventListener('resize',()=>{if(document.querySelector('#content > .finance-footer'))updateFinanceViewport()});
function manageAccounts(){workbookPopup('Accounts',host=>accountsPage(host))}
function redoChange(){
 if(redoOwner!==state){redoStack=[];return}const entry=m.audit.find(x=>x.id===redoStack.at(-1));if(!entry?.undone)return;
 try{undoing=true;safeAction('Redid '+entry.label,()=>{T.undo(m,{changes:entry.changes.map(op=>({...op,before:op.after,after:op.before,hadBefore:op.hadAfter,hadAfter:op.hadBefore}))});delete entry.undone;noteBalanceTransition(entry,false);redoStack.pop()})}catch(error){alert(error.message)}finally{undoing=false}
}
function financeFooter(root){
 const last=[...(m.audit||[])].reverse().find(x=>!x.deleted&&!x.purged&&!x.recovered&&!x.recoveryPurged?.length&&!x.undone&&x.changes?.length);
 const undo=b('Undo',()=>last&&undoChange(last));undo.setAttribute('aria-label','Undo last action');undo.disabled=!last;undo.title=last?'Undo '+last.label:'Nothing to undo';
 const redo=b('Redo',redoChange);redo.disabled=redoOwner!==state||!redoStack.length;
 const actions=row(undo,redo);actions.classList.add('finance-undo');root.querySelector('.finance-toolbar').append(actions);
 if(tab==='Overview')financeMorePanels(root);
 const footer=e('footer',undefined,'finance-footer'),nav=e('nav');footer.setAttribute('aria-label','Finance navigation');footer.hidden=['Overview','Income','Bills','Transactions','Forecast'].includes(tab);
 for(const [label,fn] of [['Recurring Income',()=>{scheduleKind='income';navigateFinance('Schedules')}],['Recurring Bills',()=>{scheduleKind='bills';navigateFinance('Schedules')}],['Reconcile',()=>navigateFinance('Reconcile')],['Recently Deleted',()=>navigateFinance('Removed')],['Archive',()=>navigateFinance('Archive')],['Print',financePrintPopup],['Accounts',manageAccounts]]){const link=financeLink(label,fn);if(label===(tab==='Schedules'?(scheduleKind==='income'?'Recurring Income':'Recurring Bills'):tab==='Removed'?'Recently Deleted':tab))link.setAttribute('aria-current','page');nav.append(link)}footer.append(nav);root.append(footer);
}
function financeMorePanels(root){
 const grid=e('section',undefined,'finance-extra-grid');grid.setAttribute('aria-label','More Finance sections');
 const panel=(title,action,add)=>{
  const card=e('details',undefined,'finance-extra-card');card.open=false;
  const heading=e('summary',title);card.append(heading);
  const actions=e('div',undefined,'finance-extra-actions');
  if(add){const plus=b('+',add);plus.title='Add '+title.toLowerCase();plus.setAttribute('aria-label','Add '+title.toLowerCase());actions.append(plus)}
  actions.append(b('Open '+title,action));card.append(actions);grid.append(card);return card;
 };
 const recurring=(title,source,isIncome)=>{
  const card=panel(title,()=>{scheduleKind=isIncome?'income':'bills';navigateFinance('Schedules')},()=>workbookPopup('Add '+title,()=>isIncome?incomeForm():billForm()));
  const table=e('table',undefined,'wb-table wb-schedule-table');table.innerHTML='<thead><tr><th>Name</th><th>Account</th><th>Amount</th><th>Repeats</th><th>Actions</th></tr></thead>';
  const body=e('tbody');
  for(const rule of source.filter(x=>!x.deleted&&!x.archived&&x.frequency!=='once'&&matchesOwner(x.account))){
   const tr=e('tr');tr.append(e('td',rule.name),e('td',name(rule.account)),e('td',dollars(rule.amount)),e('td',frequencies[rule.frequency]||rule.frequency));
   const actions=e('td');actions.append(b('Edit',()=>workbookPopup('Edit '+title,()=>isIncome?incomeForm(rule):billForm(rule))));tr.append(actions);body.append(tr);
  }
  if(!body.children.length){const tr=e('tr'),cell=e('td','No recurring schedules yet.');cell.colSpan=5;tr.append(cell);body.append(tr)}
  table.append(body);card.append(table);return card;
 };
 recurring('Recurring Income',m.income,true);recurring('Recurring Bills',m.bills,false);
 const reconcile=panel('Reconcile',()=>navigateFinance('Reconcile'));
 reconcilePage(reconcile);
 const removed=panel('Recently Deleted',()=>navigateFinance('Removed'));
 removed.append(e('p','Review deleted entries and restore records when needed.'));
 const archivePanel=panel('Archive',()=>navigateFinance('Archive'));
 archivePanel.append(e('p','Browse past months and archived schedules. Restore or delete schedules in Archive.'));
 for(const rule of [...m.income,...m.bills].filter(x=>x.archived&&!x.deleted&&matchesOwner(x.account)).slice(0,5)){
  archivePanel.append(row(e('span',rule.name+' · '+name(rule.account)),b('Restore',()=>toggleArchive(rule))));
 }
 const print=panel('Print',financePrintPopup);
 print.append(e('p','Choose accounts and sections for a printable report.'));
 const manage=panel('Accounts',manageAccounts,()=>accountForm());
 for(const [key,label] of ownerOptions().filter(([key])=>key)){
  const group=e('div',undefined,'finance-extra-owner');group.append(e('h3',label));
  for(const account of orderedScopeAccounts().filter(a=>financeOwnerKey(a)===key)){
   group.append(row(e('span',account.name+' · '+(account.type==='savings'?'Savings':'Checking')),b('Edit',()=>accountForm(account))));
  }
  manage.append(group);
 }
 if(!activeAccounts().length)manage.append(e('p','No accounts yet.'));
 root.append(grid);
}
window.addEventListener('afterprint',()=>document.getElementById('financePrintOutput')?.remove());
function financePrintPopup(){workbookPopup('Print',host=>{
 host.parentElement.classList.add('finance-print-popup');host.append(e('h2','Print'));
 const owner=select('printOwner',ownerOptions(),selectedOwner());host.append(field('Account',owner));
 const choices=['Accounts','Bills','Income','Purchases','Transfers','Recurring Income','Recurring Bills'],checks=[],all=check('printAll',true),count=e('small'),selection=row(field('Select All',all),count);host.append(selection);
 const print=b('Print',()=>{
  document.getElementById('financePrintOutput')?.remove();const sheet=e('section');sheet.id='financePrintOutput';sheet.append(e('h1','Finance'),e('p',owner.options[owner.selectedIndex].text+' · '+monthName(billMonth,true)));
  const matches=id=>!owner.value||financeOwnerKey(m.accounts.find(a=>a.id===id))===owner.value,within=x=>{const date=x.kind==='bill'?x.due||x.scheduled||x.date:C.cashDate(x);return date?.slice(0,7)===billMonth};
  choices.forEach((section,i)=>{if(!checks[i].checked)return;sheet.append(e('h2',section));let rows,headers;
   if(section==='Accounts'){const cutoff=T.monthEnd(billMonth)<today()?T.monthEnd(billMonth):today(),report=C.forecast(cutoff<today()?balanceModelOn(m,cutoff):m,cutoff,0);headers=['Account','As of','Balance'];rows=[...report.accounts,...report.savings].filter(a=>matches(a.id)).map(a=>[a.name,dateLabel(cutoff),dollars(a.current)])}
   else if(section.startsWith('Recurring')){headers=['Name','Account','Repeats','Amount'];rows=m[section.endsWith('Income')?'income':'bills'].filter(x=>!x.deleted&&!x.archived&&x.frequency!=='once'&&matches(x.account)).map(x=>[x.name,name(x.account),frequencies[x.frequency],dollars(x.amount)])}
   else{headers=['Name','Date','Account','Amount','Status'];const kinds={Bills:['bill'],Income:['income','money-in'],Purchases:['money-out'],Transfers:['transfer']}[section];rows=C.events(m,T.monthEnd(billMonth),{byDue:section==='Bills',byExpected:section==='Income'}).filter(x=>kinds.includes(x.kind)&&within(x)&&(x.kind==='transfer'?matches(x.from)||matches(x.to):matches(x.account))).map(x=>[x.name,dateLabel(x.kind==='bill'?x.due||x.date:C.cashDate(x)),x.kind==='transfer'?name(x.from)+' → '+name(x.to):name(x.account),dollars(x.amount),statusLabel(x)])}
   const table=e('table'),thead=e('thead'),head=e('tr');headers.forEach(v=>head.append(e('th',v)));thead.append(head);table.append(thead);const body=e('tbody');for(const values of rows){const tr=e('tr');values.forEach(v=>tr.append(e('td',v)));body.append(tr)}table.append(body);sheet.append(rows.length?table:e('p','No records'));
  });document.body.append(sheet);closeFinanceCalendar();window.print();
 },'primary');
 function refresh(){const n=checks.filter(c=>c.checked).length;count.textContent=n+' of '+choices.length+' selected';all.checked=n===choices.length;all.indeterminate=n>0&&n<choices.length;print.disabled=!n}
 for(const label of choices){const n=check(label,true);checks.push(n);n.onchange=refresh;host.append(field(label,n))}all.onchange=()=>{checks.forEach(n=>n.checked=all.checked);refresh()};host.append(row(b('Cancel',()=>document.getElementById('wbFinancePopup')?.close()),print));refresh();
})}

function financeAccountGroups(panel,build){
 const groups=new Map();for(const a of orderedAccounts()){const raw=overviewOwnerKey(a);const key=raw.startsWith('name:')?raw.replace(/s$/,''):raw;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a)}
 for(const accounts of groups.values()){const owner=m.groups.find(g=>g.id===viewOwner(accounts[0]));panel.append(e('h3',owner?owner.name+'’s accounts':accounts[0].name.replace(/\s+(checking|savings).*$/i,'')+' accounts'));const grid=e('div',undefined,'finance-pair-grid');for(const a of accounts)grid.append(build(a));panel.append(grid)}
}
function accountsPage(root){
 const panel=card('Accounts'),tabs=row(),body=e('div');let view='Accounts';
 function fill(){body.replaceChildren();tabs.replaceChildren();for(const label of ['Accounts','People']){const button=b(label,()=>{view=label;fill()});button.setAttribute('aria-pressed',String(view===label));tabs.append(button)}
 if(view==='People'){const people=peopleSettings();people.open=true;people.querySelector('summary').remove();body.append(people);return}
 tabs.append(b('+ Add Account',()=>accountForm()));
 for(const [key,label] of ownerOptions().filter(([key])=>key)){body.append(e('h3',label));const accounts=orderedScopeAccounts().filter(a=>financeOwnerKey(a)===key);for(const a of accounts){const line=row(e('span',a.name),b('Edit',()=>accountForm(a)),minimalBillAction(b('Delete',()=>deleteAccount(a.id)),'Delete'));line.classList.add('finance-management-row');body.append(line)}if(!accounts.length)body.append(e('p','No accounts yet.'));}
 }
 panel.append(tabs,body,b('Done',()=>document.getElementById('wbFinancePopup')?.close()));root.append(panel);fill();
}

let reconcileSelected='';
function reconcilePage(root){
 const accounts=orderedScopeAccounts(),chosen=accounts.find(a=>a.id===reconcileSelected)||accounts.find(a=>matchesOwner(a.id))||accounts[0];
 if(!chosen){root.append(e('p','Add an account to reconcile.'));return}reconcileSelected=chosen.id;
 const host=e('section',undefined,'card cf-card finance-reconcile-card');root.append(host);
 const picker=select('reconcileAccount',accounts.map(a=>[a.id,accountLabel(a)]),chosen.id);picker.onchange=()=>{reconcileSelected=picker.value;render()};host.append(field('Account',picker));
 const previous=workbookPopupHost;workbookPopupHost=host;try{reconcileForm(chosen.id)}finally{workbookPopupHost=previous}
}
function depositBanner(root){
 const due=C.events(m,today()).filter(x=>matchesOwner(x.account)&&depositDue(x,today()));
 if(!due.length)return;
 const panel=e('div',undefined,'finance-deposit-banner');panel.append(e('strong',due.length+' deposit'+(due.length===1?'':'s')+' awaiting confirmation'));
 for(const deposit of due){const actions=row(b('Confirm '+deposit.name+' · '+dollars(deposit.amount),()=>confirmDeposit(deposit)),deleteDepositButton(deposit));actions.setAttribute('aria-label',deposit.name+' deposit actions');panel.append(actions)}root.append(panel);
}
function deleteDepositButton(item){
 const button=b('Delete',()=>deleteEvent(item),'secondary');
 button.setAttribute('aria-label','Delete deposit '+item.name);
 return button;
}
function depositForms(){
 if(!activeAccounts().length){accountForm(null,'checking','',()=>depositForms());return}moneyForm('in',null,scopedChecking()||activeAccounts().find(a=>matchesOwner(a.id))?.id);
}
function depositPage(root){
 const grid=e('div',undefined,'finance-deposit-grid');root.append(grid);
 for(const type of ['checking','savings']){
  const host=e('section',undefined,'wb-panel');grid.append(host);
  const choices=activeAccounts().filter(a=>a.type===type&&matchesOwner(a.id));
  if(!choices.length){host.append(e('h2','Record '+type+' deposit'),e('p','No '+type+' account in this view.'),b('Add '+type+' account',()=>accountForm(null,type)));continue}
  const mode=select('mode',[['new','New money'],['transfer','Transfer from another account']],'new');
  const source=select('from',[['','Choose source account'],...activeAccounts().map(a=>[a.id,a.name])],'');
  const sourceField=field('From account',source);sourceField.hidden=true;mode.onchange=()=>{sourceField.hidden=mode.value!=='transfer';source.required=mode.value==='transfer'};
  const previous=workbookPopupHost;workbookPopupHost=host;
  try{form('Record '+type+' deposit',[
   field('Deposit to',select('account',choices.map(a=>[a.id,a.name]),choices[0].id)),field('Deposit type',mode),sourceField,
   field('Amount ($)',number('amount','',.01)),field('Date',input('date','date',today())),field('Description',input('name','text','Money added')),separateDepositField(),
   e('p','New money increases this account. A transfer moves existing money and updates both accounts.')
  ],f=>{
   const to=activeAccounts().find(a=>a.id===f.account.value),amount=cents(f.amount.value),date=f.date.value;
   if(!to||to.type!==type||!matchesOwner(to.id))throw Error('Choose an account in this view.');
   if(!Number.isSafeInteger(amount)||amount<=0)throw Error('Enter a positive amount.');
   if(!date||date>today()||date<to.asOf||to.opening===null)throw Error('Set a starting balance and choose a date from that balance date through today.');
   if(f.mode.value==='transfer'){
    const from=activeAccounts().find(a=>a.id===f.from.value);
    if(!from||from.id===to.id)throw Error('Choose a different source account.');
    if(from.opening===null||date<from.asOf)throw Error('Set the source starting balance and use a date on or after it.');
    if(from.type==='savings'&&C.forecast(m,today(),0).savings.find(a=>a.id===from.id).current<amount)throw Error('Savings does not have enough cleared money.');
    C.recordTransfer(m,{id:uid(),name:reqName(f),from:from.id,to:to.id,amount,date,status:'completed'},today());
   }else{const next={id:uid(),name:reqName(f),account:to.id,direction:'in',amount,date,afterBalances:{}};checkDuplicateDeposit({...next,kind:'money-in',status:'cleared'},f.separateDeposit.checked);m.ledger??=[];m.ledger.push(next)}
  })}finally{workbookPopupHost=previous}
 }
}
function visiblePlans(report){
 return report.accounts.filter(account=>matchesOwner(account.id)).map(account=>({
  account,plan:T.paydayPlan(account,today(),C.add(today(),30))
 }));
}
function changeDepositDate(deposit){
 const original=C.events(m,C.add(today(),366)).find(item=>item.id===deposit.id);
 if(!original)return;
 form('Change expected deposit date',[
  e('p',name(original.account)+' · '+original.name+' · '+dollars(original.amount)),
  field('Expected date',input('expectedDate','date',deposit.date))
 ],fields=>{
  const date=fields.expectedDate.value;
  if(!date||date<today())throw Error('Choose today or a future date.');
  if(original.status==='planned')m.overrides[original.id]={...original,date,preferred:date};
  else m.overrides[original.id]={...original,expectedDate:date};
 });
}
const paydayTimings=[['unknown','Timing unknown'],['before','Before deposit'],['after','After deposit']];
function paydayBreakdown(account,plan){
 const section=e('section',undefined,'cf-payday-breakdown');
 if(!plan.hasPayday){
  section.append(e('p','No payday scheduled. This estimate covers the next 30 days.','cf-payday-note'));
  return section;
 }
 section.append(e('h4','On payday · '+dateLabel(plan.cutoff)));
 const schedule=m.income.find(rule=>rule.id===account.nextDeposit.ruleId&&!rule.deleted&&!rule.archived&&!rule.stop);
 const controls=row(b('Change this deposit date',()=>changeDepositDate(account.nextDeposit)));
 if(schedule&&schedule.frequency!=='once')controls.append(b('Edit recurring payday',()=>incomeForm(schedule)));
 const originalBills=new Map([
  ...C.events(m,plan.cutoff,{byDue:true}),...C.events(m,plan.cutoff)
 ].filter(item=>item.kind==='bill').map(item=>[item.id,item]));
 const entries=e('div',undefined,'cf-payday-entries');
 for(const item of plan.onDay){
  const line=e('div',undefined,'cf-payday-line');
  const label=item.kind==='income'?'Expected deposit · '+item.name:item.kind==='transfer'?item.name+' · '+name(item.from)+' → '+name(item.to):item.name;
  line.append(e('span',label),e('strong',dollars(item.delta)));
  const original=originalBills.get(item.id);
  if(item.kind==='bill'&&original){
   const timing=select('paydayTiming',paydayTimings,item.paydayTiming||'unknown');
   const error=e('small',undefined,'cf-shortfall');
   error.setAttribute('role','alert');
   timing.onchange=()=>{
    try{safeAction('Bill timing',()=>{m.overrides[item.id]={...original,paydayTiming:timing.value}})}
    catch(err){timing.value=item.paydayTiming||'unknown';error.textContent=err.message}
   };
   timing.setAttribute('aria-label','Posting order for '+item.name);
   line.append(timing,error);
  }
  entries.append(line);
 }
 section.append(entries);
 if(plan.preDeposit<0&&plan.bills.some(item=>item.paydayTiming==='before')&&plan.preDeposit<plan.available){
  section.append(e('p','Short '+dollars(-plan.preDeposit)+' before the deposit, based on bills marked Before deposit.','cf-shortfall'));
 }
 if(plan.conditionalShortfall&&plan.unknown.some(item=>item.delta<0)){
  section.append(e('p','May be short '+dollars(plan.conditionalShortfall)+' if bills come out first.','cf-payday-note'));
 }
 const after=e('div',undefined,'cf-payday-estimate');
 after.append(e('span','Estimated after payday activity'),e('strong',dollars(plan.after),plan.after<0?'cf-shortfall':''));
 section.append(after,controls);
 return section;
}
function beforePaydayEstimate(plan){
 const estimate=e('div',undefined,'cf-payday-estimate');
 estimate.append(e('span',plan.hasPayday?'Estimated left before payday':'Estimated left in 30 days'),
  e('strong',dollars(plan.available),plan.available<0?'cf-shortfall':''));
 if(plan.firstShort)estimate.append(e('p','First projected shortfall '+dateLabel(plan.firstShort)+' · '+dollars(-plan.firstShortBalance),'cf-shortfall'));
 return estimate;
}
function clearedBreakdown(account){
 const panel=e('details',undefined,'cf-overview-breakdown');
 panel.append(e('summary','Why this balance?'));
 if(account.current==null){panel.append(e('p','Set a starting balance to see the calculation.'));return panel}
 let balance=account.opening;
 panel.append(e('p','Starting balance on '+dateLabel(account.asOf)+' · '+dollars(balance)+(balance<0?' · Already below zero':'')));
 const entries=[...(account.clearedEntries||[])].sort((a,b)=>a.date.localeCompare(b.date));
 for(const entry of entries){
  const previous=balance;
  balance+=entry.delta;
  const crossed=previous>=0&&balance<0;
  panel.append(e('p',dateLabel(entry.date)+' · '+entry.name+' · '+(entry.delta>0?'+'+dollars(entry.delta):dollars(entry.delta))+' → '+dollars(balance)
   +(crossed?' · Balance went below zero':''),crossed?'cf-shortfall':''));
 }
 if(!entries.length)panel.append(e('p','No cleared activity counted after the starting balance.'));
 panel.append(e('strong','Cleared balance · '+dollars(account.current)));
 return panel;
}
function savingsBalanceCard(account,summaryOnly=false,source=m,editable=true){
 const assigned=reservedFor(account.id,undefined,source);
 const unassigned=account.current==null?null:Math.max(0,account.current-assigned);
 const transferable=unassigned==null?null:Math.min(unassigned,Math.max(0,account.current-(account.cushion||0)));
 const item=savingsDisclosure(account.name+' · '+(unassigned==null?'No recorded balance':dollars(unassigned)+' available after designating'),'savings|'+account.id);
 item.open=true;
 if(account.current!=null&&assigned>account.current)item.append(e('p','Goals exceed savings by '+dollars(assigned-account.current)+'. Assigning money to a goal does not deposit money into this account.','cf-shortfall'));
 item.append(balanceFooter('Cleared balance',account.current),balanceFooter('Set aside for goals',assigned));
 if(!summaryOnly)item.append(accountFunds(account,source,editable));
 item.append(balanceFooter('Unassigned savings',unassigned),balanceFooter('Free to transfer',transferable));
 const details=e('details',undefined,'cf-overview-breakdown');
 details.append(e('summary','How these amounts are calculated'),balanceFooter('Cleared savings',account.current));
 for(const fund of (source.goals||[]).filter(g=>g.account===account.id&&!g.deleted&&!g.archived&&g.reserved>0)){
  details.append(balanceFooter('Set aside for '+fund.name,fund.reserved));
 }
 details.append(balanceFooter('Total set aside',assigned),balanceFooter('Account cushion',account.cushion||0),
  e('p','You can designate any unassigned savings. Free to transfer is the amount you can move while keeping every fund covered and the account at or above its cushion.'));
 if(account.current!=null&&assigned>account.current)details.append(e('p','Funds exceed cleared savings by '+dollars(assigned-account.current)+'.','cf-shortfall'));
 item.append(details);
 if(!editable)return item;
 if(summaryOnly){
  const options=e('details');options.append(e('summary','Account options'),accountControls(account));
  item.append(row(b('Finance Workbook',()=>{selectOwner(accountView(account));tab='Overview';render()}),b('Savings',()=>{selectOwner(accountView(account));tab='Savings';render()})),options);
  return item;
 }
 const math=e('div',undefined,'cf-payday-math');
 for(const [label,amount] of [['Cleared savings',account.current],['Pending change',account.pending],['Projected savings',account.projected]]){
  const line=e('div',undefined,'cf-payday-line');
  line.append(e('span',label),e('strong',dollars(amount)));
  math.append(line);
 }
 item.append(math,moneyActions(account.id),b('Edit account',()=>accountForm(m.accounts.find(entry=>entry.id===account.id))));
 return item;
}
function accountPairLabel(account){
 const original=m.accounts.find(a=>a.id===account.id)||account;
 return original.name.normalize('NFKC').toLowerCase().trim()
  .replace(/(?:[\s\-–—]+)(?:checking|savings)\s*(?:account)?$/i,'')
  .replace(/[’']s$/i,'').replace(/[^\p{L}\p{N}]/gu,'');
}
function overviewOwnerKey(account){
 const original=m.accounts.find(a=>a.id===account.id)||account;
 const owner=viewOwner(original);
 return owner?'group:'+owner:'name:'+accountPairLabel(original);
}
function pairedChecking(saving,checkingAccounts){
 const label=accountPairLabel(saving);
 const exact=checkingAccounts.filter(a=>accountPairLabel(a)===label);
 if(label&&exact.length===1)return exact[0];
 // Legacy account names may omit the possessive apostrophe (e.g. Crystals).
 const base=x=>accountPairLabel(x).replace(/s$/,'');
 const legacy=checkingAccounts.filter(a=>base(a)===base(saving));
 if(base(saving)&&legacy.length===1)return legacy[0];
 const key=overviewOwnerKey(saving);
 const grouped=checkingAccounts.filter(a=>overviewOwnerKey(a)===key);
 return grouped.length===1?grouped[0]:null;
}
function savingsForChecking(checking,savings){
 const candidates=activeAccounts().filter(a=>a.type==='checking');
 return savings.filter(a=>pairedChecking(a,candidates)?.id===checking.id);
}
function latestCushionChange(audit,account){
 for(let i=audit.length-1;i>=0;i--){
  const entry=audit[i];
  if(entry.undone)continue;
  const change=entry.changes?.find(op=>op.key==='accounts'&&op.id===account.id);
  if(!change?.hadBefore||!change.hadAfter)continue;
  const before=change.before?.cushion??0;
  const after=change.after?.cushion??0;
  if(before===after)continue;
  return after===(account.cushion??0)&&before>after?{before,after,at:entry.at}:null;
 }
 return null;
}
function cushionOverview(account,plan){
 const note=e('div',undefined,'cf-cushion-overview');
 const target=account.cushion??0;
 const change=latestCushionChange(m.audit||[],account);
 if(!target&&!change)return null;
 note.append(e('strong',target?'Cushion target · '+dollars(target):'Cushion target · Off'));
 if(change)note.append(e('small','Cushion reduced from '+dollars(change.before)+' to '+dollars(change.after)));
 if(target&&Number.isFinite(plan.lowest)&&Number.isFinite(plan.preDeposit)){
  const remaining=Math.max(0,Math.min(target,plan.lowest,plan.preDeposit));
  if(remaining<target){
   note.dataset.low='true';
   note.append(e('small','Projected cushion remaining · '+dollars(remaining)+' ('+dollars(target-remaining)+' below target)'));
  }
 }
 return note;
}
function balanceFooter(label,amount){
 const footer=e('div',undefined,'cf-payday-line cf-balance-footer');
 footer.append(e('span',label),e('strong',dollars(amount)));
 return footer;
}
function overview(root,report){
 if(!activeAccounts().length){
  const setup=card('Set up your finances');
  setup.append(e('p','Add an account to see balances and forecasts. You can start with a bill and assign its paying account later.'),
   row(b('Add your first account',()=>accountForm(null),'primary'),
    b('Add income',()=>incomeForm(null,'once')),b('Add a bill',()=>addBill())));
  root.append(setup);
  if(!m.bills.length&&!Object.keys(m.overrides).length)return;
 }
 const p=card('Account balances'),grid=e('div',undefined,'cf-payday-grid');
 const plans=visiblePlans(report);
 const savings=report.savings.filter(account=>matchesOwner(account.id));
 grid.classList.add('cf-stacked-accounts');
 const checkingColumns=new Map();
 const deposits=C.events(m,today()).filter(x=>depositDue(x,today()));
 for(const {account,plan} of plans){
  const item=savingsDisclosure(account.name+' · Available '+dollars(account.current),'checking|'+account.id);item.open=true;
  item.classList.add('cf-checking-disclosure');
  item.append(balanceFooter('Estimated left before next payday',plan.preDeposit));
   const column=e('div',undefined,'cf-account-column');column.append(item);
  checkingColumns.set(account.id,column);
  grid.append(column);
 }
 for(const saving of savings){
  const checking=pairedChecking(saving,plans.map(p=>p.account));
  let column=checking&&checkingColumns.get(checking.id);
  if(!column){column=e('div',undefined,'cf-account-column');grid.append(column);}
  column.append(savingsBalanceCard(saving,true));
 }
 if(!plans.length&&!savings.length&&activeAccounts().length)p.append(e('p','No checking accounts in this view.'));
 const actions=row(b('Add account',()=>accountForm()));
 if(activeAccounts().length>1)actions.prepend(b('Transfer money',()=>transferForm(null,{from:scopedChecking()}),'primary'));
 p.append(actions,grid);
 p.classList.add('cf-payday-overview');
 root.append(p);

}

function deleteAccount(id){
 const account=activeAccounts().find(a=>a.id===id);
 if(!account)return;
 const attached=[...(m.ledger||[]),...m.transfers,...Object.values(m.overrides),...(m.goals||[]),...(m.reconciliations||[])].some(x=>!x.deleted&&!x.skipped&&[x.account,x.from,x.to].includes(id));
 if(attached){alert('This account has financial records. Keep it to preserve transaction history and account links.');return;}
 const linked=[...m.bills,...m.income].filter(r=>!r.deleted&&!r.archived&&r.account===id);
 const message='Delete '+account.name+'?'+(linked.length?' This will also archive '+linked.length+' linked active bill/income records so they no longer recur.':'')+' Historical records will be retained. No other account will be deleted.';
 financeConfirm(message,()=>safeAction('Delete account and archive linked schedules',()=>{
  for(const r of linked)r.archived=true;
  account.deleted=true;
 }));
}
function accountControls(account){
 const panel=e('div',undefined,'cf-overview-controls');
 const details=e('section');
 details.append(
  e('p','Starting balance '+dollars(account.opening)+' · '+dateLabel(account.asOf)),
  e('p','Pending '+dollars(account.pending)+' · Cushion '+dollars(account.cushion)),
  row(b('Edit account',()=>accountForm(m.accounts.find(a=>a.id===account.id))),
      b('Delete account',()=>deleteAccount(account.id),'link')));
 const history=(m.reconciliations||[]).filter(r=>!r.deleted&&r.account===account.id).reverse();
 if(history.length){
  const log=e('details');
  log.append(e('summary','Reconciliation history · '+history.length));
  for(const r of history)log.append(row(e('p',dateLabel(r.date)+' · Bank '+dollars(r.bank)+' · '+
   (r.applied?'Applied adjustment '+dollars(r.difference):r.difference?'Comparison only · difference '+dollars(r.difference):'Matched')+(r.notes?' · '+r.notes:'')),b('Delete reconciliation',()=>financeConfirm('Delete this reconciliation and reverse its balance adjustment?',()=>safeAction('Delete reconciliation',()=>removeReconciliation(r.id))),'link')));
  details.append(log);
 }
 const actions=row(b('Reconcile',()=>reconcileForm(account.id)));
 const due=C.events(m,today()).filter(x=>x.account===account.id&&depositDue(x,today()));if(due.length){const pending=e('details');pending.append(e('summary','Pending deposits · '+due.length));for(const deposit of due)pending.append(b('Confirm '+deposit.name,()=>confirmDeposit(deposit)));details.append(pending);}
 if(activeAccounts().length>1)actions.prepend(b('Transfer',()=>transferForm(null,{from:account.id})));
 panel.append(actions,details);
 return panel;
}
function checkDuplicateDeposit(item,separate){
 if(!['income','money-in'].includes(item.kind)||item.status!=='cleared')return;
 const duplicate=C.events(m,item.date,{byExpected:true}).find(other=>other.id!==item.id&&other.id!==item.linkedTransactionId&&['income','money-in'].includes(other.kind)&&!other.reconciliationId&&
  other.status==='cleared'&&other.account===item.account&&
  other.amount===item.amount&&(other.posted||other.date)===(item.posted||item.date));
 if(duplicate&&!separate)throw Error('This account already has a cleared deposit of '+dollars(item.amount)+' on '+dateLabel(item.posted||item.date)+'. Check the existing deposit. If the bank received two separate deposits, select “Additional separate bank deposit”.');
}
function separateDepositField(){
 return field('Additional separate bank deposit',check('separateDeposit',false));
}
function depositDue(item,day){
 return item.kind==='income'&&item.status!=='cleared'&&(item.expectedDate||item.date)<=day;
}
function confirmDeposit(item){
 const account=m.accounts.find(a=>a.id===item.account);
 const matches=(m.ledger||[]).filter(x=>!x.deleted&&!x.reconciliationId&&!x.afterDepositId&&
  x.account===item.account&&x.direction==='in'&&x.amount===item.amount&&x.date<=today());
 const options=[...(matches.length?[['','Choose how to record this deposit']]:[]),['new','Add this posted deposit'],...matches.map(x=>[x.id,'Use recorded deposit · '+dateLabel(x.date)+' · '+x.name])];
 const source=select('source',options,matches.length?'':'new');
 source.required=true;
 const date=input('posted','date',item.expectedDate||item.date);
 date.max=today();
 const amount=number('amount',item.amount/100,.01);
 source.onchange=()=>{
  const match=matches.find(x=>x.id===source.value);
  date.value=match?.date||item.expectedDate||item.date;
  amount.value=(match?.amount??item.amount)/100;
  date.readOnly=amount.readOnly=!!match;
 };
 form('Confirm '+item.name+' · '+name(item.account),[
  field('Deposit record',source),field('Bank posting date',date),field('Posted amount ($)',amount),separateDepositField(),
  e('p','If this paycheck is already in the workbook, use its recorded deposit.','cf-wide'),
  field('Already included in the starting balance on '+dateLabel(account.asOf),check('included',false))
 ],f=>{
  const current=C.events(m,today()).find(x=>x.id===item.id&&x.account===item.account);
  if(!current||current.status==='cleared')throw Error('This deposit has changed. Reopen Income.');
  const match=matches.find(x=>x.id===source.value);
  if(!match&&source.value!=='new')throw Error('Choose a deposit record.');
  const posted=match?.date||date.value;
  if(!posted||posted>today())throw Error('Enter the bank posting date through today.');
  if(f.included.checked&&posted>account.asOf)throw Error('This deposit came after the starting balance date.');
  if(!match&&posted<=account.asOf&&!f.included.checked)throw Error('This deposit is on or before the end-of-day starting balance. Verify it against the bank and select Already included if applicable.');
  if(!Number.isSafeInteger(match?.amount??cents(amount.value))||(match?.amount??cents(amount.value))<=0)throw Error('Enter a positive deposit amount.');
  checkDuplicateDeposit({...current,date:posted,posted,amount:match?.amount??cents(amount.value),status:'cleared',linkedTransactionId:match?.id},f.separateDeposit.checked);
  const tags=match?match.afterBalances:{};
  m.overrides[item.id]={...current,preferred:current.preferred||current.date,date:posted,posted,
   amount:match?.amount??cents(amount.value),status:'cleared',cleared:true,afterBalances:tags,
   notes:match?.notes||current.notes||'',...(match?{linkedTransactionId:match.id}:{})};
  if(match)match.deleted=true;
 });
}
function income(root){
 const p=card('Manage income');const end=T.monthEnd(billMonth);const deposits=C.events(m,end).filter(x=>['income','money-in'].includes(x.kind)&&matchesOwner(x.account)&&x.date?.slice(0,7)===billMonth);
 const totals=e('div',undefined,'cf-month-totals');for(const [label,items] of [['Expected income',deposits],['Received',deposits.filter(x=>x.status==='cleared')],['Still expected',deposits.filter(x=>x.status!=='cleared')]]){const tile=e('div');tile.append(e('span',label),e('strong',dollars(items.reduce((n,x)=>n+x.amount,0))));totals.append(tile)}p.append(totals);
 const views=row();views.classList.add('cf-bill-views');const host=e('div');let selected='All income';
 function fill(){host.replaceChildren();for(const button of views.children)button.setAttribute('aria-pressed',String(button.textContent===selected));const list=deposits.filter(x=>selected==='Received'?x.status==='cleared':selected==='Pending'?x.status==='pending':selected==='Late'?depositDue(x,today())&&x.date<today():selected==='Expected'?x.status==='planned':true).sort((a,b)=>a.date.localeCompare(b.date));const table=e('table',undefined,'wb-table');table.innerHTML='<thead><tr><th>Date</th><th>Income</th><th>Account</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>';const body=e('tbody');for(const x of list){const tr=e('tr');tr.append(e('td',dateLabel(x.date)),e('td',x.name),e('td',name(x.account)),e('td',dollars(x.amount)),e('td',x.status==='cleared'?'Received':x.status==='pending'?'Pending':'Expected'));const actions=e('td');if(depositDue(x,today()))actions.append(b('Confirm',()=>confirmDeposit(x)));actions.append(b('Edit',()=>occurrenceForm(x)),b('Delete',()=>deleteEvent(x),'link'));const rule=m.income.find(r=>r.id===x.ruleId&&!r.deleted);if(rule&&rule.frequency!=='once')actions.append(b('Schedule',()=>incomeForm(rule)));tr.append(actions);body.append(tr)}table.append(body);const scroll=e('div',undefined,'wb-scroll');scroll.append(table);host.append(scroll);if(!list.length)host.append(e('p','No income in this view.'))}
 for(const label of ['All income','Expected','Pending','Received','Late'])views.append(b(label,()=>{selected=label;fill()}));p.append(views,row(b('+ Income',depositForms),b('+ Expected deposit',()=>incomeForm(null,'once')),b('Recurring schedules',()=>navigateFinance('Schedules'))),host);root.append(p);fill();
}
function dueLabel(x){return x.due?(x.certainty==='estimated'?'Estimated ':'')+dateLabel(x.due):'Unknown'}
function billCard(item){
 const status=item.status==='cleared'?'paid':item.status==='pending'?'pending':
  !item.due?'needs-date':item.due<today()?'overdue':item.due<=C.add(today(),30)?'due-soon':'upcoming';
 const labels={paid:'Cleared',pending:'Pending','needs-date':'Needs date',overdue:'Overdue',
  'due-soon':item.due===today()?'Due today':'Due soon',upcoming:'Upcoming'};
 const article=e('article',undefined,'cf-bill-row');
 article.dataset.billStatus=status;
 const owner=accountOwner(m.accounts.find(a=>a.id===item.account));
 const cells=e('div',undefined,'cf-bill-cells');
 const date=e('span',item.due?dateLabel(item.due):'Needs date','cf-bill-date');
 const title=e('button',item.name,'cf-bill-name');title.type='button';title.setAttribute('aria-expanded','false');
 const account=e('span',item.account?name(item.account):'Choose account','cf-account-label');
 if(owner)account.dataset.cfOwner=owner;
 const savedAccount=m.accounts.find(a=>a.id===item.account);
 if(savedAccount?.accent)account.style?.setProperty('--cf-account-accent',accountAccent(savedAccount));
 const amount=e('strong',dollars(item.amount),'cf-bill-amount');
 const indicator=e('div',undefined,'cf-bill-indicator');
 indicator.append(badge(labels[status]));
 const clearance=e('div',undefined,'cf-clearance');
 if(item.status!=='cleared')clearance.append(b(item.status==='pending'?'Mark cleared':'Record payment',()=>payment(item,item.status==='pending')));
 cells.append(date,title,account,amount,indicator,clearance);
 const details=e('details',undefined,'cf-bill-details');
 const summary=e('summary','Details');summary.hidden=true;
 details.append(summary,e('p','Preferred payment '+dateLabel(item.preferred||item.date)),
  ...(item.paymentDate?[e('p','Payment sent '+dateLabel(item.paymentDate))]:[]),
  ...(item.posted?[e('p','Posted '+dateLabel(item.posted))]:[]),
  ...(item.estimatedAmount?[e('p','Estimated amount')]:[]),
  ...(item.notes?[e('p',item.notes)]:[]));
 title.onclick=()=>{details.open=!details.open};
 details.ontoggle=()=>title.setAttribute('aria-expanded',String(details.open));
 const editHost=e('div');
 const edit=()=>{details.open=true;occurrenceForm(item,editHost)};
 const detailActions=row(b('Edit',edit),deleteBillButton(item,'link'));
 if(item.status==='planned')detailActions.append(b('Record pending payment',()=>payment(item,false)),b('Skip this one',()=>safeAction('Skip bill occurrence',()=>{m.overrides[item.id]={...item,skipped:true}}),'link'));
 if(item.status==='cleared'){
  const undo=input('undoClearance','checkbox','',false);undo.checked=true;
  const label=e('label',undefined,'cf-undo-clearance');label.append(undo,e('span','Cleared at bank (uncheck to reverse)'));
  undo.onchange=()=>{if(undo.checked)return;if(!confirm('Reverse clearance for '+item.name+'?')){undo.checked=true;return;}
   safeAction('Reverse bill clearance',()=>{
    const prior=item.clearancePrevious;
    const status=prior?.status==='planned'?'planned':'pending';
    const next={...item,status,paid:status==='pending',cleared:false,posted:status==='pending'?(prior?.posted||item.paymentDate||item.posted):'',date:status==='pending'?(prior?.date||item.paymentDate||item.date):(item.preferred||item.due||item.date)};
    if(status==='planned'){delete next.paymentDate;delete next.afterBalances;const linked=(m.ledger||[]).find(x=>x.id===item.linkedTransactionId&&x.linkedBillId===item.id);if(linked){linked.deleted=false;delete linked.linkedBillId;}delete next.linkedTransactionId;}
    else next.paymentDate=prior?.paymentDate||item.paymentDate||item.posted;
    delete next.clearancePrevious;
    m.overrides[item.id]=next;
   });
  };details.append(label);
 }
 details.append(detailActions,editHost);
 article.append(cells,details);
 return article;
}
// One-click register payment: record today as paid/cleared, using the existing ledger logic.
function quickPayBill(bill){
 if(bill.status!=='planned')return;
 if((bill.due||bill.scheduled||bill.date||'').slice(0,7)<today().slice(0,7)){workbookPopup('Record historical payment',()=>payment(bill,false));return;}
 try{
  const current=billsForMonth().find(x=>x.id===bill.id);
  if(!current||current.status!=='planned')return;
  safeAction('Pay '+current.name,()=>{
   const date=today();
   T.billPayment(m,C,current,{date,paymentDate:date,status:'cleared'});
   m.overrides[current.id].clearancePrevious={status:current.status,date:current.date,posted:current.posted,paymentDate:current.paymentDate};
  });
 }catch(err){alert(err.message||'Could not record payment.');}
}
function minimalBillAction(button,label){
 const paths={Edit:'<path d="M12 20h9"/><path d="m16.5 3.5 4 4L8 20l-5 1 1-5Z"/>',Pay:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h3"/>',Clear:'<path d="m5 12 4 4L19 6"/>',Delete:'<path d="M3 6h18M8 6V4h8v2M5 6l1 15h12l1-15M10 10v7m4-7v7"/>'};
 const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg');
 glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('fill','none');glyph.setAttribute('stroke','currentColor');glyph.setAttribute('stroke-width','1.7');glyph.setAttribute('stroke-linecap','round');glyph.setAttribute('stroke-linejoin','round');glyph.setAttribute('aria-hidden','true');glyph.innerHTML=paths[label];
 button.classList.add('wb-minimal-action');button.dataset.billAction=label.toLowerCase();button.title=button.getAttribute('aria-label')||label;button.setAttribute('aria-label',button.title);
 button.replaceChildren(...(label==='Delete'?[glyph]:[document.createTextNode(label)]));return button;
}
function payment(bill,clearing){
 const date=input('paymentDate','date',clearing?today():bill.paymentDate||((bill.due||bill.scheduled||'').slice(0,7)<today().slice(0,7)?'':today()));
 const status=select('paymentStatus',[['cleared','Paid · cleared'],['pending','Pending bank clearance']],clearing?'cleared':'pending');
 const choices=(m.ledger||[]).filter(x=>!x.deleted&&!x.afterDepositId&&!x.reconciliationId&&x.direction==='out'&&x.status!=='pending'&&x.account===bill.account&&x.amount===bill.amount&&x.date<=today());
 const existing=select('ledgerId',[['','Record this payment'],...choices.map(x=>[x.id,dateLabel(x.date)+' · '+x.name+' · '+dollars(x.amount)])],'');
 const f=form(clearing?'Mark bill Cleared':'Mark bill Paid',[
  e('p',bill.name+' · '+dollars(bill.amount)+' · '+name(bill.account),'cf-payment-preview'),
  field(clearing?'Bank clearance date':'Payment date',date),
  ...(!clearing?[field('Payment status',status)]:[]),field('Use matching transaction',existing)
 ],fields=>{
  const actual=fields.paymentDate.value;
  const paidOn=clearing&&bill.status==='pending'?historyDate(bill):actual;
  if(!actual||actual>today()||actual<paidOn)throw Error('Enter a valid date from payment through today.');
  T.billPayment(m,C,bill,{date:actual,paymentDate:paidOn,status:clearing?'cleared':fields.paymentStatus.value,ledgerId:fields.ledgerId?.value});
  if(clearing)m.overrides[bill.id].clearancePrevious={status:bill.status,date:bill.date,posted:bill.posted,paymentDate:bill.paymentDate};
 });
 existing.onchange=()=>{
  const matching=choices.find(x=>x.id===existing.value);
  if(matching){date.value=matching.date;status.value='cleared'}
 };
 f.querySelector('button[type=submit]').textContent=clearing?'Save clearance':'Save payment';
}
function removeReconciliation(id){
 const comparison=m.reconciliations?.find(r=>r.id===id);
 if(comparison)comparison.deleted=true;
 for(const entry of m.ledger||[])if(entry.reconciliationId===id)entry.deleted=true;
}
function removeEvent(item){
 if(item.reconciliationId){removeReconciliation(item.reconciliationId);return}
 if(item.kind==='transfer'||item.kind==='money-in'||item.kind==='money-out'){
  const records=item.kind==='transfer'?m.transfers:m.ledger;
  const entry=records?.find(r=>r.id===item.id);
  if(entry)entry.deleted=true;
 }else{
  if(item.kind==='bill'&&item.status==='cleared'){
   // Removing the bill is not a bank refund. Retain one standalone bank payment.
   const linked=item.linkedTransactionId&&m.ledger.find(x=>x.id===item.linkedTransactionId&&!x.deleted);
   if(linked)Object.assign(linked,{amount:item.amount,account:item.account,date:C.cashDate(item),posted:item.posted,status:'cleared',afterBalances:T.copy(item.afterBalances||{})});
   if(!linked)m.ledger.push({id:uid(),name:item.name,account:item.account,direction:'out',amount:item.amount,date:C.cashDate(item),posted:item.posted,status:'cleared',afterBalances:T.copy(item.afterBalances||{}),notes:item.notes||'',removedBillId:item.id});
   m.overrides[item.id]={...item,deleted:true};return;
  }
  m.overrides[item.id]={...item,deleted:true};
  if(item.linkedTransactionId){const linked=m.ledger?.find(r=>r.id===item.linkedTransactionId);if(linked)linked.deleted=true;}
 }
}
function deleteEvent(item){
 financeConfirm('Delete '+item.name+' · '+dollars(item.amount)+' · '+dateLabel(item.posted||item.date||item.due)+'? '+(item.kind==='bill'&&item.status==='cleared'?'The bill is removed; its recorded bank payment remains in transactions. ':item.status==='cleared'?'This removes a recorded bank transaction and may change past and current balances. ':'This removes only this occurrence, not the recurring schedule. ')+'You can recover it from Recently Deleted.',()=>safeAction('Delete '+item.name,()=>{const live=C.events(m,C.add(today(),1100),{byDue:true}).find(x=>x.id===item.id)||C.events(m,C.add(today(),1100),{byExpected:true}).find(x=>x.id===item.id);if(!live||['account','from','to','amount','date','status'].some(k=>live[k]!==item[k]))throw Error('This record changed. Reopen the workbook.');removeEvent(item)}));
}
function deleteBillButton(item,cls='secondary'){
 const button=b('Delete',()=>deleteEvent(item),cls);
 button.setAttribute('aria-label','Delete bill '+item.name+' '+dateLabel(item.due||item.date));
 return button;
}
function addBill(){oneTimeBill();}
function billMode(editor,repeating){const controls=row();for(const [label,active,action] of [['One-time',!repeating,oneTimeBill],['Repeating',repeating,()=>billForm()]]){const button=b(label,()=>{const form=editor.querySelector('form');if(form?.dataset.dirty==='true'&&!confirm('Discard unsaved changes?'))return;editor.remove();action()});button.setAttribute('aria-pressed',String(active));controls.append(button)}editor.querySelector('h2').after(controls)}
function oneTimeBill(){
 const id=uid();
 const billEditor=form('Add Bill',[
  field('Bill name',input('name','text','')),field('Paying account',acct(scopedChecking(),true)),
  field('Amount ($)',number('amount','',.01)),field('Due date',input('due','date',today())),
  hiddenFinanceField('preferred',''),
  financeChecks(inlineCheck('Amount is an estimate','estimatedAmount',false)),field('Notes',note('notes'))
 ],f=>{
  ensureChecking(f.account.value);
  const due=f.due.value||null, preferred=f.preferred.value||due||'';
  m.overrides[id]={id,kind:'bill',standalone:true,name:reqName(f),account:f.account.value,
   amount:cents(f.amount.value),date:preferred,preferred,scheduled:due||preferred,due,
   certainty:due?'verified':'unknown',estimatedAmount:f.estimatedAmount.checked,notes:value(f,'notes'),
   status:'planned',paid:false,cleared:false};
 });billMode(billEditor.closest('.cf-inline-form'),false);
}
const monthName=(value,withYear=false)=>new Intl.DateTimeFormat('en-US',{month:'long',...(withYear?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(value+'-01T00:00:00Z'));
function changeMonth(value){
 if(/^\d{4}-(0[1-9]|1[0-2])$/.test(value)&&value>='1900-01'&&value<='2199-12'){
  billMonth=value;periodOffset=0;calendarDay='';redrawFinanceInPlace();
 }
}

// A single popup owner for every Finance calendar, including modal fields.
let financeCalendar=null;
function closeFinanceCalendar(restore=false){if(!financeCalendar)return;const {panel,trigger}=financeCalendar;financeCalendar=null;panel.remove();trigger?.setAttribute('aria-expanded','false');if(restore&&trigger?.isConnected)trigger.focus({preventScroll:true})}
document.addEventListener('toggle',event=>{
 if(financeCalendar&&event.target.open&&event.target.matches('details.finance-add-menu,details.mr-menu,details.cf-row-menu'))closeFinanceCalendar();
},true);
function openFinanceCalendar(trigger,paint){
 closeFinanceCalendar();const panel=e('div',undefined,'coastal-calendar');panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Choose date');
 (trigger.closest('dialog')||document.body).append(panel);financeCalendar={panel,trigger};trigger.setAttribute('aria-expanded','true');paint(panel);
 const bounds=trigger.getBoundingClientRect(),width=Math.min(304,innerWidth-24);panel.style.width=width+'px';panel.style.left=Math.max(12,Math.min(bounds.left,innerWidth-width-12))+'px';panel.style.top=Math.max(12,Math.min(bounds.bottom+6,innerHeight-panel.offsetHeight-12))+'px';panel.querySelector('button')?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',event=>{for(const menu of document.querySelectorAll('.finance-add-menu[open]'))if(!menu.contains(event.target))menu.open=false;if(financeCalendar&&!financeCalendar.panel.contains(event.target)&&!financeCalendar.trigger.contains(event.target))closeFinanceCalendar()},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape')for(const menu of document.querySelectorAll('.finance-add-menu[open]'))menu.open=false;if(event.key==='Escape'&&financeCalendar){event.preventDefault();event.stopImmediatePropagation();closeFinanceCalendar(true)}},true);
window.addEventListener('resize',()=>closeFinanceCalendar());
function financeMonthField(value,onChange,{all=false,years=null,yearOnly=false}={}){
 let selected=value||today().slice(0,7),shownYear=Number(selected.slice(0,4));const wrap=e('div',undefined,'coastal-month-field');
 const month=b(selected.slice(5)==='all'?'All Months':monthName(selected),()=>open('months')),year=b(String(shownYear),()=>open('years'));month.setAttribute('aria-label','Choose month');year.setAttribute('aria-label','Choose year');
 wrap.append(financeGlyph('calendar'));if(!yearOnly)wrap.append(month,e('span','|','coastal-divider'));wrap.append(year);
 function choose(next){selected=next;closeFinanceCalendar(true);onChange(next)}
 function open(mode){const trigger=mode==='months'?month:year;openFinanceCalendar(trigger,panel=>{
 const draw=()=>{panel.replaceChildren();const grid=e('div',undefined,'coastal-calendar-grid');
 const shift=delta=>{shownYear=Math.max(1900,Math.min(2199,shownYear+delta));draw()};
 panel.append(row(b('‹',()=>shift(mode==='years'?-12:-1)),b(String(shownYear),()=>{if(!yearOnly)mode=mode==='months'?'years':'months';draw()}),b('›',()=>shift(mode==='years'?12:1))));
 const choices=mode==='months'?[...(all?[['all','All Months']]:[]),...Array.from({length:12},(_,i)=>[String(i+1).padStart(2,'0'),monthName('2000-'+String(i+1).padStart(2,'0'))])]:Array.from({length:12},(_,i)=>shownYear-5+i).filter(y=>y>=1900&&y<=2199&&(!years||years.includes(y))).map(y=>[String(y),String(y)]);
 for(const [v,label] of choices){const button=b(label,()=>choose(mode==='months'?shownYear+'-'+v:v+'-'+selected.slice(5)));button.setAttribute('aria-pressed',String(mode==='months'?v===selected.slice(5):v===selected.slice(0,4)));grid.append(button)}
 panel.append(grid,b('Close',()=>closeFinanceCalendar(true)));};draw();
 });}return wrap;
}
function financeDateField(native,label){
 const wrap=e('span',undefined,'coastal-date-field'),text=input('', 'text','',native.required),trigger=b('▾',()=>{shown=(native.value||today()).slice(0,7);openFinanceCalendar(trigger,paint)});
 native.classList.add('coastal-date-native');native.tabIndex=-1;text.removeAttribute('name');text.placeholder='MM/DD/YYYY';text.setAttribute('aria-label',label+' (MM/DD/YYYY)');trigger.setAttribute('aria-label','Choose '+label.toLowerCase());
 const display=()=>{text.value=native.value?new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(native.value+'T00:00:00Z')):'';text.setCustomValidity('')};display();
 const apply=date=>{const previous=native.value;native.value=date;const valid=native.value===date&&native.validity.valid;text.setCustomValidity(valid?'':'Choose a valid date within the allowed range.');if(!valid){native.value=previous;return}if(valid){display();native.dispatchEvent(new Event('input',{bubbles:true}));native.dispatchEvent(new Event('change',{bubbles:true}));closeFinanceCalendar(true)}};
 text.onchange=()=>{if(!text.value.trim()&&!native.required){apply('');return}const parsed=/^\d{4}-\d{2}-\d{2}$/.test(text.value)?text.value:typeof dateTextToISO==='function'?dateTextToISO(text.value):'';if(!parsed){text.setCustomValidity('Enter a valid date as MM/DD/YYYY.');return}apply(parsed)};
 native.addEventListener('change',display);native.addEventListener('invalid',()=>{text.setCustomValidity('Choose a valid date within the allowed range.');text.focus()});
 let shown=(native.value||today()).slice(0,7);
 function paint(panel){panel.replaceChildren();const header=financeMonthField(shown,next=>{shown=next;openFinanceCalendar(trigger,paint)});const move=delta=>{const date=new Date(shown+'-01T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+delta);shown=date.toISOString().slice(0,7);paint(panel)};
 const previous=b('‹',()=>move(-1)),next=b('›',()=>move(1));previous.setAttribute('aria-label','Previous month');next.setAttribute('aria-label','Next month');panel.append(row(previous,header,next));const days=e('div',undefined,'coastal-calendar-days');for(const day of ['Su','Mo','Tu','We','Th','Fr','Sa'])days.append(e('small',day));for(let i=0;i<new Date(shown+'-01T00:00:00Z').getUTCDay();i++)days.append(e('span'));
 for(let i=1;i<=Number(T.monthEnd(shown).slice(-2));i++){const date=shown+'-'+String(i).padStart(2,'0'),button=b(String(i),()=>apply(date));button.disabled=!!(native.min&&date<native.min||native.max&&date>native.max);button.setAttribute('aria-label',date);button.setAttribute('aria-pressed',String(date===native.value));if(date===today())button.setAttribute('aria-current','date');days.append(button)}
 const now=b('Today',()=>apply(today()));now.disabled=!!(native.min&&today()<native.min||native.max&&today()>native.max);panel.append(days,row(now,b('Close',()=>closeFinanceCalendar(true))));}
 wrap.append(native,financeGlyph('calendar'),text,trigger);return wrap;
}
function financeYearField(value,onChange,years){return financeMonthField(value+'-01',next=>onChange(next.slice(0,4)),{years,yearOnly:true})}
function financeRangeField(from,to,onChange){
 const wrap=e('div',undefined,'coastal-range-field'),start=input('from','date',from,false),end=input('to','date',to,false);
 const startField=financeDateField(start,'From date'),endField=financeDateField(end,'To date');
 function limits(){start.max=end.value||maxDate;end.min=start.value||minDate}limits();
 const changed=()=>{limits();if(start.validity.valid&&end.validity.valid)onChange(start.value,end.value)};start.addEventListener('change',changed);end.addEventListener('change',changed);wrap.append(startField,e('span','→'),endField);return wrap;
}

function monthPicker(){return financeMonthField(billMonth,changeMonth)}

function billsForMonth(){
 return C.events(m,T.monthEnd(billMonth),{byDue:true}).filter(item=>item.kind==='bill'&&matchesOwner(item.account));
}
function overviewMonth(root){
 const panel=card('Monthly bills');panel.classList.add('cf-clean-monthly');
 const totals=T.billTotals(T.billMonthRows(billsForMonth(),billMonth));
 const grid=e('div',undefined,'cf-month-totals');
 for(const [label,amount] of [['Total scheduled',totals.total],['Paid',totals.cleared],['Payment pending',totals.pending],['Still to pay',totals.planned]]){
  const metric=e('div');
  metric.append(e('span',label),e('strong',dollars(amount)));
  grid.append(metric);
 }
 panel.append(row(monthPicker(),b('This month',()=>changeMonth(today().slice(0,7))),b('View '+monthName(billMonth)+' bills',()=>{tab='Bills';billView='All bills';billSearch='';filters.frequency='';render()})),grid);
 root.append(panel);
}
function financeSelection(noun='transaction'){
 const items=new Map(), entries=new Map();
 const bar=row();
 bar.classList.add('cf-delete-bar');
 function fill(selected){
  items.clear();
  for(const [key,entry] of entries){
   if(selected)items.set(key,entry);
   for(const box of entry.boxes)box.checked=selected;
  }
  refresh();
 }
 const all=b('Select all',()=>fill(true));
 const clear=b('Clear selection',()=>fill(false));
 function erase(){
  const count=items.size;
  if(!count)return;
  financeConfirm('Delete '+count+' selected '+(count===1?noun:'entries')+'? You can undo this action.',()=>safeAction('Delete '+count+' '+(count===1?noun:noun==='bill entry'?'bill entries':'transactions'),()=>{
   for(const {item,schedule} of items.values()){
    if(schedule){item.deleted=true;item.archived=true}
    else removeEvent(item);
   }
  }));
 }
 const remove=b('Delete selected',erase);
 const footerDelete=b('Delete selected',erase);
 const top=row(all,remove,clear);
 bar.append(footerDelete,b('Clear selection',()=>fill(false)));
 function refresh(){
  bar.hidden=items.size===0;
  remove.disabled=clear.disabled=!items.size;
  all.disabled=items.size===entries.size;
  remove.textContent=footerDelete.textContent='Delete selected ('+items.size+')';
 }
 refresh();
 function attach(article,item,schedule=false){
  const key=(schedule?'rule':item.kind)+'|'+item.id;
  const label=e('label',undefined,'cf-delete-check');
  const box=input(noun==='bill entry'?'selectBill':'selectTransaction','checkbox','',false);
  const description='Select '+item.name+(schedule?' (undated schedule)':' · '+dateLabel(item.due||item.date))+' for deletion';
  box.setAttribute('aria-label',description);
  label.title=description;
  if(!entries.has(key))entries.set(key,{item,schedule,boxes:[]});
  const entry=entries.get(key);
  entry.boxes.push(box);
  all.disabled=false;
  box.onchange=()=>{
   if(box.checked)items.set(key,entry);else items.delete(key);
   for(const copy of entry.boxes)copy.checked=box.checked;
   refresh();
  };
  label.append(box);
  article.classList.add('cf-selectable-bill');
  if(article.tagName==='TR'){const cell=e('td');cell.append(label);article.prepend(cell)}else article.append(label);
  return article;
 }
 return {bar,top,attach};
}
// Reconstruct the saved records first, then let the normal cleared-balance
// calculation apply the transaction dates and opening-balance rules.
function balanceModelOn(model,cutoff){return T.balanceModelOn(model,cutoff)}
function noteBalanceTransition(entry,wasApplied){
 (entry.balanceTransitions??=[]).push({at:new Date().toISOString(),wasApplied});
}
function billsBalanceDate(month,day,now){
 const end=day||T.monthEnd(month);
 return end<now?end:now;
}
function bills(root){
 const selection=financeSelection('bill entry');
 const selectableBill=item=>billCard(item);
 const p=card('Bills & expenses');p.classList.add('cf-clean-bills');
 const now=today(),cutoff=billsBalanceDate(billMonth,calendarDay,now);
 const historical=cutoff<now;
 const source=historical?balanceModelOn(m,cutoff):m;
 const end=T.monthEnd(billMonth);
 const report=C.forecast(source,cutoff,Math.max(0,C.day(end)-C.day(cutoff)));
 const balances=report.accounts.filter(account=>matchesOwner(account.id));
 const checking=balances.length&&balances.every(a=>Number.isInteger(a.current))
  ? balances.reduce((sum,a)=>sum+a.current,0):null;
 const previous=C.add(billMonth+'-01',-1).slice(0,7), next=C.add(T.monthEnd(billMonth),1).slice(0,7);
 const monthNav=row(b('‹ '+monthName(previous),()=>changeMonth(previous)),e('h3',monthName(billMonth,true),'cf-month-title'),b(monthName(next)+' ›',()=>changeMonth(next)));
 monthNav.classList.add('cf-month-nav');
 p.append(monthNav,row(monthPicker(),b('This month',()=>changeMonth(today().slice(0,7))),b('Add bill',addBill,'primary'),b('Recurring schedules',()=>navigateFinance('Schedules'))));
 p.querySelector('.cf-month-nav')?.nextElementSibling?.classList.add('cf-bills-toolbar');
 const all=billsForMonth();
 const monthly=T.billMonthRows(all,billMonth), totals=T.billTotals(monthly);
 const ownerLabel=ownerOptions().find(([id])=>id===selectedOwner())?.[1]||'All accounts';
 const totalGrid=e('div',undefined,'cf-month-totals');
 totalGrid.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,135px),1fr))';
 const left=checking===null?null:balances.reduce((sum,account)=>sum+account.projected,0);
 for(const [label,amount] of [['Total due this month',totals.total],['Paid',totals.cleared],['Payment pending',totals.pending],
  ['Still to pay',totals.planned],['Available checking',checking],['Estimated month-end',left]]){
  const tile=e('div');
  if(label==='Available checking'){
   const details=e('details'),summary=e('summary');
   summary.append(e('span',label),e('strong',dollars(amount)));
   summary.style.display='grid';
   details.append(summary,e('p','Cleared through '+dateLabel(cutoff)));
   for(const account of balances){
    const balance=savingsDisclosure(account.name+' · '+dollars(account.current),'checking|'+account.id);
    if(account.current!=null)balance.append(clearedBreakdown(account));
    if(!historical)balance.append(b('Transfer to savings',()=>transferToSavings(account.id)));
    details.append(balance);
   }
   tile.append(details);
  }else{
   tile.append(e('span',label),e('strong',dollars(amount)));
   if(label==='Estimated month-end')tile.title='Projected through '+dateLabel(end)+'. Carries the cleared balance forward, adds deposits on their expected dates, and subtracts open bills and planned activity once.';
  }
  totalGrid.append(tile);
 }
 p.append(e('p',monthName(billMonth,true)+' · '+ownerLabel,'cf-totals-scope'),totalGrid);
 const explanation=e('details');explanation.append(e('summary','How this estimate works'),e('p','The recorded balance includes cleared activity through today. The month-end estimate carries that balance forward and includes expected deposits, open bills, purchases and transfers by their dates. Overdue expected deposits require confirmation before they contribute to the estimate. Future deposits add money only on their expected dates. Open activity with a past date is reserved now; paid activity counts once.'));p.append(explanation);
 const views=row(...['All bills','Unpaid','Pending','Paid','Late'].map(label=>{
  const button=b(label,()=>{billView=label;render()});
  button.setAttribute('aria-pressed',String(billView===label));return button;
 }));
 views.classList.add('cf-bill-views');p.append(views);
 const advanced=e('details');
 advanced.open=!!(billSearch||filters.frequency);
 const frequency=select('frequency',[['','All frequencies'],...Object.entries(frequencies)],filters.frequency);
 frequency.onchange=()=>{filters.frequency=frequency.value;render()};
 advanced.append(e('summary','Advanced filters'),row(searchField('Search bills',billSearch,value=>{billSearch=value}),field('Frequency',frequency)));
 p.append(advanced);
 const statusFor={Unpaid:'planned',Pending:'pending',Paid:'cleared'};
 const earlier=billMonth===today().slice(0,7)?all.filter(x=>x.status==='planned'&&x.due&&x.due<billMonth+'-01'):[];
 const matchesFilters=x=>(billView!=='Late'||(x.status==='planned'&&x.due&&x.due<today()))&&(!statusFor[billView]||x.status===statusFor[billView])&&
  [x.name,x.notes,name(x.account)].join(' ').toLowerCase().includes(billSearch)&&
  (!filters.frequency||(m.bills.find(r=>r.id===x.ruleId)?.frequency||x.frequency||'once')===filters.frequency);
 const rows=[...earlier,...monthly].filter(matchesFilters);
 if(rows.length){
  const sections=new Map(['Late bills','Due soon','Upcoming','Payment pending','Paid'].map(label=>[label,[]]));
  const now=today(),soon=C.add(now,30);
  for(const item of rows.sort(T.compareBillDue)){
   const label=item.status==='cleared'?'Paid':item.status==='pending'?'Payment pending':
    item.due<now?'Late bills':item.due<=soon?'Due soon':'Upcoming';
   sections.get(label).push(selectableBill(item));
  }
  for(const [label,items] of sections)if(items.length)p.append(compactList(label,items,label!=='Paid'||billView==='Paid'));
 }
 else p.append(e('p','No '+(billView==='All bills'?'bills':billView.toLowerCase()+' bills')+' for '+ownerLabel+' in '+monthName(billMonth)+'.','cf-bill-empty'),
  b('Clear filters',()=>{billView='All bills';billSearch='';filters.frequency='';render()}));
 root.append(p);
 const undated=all.filter(x=>matchesFilters(x)&&!x.due&&((x.scheduled||x.preferred||x.date).slice(0,7)||today().slice(0,7))===billMonth);
 const unscheduledRules=billMonth===today().slice(0,7)?m.bills.filter(rule=>!rule.deleted&&!rule.archived&&!rule.start&&matchesOwner(rule.account)&&matchesFilters({...rule,status:'planned'})):[];
 if(undated.length||unscheduledRules.length){
  const unknown=card('Bills with no due date');
  const rows=undated.sort(T.compareBillDue).map(selectableBill);
  for(const rule of unscheduledRules){
   rows.push(selection.attach(compactRow(rule.name,rule.amount,['Undated schedule',rule.account?name(rule.account):'Choose account'],
    [b('Edit schedule',()=>billForm(rule))],rule.account),rule,true));
  }
  unknown.append(compactList('Needs confirmation',rows));
  root.append(unknown);
 }
 const schedule=card('Bill schedule');
 billCalendar(schedule,monthly.filter(matchesFilters),selectableBill);
 root.append(schedule,selection.bar)}

function billCalendar(root,rows,selectableBill){const details=e('details',undefined,'cf-group');details.open=!!calendarDay;details.append(e('summary','Due dates · '+billMonth));const grid=e('div',undefined,'cf-bill-calendar');for(const label of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(e('span',label,'cf-day-label'));const first=new Date(billMonth+'-01T00:00:00Z').getUTCDay();for(let i=0;i<first;i++)grid.append(e('span'));for(let day=1;day<=Number(T.monthEnd(billMonth).slice(-2));day++){const date=billMonth+'-'+String(day).padStart(2,'0'),items=rows.filter(x=>x.due===date);const n=b(String(day),()=>{calendarDay=date;render()},'cf-calendar-date');n.setAttribute('aria-label',dateLabel(date)+' · '+items.length+' bills');n.setAttribute('aria-pressed',String(calendarDay===date));if(items.length)n.append(e('small',items.length+' bills'));if(date===today())n.dataset.today='true';grid.append(n)}details.append(grid);if(calendarDay){const dayItems=rows.filter(x=>x.due===calendarDay);details.append(compactList(dateLabel(calendarDay),dayItems.map(selectableBill)))}root.append(details)}

function forecastPeriod(start,end,opening,entries,heading,sources,account,prior=[]){
 const panel=e('article',undefined,'cf-payday-focus cf-payday-estimate');
 const signed=amount=>amount>0?'+'+dollars(amount):dollars(amount);
 const line=(label,amount,change=true)=>{
  const item=e('div',undefined,'cf-payday-line');
  item.append(e('span',label),e('strong',change?signed(amount):dollars(amount)));
  return item;
 };
 const deposits=entries.filter(item=>item.kind==='income');
 const bills=entries.filter(item=>item.kind==='bill');
 const other=entries.filter(item=>item.kind!=='income'&&item.kind!=='bill');
 const total=items=>items.reduce((sum,item)=>sum+item.delta,0);
 const afterBills=opening===null?null:opening+total(deposits)+total(bills);
 const closing=afterBills===null?null:afterBills+total(other);
 const range=start===end?dateLabel(end):dateLabel(start)+'–'+dateLabel(end);
 function breakdown(label,amount,content,change=false){
  const details=e('details',undefined,'cf-payday-other');
  const summary=e('summary');
  summary.append(document.createTextNode(label+' '));
  if(amount!==undefined)summary.append(e('strong',change?signed(amount):dollars(amount)));
  details.append(summary,...content);
  return details;
 }
 function activityRows(items){
  return items.map(item=>{
   const movement=item.kind==='transfer'?' · '+name(item.from)+' → '+name(item.to):'';
   const note=item.unavailable?' · counts when cleared':item.status==='pending'?' · pending':'';
   return line(dateLabel(item.date)+' · '+item.name+movement+note,item.delta);
  });
 }
 const openingLabel=heading.startsWith('From your ')?'Projected balance carried in':'Cleared balance at start';
 function openingRows(){
  if(opening===null)return [e('p','Set a starting balance for '+name(account.id)+' to calculate this amount.')];
  return [line('Starting balance for '+name(account.id)+' on '+dateLabel(account.asOf),account.opening,false),
   ...activityRows(account.clearedEntries),line('Cleared balance today',account.current,false),
   ...activityRows(prior),line(openingLabel,opening,false)];
 }
 const components=()=>[line(openingLabel,opening,false),line('Add expected deposits',total(deposits)),
  line('Subtract planned and pending bills',total(bills)),line('Left after bills',afterBills,false)];
 const headline=breakdown('Estimated balance after all activity',closing,[...components(),line('Other activity',total(other)),line('Estimated balance',closing,false)]);
 headline.querySelector('strong').className=closing<0?'cf-payday-amount cf-shortfall':'cf-payday-amount';
 const metrics=e('div',undefined,'cf-month-totals finance-forecast-metrics');for(const [label,amount] of [['Carried in',opening],['Expected income',total(deposits)],['Projected balance',closing]]){const tile=e('div');tile.append(e('span',label),e('strong',dollars(amount)));metrics.append(tile)}panel.append(e('h4',heading),e('p',range),metrics,headline);
 const math=e('div',undefined,'cf-payday-math');
 function category(label,items,empty){
  return breakdown(label,total(items),items.length?[...activityRows(items),line('Total',total(items))]:[e('p',empty)],true);
 }
 math.append(breakdown(openingLabel,opening,openingRows()),
  category('Expected deposits',deposits,'No deposits are expected in this period.'),
  category('Planned and pending bills',bills,'No planned or pending bills in this period.'),
  category('Other forecast activity',other,'No other activity in this period.'),
  breakdown('Projected balance with all activity',closing,[...components(),line('Other forecast activity',total(other)),
   line('Projected balance',closing,false)]));

 const firstShort=opening<0?null:entries.find(item=>item.balance<0);
 if(firstShort){
  panel.append(breakdown(dollars(-firstShort.balance)+' short on '+dateLabel(firstShort.date)+' after '+firstShort.name,undefined,[line(openingLabel,opening,false),...activityRows(entries.slice(0,entries.indexOf(firstShort)+1)),line('Balance after this item',firstShort.balance,false)]));
 }else if(opening<0){
  panel.append(breakdown('Starts '+dollars(-opening)+' short',undefined,openingRows()));
 }

 // The core puts unknown-timing bills after deposits for its running balance.
 // Check whether those bills would cause a shortfall if they posted first.
 let beforeDay=opening;
 for(let i=0;i<entries.length&&beforeDay!==null;){
  const date=entries[i].date;
  const day=[];
  while(i<entries.length&&entries[i].date===date)day.push(entries[i++]);
  const unknownBills=day.filter(item=>item.kind==='bill'&&item.paydayTiming!=='before'&&item.paydayTiming!=='after');
  const knownFirst=day.filter(item=>item.kind==='bill'&&item.paydayTiming==='before');
  const beforeUnknown=beforeDay+total(knownFirst);
  const possible=beforeUnknown+total(unknownBills);
  if(day.some(item=>item.kind==='income')&&beforeUnknown>=0&&possible<0){
   panel.append(breakdown('May be '+dollars(-possible)+' short on '+dateLabel(date)+' if bills post before the deposit.',undefined,[
    line('Available before these bills',beforeDay,false),...activityRows(knownFirst),...activityRows(unknownBills),
    line('Balance if these bills clear first',possible,false),e('p','This estimate assumes the following deposits arrive afterward.'),
    ...activityRows(day.filter(item=>item.kind==='income'))]));
  }
  beforeDay=day.at(-1).balance;
 }

 const details=e('details',undefined,'cf-payday-other');details.open=true;
 details.append(e('summary','Scheduled activity · '+entries.length));
 if(!entries.length)details.append(e('p','No forecast activity in this period.'));
 for(const item of entries){
  const pending=item.status==='pending'?' · pending':'';
  const type=item.kind==='bill'?'Bill':item.kind==='income'?'Deposit':item.kind==='transfer'?'Transfer':'Purchase';
  const movement=item.kind==='transfer'?name(item.from)+' → '+name(item.to):'';
  const label=item.unavailable?'Excluded until the transfer clears':'Balance after '+dollars(item.balance);
  const entry=e('div',undefined,'finance-upcoming-row');
  const source=sources.get(item.id);
  const title=e('span',item.name);title.title=label+(movement?' · '+movement:'');
  entry.append(title,e('span',dateLabel(item.date)),e('span',item.kind==='bill'?(source?.autopay?'Auto':'Manual'):type));
  if(source)entry.append(b('Edit',()=>editEvent(source)),b('Delete',()=>deleteEvent(source),'link'));
  else entry.append(e('span'),e('span'));
  entry.append(e('strong',signed(item.delta)));
  const balance=e('small',label,'finance-running-balance');entry.append(balance);
  details.append(entry);
 }
 panel.append(details);
 return panel;
}

function timeline(root,report){
 const p=card('Upcoming');
 const range=select('forecastRange',[[0,'By payday'],[30,'Next 30 days'],[60,'Next 60 days'],[90,'Next 90 days']],String(horizon));
 range.onchange=()=>{horizon=Number(range.value);render()};p.append(field('Forecast range',range));
 const start=today();
 const accounts=report.accounts.filter(account=>matchesOwner(account.id));
 const sources=new Map(C.events(m,report.end).map(item=>[item.id,item]));
 if(!accounts.length)p.append(e('p','No checking accounts in this view.'),b('Add checking account',()=>accountForm(null),'primary'));
 for(const account of accounts){
  const section=e('section',undefined,'cf-payday-focus finance-forecast-account');
  section.append(e('h3',name(account.id)));
  const entries=account.future;
  const deposits=entries.filter(item=>item.kind==='income'&&(item.expectedDate||item.originalDate||item.date)>=start);
  const first=deposits[0];
  const following=deposits.find(item=>first&&item.date>first.date);
  if(horizon||!first){
   const end=C.add(start,horizon||30);
   if(!horizon)section.append(e('p','No upcoming deposit entered. Showing the next 30 days.'));
   section.append(forecastPeriod(start,end,account.current,entries.filter(item=>item.date<=end),'Selected range',sources,account));
  }else{
   const depositIndex=entries.indexOf(first);
   const before=entries.slice(0,depositIndex);
   if(first.date>start||before.length){
    const end=before.at(-1)?.date===first.date?first.date:C.add(first.date,-1);
    section.append(forecastPeriod(start,end,account.current,before,'Before your next deposit',sources,account));
   }
   const end=following?C.add(following.date,-1):C.add(first.date,30);
   const nextIndex=following?entries.indexOf(following):entries.length;
   const period=entries.slice(depositIndex,nextIndex).filter(item=>item.date<=end||
    (following&&item.date===following.date));
   const last=period.at(-1);
   const periodEnd=last&&last.date>end?last.date:end;
   const boundedEnd=periodEnd>report.end?report.end:periodEnd;
   section.append(forecastPeriod(first.date,boundedEnd,before.length?before.at(-1).balance:account.current,period,'From your '+dateLabel(first.date)+' payday',sources,account,before));
   if(!following)section.append(e('p','No later deposit found in the forecast. The payday estimate covers up to 30 days.'));
   if(last&&last.date>end)section.append(e('p','Includes bills marked to post before your '+dateLabel(following.date)+' deposit.'));
  }
  p.append(section);
 }
 root.append(p);
}
function archiveMonth(rule){
 const date=rule.archivedOn||rule.start||'';
 const month=date.slice(0,7);
 return /^\d{4}-(0[1-9]|1[0-2])$/.test(month)?month:'';
}
function completedMonths(panel){
 const events=C.events(m,today(),{byDue:true}),months=new Map();
 for(const item of events.filter(x=>x.kind==='bill')){const month=(item.due||item.scheduled||item.date||'').slice(0,7);if(!month||month>=today().slice(0,7))continue;if(!months.has(month))months.set(month,[]);months.get(month).push(item)}
 let count=0;
 for(const [month,bills] of [...months].sort(([a],[b])=>b.localeCompare(a))){
  if(!bills.length||!bills.every(x=>x.status==='cleared'||x.status==='pending'||x.paid))continue;
  const selected=bills.filter(x=>matchesOwner(x.account));if(!selected.length)continue;count++;
  const items=selected.map(x=>compactRow(x.name,-x.amount,[name(x.account),dateLabel(x.due||x.scheduled||x.date),x.status==='cleared'?'Paid and cleared':'Paid · bank clearance pending'],[b('View / edit',()=>workbookBill(x))],x.account));
  for(const x of events.filter(x=>x.kind!=='bill'&&matchesTransaction(x)&&(x.date||'').slice(0,7)===month))items.push(compactRow(x.name,x.kind==='money-out'?-x.amount:x.amount,[dateLabel(x.date),x.kind==='transfer'?name(x.from)+' → '+name(x.to):name(x.account),statusLabel(x)],[b('View / edit',()=>editEvent(x))],x.account||x.from));
  panel.append(compactList(monthName(month,true)+' · paid month',items,false));
 }
 if(!count)panel.append(e('p','Completed months appear here automatically after the month ends and every bill is marked paid. Records stay available in transaction history.'));
}
let archiveYear='',archiveMonthFilter='all';
function archive(root){
 const events=C.events(m,today(),{byDue:true}),dateOf=x=>x.kind==='bill'?x.due||x.scheduled||x.date:C.cashDate(x);
 const dates=events.map(dateOf).filter(Boolean).sort(),latest=dates.filter(d=>d.slice(0,7)<today().slice(0,7)).at(-1);
 archiveYear||=(latest||today()).slice(0,4);const years=[...new Set([Number(archiveYear),Number(today().slice(0,4)),...dates.map(d=>Number(d.slice(0,4))),...[...m.bills,...m.income].map(r=>Number((r.archivedOn||r.start||today()).slice(0,4)))])];
 const toolbar=root.querySelector('.finance-toolbar');toolbar.append(financeMonthField(archiveYear+'-'+archiveMonthFilter,next=>{archiveYear=next.slice(0,4);archiveMonthFilter=next.slice(5);render()},{all:true,years}),financeSearch('Search archive…',archiveSearch,v=>{archiveSearch=v;fill()}));
 const panel=card('Archive');panel.querySelector('h2').remove();const tabs=row(),records=e('div',undefined,'finance-archive-records');tabs.classList.add('cf-bill-views');panel.append(tabs,records);root.append(panel);
 const categories=['All','Bills','Income','Purchases','Transfers','Other','Archived schedules'];if(!categories.includes(archiveTab))archiveTab='All';
 for(const label of categories)tabs.append(b(label,()=>{archiveTab=label;fill()}));
 function fill(){records.replaceChildren();for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.textContent===archiveTab));
 const kind=x=>x.reconciliationId?'Other':({bill:'Bills',income:'Income','money-in':'Income','money-out':'Purchases',transfer:'Transfers'})[x.kind]||'Other';
 const query=archiveSearch.trim().toLowerCase(),matches=x=>[x.name,name(x.account),name(x.from),name(x.to)].join(' ').toLowerCase().includes(query);
 if(archiveTab==='Archived schedules'){for(const rule of [...m.bills,...m.income].filter(x=>x.archived&&!x.deleted&&matchesOwner(x.account)&&matches(x))){records.append(compactRow(rule.name,rule.amount,[name(rule.account),frequencies[rule.frequency],rule.archivedOn?'Archived '+dateLabel(rule.archivedOn):'Archived'],[b('Restore',()=>toggleArchive(rule)),b('Delete',()=>financeConfirm('Delete this archived schedule? Recorded payments stay in history.',()=>removeRule(rule)))],rule.account))}}
 else{
 const rows=events.filter(x=>{const date=dateOf(x)||'';return date.startsWith(archiveYear)&&date.slice(0,7)<today().slice(0,7)&&(archiveMonthFilter==='all'||date.slice(5,7)===archiveMonthFilter)&&matchesTransaction(x)&&matches(x)&&(archiveTab==='All'||archiveTab===kind(x))}).sort((a,b)=>dateOf(a).localeCompare(dateOf(b))||a.name.localeCompare(b.name));
 const groups=new Map();for(const x of rows){const id=x.account||x.from;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(x)}
 for(const [id,items] of groups){records.append(e('h3',name(id),'wb-schedule-account-heading'));const table=e('table',undefined,'wb-table');table.innerHTML='<thead><tr><th>Name</th><th>Date</th><th>Amount</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>';const body=e('tbody');for(const x of items){const tr=e('tr'),title=e('td',x.name);if(x.kind==='transfer')title.append(e('small',' · '+name(x.from)+' → '+name(x.to)));const action=e('td');action.append(b('View / edit',()=>workbookPopup(x.name,()=>editEvent(x))));tr.append(title,e('td',dateLabel(dateOf(x))),e('td',dollars(x.amount),'wb-amount'),e('td',kind(x)),e('td',statusLabel(x)),action);body.append(tr)}table.append(body);const wrap=e('div',undefined,'wb-scroll');wrap.append(table);records.append(wrap)}
 }
 if(!records.children.length)records.append(e('p','No archived records match this view.'));
 }fill();
}
function showSafetyCopy(){if(backupOwner!==state||!backupText){alert('No safety copy is available yet. Export a dashboard backup first.');return}const d=e('dialog',undefined,'cf-dialog wb-finance-popup'),area=note('backup',backupText),message=e('p');area.readOnly=true;d.append(e('h2','Pre-update safety copy'),e('p','Save this JSON file to use with the existing dashboard Restore backup control. Restoring replaces the dashboard data; export your current copy first.'),area,row(b('Download',()=>{const url=URL.createObjectURL(new Blob([backupText],{type:'application/json'})),a=e('a');a.href=url;a.download='dashboard-before-pastel-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}),b('Copy',async()=>{try{await navigator.clipboard.writeText(backupText);message.textContent='Copied.'}catch{area.focus();area.select();message.textContent='Selected. Use your device’s Copy command.'}}),b('Select all',()=>{area.focus();area.select()}),b('Close',()=>d.close())),message);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal()}
function savedRecord(op){
 if(op.key==='budgetName')return m.budgetName;
 if(op.key==='overrides')return m.overrides?.[op.id];
 return Array.isArray(m[op.key])?m[op.key].find(record=>record.id===op.id):null;
}
function editSavedRecord(op,record){
 switch(op.key){
 case 'accounts':return accountForm(record);
 case 'groups':return form('Edit account group',[field('Group name',input('name','text',record.name))],fields=>{record.name=reqName(fields)});
 case 'income':return incomeForm(record);
 case 'bills':return billForm(record);
 case 'overrides':return occurrenceForm(record);
 case 'transfers':return transferForm(record);
 case 'ledger':return record.afterDepositId?plannedPurchaseForm(record):moneyForm(record.direction,record);
 case 'goals':return goalForm(record);
 case 'budgetName':return budgetNameForm();
 case 'reconciliations':return form('Edit reconciliation notes',[
  e('p',dateLabel(record.date)+' · Bank balance '+dollars(record.bank)),field('Notes',note('notes',record.notes))
 ],fields=>{
  record.notes=value(fields,'notes');
  for(const entry of m.ledger||[])if(entry.reconciliationId===record.id)entry.notes=record.notes;
 });
 }
}
function recoveryAction(entry){
 if(entry.purged||entry.recovered||entry.deleted)return null;
 if(entry.undone&&!entry.changes.some(op=>op.key==='hiddenHistory')&&entry.changes.some(op=>!op.hadBefore&&op.hadAfter&&['overrides','ledger','transfers','bills','income','accounts'].includes(op.key))){
  const changes=entry.changes.map(op=>({...op,before:op.after,after:op.before,hadBefore:op.hadAfter,hadAfter:op.hadBefore}));
  return {changes,label:'Undone change · '+entry.label};
 }
 if(!entry.undone&&!/^Delete history entry/i.test(entry.label)&&/^(Delete |Skip bill occurrence)/i.test(entry.label))return {changes:entry.changes,label:entry.label};
 return null;
}
function recoveryInfo(entry){
 const recovery=recoveryAction(entry);if(!recovery||!entry.changes?.length)return null;
 const values=entry.changes.flatMap(op=>[op.before,op.after]).filter(x=>x&&typeof x==='object');
 const ids=[...new Set(values.flatMap(x=>[x.account,x.from,x.to]).filter(Boolean))];
 const records=entry.changes.filter(op=>['overrides','ledger','transfers','bills','income','accounts'].includes(op.key)).map(op=>op.before||op.after).filter(x=>x&&typeof x==='object');
 const record=records[0]||values[0]||{};
 if(!ids.length&&record.id&&m.accounts.some(a=>a.id===record.id))ids.push(record.id);
 const kinds=new Set(entry.changes.map(op=>op.key));const type=kinds.has('accounts')?'Other':record.kind==='bill'||kinds.has('bills')?'Bills':record.kind==='income'||record.direction==='in'||kinds.has('income')?'Income':kinds.has('transfers')?'Transfers':'Other';
 return {entry,recovery,ids,type,name:records.length>1?entry.label:record.name||entry.label,amount:records.length===1?(record.amount??(kinds.has('accounts')?record.opening:null)):null,date:localDate(new Date(entry.at))};
}
function removedPage(root){
 const records=()=>{const seen=new Set();return [...(m.audit||[])].reverse().flatMap(entry=>{
  // A newer deletion (including a permanently removed recovery) supersedes older copies.
  const action=recoveryAction({...entry,purged:false,recovered:false});
  if(!action)return [];
  const parts=T.recoveryParts(m,{...entry,recoveryPurged:[]},action);
  return parts.filter(part=>{const keys=part.changes.map(op=>op.key+':'+op.id);if(keys.some(k=>seen.has(k)))return false;keys.forEach(k=>seen.add(k));return !entry.purged&&!entry.recovered&&!entry.recoveryPurged?.includes(part.part);}).map(part=>{
  const op=part.changes[0],record=op.before||op.after||{},base=recoveryInfo(entry);
  if(!base)return null;
  if(part.atomic)return {...base,part,originalDate:part.changes.length===1?(record.posted||record.date||record.due||record.start||''):''};
  const ids=[...new Set([record.account,record.from,record.to].filter(Boolean))];
  const type=op.key==='transfers'?'Transfers':record.kind==='income'||record.direction==='in'?'Income':record.kind==='bill'?'Bills':record.direction==='out'||record.kind==='money-out'?'Purchases':'Other';
  return {...base,part,ids,type,name:record.name||base.name,amount:record.amount??null,originalDate:record.posted||record.date||record.due||record.scheduled||''};
 });}).filter(Boolean);};
 const toolbar=root.querySelector('.finance-toolbar');const period=e('select');period.setAttribute('aria-label','Month removed');const months=[...new Set(records().map(x=>x.date.slice(0,7)))].sort().reverse();for(const [value,label] of [['','All dates'],...months.map(month=>[month,monthName(month,true)])]){const o=e('option',label);o.value=value;period.append(o)}period.value=removedPeriod;if(!period.value)removedPeriod='';const dateWrap=e('label',undefined,'finance-date-filter finance-unified-control');dateWrap.append(financeGlyph('calendar'),period);removedPeriod='';toolbar.append(financeSearch('Search removed…',removedSearch,v=>{removedSearch=v;fill()}));period.onchange=()=>{removedPeriod=period.value;fill()};
 const panel=card('Removed items');panel.querySelector('h2').remove();panel.classList.add('finance-removed-panel');const filters=row();filters.classList.add('cf-bill-views');const actions=row();actions.classList.add('finance-bulk-top');const table=e('table',undefined,'wb-table finance-removed-table finance-recovery-table');table.innerHTML='<thead><tr><th></th><th>Name</th><th>Transaction date</th><th>Account</th><th>Amount</th><th>Removed</th></tr></thead>';const body=e('tbody');table.append(body);const scroll=e('div',undefined,'wb-scroll');scroll.append(table);const count=e('small');panel.append(filters,actions,scroll,count);root.append(panel);
 const chosen=new Set();let items=[];
 const all=input('selectAllRemoved','checkbox','',false);all.setAttribute('aria-label','Select All');all.onchange=()=>{chosen.clear();if(all.checked)items.filter(x=>x.part.available).forEach(x=>chosen.add(x.part.id));draw()};const restore=b('Restore',()=>apply(false)),clear=b('Clear',()=>{chosen.clear();draw()}),del=b('Delete',()=>apply(true));restore.classList.add('finance-restore');del.classList.add('finance-danger');actions.append(field('Select All',all),count,restore,del);
 function apply(purge,approved=false){const selected=items.filter(x=>chosen.has(x.part.id));if(!selected.length)return;
  if(!approved){financeConfirm(purge?'Permanently remove '+selected.length+' selected recovery records? Your balances will not change.':'Restore '+selected.length+' selected records? Cleared transactions may change account balances. Review the amounts first.',()=>apply(purge,true),purge?'Delete':'Restore');return;}
  try{safetyBackup();const parts=selected.map(x=>x.part),similar=purge?[]:T.restorationConflicts(m,C,parts);if(similar.length&&!confirm('Similar active transactions exist: '+similar.join(', ')+'. Restore only if these are separate real bank transactions. Continue?'))return;const trial=purge?T.copy(m):T.restoreParts(m,C,parts,{allowSimilar:similar.length>0});
   if(purge){for(const item of selected){const entry=trial.audit.find(x=>x.id===item.part.entryId);if(item.part.atomic)entry.purged=true;else{entry.recoveryPurged??=[];if(!entry.recoveryPurged.includes(item.part.part))entry.recoveryPurged.push(item.part.part);}}}
   else{for(const item of selected){if(item.part.atomic){const entry=trial.audit.find(x=>x.id===item.part.entryId);entry.recovered=true;}}}
   safeAction(purge?'Removed recovery records':'Restored selected records',()=>T.restoreModel(m,trial));
  }catch(err){alert(err.message)}
 }
 for(const kind of ['All','Bills','Income','Purchases','Transfers','Other']){const btn=b(kind,()=>{removedType=kind;fill()});filters.append(btn)}
 function fill(){chosen.clear();items=records().filter(x=>(!selectedOwner()||x.ids.some(matchesOwner))&&(!removedPeriod||x.date.startsWith(removedPeriod))&&(removedType==='All'||x.type===removedType)&&[x.name,x.entry.label,...x.ids.map(name)].join(' ').toLowerCase().includes(removedSearch.trim().toLowerCase()));for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.textContent===removedType));draw()}
 function draw(){body.replaceChildren();for(const item of items){const tr=e('tr'),cell=e('td'),check=input('removedSelect','checkbox','',false);check.checked=chosen.has(item.part.id);check.disabled=!item.part.available;check.setAttribute('aria-label','Select '+item.name);check.onchange=()=>{if(check.checked)chosen.add(item.part.id);else chosen.delete(item.part.id);refresh()};cell.append(check);const accounts=e('td');for(const id of item.ids)accounts.append(applyOwnerAccent(e('span',name(id)),m.accounts.find(a=>a.id===id)));if(!item.ids.length)accounts.textContent='—';const title=e('td',item.name);if(!item.part.available)title.append(e('small',' · Changed later'));tr.append(cell,title,e('td',item.originalDate?dateLabel(item.originalDate):'—'),accounts,e('td',item.amount==null?'—':dollars(item.amount),'wb-amount'),e('td',dateLabel(item.date)));body.append(tr)}if(!items.length){const tr=e('tr'),td=e('td','No removed items match this view.');td.colSpan=6;tr.append(td);body.append(tr)}refresh()}
 function refresh(){count.textContent=items.length+' items · '+chosen.size+' selected';restore.disabled=clear.disabled=del.disabled=!chosen.size;all.disabled=!items.some(x=>x.part.available);all.checked=chosen.size>0&&chosen.size===items.filter(x=>x.part.available).length;all.indeterminate=chosen.size>0&&!all.checked}fill();
}
function recoveryControls(){
 const bar=e('div',undefined,'cf-actions cf-undo-bar');
 const entries=[...(m.audit||[])].reverse();
 const recoveries=[];
 for(const entry of entries){
  if(!entry.changes?.length)continue;
  const recovery=recoveryAction(entry);
  if(recovery&&!entry.recovered){
   const title=recovery.label+' · '+entry.changes.map(op=>op.after?.name||op.before?.name).filter(Boolean).join(', ');
   recoveries.push({entry,recovery,title:title.replace(/ · $/,'')+' · '+new Date(entry.at).toLocaleString()});
  }
 }
 function picker(label,items,action,empty){
  const choices=items.map((item,i)=>[String(i),item.title]);
  const control=select(label,choices.length?choices:[['',empty]],choices.length?'0':'');
  control.setAttribute('aria-label',label);
  const button=b(label,()=>action(items[Number(control.value)]));
  control.disabled=button.disabled=!items.length;
  return row(control,button);
 }

 const removed=e('details');
 removed.append(e('summary','Recently Deleted'),picker('Restore',recoveries,({entry,recovery})=>{
  try{
   undoing=true;
   safeAction('Restored '+entry.label,()=>{
    const trial=T.restoreParts(m,C,[{available:true,changes:recovery.changes}]);T.restoreModel(m,trial);
    noteBalanceTransition(entry,!entry.undone);
    if(entry.undone)delete entry.undone;else entry.undone=true;
    entry.recovered=true;
   });
  }catch(error){alert(error.message.includes('changed later')?'A later change affects this item. Restore was stopped to protect your newer entries.':error.message)}
  finally{undoing=false}
 },'No removed changes to restore'));
 bar.append(removed);
 return bar;
}
function undoChange(entry){try{undoing=true;safeAction('Undid '+entry.label,()=>{const parts=[{available:true,changes:entry.changes}];const similar=T.restorationConflicts(m,C,parts);if(similar.length&&!confirm('Similar active transactions exist: '+similar.join(', ')+'. Undo only if they are separate bank transactions. Continue?'))throw Error('Undo cancelled.');T.undo(m,entry);noteBalanceTransition(entry,true);delete entry.recovered;});redoStack.push(entry.id);redoOwner=state;render();}catch(err){alert(err.message)}finally{undoing=false}}
function attention(root,report){
 const p=card('Needs Attention');
 const events=C.events(m,C.add(today(),90)).filter(matchesTransaction).filter(item=>item.status==='pending'||item.kind==='bill'&&needsBill(item));
 const sorted=[...new Map(events.map(item=>[item.id,item])).values()].sort((a,b)=>(a.due||a.date).localeCompare(b.due||b.date));
 const items=sorted.map(item=>compactRow(item.name,item.amount,[
  item.kind==='transfer'?name(item.from)+' → '+name(item.to):name(item.account),
  dateLabel(item.due||item.date),item.status==='pending'?'Awaiting clearance':!item.due?'Confirm due date':item.due<today()?'Overdue':item.estimatedAmount||item.certainty==='estimated'?'Verify estimate':'Due soon'
 ],[],item.account||item.from));
 items.forEach((row,index)=>row.append(b('Review / Edit',()=>editEvent(sorted[index])),b('Delete',()=>deleteEvent(sorted[index]),'link')));
 for(const account of report.accounts.filter(a=>a.firstShort)){
  const shortage=compactRow('Projected shortage',-account.min,[name(account.id),dateLabel(account.firstShort)],[],account.id);
  shortage.append(b('View forecast',()=>{
   selectOwner(accountView(account));
   tab='Overview';render();
  }));
  items.unshift(shortage);
 }
 p.append(compactList('Review these items',showAllAttention?items:items.slice(0,4)));
 if(items.length>4)p.append(b(showAllAttention?'Show fewer':'View all '+items.length,()=>{showAllAttention=!showAllAttention;render()}));
 root.append(p);
}
function reconcileForm(id,sharedDate){
 const account=activeAccounts().find(a=>a.id===id);
 const date=input('date','date',today());
 date.min=account.asOf||minDate;
 date.max=today();
 const bank=number('bank','',-1e9);
 const preview=e('div',undefined,'cf-wide finance-reconcile-metrics');
 preview.setAttribute('aria-live','polite');
 function balance(){
  if(account.opening===null||!date.validity.valid||!date.value)return null;
  const report=C.forecast(m,date.value,0);
  return [...report.accounts,...report.savings].find(a=>a.id===id)?.current;
 }
 const f=form('Reconcile '+name(id),[
  preview,field('Reconciliation date',date),field('Actual bank balance ($)',bank),field('Notes (optional)',note('notes'))
 ],fields=>{
  const recorded=balance();
  if(!Number.isInteger(recorded))throw Error('Set a starting balance and choose a date from that day through today.');
  const target=cents(bank.value),difference=target-recorded,notes=value(fields,'notes');
  if(!confirm('Reconcile '+account.name+' to '+dollars(target)+'? Adjustment: '+dollars(difference)))throw Error('Adjustment cancelled.');
  const reconciliationId=uid();
  if(difference){
   m.ledger??=[];
   m.ledger.push({id:uid(),reconciliationId,account:id,date:date.value,direction:difference>0?'in':'out',
    amount:Math.abs(difference),name:'Bank reconciliation',notes,afterBalances:balanceTags([id])});
  }
  m.reconciliations??=[];
  m.reconciliations.push({id:reconciliationId,account:id,date:date.value,bank:target,recorded,difference,applied:!!difference,notes,at:new Date().toISOString()});
 });
 const editor=f.closest('.cf-inline-form');editor.classList.add('finance-reconcile-modern');const title=editor.querySelector('h2');title.textContent=name(id);applyOwnerAccent(title,account);title.prepend(financeGlyph(account.type==='savings'?'savings':'checking'));const bankLabel=bank.closest('label');bank.setAttribute('aria-label','Actual bank balance');bankLabel.hidden=true;bankLabel.style.display='none';
 const saveButton=f.querySelector('button[type=submit]');
 function refresh(){
  const recorded=balance();
  saveButton.disabled=!Number.isInteger(recorded)||!bank.validity.valid||bank.value.trim()==='';
  const difference=cents(bank.value)-recorded;
  saveButton.textContent=!saveButton.disabled&&!difference?'Save match':'Reconcile';
  if(!preview.children.length){for(const label of ['Dashboard balance','Actual bank balance','Difference']){const metric=e('div',undefined,'finance-reconcile-metric');metric.append(e('span',label),label==='Actual bank balance'?bank:e('strong','—'));preview.append(metric)}}preview.children[0].lastChild.textContent=dollars(recorded);preview.children[2].lastChild.textContent=saveButton.disabled?'—':(difference===0?'Matches · ':difference<0?'Below dashboard · ':'Above dashboard · ')+dollars(difference);preview.children[2].dataset.match=saveButton.disabled?'':difference===0?'yes':difference<0?'negative':'no';

 }
 date.addEventListener('input',refresh);
 bank.addEventListener('input',refresh);
 if(sharedDate){f.closest('.cf-inline-form').classList.add('finance-reconcile-inline');date.closest('label')?.setAttribute('hidden','');date.value=sharedDate.value;sharedDate.addEventListener('input',()=>{date.value=sharedDate.value;refresh()});}
 refresh();
}

// Compact account overview. Use the same due-month rows as the register,
// then reserve other outgoing obligations only once. Never count future income as cash.
function workbookAccountAmounts(account,monthly,source=m){
 const rows=monthly.filter(x=>x.account===account.id);
 const unpaid=rows.filter(x=>x.status==='planned'||x.status==='pending').reduce((n,x)=>n+x.amount,0);
 const cash=C.availability(account,T.monthEnd(billMonth||today().slice(0,7)));
 const groups=[
  {label:'Other commitments',entries:cash.other.map(x=>({...x,amount:-x.delta}))},
  {label:'Minimum cushion',entries:account.type!=='savings'&&account.cushion>0?[{name:'Account minimum balance cushion',amount:account.cushion}]:[]},
  {label:'Reserved savings funds',entries:account.type==='savings'?(source.goals||[]).filter(g=>g.account===account.id&&!g.deleted&&!g.archived&&g.reserved>0).map(g=>({name:g.name,amount:g.reserved})):[]}
 ].map(g=>({...g,total:g.entries.reduce((n,x)=>n+x.amount,0)})).filter(g=>g.total>0);
 const reserved=groups.reduce((n,g)=>n+g.total,0);
 return {unpaid,pending:cash.pendingAmount,pendingRows:cash.pending,groups,reserved,billsBeforeDeposit:cash.billsBeforeDeposit,bills:cash.bills,expectedIncome:cash.expectedIncome,
  available:account.current==null?null:account.current-cash.billsBeforeDeposit-cash.pendingAmount-reserved};
}
function availableBalanceLevel(amount,cushion){
 if(!Number.isFinite(amount))return 'unknown';
 if(amount<0)return 'negative';
 if(amount<cushion)return 'low';
 return amount>0?'positive':'zero';
}
function workbookMetric(label,amount,cls){
 const metric=e('span',undefined,'wb-account-metric'+(cls?' '+cls:''));
 metric.append(e('span',label),e('strong',dollars(amount)));return metric;
}
function reserveMetric(account,label,total,entries){
 const metric=workbookMetric(label,total,'wb-reserve-metric');
 const value=metric.lastChild;value.setAttribute('role','button');value.tabIndex=0;value.title='View '+label.toLowerCase()+' breakdown';value.setAttribute('aria-label','View '+label+' for '+account.name+' · '+dollars(total));
 const open=ev=>{ev.preventDefault();ev.stopPropagation();workbookPopup(label,host=>{
  host.append(e('h2',label),e('p',account.name));const table=e('table',undefined,'wb-table wb-reserve-detail');table.innerHTML='<thead><tr><th>Entry</th><th>Date</th><th>Amount</th></tr></thead>';const body=e('tbody');
  for(const item of entries){const tr=e('tr');const description=item.kind==='transfer'?item.name+' · '+name(item.from)+' → '+name(item.to):item.name;tr.append(e('td',description),e('td',item.originalDate||item.due||item.date?dateLabel(item.originalDate||item.due||item.date):'—'),e('td',dollars(item.amount),'wb-amount'));body.append(tr)}
  table.append(body);host.append(table,balanceFooter('Total reserved',total));
 })};value.addEventListener('click',open);value.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' ')open(ev)});return metric;
}
let lastScope,periodOffset=0;
let outlookYear=null;
function monthlyOutlook(){
 const year=outlookYear||Number(billMonth.slice(0,4));
 const section=e('details',undefined,'finance-monthly-outlook');section.open=true;
 const heading=e('summary','Monthly Outlook');section.append(heading);
 const tools=e('div',undefined,'finance-outlook-tools');
 const firstYear=Math.min(Number(today().slice(0,4))-1,year),lastYear=Math.max(Number(today().slice(0,4))+3,year);
 const years=select('outlookYear',Array.from({length:lastYear-firstYear+1},(_,i)=>{const value=String(firstYear+i);return [value,value]}),String(year));
 years.setAttribute('aria-label','Outlook year');years.onchange=()=>{outlookYear=Number(years.value);render()};
 tools.append(field('Year',years),e('small','Estimated left after planned activity. Select a month to open its ledger.'));
 section.append(tools);
 const accountList=activeAccounts();
 const table=e('table',undefined,'finance-outlook-table');
 const head=e('thead'),headRow=e('tr');
 for(const label of ['Month',...accountList.map(a=>a.name+(a.type==='savings'?' (savings)':'')),'Combined checking','Remaining month change'])headRow.append(e('th',label));
 head.append(headRow);table.append(head);
 const body=e('tbody'),start=today();
 for(let i=1;i<=12;i++){
  const month=year+'-'+String(i).padStart(2,'0'),end=T.monthEnd(month),historical=end<start;
  const source=historical?balanceModelOn(m,end):m;
  const base=historical?end:start;
  const report=C.forecast(source,base,Math.max(0,C.day(end)-C.day(base)));
  const row=e('tr');if(month===billMonth)row.setAttribute('aria-current','true');
  const monthCell=e('td'),open=b(monthName(month),()=>changeMonth(month));open.setAttribute('aria-label','Open '+monthName(month,true)+' financial information');monthCell.append(open);row.append(monthCell);
  let combined=0,complete=accountList.some(a=>a.type!=='savings'),short=false;
  for(const account of accountList){
   const projection=[...report.accounts,...report.savings].find(a=>a.id===account.id);
   const amount=projection?.projected==null?null:projection.projected-(account.type==='savings'?0:projection.cushion||0);
   const cell=e('td',amount==null?'Not set':dollars(amount));
   if(amount!=null&&amount<0){cell.classList.add('finance-outlook-shortfall');short=true}
   if(account.type!=='savings'){if(amount==null)complete=false;else combined+=amount}
   row.append(cell);
  }
  const total=e('td',complete?dollars(combined):'Not set');
  if(short||complete&&combined<0)total.classList.add('finance-outlook-shortfall');
  row.append(total);
  const change=historical?null:report.household.filter(item=>item.date.slice(0,7)===month).reduce((sum,item)=>sum+item.delta,0);
  const changeCell=e('td',change==null?'—':dollars(change));if(change!=null&&change<0)changeCell.classList.add('finance-outlook-negative');
  row.append(changeCell);body.append(row);
 }
 table.append(body);const scroll=e('div',undefined,'finance-outlook-scroll');scroll.append(table);section.append(scroll);
 section.append(e('small','Combined checking carries balances forward and deducts protected cushions. Remaining month change shows the planned net movement from today onward. Both are estimates, not available cash. Savings remain separate.'));
 if(tab==='Overview'){
  section.classList.add('finance-outlook-compact');tools.hidden=true;section.lastChild.hidden=true;
  const current=[...body.children].findIndex(r=>r.getAttribute('aria-current')==='true');
  const shown=new Set([Math.max(0,current-1),Math.max(0,current)]);
  [...body.children].forEach((r,i)=>{if(!shown.has(i))r.remove()});
  for(const row of [headRow,...body.children]){
   const cells=[...row.children];cells.forEach((cell,i)=>{if(i!==0&&i!==cells.length-2)cell.remove()});
  }
  const link=b('View forecast',()=>navigateFinance('Forecast'));link.classList.add('finance-forecast-link');section.append(link);
 }
 return section;
}
function financePeriodMode(){try{return localStorage.getItem(preferenceKey()+'-period')==='month'?'month':'paycheck'}catch{return 'paycheck'}}
function periodDetails(menu,a,period){
 const detail=e('details',undefined,'wb-period-detail');detail.append(e('summary','View calculation'));
 detail.append(e('p','Starting balance / carried forward · '+dollars(period.opening)));
 if(period.incoming!==undefined)detail.append(e('p','Anticipated income · '+dollars(period.incoming)),e('p','Planned outgoings · '+dollars(period.outgoing)));
 for(const x of period.entries)detail.append(e('p',dateLabel(x.date)+' · '+x.name+' · '+dollars(x.delta)));
 if(period.cushion)detail.append(e('p','Keep in account · '+dollars(period.cushion)));
 detail.append(e('strong','Left after planned activity · '+dollars(period.left)));
 menu.append(detail);
}

function workbook(root,report){
 root.classList.add('budget-sheet');
 root.append(monthlyOutlook());
 const end=T.monthEnd(billMonth),pastMonth=end<today(),currentMonth=billMonth===today().slice(0,7);
 const periodMode=financePeriodMode();
 const planStart=pastMonth?billMonth+'-01':today();
 const planBase=pastMonth?C.add(planStart,-1):today();
 const planSource=pastMonth?balanceModelOn(m,end):m;
 const planReport=C.forecast(planSource,planBase,Math.max(366,C.day(end)-C.day(planBase)+366));
 const project=a=>T.monthAccount(a,billMonth,planBase);
 const paycheckReport={accounts:planReport.accounts.map(project),savings:planReport.savings.map(project)};
 const monthReport=pastMonth?C.forecast(balanceModelOn(m,end),end,0):C.forecast(m,today(),Math.max(0,C.day(end)-C.day(today())));
 const all=billsForMonth(),monthly=T.billMonthRows(all,billMonth);
 const accountPanel=e('section',undefined,'wb-panel finance-account-panel');
 const accountHeading=row();
 const mode=select('financePeriod',[['paycheck','Check to check'],['month','Month to month']],periodMode);mode.setAttribute('aria-label','Balance view');
 mode.onchange=()=>{try{localStorage.setItem(preferenceKey()+'-period',mode.value)}catch{}periodOffset=0;render()};
 if(selectedOwner())accountHeading.append(field('Balance view',mode));
 if(periodMode==='paycheck'&&selectedOwner()){
  const period=select('paycheckPeriod',[['0',currentMonth?'Current check':'First period in '+monthName(billMonth)],['1','Next check'],['2','Following check']],String(periodOffset));period.setAttribute('aria-label','Paycheck period');period.onchange=()=>{periodOffset=Number(period.value);render()};accountHeading.append(period);
 }
 accountHeading.classList.add('finance-account-heading');accountPanel.append(accountHeading);
 const balances=e('div',undefined,'wb-balances');
 for(const a of [...(periodMode==='paycheck'?paycheckReport:monthReport).accounts,...(periodMode==='paycheck'?paycheckReport:monthReport).savings].filter(a=>matchesOwner(a.id))){
  const tile=e('details',undefined,'wb-balance-menu'),summary=e('summary',undefined,'wb-balance');
  const accountNameNode=applyOwnerAccent(e('strong',a.name,'wb-account-name'),m.accounts.find(x=>x.id===a.id));accountNameNode.prepend(financeGlyph(a.type==='savings'?'savings':'checking'));
  const metrics=e('span',undefined,'wb-account-metrics');
  let selectedPeriod=null;
  if(periodMode==='paycheck'&&a.type!=='savings'){
   const periods=T.paycheckPeriods(a,a.periodStart||today(),C.add(a.periodStart||today(),366));
   selectedPeriod=periods[periodOffset];
   if(selectedPeriod){
    const p=selectedPeriod;
    metrics.append(e('span',p.next?dateLabel(p.start)+' – before '+dateLabel(p.next):'Through '+dateLabel(p.end)+' · no next paycheck scheduled','wb-period-range'));
    const metric=workbookMetric(p.projected||a.monthProjected?'Estimated left':'Left before next check',p.left,'wb-available');metric.dataset.balanceLevel=availableBalanceLevel(p.left,0);metrics.append(metric);
    summary.title='Carries the remainder into the next check. Bills dated on payday use the new check unless explicitly marked Before deposit. Expand for calculation.';
   }else metrics.append(e('span','No paycheck scheduled for this period. Add expected income.'));
  }else if(a.type==='savings'){
   const base=periodMode==='month'&&!pastMonth&&!currentMonth?a.projected:a.current;
   metrics.append(workbookMetric(a.monthProjected||(!pastMonth&&!currentMonth)?'Estimated savings':'Savings balance',base));
  }else{
   const base=pastMonth?a.current:a.projected;
   const left=base==null?null:base-(pastMonth?0:(a.cushion||0));
   metrics.append(e('span','Through '+dateLabel(end),'wb-period-range'),workbookMetric(pastMonth?'Month-end balance':'Estimated left at month-end',left,'wb-available'));
   selectedPeriod=pastMonth?{opening:a.current,entries:[],cushion:0,left}:T.monthBreakdown(a,billMonth,today());
   summary.title='Recorded balance plus expected income, less remaining outgoings and cushion. Expand for calculation.';
  }
  summary.append(accountNameNode,metrics);
  const menu=e('div',undefined,'wb-reconcile-menu');if(selectedPeriod)periodDetails(menu,a,selectedPeriod);menu.append(b(a.type==='savings'?'Reconcile savings':'Reconcile checking',()=>{tile.open=false;selectOwner(financeOwnerKey(m.accounts.find(x=>x.id===a.id)));reconcileSelected=a.id;tab='Reconcile';render();window.scrollTo(0,0)}));tile.append(summary,menu);tile.name='workbook-reconcile';tile.addEventListener('toggle',()=>{if(tile.open)for(const other of balances.querySelectorAll('details'))if(other!==tile)other.open=false});tile.dataset.accountId=a.id;balances.append(tile)
 }
 const overviewSource=pastMonth?balanceModelOn(m,end):m,overviewDate=pastMonth?end:today();
 const currentReport=C.forecast(overviewSource,overviewDate,366),currentAccounts=[...currentReport.accounts,...currentReport.savings];
 const tiles=[...balances.children];balances.replaceChildren();balances.classList.add('finance-owner-grid');
 for(const [key,label] of ownerOptions().filter(([key])=>key&&(!selectedOwner()||selectedOwner()===key))){
 const accounts=currentAccounts.filter(a=>financeOwnerKey(a)===key),checking=accounts.filter(a=>a.type!=='savings');
 const summary=e('section',undefined,'finance-user-summary');summary.append(e('h2',label));
 const accentAccount=accounts.find(a=>a.type!=='savings')||accounts[0];
 const [ownerBackground]=ownerAccent(accentAccount||{name:label});summary.style.setProperty('--finance-person-bg',ownerBackground);
 const periods=checking.flatMap(a=>T.paycheckPeriods(a,overviewDate,C.add(overviewDate,366)).slice(0,1));
 if(periods.length){const start=periods.map(p=>p.start).sort()[0],next=periods.map(p=>p.next).filter(Boolean).sort()[0];summary.append(e('p','Pay period: '+dateLabel(start)+(next?' – '+dateLabel(next):''),'wb-period-range'))}
 const states=checking.map(a=>workbookAccountAmounts(a,monthly,overviewSource));const known=checking.length&&states.every(x=>x.available!==null),available=known?states.reduce((n,x)=>n+x.available,0):null;
 summary.append(workbookMetric(pastMonth?'Available at '+dateLabel(end):periods.some(p=>p.next)?'Available before next deposit':'Available money',available,'wb-available'),workbookMetric('Protected cushion',checking.reduce((n,a)=>n+(a.cushion||0),0)));
 for(const a of accounts){const detail=e('details',undefined,'finance-account-disclosure');const heading=e('summary');heading.append(workbookMetric(a.name,a.current));detail.append(heading);
 const tile=tiles.find(t=>t.dataset.accountId===a.id);if(tile)detail.append(tile.querySelector('.wb-reconcile-menu'));
 if(a.type==='savings'){detail.append(workbookMetric('Unallocated savings',a.current==null?null:a.current-reservedFor(a.id,null,overviewSource)));const goals=accountFunds(a,overviewSource,!pastMonth);goals.open=true;detail.append(goals)}else if(tile)detail.append(tile.querySelector('.wb-account-metrics'));
 summary.append(detail)}
 const expected=C.events(overviewSource,C.add(overviewDate,366),{byExpected:true}).filter(x=>['income','money-in'].includes(x.kind)&&x.status!=='cleared'&&checking.some(a=>a.id===x.account)&&C.cashDate(x)>=overviewDate).sort((a,b)=>C.cashDate(a).localeCompare(C.cashDate(b)));
 if(expected.length){summary.append(e('h3','Expected deposit'));for(const x of expected.slice(0,2))summary.append(b(dateLabel(C.cashDate(x))+' · '+x.name+' · '+dollars(x.amount),()=>workbookPopup('Expected deposit',()=>editEvent(x)),'finance-expected-link'));summary.append(financeLink('View all',()=>{selectOwner(key);navigateFinance('Income')}))}
 if(!accounts.length)summary.append(e('p','No accounts yet.'));
 if(selectedOwner()){
  summary.classList.add('finance-individual-summary');
  const hero=e('div',undefined,'finance-individual-available');
  for(const child of [...summary.children]){
   if(child.tagName==='DETAILS'||child.tagName==='H3')break;
   hero.append(child);
  }
  summary.prepend(hero);
 }
 balances.append(summary);
 }
 accountPanel.append(balances);root.append(accountPanel);
 const grid=e('div',undefined,'wb-grid'),left=e('section',undefined,'wb-panel wb-bills'),right=e('div',undefined,'wb-side');
 left.append(e('h2','Bills'));
 const controls=e('div',undefined,'wb-filters');for(const label of ['All bills','Unpaid','Pending','Paid','Late']){const btn=b(label==='All bills'?'All':label,()=>{billView=label;render()});btn.setAttribute('aria-pressed',String(billView===label));controls.append(btn)}
 left.append(controls);
 const table=e('table',undefined,'wb-table wb-combined-register');table.innerHTML='<thead><tr><th>Bill / Transaction</th><th>Date</th><th>Account</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>';const tbody=e('tbody');
 const registerDate=x=>x.kind==='bill'?(x.due||x.scheduled||x.date):C.cashDate(x);
 const registerStatus=x=>x.status==='cleared'?'Paid':x.status==='pending'?'Pending':x.kind==='bill'&&x.due&&x.due<today()?'Late':'Unpaid';
 const rank={Late:0,Unpaid:1,Pending:2,Paid:3};
 const registerRows=C.workbookRows(m,billMonth,end);if(currentMonth){const known=new Set(registerRows.map(x=>x.id));for(const a of [...monthReport.accounts,...monthReport.savings])for(const o of a.future||[])if(o.kind==='bill'&&o.status!=='cleared'&&o.delta<0&&!known.has(o.id)){const original=C.events(m,C.add(end,366),{byDue:true}).find(x=>x.id===o.id);if(original){registerRows.push(original);known.add(o.id)}}}
 const items=registerRows.filter(matchesTransaction).filter(x=>!billSearch||[x.name,x.notes,name(x.account),name(x.from),name(x.to)].join(' ').toLowerCase().includes(billSearch)).filter(x=>billView==='All bills'||(billView==='Unpaid'?['Unpaid','Late'].includes(registerStatus(x)):billView===registerStatus(x))).sort((a,b)=>(registerDate(a)||'9999').localeCompare(registerDate(b)||'9999')||a.name.localeCompare(b.name));
 function editRegister(item){if(item.kind==='bill')workbookBill(item);else workbookPopup(item.name,()=>editEvent(item));}
 for(const item of items){
  const tr=e('tr');tr.dataset.entryKind=item.kind;tr.dataset.entryId=item.id;
  tr.append(e('td',registerDate(item)?dateLabel(registerDate(item)):'No date'));
  const title=e('td');title.append(b(item.name,()=>editRegister(item),'wb-text'));
  const accountCell=e('td');
  const accountChip=id=>applyOwnerAccent(e('span',name(id)),m.accounts.find(a=>a.id===id));
  if(item.kind==='transfer'){const route=e('div',undefined,'wb-register-route');route.append(accountChip(item.from),e('span','→','wb-route-arrow'),accountChip(item.to));accountCell.append(route);}else accountCell.append(accountChip(item.account));
  let amount=dollars(item.amount);
  if(item.kind==='income'||item.kind==='money-in')amount='+'+amount;
  else if(item.kind==='money-out')amount='−'+amount;
  else if(item.kind==='transfer'){const from=matchesOwner(item.from),to=matchesOwner(item.to);if(from!==to)amount=(from?'−':'+')+amount;}
  tr.prepend(title);tr.append(accountCell,e('td',amount,'wb-amount'));
  const status=e('td'),label=registerStatus(item);status.append(e('span',label,'wb-status '+label.toLowerCase()));tr.append(status);
  const action=e('td'),actions=e('div',undefined,'wb-bill-row-actions wb-fixed-register-actions');
  if(item.kind==='bill'&&item.status==='planned'){const pay=minimalBillAction(b('Pay',()=>quickPayBill(item)),'Pay');actions.append(pay);}else{const spacer=e('span',undefined,'wb-action-spacer');spacer.setAttribute('aria-hidden','true');actions.append(spacer);}
  const edit=minimalBillAction(b('Edit',()=>editRegister(item)),'Edit');edit.setAttribute('aria-label','Edit '+item.name);actions.append(edit);
  const remove=minimalBillAction(b('Delete',()=>deleteEvent(item)),'Delete');remove.classList.remove('cf-destructive');remove.setAttribute('aria-label','Delete '+item.name);remove.title='Delete '+item.name;actions.append(remove);
  action.append(actions);tr.append(action);tbody.append(tr);
 }
 if(!items.length){const tr=e('tr'),td=e('td','No bills or transactions match this view.');td.colSpan=6;tr.append(td);tbody.append(tr)}table.append(tbody);const scroll=e('div',undefined,'wb-scroll');scroll.append(table);left.append(scroll);const unpaidTotal=registerRows.filter(x=>x.kind==='bill'&&x.status==='planned'&&matchesTransaction(x)).reduce((n,x)=>n+x.amount,0);const billTotalLine=e('div',undefined,'wb-unpaid-total');billTotalLine.append(e('span','Total unpaid'),e('strong',dollars(unpaidTotal)));left.append(billTotalLine);grid.append(left,right);
 const inc=e('section',undefined,'wb-panel wb-income');
 inc.append(e('h2','Income'));
 const incomeTable=e('table',undefined,'wb-table wb-income-register');incomeTable.innerHTML='<thead><tr><th>Source</th><th>Date</th><th>Account</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>';
 const ib=e('tbody');
 // Expected/pending items remain visible even in closed calendar months. Actual cash still uses its posting date.
 const incomes=C.events(m,end,{byExpected:true}).filter(x=>['income','money-in'].includes(x.kind)&&!x.reconciliationId&&matchesOwner(x.account)&&C.cashDate(x)?.slice(0,7)===billMonth&&(!billSearch||[x.name,name(x.account)].join(' ').toLowerCase().includes(billSearch))).sort((a,b)=>C.cashDate(a).localeCompare(C.cashDate(b)));
 for(const x of incomes){
  const tr=e('tr'),title=e('td');const edit=()=>workbookPopup(x.name,()=>editEvent(x));title.append(b(x.name,edit,'wb-text'));
  const status=x.status==='cleared'?'Received':x.status==='pending'?'Pending':'Expected';
  tr.append(title,e('td',dateLabel(C.cashDate(x))),e('td',name(x.account)),e('td',dollars(x.amount),'wb-amount'),e('td'));
  const statusButton=b(status,edit,'wb-text');statusButton.setAttribute('aria-label','Change deposit status for '+x.name);tr.lastChild.append(statusButton);
  const actions=e('td'),actionGroup=e('div',undefined,'wb-bill-row-actions wb-income-row-actions');
  if(depositDue(x,today())){const receive=b('Record',()=>workbookPopup('Record received deposit',()=>confirmDeposit(x)),'wb-text');receive.setAttribute('aria-label','Record '+x.name);actionGroup.append(receive);}else actionGroup.append(e('span',undefined,'wb-action-spacer'));
  const editButton=minimalBillAction(b('Edit',edit),'Edit');editButton.setAttribute('aria-label','Edit '+x.name);actionGroup.append(editButton);
  const remove=minimalBillAction(deleteDepositButton(x),'Delete');remove.className='wb-text wb-income-delete';actionGroup.append(remove);actions.append(actionGroup);tr.append(actions);ib.append(tr);
 }
 incomeTable.append(ib);if(incomes.length){const incomeScroll=e('div',undefined,'wb-scroll');incomeScroll.append(incomeTable);inc.append(incomeScroll)}else inc.append(e('p','No income entries for this month. Check Recently removed if an expected deposit was deleted.'));
 inc.querySelector('h2').textContent='Next deposits';
 right.append(inc,root.querySelector('.finance-monthly-outlook'));
 grid.replaceChildren(left,right);
 root.append(grid);

}

// The five walnut views share display helpers; the Finance model remains the sole
// source of balances, occurrences and posting rules.
function walnutSection(title,cls=''){
 const section=e('section',undefined,'walnut-section '+cls);
 section.append(e('h2',title));return section;
}
function walnutTable(headers,items,build){
 const wrap=e('div',undefined,'walnut-table-scroll'),table=e('table',undefined,'wb-table walnut-table');
 const head=e('thead'),tr=e('tr');for(const label of headers)tr.append(e('th',label));head.append(tr);table.append(head);
 const body=e('tbody');for(const item of items)body.append(build(item));
 if(!items.length){const empty=e('tr'),cell=e('td','No records in this view.');cell.colSpan=headers.length;empty.append(cell);body.append(empty)}
 table.append(body);wrap.append(table);return wrap;
}
function walnutTotal(label,amount,kind=''){
 const line=e('div',undefined,'walnut-total '+kind);line.append(e('span',label),e('strong',amount==null?'Not set':dollars(amount)));return line;
}
function walnutOwnerSummary(root,items,metric,source=m){
 const grid=e('div',undefined,'walnut-owner-grid'+(metric?'':' walnut-account-grid'));
 const monthBills=metric?[]:T.billMonthRows(billsForMonth(),billMonth);
 for(const [key,label] of ownerOptions().filter(([id])=>id&&(!selectedOwner()||selectedOwner()===id))){
  const accounts=items.filter(a=>financeOwnerKey(a)===key),section=e('section',undefined,'walnut-owner');
  section.append(e('h2',label+(label.endsWith('s')?'’':'’s')+' '+(metric?'':'Accounts')));
  if(metric)metric(section,accounts,key);
  else{
   let total=0,complete=accounts.length>0;
   for(const a of accounts){const line=walnutTotal(a.type==='savings'?'Savings balance':'Checking balance',a.current);section.append(line);if(a.current==null)complete=false;else total+=a.current;
    if(a.type==='savings'){const funds=accountFunds(a,m,false);funds.open=false;funds.querySelector('summary').textContent='Savings Funds ('+(m.goals||[]).filter(g=>g.account===a.id&&!g.deleted&&!g.archived).length+')';section.append(funds)}
   }
   const checking=accounts.filter(a=>a.type!=='savings');
   if(checking.length){
    const amounts=checking.map(a=>workbookAccountAmounts(a,monthBills,source));
    const available=amounts.every(x=>x.available!=null)?amounts.reduce((sum,x)=>sum+x.available,0):null;
    const line=walnutTotal('Available before next deposit',available,'walnut-available');
    line.title='Recorded checking balance less bills due before the next deposit, pending payments, protected cushions and other commitments. Expected income is not included.';
    section.append(line);
   }
   section.append(walnutTotal('Total Account Balance',complete?total:null,'walnut-positive'));
  }
  grid.append(section);
 }
 if(!grid.children.length)grid.append(e('p','Add an account to begin.'));
 root.append(grid);
}
function walnutBillStatus(x){
 if(x.status==='cleared')return 'Cleared';
 if(x.status==='pending')return 'Payment Pending';
 if(!x.due)return 'Upcoming';
 if(x.due<today())return 'Late';
 if(x.due<=C.add(today(),7))return 'Due Soon';
 return 'Upcoming';
}
function walnutStatus(item){
 const income=['income','money-in'].includes(item.kind),label=income?(item.status==='cleared'?'Cleared':item.status==='pending'?'Received':'Upcoming'):item.kind==='bill'?walnutBillStatus(item):item.status==='cleared'?'Cleared':item.status==='pending'?'Payment Pending':'Upcoming';
 const choices=income?['Upcoming','Received','Cleared']:item.kind==='bill'?['Upcoming','Due Soon','Late','Payment Pending','Cleared']:['Upcoming','Payment Pending','Cleared'];
 const control=select('financeStatus',choices.map(x=>[x,x]),label);
 control.className='walnut-status walnut-status-'+label.toLowerCase().replace(/\s+/g,'-');
 control.setAttribute('aria-label','Status for '+item.name);
 control.onchange=()=>{
  if(item.kind==='bill'){
   if(control.value==='Payment Pending')payment(item,false);
   else if(control.value==='Cleared'){if(item.status==='pending')payment(item,true);else quickPayBill(item)}
   else occurrenceForm(item);
  }else if(income){
   if(control.value==='Received'||control.value==='Cleared'){if(depositDue(item,today()))confirmDeposit(item);else occurrenceForm(item)}
   else occurrenceForm(item);
  }else editEvent(item);
  control.value=label;
 };
 return control;
}
function walnutBillRow(x,selection){
 const tr=e('tr');tr.append(e('td',x.due?dateLabel(x.due):'—'),e('td',x.name),e('td',name(x.account)),e('td',dollars(x.amount),'walnut-outgoing'));
 const status=e('td');status.append(walnutStatus(x));tr.append(status);
 const actions=e('td');actions.append(b('Edit',()=>occurrenceForm(x)),b('Delete',()=>deleteEvent(x),'link'));tr.append(actions);
 return selection?selection.attach(tr,x):tr;
}
function walnutPeriod(){
 if(financePeriodMode()!=='paycheck'||!selectedOwner()||billMonth!==today().slice(0,7))return null;
 const account=C.forecast(m,today(),366).accounts.find(a=>matchesOwner(a.id));
 if(!account)return null;
 return T.paycheckPeriods(account,today(),C.add(today(),366))[periodOffset]||null;
}
function walnutWithinPeriod(date){
 const period=walnutPeriod();return !period||date>=period.start&&date<=period.end;
}
function walnutBillsTable(root,items,{selectable=false}={}){
 const selection=selectable?financeSelection('bill entry'):null;
 root.append(walnutTable(selectable?['','Due Date','Bill','Account','Amount','Status','Actions']:['Due Date','Bill','Account','Amount','Status','Actions'],items,x=>walnutBillRow(x,selection)));
 if(selection)root.append(selection.bar);
}
function walnutCurrentBills(){
 const monthStart=billMonth+'-01';
 const monthly=T.billMonthRows(billsForMonth(),billMonth).filter(x=>walnutWithinPeriod(x.due||x.scheduled||x.date||''));
 if(billMonth===today().slice(0,7)){
  const known=new Set(monthly.map(x=>x.id));
  for(const item of billsForMonth().filter(x=>x.status==='planned'&&x.due&&x.due<monthStart))if(!known.has(item.id)){monthly.push(item);known.add(item.id)}
 }
 return [...monthly].sort((a,b)=>{
  const rank=x=>x.status==='cleared'?3:x.status==='pending'?2:x.due&&x.due<today()?0:1;
  return rank(a)-rank(b)||(a.due||'9999').localeCompare(b.due||'9999')||a.name.localeCompare(b.name);
 });
}
function walnutOverview(root){
 const cutoff=T.monthEnd(billMonth)<today()?T.monthEnd(billMonth):today();
 const source=cutoff<today()?balanceModelOn(m,cutoff):m;
 const report=C.forecast(source,cutoff,0);
 walnutOwnerSummary(root,[...report.accounts,...report.savings].filter(a=>matchesOwner(a.id)),null,source);
 const bills=walnutCurrentBills(),open=bills.filter(x=>x.status!=='cleared');
 const section=walnutSection('Current Bills','walnut-current-bills');
 const controls=row();controls.classList.add('walnut-period-controls');
 const mode=select('financePeriod',[['paycheck','Current pay period'],['month','Selected month']],financePeriodMode());
 mode.setAttribute('aria-label','Bills period');mode.onchange=()=>{try{localStorage.setItem(preferenceKey()+'-period',mode.value)}catch{}render()};
 controls.append(mode,e('span',walnutPeriod()?dateLabel(walnutPeriod().start)+' – '+dateLabel(walnutPeriod().end):monthName(billMonth,true)));
 if(walnutPeriod()){
  const previous=b('‹',()=>{periodOffset=Math.max(0,periodOffset-1);render()});previous.setAttribute('aria-label','Previous pay period');
  const next=b('›',()=>{periodOffset+=1;render()});next.setAttribute('aria-label','Next pay period');controls.append(previous,next);
 }
 section.append(controls);
 walnutBillsTable(section,open);
 const paid=e('details',undefined,'walnut-disclosure');paid.append(e('summary','Paid Bills ('+(bills.length-open.length)+')'));
 walnutBillsTable(paid,bills.filter(x=>x.status==='cleared'));section.append(paid);
 section.append(walnutTotal('Remaining Bills Total',open.filter(x=>x.status==='planned').reduce((n,x)=>n+x.amount,0),'walnut-outgoing'));root.append(section);
 const incoming=C.events(m,T.monthEnd(billMonth),{byExpected:true}).filter(x=>['income','money-in'].includes(x.kind)&&x.status!=='cleared'&&matchesOwner(x.account)&&C.cashDate(x)?.slice(0,7)===billMonth&&walnutWithinPeriod(C.cashDate(x)));
 const next=walnutSection('Next Income');
 next.append(walnutTable(['Date','Description','Account','Amount'],incoming,x=>{const tr=e('tr');tr.append(e('td',dateLabel(C.cashDate(x))),e('td',x.name),e('td',name(x.account)),e('td',dollars(x.amount)));return tr}));
 root.append(next);
}
function walnutIncome(root){
 const entries=C.events(m,T.monthEnd(billMonth),{byExpected:true}).filter(x=>['income','money-in'].includes(x.kind)&&matchesOwner(x.account)&&C.cashDate(x)?.slice(0,7)===billMonth).sort((a,b)=>C.cashDate(a).localeCompare(C.cashDate(b)));
 walnutOwnerSummary(root,orderedScopeAccounts(),(section,accounts)=>{
  const rows=entries.filter(x=>accounts.some(a=>a.id===x.account));
  section.append(walnutTotal('Received',rows.filter(x=>x.status==='cleared').reduce((n,x)=>n+x.amount,0),'walnut-positive'));
  section.append(walnutTotal('Upcoming',rows.filter(x=>x.status!=='cleared').reduce((n,x)=>n+x.amount,0)));
  section.append(walnutTotal('Total scheduled income',rows.reduce((n,x)=>n+x.amount,0)));
 });
 if(!selectedOwner())root.append(walnutTotal('Total Income (Combined)',entries.reduce((n,x)=>n+x.amount,0),'walnut-combined'));
 const section=walnutSection('Income');const plus=b('+',depositForms,'finance-plus-button');plus.title='Add income';plus.setAttribute('aria-label','Add income');section.querySelector('h2').append(plus);
 section.append(walnutTable(['Date','Name','Account','Amount','Status','Actions'],entries,x=>{
  const tr=e('tr');tr.append(e('td',dateLabel(C.cashDate(x))),e('td',x.name),e('td',name(x.account)),e('td',dollars(x.amount),x.status==='cleared'?'walnut-positive':''));
  const status=e('td');status.append(walnutStatus(x));const actions=e('td');if(depositDue(x,today()))actions.append(b('Confirm',()=>confirmDeposit(x)));actions.append(b('Edit',()=>occurrenceForm(x)),b('Delete',()=>deleteEvent(x),'link'));tr.append(status,actions);return tr;
 }));root.append(section);
 const upcoming=e('details',undefined,'walnut-disclosure');const future=entries.filter(x=>x.status!=='cleared');upcoming.append(e('summary','Upcoming Income · '+dollars(future.reduce((n,x)=>n+x.amount,0))));
 upcoming.append(walnutTable(['Date','Name','Account','Amount'],future,x=>{const tr=e('tr');tr.append(e('td',dateLabel(C.cashDate(x))),e('td',x.name),e('td',name(x.account)),e('td',dollars(x.amount)));return tr}));root.append(upcoming);
 const recurring=e('details',undefined,'walnut-disclosure');recurring.append(e('summary','Recurring Income'));recurring.append(b('Open recurring income',()=>{scheduleKind='income';navigateFinance('Schedules')}));root.append(recurring);
}
function walnutBills(root){
 const bills=walnutCurrentBills();
 walnutOwnerSummary(root,orderedScopeAccounts(),(section,accounts)=>{
  const rows=bills.filter(x=>accounts.some(a=>a.id===x.account));
  section.append(walnutTotal('Paid bills',rows.filter(x=>x.status==='cleared').reduce((n,x)=>n+x.amount,0)));
  section.append(walnutTotal('Payment pending',rows.filter(x=>x.status==='pending').reduce((n,x)=>n+x.amount,0)));
  section.append(walnutTotal('Remaining bills',rows.filter(x=>x.status==='planned').reduce((n,x)=>n+x.amount,0),'walnut-outgoing'));
 });
 if(!selectedOwner())root.append(walnutTotal('Remaining Bills Total',bills.filter(x=>x.status==='planned').reduce((n,x)=>n+x.amount,0),'walnut-combined walnut-outgoing'));
 const section=walnutSection('Current Bills');const plus=b('+',addBill,'finance-plus-button');plus.title='Add bill';plus.setAttribute('aria-label','Add bill');section.querySelector('h2').append(plus);
 walnutBillsTable(section,bills.filter(x=>x.status!=='cleared'));root.append(section);
 const paid=e('details',undefined,'walnut-disclosure');paid.append(e('summary','Paid Bills ('+bills.filter(x=>x.status==='cleared').length+')'));walnutBillsTable(paid,bills.filter(x=>x.status==='cleared'));root.append(paid);
 const recurring=e('details',undefined,'walnut-disclosure');recurring.append(e('summary','Recurring Bills'));recurring.append(b('Open recurring bills',()=>{scheduleKind='bills';navigateFinance('Schedules')}));root.append(recurring);
}
function walnutTransactions(root){
 const end=historyFilters.to||today();
 const actual=C.events(m,end).filter(x=>x.status!=='planned'&&historyDate(x)<=today()&&matchesTransaction(x))
  .filter(x=>(!historyFilters.from||historyDate(x)>=historyFilters.from)&&(!historyFilters.to||historyDate(x)<=historyFilters.to))
  .filter(x=>!historyFilters.type||x.kind===historyFilters.type)
  .filter(x=>[x.name,x.notes,name(x.account),name(x.from),name(x.to)].join(' ').toLowerCase().includes(historyFilters.search)).sort(newestFirst);
 const actualIncome=actual.filter(x=>['income','money-in'].includes(x.kind)).reduce((n,x)=>n+x.amount,0);
 const expenses=actual.filter(x=>['bill','money-out'].includes(x.kind)).reduce((n,x)=>n+x.amount,0);
 const transfers=actual.filter(x=>x.kind==='transfer').reduce((n,x)=>n+x.amount,0);
 const summary=e('div',undefined,'walnut-transaction-totals');summary.append(walnutTotal('Income (Received)',actualIncome,'walnut-positive'),walnutTotal('Expenses (Spent)',expenses,'walnut-outgoing'),walnutTotal('Transfers (Moved)',transfers));root.append(summary);
 const section=walnutSection('Transactions');const plus=financeAddMenu();section.querySelector('h2').append(plus);
 const controls=row();controls.classList.add('walnut-transaction-filters');
 const type=select('type',[['','All Types'],['income','Income'],['money-in','Deposits'],['bill','Bill Payments'],['money-out','Expenses'],['transfer','Transfers']],historyFilters.type);
 type.onchange=()=>{historyFilters.type=type.value;render()};
 const account=select('account',[['','All Accounts'],...orderedScopeAccounts().map(a=>[a.id,a.name])],historyFilters.account||'');
 account.onchange=()=>{historyFilters.account=account.value;render()};
 controls.append(type,account,searchField('Search transactions',historyFilters.search,v=>{historyFilters.search=v;render()}),financeRangeField(historyFilters.from,historyFilters.to,(from,to)=>{historyFilters.from=from;historyFilters.to=to;render()}));
 section.append(controls);
 const filtered=actual.filter(x=>!historyFilters.account||[x.account,x.from,x.to].includes(historyFilters.account));
 const selection=financeSelection();
 section.append(selection.top,walnutTable(['','Date','Name','Type','Account','Amount','Status','Actions'],filtered.slice(0,historyLimit),x=>{
  const tr=e('tr'),route=x.kind==='transfer'?name(x.from)+' → '+name(x.to):name(x.account);
  tr.append(e('td',dateLabel(historyDate(x))),e('td',x.name),e('td',x.kind==='money-out'?'Expense':x.kind==='money-in'?'Deposit':x.kind),e('td',route));
  const amount=x.kind==='transfer'?dollars(x.amount):['bill','money-out'].includes(x.kind)?'−'+dollars(x.amount):'+'+dollars(x.amount);
  tr.append(e('td',amount,x.kind==='transfer'?'':amount.startsWith('−')?'walnut-outgoing':'walnut-positive'));
  const status=e('td');status.append(walnutStatus(x));const actions=e('td');actions.append(b('Edit',()=>editEvent(x)),b('Delete',()=>deleteEvent(x),'link'));tr.append(status,actions);
  return selection.attach(tr,x);
 }));
 if(filtered.length>historyLimit)section.append(b('Show more transactions',()=>{historyLimit+=24;render()}));
 section.append(selection.bar);root.append(section);
 for(const [title,page] of [['Recently Deleted','Removed'],['Archive','Archive']]){const details=e('details',undefined,'walnut-disclosure');details.append(e('summary',title),b('Open '+title,()=>navigateFinance(page)));root.append(details)}
}
function walnutForecast(root){
 const start=today(),end=C.add(start,horizon||30),source=C.forecast(m,start,horizon||30);
 const accounts=[...source.accounts,...source.savings].filter(a=>matchesOwner(a.id));
 const valid=accounts.length&&accounts.every(a=>a.current!=null),opening=valid?accounts.reduce((n,a)=>n+a.current,0):null;
 const events=accounts.flatMap(a=>a.future.map(x=>({...x,accountId:a.id}))).filter(x=>x.date<=end).sort((a,b)=>a.date.localeCompare(b.date)||a.accountId.localeCompare(b.accountId));
 const incoming=events.filter(x=>x.delta>0&&x.kind==='income').reduce((n,x)=>n+x.delta,0);
 const outgoing=-events.filter(x=>x.delta<0&&x.kind==='bill').reduce((n,x)=>n+x.delta,0);
 const other=events.filter(x=>x.kind!=='income'&&x.kind!=='bill').reduce((n,x)=>n+x.delta,0);
 const totals=e('div',undefined,'walnut-forecast-totals');totals.append(walnutTotal('Current Balance',opening),walnutTotal('Expected Income',incoming),walnutTotal('Scheduled Bills',outgoing,'walnut-outgoing'),walnutTotal('Other scheduled activity',other),walnutTotal('Projected End Balance',opening==null?null:opening+incoming-outgoing+other,'walnut-positive'));root.append(totals);
 const section=walnutSection('Forecast (Projection)');const controls=row();controls.classList.add('walnut-forecast-filters');
 const range=select('forecastRange',[[30,'Next 30 days'],[60,'Next 60 days'],[90,'Next 90 days'],[365,'Next year']],String(horizon||30));
 range.onchange=()=>{horizon=Number(range.value);render()};controls.append(range);section.append(controls);
 let running=opening;
 const rows=[{date:start,name:'Beginning Balance',account:'All Accounts',delta:0,balance:opening},...events.map(x=>{if(running!=null)running+=x.delta;return {date:x.date,name:x.name||x.kind,account:name(x.accountId),delta:x.delta,balance:running,accountBalance:x.balance}})];
 section.append(walnutTable(['Date','Description','Account','In','Out','Projected Balance'],rows,x=>{const tr=e('tr');tr.append(e('td',dateLabel(x.date)),e('td',x.name),e('td',x.account),e('td',x.delta>0?dollars(x.delta):'—',x.delta>0?'walnut-positive':''),e('td',x.delta<0?dollars(-x.delta):'—',x.delta<0?'walnut-outgoing':''),e('td',x.balance==null?'Not set':dollars(x.balance),x.balance<0?'walnut-outgoing':''));return tr}));
 const short=events.find(x=>x.balance<0);if(short)section.append(e('p','Projected shortfall on '+dateLabel(short.date)+' in '+name(short.accountId)+'.','walnut-shortfall'));
 section.append(e('p','Projection only. Scheduled activity does not change actual balances.','walnut-forecast-note'));root.append(section);
}
function paint(){closeFinanceCalendar();
 const scope=preferenceKey();
 if(lastScope!==undefined&&lastScope!==scope){
  tab=widgetSavings?'Savings':'Overview';periodOffset=0;horizon=0;billMonth='';billView='All bills';billSearch='';calendarDay='';
  filters.frequency='';historyLimit=24;showAllAttention=false;folded.clear();scheduleSearch=removedSearch=archiveSearch=removedPeriod=reconcileSelected=archiveYear='';archiveTab='Months';removedType='All';
  for(const key of Object.keys(historyFilters))historyFilters[key]='';
  backupText='';backupProblem='';backupOwner=null;
 }
 lastScope=scope;
 const content=document.getElementById('content');content.classList.add('coastal-finance');content.classList.remove('budget-sheet');updateFinanceViewport();try{safetyBackup()}catch(err){backupProblem=err.message}m=T.financeSetup(state.cashFlow||C.init());billMonth||=today().slice(0,7);baseline=snapshot();baselineOwner=state;const toolbar=banner();content.replaceChildren(financeTitleLinks(),toolbar);

 if(backupProblem)content.append(e('p',backupProblem,'cf-warning'));const report=['Overview','Forecast'].includes(tab)?C.forecast(m,today(),366):null;
 if(tab==='Accounts')accountsPage(content);else if(tab==='Reconcile')reconcilePage(content);else if(tab==='Deposits')depositPage(content);else if(tab==='Schedules')workbookSchedules(content);else if(tab==='Income')walnutIncome(content);else if(tab==='Bills')walnutBills(content);else if(tab==='Transactions')walnutTransactions(content);else if(tab==='Forecast')walnutForecast(content);else if(tab==='Savings')savings(content);else if(tab==='Archive')archive(content);else if(tab==='Removed'){removedPage(content)}else walnutOverview(content);
 content.classList.remove('workbook-layout');financeFooter(content);financeCompactAddButtons(content);for(const table of content.querySelectorAll('.wb-table')){const labels=[...table.querySelectorAll('thead th')].map(n=>n.textContent);for(const tr of table.querySelectorAll('tbody tr'))for(const [i,td] of [...tr.children].entries())if(td.colSpan===1)td.dataset.label=labels[i]||''}const title=document.getElementById('appPageTitle');if(title)title.textContent=window.dashboardFinanceTitle();updateFinanceViewport();requestAnimationFrame(updateFinanceViewport);for(const section of content.querySelectorAll('.cf-card')){const long=[...section.children].filter(n=>n.tagName==='P'&&n.textContent.length>190&&!n.classList.contains('cf-warning'));if(long.length){const help=e('details');help.append(e('summary','How this works'));long.forEach(n=>help.append(n));section.append(help)}}}
window.dashboardFinancePrint = {
 options(){
  return {scope:tab==='Reconcile'?(activeAccounts().find(a=>a.id===reconcileSelected)?.name||'No account'):ownerOptions().find(([id])=>id===selectedOwner())?.[1]||'All',section:tab==='Overview'?'Accounts':tab,month:tab==='Archive'?(archiveYear||today().slice(0,4)):tab==='Removed'?(removedPeriod||'All dates'):tab==='Reconcile'?(document.querySelector('#content input[name=reconcileDate]')?.value||today()):billMonth};
 },
 rows(section,from,to){
  const within=date=>date>=from&&date<=to;
  const cutoff=to<today()?to:today();
  if(section==='Accounts'){
   const model=cutoff<today()?balanceModelOn(m,cutoff):m;
   const report=C.forecast(model,cutoff,0);
   return [...report.accounts,...report.savings].filter(a=>matchesOwner(a.id))
    .map(a=>[cutoff,a.name,'Cleared balance',a.current==null?'No recorded balance':dollars(a.current)]);
  }
  if(section==='Forecast'){
   const start=from<today()?from:today();
   const model=start<today()?balanceModelOn(m,start):m;
   const forecast=C.forecast(model,start,C.day(to)-C.day(start));
   return forecast.accounts.filter(a=>matchesOwner(a.id)).flatMap(a=>{
    const before=a.future.filter(r=>r.date<from);
    const opening=before.length?before.at(-1).balance:a.current;
    const rows=[[from,a.name,'Balance carried in',dollars(opening)]];
    for(const r of a.future.filter(r=>within(r.date)))rows.push([r.date,a.name,r.name||r.kind,dollars(r.delta),dollars(r.balance)]);
    return rows;
   });
  }
  const rows=C.events(m,section==='Transactions'&&historyEnd()>to?historyEnd():to,{byDue:section==='Bills'}).filter(matchesTransaction);
  const result=[];
  for(const r of rows){
   if(section==='Bills'&&r.kind!=='bill')continue;
   if(section==='Income'&&!['income','money-in'].includes(r.kind))continue;
   if(section==='Transactions'&&r.status==='planned'&&r.kind!=='transfer')continue;
   const day=section==='Bills'?(r.due||r.scheduled||r.date):section==='Transactions'?historyDate(r):r.date;
   if(!within(day))continue;
   const account=r.kind==='transfer'?name(r.from)+' → '+name(r.to):name(r.account);
   result.push([day,account,r.name||r.kind,dollars(r.amount),r.status]);
  }
  return result.sort((a,b)=>a[0].localeCompare(b[0]));
 }
};
window.dashboardFinanceTitle=()=>({Overview:'Finance',Schedules:scheduleKind==='income'?'Recurring Income':'Recurring Bills',Reconcile:'Reconcile',Removed:'Recently Deleted',Archive:'Archive',Income:'Income',Bills:'Bills',Transactions:'Transactions',Forecast:'Forecast',Savings:'Savings',Deposits:'Received Income',Accounts:'Accounts'})[tab]||'Finance';
window.dashboardFinanceView=()=>m?selectedOwner():'';
window.dashboardOpenFinanceArchive=()=>navigateFinance('Archive');
window.dashboardFinanceActions=()=>{
 const chosen=scopedChecking();
 return [
  ['Record a purchase',()=>moneyForm('out',null,chosen)],
  ['Record a deposit',depositForms],

  ['Add a bill',()=>addBill()],
  ...(activeAccounts().length>1?[['Transfer money',()=>transferForm(null,chosen?{from:chosen}:null)]]:[]),
 ];
};
const prior=render;render=function(){closeFinanceCalendar();prior();document.getElementById('content')?.classList.toggle('coastal-finance',page==='Finances');if(page==='Finances')paint()};render();
})();
