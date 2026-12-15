// Use local calendar dates for the grid and elapsed timestamps for savings.
window.HabitGlass = (() => {
  const DAY=86400000, fields=['checkIns','checks','checkins'];
  const money=n=>Number(n).toLocaleString("en-US",{style:"currency",currency:"USD"});
  const instant=value=>new Date(/^\d{4}-\d\d-\d\d$/.test(value)?value+'T00:00:00':value);
  function key(value){
    if(value==null||value==='')return '';
    const d=instant(value);
    return Number.isFinite(+d)?localDate(d):'';
  }
  const stamp=v=>key(v?.date??v?.day??v?.timestamp??v);
  function logs(h){
    const events=new Map();
    for(const field of fields){
      const source=h[field];
      const pairs=Array.isArray(source)?source.map(v=>[stamp(v),v]):Object.entries(source||{});
      for(const [date,value] of pairs){
        const d=key(date);
        if(!d||events.has(d))continue;
        const status=value?.status??value?.completed??value?.done??value?.success??value;
        if(status==='failed'||status==='failure')events.set(d,false);
        else if(status&&!['false','skipped','missed','0'].includes(status))events.set(d,true);
      }
    }
    return events;
  }
  function check(h,d,on){
    const targets=fields.filter(f=>h[f]&&typeof h[f]==='object');
    if(!targets.length)targets.push('checkIns');
    for(const field of targets){
      const source=h[field]||[];
      if(Array.isArray(source)){
        h[field]=source.filter(v=>stamp(v)!==d);
        if(on)h[field].push(d);
      }else{
        for(const k in source)if(key(k)===d)delete source[k];
        if(on)source[d]=true;
      }
    }
  }
  function run(events){
    // A blank day neither awards a check-in nor breaks a recorded run.
    let streak=0,best=0;
    for(const [,ok] of [...events].sort(([a],[b])=>a.localeCompare(b))){
      streak=ok?streak+1:0;
      best=Math.max(best,streak);
    }
    return {streak,best};
  }
  function pausedDay(h,d){
    return (h.pauseWindows||[]).some(([from,to])=>key(from)<d&&d<key(to));
  }
  function stats(h,now=new Date()){
    const start=instant(h.start),today=localDate(now),first=key(h.start);
    const paused=h.paused||h.archived;
    const end=paused?Math.min(+now,+new Date(h.frozenAt||h.pausedAt||h.archivedAt||now)):+now;
    const held=(h.pauseWindows||[]).reduce((ms,[a,b])=>
      ms+Math.max(0,Math.min(end,Date.parse(b))-Math.max(+start,Date.parse(a))),0);
    const elapsed=first?Math.max(0,end-start-held-(h.pausedMs||0)):0;
    const clock=new Date(+start+elapsed);
    const active=(!first||start<=now)&&!paused;
    const events=[...logs(h)].filter(([d])=>d>=first&&d<=today&&(!first||start<=now));
    const completed=new Set(events.filter(([,ok])=>ok).map(([d])=>d));
    const current=run(events);
    const history=run([...logs({checks:h.previousChecks})].filter(([date])=>date<=today));
    const built=h.mode==='build',days=Math.floor(elapsed/DAY);
    const streak=built?current.streak:days;
    const best=Math.max(streak,built?current.best:0,h.bestRun??(built?history.best:0));
    const saved=built||!elapsed?0:HabitTrackerMath.stats({...h,start,cost:Number(h.cost)||0},clock).saved;
    const marks=[['One week',elapsed>=7*DAY],...[[1,'One month'],[6,'Six months'],[12,'One year']].map(([n,label])=>
      [label,!!first&&clock>=HabitTrackerMath.addMonths(start,n)])];
    return {completed,streak,best,elapsed,days,saved,marks,built,active,first};
  }
  function freeze(h,prop,now){
    const frozen=h.paused||h.archived;
    h[prop]=!h[prop];
    if(!frozen)h.frozenAt=now;
    else if(!h.paused&&!h.archived){
      const since=h.frozenAt||h.pausedAt||h.archivedAt;
      if(since&&Date.parse(now)>Date.parse(since))(h.pauseWindows??=[]).push([since,now]);
      delete h.frozenAt;
    }
  }
  function restart(h,now){
    const before=stats(h,new Date(now));
    h.bestRun=before.best;
    const history={start:h.start,end:now,pauseWindows:h.pauseWindows||[],pausedMs:h.pausedMs||0,best:before.best,days:before.days,saved:before.saved};
    for(const field of fields)if(h[field]!=null){history[field]=h[field];h[field]=Array.isArray(h[field])?[]:{}}
    (h.runs??=[]).push(history);
    h.previousChecks=[...(Array.isArray(h.previousChecks)?h.previousChecks:Object.keys(h.previousChecks||{})),...before.completed];
    Object.assign(h,{start:now,paused:false,pausedMs:0,pauseWindows:[]});
    delete h.frozenAt;
  }
  const icons=['Calendar','Chart','Star','Trophy','Water','Exercise','Book','Apple'];
  function illustration(h){
    if(icons.includes(h.icon))return h.icon;
    const text=h.name+' '+h.type;
    return /water|drink|hydrat/i.test(text)?'Water':/walk|exercise|gym|run/i.test(text)?'Exercise':
      /read|study|faith|bible|pray/i.test(text)?'Book':/food|meal|fruit|eat/i.test(text)?'Apple':
      h.mode==='build'?'Star':'Trophy';
  }
  const dayCount=n=>n+(n===1?' day':' days');
  let offset=0;
  function paint(root,{node:n,button:b,line,menu,change,editForm,removeItem,id,day,now,shift,dateText,filter,setFilter,editor,list}){
    const surface=n('section',undefined,'habit-glass');
    root.append(surface);
    const div=cls=>n('div',undefined,'hg-'+cls);
    const icon=name=>{
      const image=n('i',undefined,'hg-icon');
      image.style.setProperty('--x',[2.2,15.8,29.5,42.6,55.7,69.5,85.2,99][icons.indexOf(name)]+'%');
      image.setAttribute('aria-hidden','true');return image;
    };
    const today=day(),start=shift(today,offset*7-new Date(today+'T12:00').getDay());
    const dates=Array.from({length:7},(_,i)=>shift(start,i));
    const metrics=new Map(list.map(h=>[h,stats(h)]));
    const active=list.filter(h=>metrics.get(h).active);
    const eligible=(h,d)=>d>=metrics.get(h).first&&d<=today&&metrics.get(h).active&&!pausedDay(h,d);
    function count(items,range){
      let done=0,total=0;
      for(const h of items)for(const d of range)if(eligible(h,d)){
        total++;if(metrics.get(h).completed.has(d))done++;
      }
      return {done,total,ratio:done+' / '+total};
    }
    const summary=div('summary');
    const week=count(active,dates);
    [['Today',count(active,[today]).ratio],[offset?'Selected week':'This Week',week.ratio],
     ['Top streak',dayCount(Math.max(0,...active.map(h=>metrics.get(h).streak)))],['Goals',active.length+' active']]
    .forEach(([label,value],i)=>{
      const item=div('stat'),text=n('div');text.append(n('strong',label),n('div',value));item.append(icon(icons[i]),text);summary.append(item);
    });
    const tools=div('tools');
    for(const name of ['All Habits','Building','Breaking']){
      const btn=b(name,()=>setFilter(name));btn.setAttribute('aria-pressed',String(filter===name));tools.append(btn);
    }
    tools.append(b('+ Add Habit',()=>editor(),true));
    const move=step=>{offset+=step;render()};
    const nav=line(b('‹',()=>move(-1)),n('strong',dateText(dates[0])+' – '+dateText(dates[6])),
      b('›',()=>move(1)),b('Today',()=>{offset=0;render()}));
    nav.classList.add('hg-nav');
    nav.children[0].ariaLabel='Previous week';nav.children[2].ariaLabel='Next week';
    const board=div('board'),head=div('row');
    head.append(n('strong','Habit'));
    for(const d of dates){
      const date=new Date(d+'T12:00'),cell=n('strong',date.toLocaleDateString('en-US',{weekday:'short'}));
      cell.append(n('small',String(date.getDate())));head.append(cell);
    }
    head.append(n('strong','Streak'));board.append(head);
    const visible=list.filter(h=>!h.archived&&(filter==='All Habits'||(h.mode==='build'?'Building':'Breaking')===filter));
    const duration=s=>s.days+'d '+Math.floor(s.elapsed/3600000%24)+'h '+Math.floor(s.elapsed/60000%60)+'m';
    function details(h){
      const s=stats(h),d=n('dialog',undefined,'hg-dialog'),close=()=>d.close();
      d.ariaLabel=h.name;d.onclose=()=>d.remove();
      d.append(n('h2',h.name),n('p',(h.type||'Personal')+' · '+(s.built?'Building':'Breaking')+' · '+(h.paused?'Paused':h.archived?'Archived':'Started')+' '+dateText(s.first)),
        n('p',s.completed.size+' check-ins · '+s.streak+' day streak · Personal best '+s.best+' days'));
      if(!s.built){
        d.append(n('p',duration(s)+' elapsed · '+s.days+' successful days'+(h.cost>0?' · '+money(s.saved)+' estimated savings ('+money(h.cost)+' '+h.period+')':'')),n('h3','Milestones'));
        const grid=div('awards');
        s.marks.forEach(([label,earned],i)=>{
          const medal=div('medal');medal.classList.toggle('earned',earned);
          medal.append(icon(['Star','Trophy','Star','Trophy'][i]),n('strong',label),n('small',earned?'Achieved':'Ahead'));grid.append(medal);
        });
        d.append(grid,n('p','Time and savings follow your recorded stop date, excluding tracked pauses. Restart to begin a new run.'));
      }else d.append(n('p','A check-in adds one day to your streak. Unrecorded days stay neutral.'));
      if(h.notes)d.append(n('p',h.notes));
      for(const run of h.runs||[])d.append(n('p',dateText(run.start)+' – '+dateText(run.end)+' · '+logs(run).size+' check-ins'));
      d.append(b('Close',close));document.body.append(d);d.showModal();
    }
    function row(h){
      const s=metrics.get(h),row=div('row'),info=div('name'),copy=n('div');
      row.dataset.goal=s.built?'build':'stop';
      const title=b(h.name,()=>details(h));title.className='hg-title';
      copy.append(title,n('small',(h.paused?'Paused · ':!s.active&&!h.archived?'Starts '+dateText(s.first)+' · ':'')+
        (s.built?s.completed.size+' check-ins':duration(s)+' · '+s.days+' successful days'+(h.cost>0?' · '+money(s.saved)+' saved':''))+' · Best '+s.best));
      info.append(icon(illustration(h)),copy);row.append(info);
      for(const d of dates){
        const cb=n('input');cb.type='checkbox';cb.checked=s.completed.has(d);cb.disabled=!eligible(h,d);
        cb.ariaLabel=h.name+' '+d;cb.title=cb.ariaLabel;
        cb.onchange=()=>change('Check-in',()=>check(h,d,cb.checked));row.append(cb);
      }
      const badge=b('🔥 '+dayCount(s.streak),()=>details(h));badge.className='hg-streak';
      if(!s.built&&s.marks.some(m=>m[1]))badge.append(n('small','✦ '+s.marks.filter(m=>m[1]).at(-1)[0]));
      const actions=[[s.built?'Progress':'Milestones',()=>details(h)],['Edit',()=>editor(h)]];
      if(!h.archived)actions.push([h.paused?'Resume':'Pause',()=>change('Pause / resume',()=>freeze(h,'paused',now()))],
        ['Restart',()=>{if(confirm('Restart today? Previous check-ins and personal bests will be retained.'))change('Restart',()=>restart(h,now()))}]);
      actions.push([h.archived?'Restore':'Archive',()=>change('Archive / restore',()=>freeze(h,'archived',now()))],
        ['Delete',()=>removeItem(list,h,'habit')]);
      row.append(badge,menu(actions,h.name+' options'));return row;
    }
    visible.forEach(h=>board.append(row(h)));
    if(!visible.length)board.append(n('p','No habits in this view.'));
    const bar=div('progress'),result=count(visible,dates),progress=n('progress');
    progress.max=result.total||1;progress.value=result.done;progress.ariaLabel='Weekly progress';
    bar.append(n('strong','Weekly check-ins · '+result.done+' of '+result.total+(result.total?' ('+Math.round(100*result.done/result.total)+'%)':'')),progress);
    const archive=n('details',undefined,'hg-archive'),archived=list.filter(h=>h.archived);
    archive.dataset.mrFold='habit-archive';archive.append(n('summary','Archive · '+archived.length));
    archived.forEach(h=>archive.append(row(h)));
    surface.append(summary,tools,nav,board,bar,archive);
  }
  return {paint,pausedDay,stats,check,logs,freeze,restart,instant,icons,illustration,reset(){offset=0}};
})();
