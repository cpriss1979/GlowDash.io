window.MyGlow=(()=>{
  'use strict';
  const sessions=new WeakMap();
  const tabs=['Home','My Blog','About Me','Interests','Gallery','Currently Loving','Customize'];
  const art=['Laptop','Microphone','Lake','Camera','Painting','Books'];
  const types=['Music','Books','Movies','Little joys'];
  async function resize(file,limit){
    if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Choose JPEG, PNG or WebP photographs.');
    const bitmap=await createImageBitmap(file);
    try{
      const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.78);
    }finally{bitmap.close()}
  }
  function paint(host,{node:n,button:b,change,editForm,id,dateText,image,reset,read,create}){
    const owner=state, ui=sessions.get(owner)||{tab:0,album:''};
    sessions.set(owner,ui);
    const initial=owner.myGlow;
    const g={photos:[],albums:[],interests:[],loving:[],...owner.myGlow};
    const posts=(owner.blogPosts||[]).filter(x=>!x.archived&&!x.draft)
      .sort((a,b)=>String(b.date||b.createdAt).localeCompare(String(a.date||a.createdAt)));
    const div=cls=>n('div',undefined,'mg-'+cls);
    const root=div('root');root.classList.add('my-glow');host.append(root);
    root.dataset.tab=ui.tab;root.dataset.palette=g.palette||'Aurora';root.dataset.font=g.font||'Classic';
    const icon=(name,size='')=>{
      const el=div('icon');el.style.setProperty('--pos',Math.max(0,art.indexOf(name))*20+'%');
      if(size)el.classList.add('mg-'+size);return el;
    };
    function save(label,patch){
      if(owner!==state||owner.myGlow!==initial||!host.querySelector(".my-glow"))throw Error('Reopen My Glow before saving.');
      const next={...g,...patch};
      const bundle=DashboardSyncBridge.snapshot();
      bundle.state.myGlow=next;
      if(JSON.stringify(next).length>JSON.stringify(owner.myGlow||{}).length)DashboardSyncCore.encode(bundle);
      change(label,()=>{owner.myGlow=next});
    }
    function form(title,fields,submit){
      const f=editForm(title,fields,submit);
      f.dialog.classList.add('mg-dialog');return f;
    }
    function goTab(index,post){
      ui.tab=index;reset();if(post)read(post);render();window.scrollTo(0,0);
    }
    function card(parent,title,action){
      const box=div('panel'),head=div('heading');head.append(n('h2',title));
      if(action)head.append(action);box.append(head);parent.append(box);return box;
    }
    function picker(parent,label,multiple,done){
      const input=n('input');input.type='file';input.hidden=true;input.multiple=multiple;
      input.accept='image/jpeg,image/png,image/webp';input.ariaLabel=label;
      const pick=b(label,()=>input.click());
      input.onchange=async()=>{
        if(!input.files.length)return;
        pick.disabled=true;pick.textContent='Preparing…';
        try{
          const photos=[];
          for(const file of input.files)photos.push({id:id(),src:await resize(file,multiple?720:400),title:'',album:ui.album==='*'?'':ui.album});
          done(photos);
        }catch(e){alert(e.message)}
        finally{pick.disabled=false;pick.textContent=label;input.value=''}
      };
      parent.append(pick,input);
    }
    function editProfile(){
      let photo=g.photo;
      const f=form('Edit profile',[['name','Display name','text',g.name]],v=>save('Edit profile',{...v,photo}));
      const preview=image(photo,'Profile preview');
      preview.hidden=!photo;
      const upload=n('input'),label=n('label','Profile photo');
      upload.type='file';upload.accept='image/jpeg,image/png,image/webp';
      label.append(upload);
      const remove=b('Remove photo',()=>{photo='';preview.hidden=true;upload.value=''});
      upload.onchange=async()=>{
        if(!upload.files.length)return;
        const submit=f.form.querySelector('[type=submit]');
        upload.disabled=remove.disabled=submit.disabled=true;
        try{photo=await resize(upload.files[0],400);preview.src=photo;preview.hidden=false}
        catch(e){alert(e.message)}
        finally{upload.disabled=remove.disabled=submit.disabled=false}
      };
      f.form.prepend(preview,label,remove);
    }
    const suggested=['Birthday','Relationship status','Work','Education'];
    const legacy={summary:'About me',story:'Personal introduction',things:'Favorite things',values:'Personal values'};
    const answers=[...suggested.map(key=>({key,question:key})),...Object.entries(legacy)
      .filter(([key])=>g[key]).map(([key,question])=>({key,question,answer:g[key]}))];
    for(const entry of g.answers||[]){
      const match=answers.find(x=>x.key===entry.key);
      if(match)Object.assign(match,entry);
      else answers.push({...entry});
    }
    function editAbout(){
      const rows=[];
      const f=form('About Me',[],()=>{
        const patch={answers:[]};
        for(const {entry,q,a,heart,row} of rows){
          if(!row.isConnected)continue;
          const answer=a.value.trim(),question=q.value.trim();
          if(entry.key in legacy)patch[entry.key]=answer;
          if(!answer)continue;
          if(!question)throw Error('Add a question for each answer.');
          patch.answers.push({...entry,question,answer,favorite:heart.getAttribute('aria-pressed')==='true'});
        }
        save('About Me',patch);
      });
      const grid=f.form.querySelector('.mr-fields');
      grid.classList.add('mg-answers');
      function add(entry){
        const row=div('answer'),q=n('input'),relationship=entry.key==='Relationship status';
        q.value=entry.question||'';q.placeholder='Question';q.ariaLabel='Question';
        q.readOnly=!!entry.question&&!entry.custom;
        const a=n(relationship?'select':entry.key in legacy?'textarea':'input');
        if(relationship)for(const value of ['','Single','Married'])a.add(new Option(value||'Choose status',value));
        if(entry.key==='Birthday'){a.type='date';a.dataset.usDatePicker='true'}
        a.value=entry.answer||'';a.placeholder='Answer';a.ariaLabel=entry.question||'Answer';
        const heart=b('♥',()=>heart.setAttribute('aria-pressed',String(heart.getAttribute('aria-pressed')!=='true')));
        heart.ariaLabel='Favorite '+(entry.question||'answer');
        heart.setAttribute('aria-pressed',String(!!entry.favorite));
        const del=b('×',()=>{if(entry.custom)row.remove();else{a.value='';heart.setAttribute('aria-pressed','false')}});
        del.ariaLabel='Delete '+(entry.question||'answer');
        row.append(q,a,heart,del);grid.append(row);rows.push({entry,q,a,heart,row});
        return q;
      }
      answers.forEach(add);
      grid.after(b('+ Add question',()=>add({key:id(),custom:true}).focus()));
      grid.before(n('p','Heart the answers you want to show on your page.'));
    }
    function editQuote(){
      const f=form('Favorite Quote',[['quote','Quote','textarea',g.quote],['source','Attribution','text',g.source]],v=>save('Favorite Quote',v));
      if(g.quote)f.form.append(b('Remove quote',()=>{save('Remove quote',{quote:'',source:''});f.dialog.close()}));
    }
    const mast=div('mast'),brand=div('brand'),nav=div('nav');
    brand.textContent='My Glow';mast.append(brand);root.append(mast);
    nav.setAttribute('role','group');nav.ariaLabel='My Glow sections';
    tabs.forEach((title,i)=>{
      if(!ui.tab&&![1,6].includes(i))return;
      const btn=b(!ui.tab&&i===1?'Manage posts':title,()=>i===2?editAbout():goTab(i));
      btn.ariaLabel=btn.textContent;
      btn.setAttribute('aria-pressed',String(ui.tab===i));nav.append(btn);
    });
    const columns=div('columns'),side=div('side'),body=div('body');
    columns.append(side,body);root.append(columns);
    const profile=div('profile'),frame=b('',editProfile);
    frame.className='mg-portrait';frame.ariaLabel='Edit profile';
    frame.append(g.photo?image(g.photo,'Profile photo'):n('span','＋ Photo'));
    profile.append(frame,n('h2',g.name||'Your name'));
    side.append(profile);
    const people=b('👥',editAbout);people.ariaLabel='Edit About Me';
    const about=card(side,'About Me',people);
    for(const item of answers.filter(x=>x.favorite&&x.answer)){
      const line=n('p');line.append(n('strong',item.question),n('br'),n('span',item.key==='Birthday'?dateText(item.answer):item.answer));about.append(line);
    }
    const pencil=b('✎',editQuote);pencil.ariaLabel='Edit Favorite Quote';
    const q=card(side,'Favorite Quote',pencil);q.classList.add('mg-quote');
    if(g.quote)q.append(n('blockquote',g.quote),n('small',g.source||''));
    if(ui.tab)mast.append(nav);else side.append(nav);
    side.append(div('actions'));
    if(ui.tab===1)return body;
    const split=div('split'),main=div('stack'),rail=div('stack');
    split.append(main,rail);
    function albumChoices(){return [['','Unsorted'],...g.albums.map(x=>[x.id,x.name])]}
    function editItem(key,item,kind,collection){
      const interest=key==='interests',photo=key==='photos';
      const label=interest?'interest':photo?'photo':'favorite';
      const defs=[['title',photo?'Caption':'Title','text',item?.title,[],!photo],['description','Description','textarea',item?.description]];
      if(photo)defs.push(['album','Album','select',item.album,albumChoices()],['favorite','♥ Favorite','checkbox',item.favorite]);
      else{
        defs.push(['art','Illustration','select',item?.art||kind||art[0],art]);
        defs.push(['favorite','♥ Favorite','checkbox',item?.favorite]);
        if(!interest)defs.push(['type','Collection','select',item?.type||collection||types[0],types],['url','Direct audio URL for music (HTTPS)','url',item?.url]);
      }
      const f=form((item?'Edit ':'Add ')+label,defs,v=>{
        if(v.url&&new URL(v.url).protocol!=='https:')throw Error('Use a secure HTTPS audio URL.');
        if(photo&&replacement)v.src=replacement;
        const list=item?g[key].map(x=>x.id===item.id?{...x,...v}:x):[...g[key],{id:id(),...v}];
        save('Save '+label,{[key]:list});
      });
      let replacement;
      if(photo){
        const preview=image(item.src,item.title||'Gallery photo');
        const input=n('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';
        const label=n('label','Replace photo');label.append(input);f.form.prepend(preview,label);
        input.onchange=async()=>{
          if(!input.files.length)return;
          const submit=f.form.querySelector('[type=submit]');submit.disabled=true;
          try{replacement=await resize(input.files[0],720);preview.src=replacement}
          catch(e){alert(e.message)}
          finally{submit.disabled=false}
        };
      }
      if(item)f.form.append(b('Delete '+label,()=>{
        if(!confirm('Delete this '+label+'?'))return;
        save('Delete '+label,{[key]:g[key].filter(x=>x.id!==item.id)});f.dialog.close();
      }));
    }
    function tile(x,photo=false,small=false){
      const btn=b('',()=>editItem(photo?'photos':'interests',x));
      btn.classList.add('mg-tile');
      btn.append(photo?image(x.src,x.title||'Gallery photo'):icon(x.art));
      if(x.title||x.favorite)btn.append(n('strong',(x.favorite?'♥ ':'')+x.title));
      if(!small&&x.description)btn.append(n('span',x.description));
      return btn;
    }
    function strip(parent,items,photo=false){
      const row=div('strip');
      items.forEach(x=>row.append(tile(x,photo,true)));parent.append(row);
    }
    if(ui.tab===0){
      body.append(split);
      const head=div('feed-head'),plus=b('+',()=>{
        const d=n('dialog',undefined,'mg-dialog mg-choices');
        d.ariaLabel='Add to My Blog';d.append(n('h2','My Blog'));
        for(const [mode,label] of [['text','Add a new entry'],['image','Add an image'],['both','Add an image and entry']]){
          d.append(b(label,()=>{d.close();if(owner===state&&host.querySelector('.my-glow'))create(mode)}));
        }
        d.append(b('Cancel',()=>d.close()));
        d.onclose=()=>d.remove();document.body.append(d);d.showModal();
      });
      plus.ariaLabel='Add to My Blog';
      head.append(n('h2','My Blog'),plus);main.append(head);
      const featured=posts.find(x=>x.id===g.featured);
      for(const post of featured?[featured,...posts.filter(x=>x!==featured)]:posts){
        const row=b('',()=>goTab(1,post)),copy=div('copy');
        row.className='mg-post';
        const src=post.image||post.blocks?.find(x=>x.type==='image')?.src;
        if(src)row.append(image(src,post.title||'Post image'));
        const text=post.blocks?.filter(x=>x.type==='text').map(x=>x.text).join(' ')||post.text||'';
        if(src&&!text)row.classList.add('mg-image-only');
        if(post.title)copy.append(n('h3',post.title));
        copy.append(n('small',dateText(post.date||post.createdAt)));
        if(text)copy.append(n('p',text.slice(0,220)+(text.length>220?'…':'')));
        row.append(copy);main.append(row);
      }
      if(!posts.length)main.append(n('p','Use + to share a thought or photo here.'));
      for(const [key,title,index] of [['loving','Currently Loving',5],['interests','My Interests',3],['photos','My Gallery',4]]){
        const panel=card(rail,title),heading=panel.querySelector('h2');
        heading.replaceChildren(b(title,()=>goTab(index)));
        const list=div('favorites');list.dataset.key=key;panel.append(list);
        for(const x of g[key].filter(item=>item.favorite)){
          const item=b('',()=>editItem(key,x));
          if(key==='photos')item.append(image(x.src,x.title||'Gallery photo'));
          else item.append(icon(x.art),n('span',x.title));
          list.append(item);
        }
        if(!g[key].length&&key==='loving'){
          const add=b('+',()=>editItem(key));add.ariaLabel='Add currently loving';list.append(add);
        }
      }
    }
    if(ui.tab===3){
      const area=card(body,'My Interests',b('+ Add interest',()=>editItem('interests')));
      const grid=div('grid');area.append(grid);
      g.interests.forEach(x=>grid.append(tile(x)));
      const choices=card(body,'Choose an illustration');
      const row=div('strip');choices.append(row);
      art.forEach(a=>{const btn=b('',()=>editItem('interests',null,a));btn.ariaLabel='New interest with '+a;btn.append(icon(a));row.append(btn)});
    }
    if(ui.tab===4){
      body.append(split);
      const gallery=card(main,'My Gallery'),albums=card(rail,'My Albums');
      picker(gallery.firstChild,'+ Add photos',true,photos=>save('Add photos',{photos:[...photos,...g.photos]}));
      const select=key=>{ui.album=key;render()};
      const photos=g.photos.filter(x=>!ui.album||(ui.album==='*'?x.favorite:x.album===ui.album));
      if(photos.length){
        const selected=photos.find(x=>x.id===ui.selected)||photos[0];
        const spot=div('feature'),copy=div('copy');
        const move=step=>{ui.selected=photos[(photos.indexOf(selected)+step+photos.length)%photos.length].id;render()};
        copy.append(n('h3',selected.title||'Featured Photo'),n('p',selected.description||''),b('Edit photo',()=>editItem('photos',selected)));
        if(photos.length>1)copy.append(b('‹ Previous',()=>move(-1)),b('Next ›',()=>move(1)));
        spot.append(image(selected.src,selected.title||'Featured photo'),copy);
        gallery.append(spot);
      }
      const grid=div('grid');gallery.append(grid);
      photos.forEach(x=>grid.append(tile(x,true)));
      if(!photos.length)gallery.append(n('p','No photos in this selection.'));
      for(const [key,label] of [['','All photos'],['*','♥ Favorites'],...g.albums.map(x=>[x.id,x.name])]){
        const btn=b(label,()=>select(key));btn.setAttribute('aria-pressed',String(key===ui.album));albums.append(btn);
      }
      function album(item){
        const f=form(item?'Edit album':'New album',[['name','Album name','text',item?.name,[],true]],v=>{
          save('Save album',{albums:item?g.albums.map(x=>x===item?{...x,...v}:x):[...g.albums,{...v,id:id()}]});
        });
        if(item)f.form.append(b('Delete album',()=>{
          if(!confirm('Remove this album and keep its photos?'))return;
          ui.album='';save('Delete album',{albums:g.albums.filter(x=>x!==item),photos:g.photos.map(x=>x.album===item.id?{...x,album:''}:x)});
          f.dialog.close();
        }));
      }
      albums.append(b('+ New album',()=>album()));
      const selected=g.albums.find(x=>x.id===ui.album);
      if(selected)albums.append(b('Edit album',()=>album(selected)));
      strip(card(rail,'Gallery Highlights'),g.photos.filter(x=>x.favorite).slice(0,4),true);
    }
    if(ui.tab===5){
      const grid=div('collections');body.append(grid);
      for(const [i,type] of types.entries()){
        const box=card(grid,type,b('+ Add',()=>{
          editItem('loving',null,['Microphone','Books','Laptop','Lake'][i],type);
        }));
        for(const item of g.loving.filter(x=>x.type===type)){
          const row=b('',()=>editItem('loving',item));row.classList.add('mg-row');
          row.append(icon(item.art),n('strong',(item.favorite?'♥ ':'')+item.title),n('span',item.description));box.append(row);
          if(type==='Music'&&item.url?.startsWith('https://')){
            const audio=n('audio');audio.controls=true;audio.preload='none';audio.src=item.url;
            audio.onerror=()=>audio.replaceWith(n('p','Audio unavailable. Check the direct audio URL.'));
            box.append(audio);
          }
        }
      }
    }
    if(ui.tab===6){
      const box=card(body,'Customize My Glow');
      const f=n('form');
      for(const [key,label,options] of [
        ['palette','Glass palette',['Aurora','Rose','Lilac','Lagoon']],
        ['font','Writing style',['Classic','Handwritten','Modern']],
        ['featured','Featured post',[['','Most recent published post'],...posts.map(x=>[x.id,x.title])]]
      ]){
        const wrap=n('label',label),select=n('select');select.name=key;
        for(const item of options){const [value,text]=Array.isArray(item)?item:[item,item];select.add(new Option(text,value))}
        if(g[key])select.value=g[key];wrap.append(select);f.append(wrap);
      }
      f.append(n('button','Save preferences'),b('Reset preferences',()=>save('Reset preferences',{palette:'Aurora',font:'Classic',featured:''})));
      f.onsubmit=e=>{e.preventDefault();save('Customize My Glow',Object.fromEntries(new FormData(f)))};
      box.append(f,n('p','These choices apply only to My Glow.'));

    }
  }
  return {paint,resize};
})();
