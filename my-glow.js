window.MyGlow=(()=>{
  'use strict';
  const sessions=new WeakMap();
  const tabs=['Home','My Blog','About Me','Interests','Gallery','Currently Loving','Customize'];
  const icons=['⌂','✎','♙','♡','▧','♫','⚙'];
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
      if(owner!==state||!root.isConnected)throw Error('Reopen My Glow before saving.');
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
      const fields=[['name','Display name'],['summary','About Me summary','textarea'],['story','Personal introduction','textarea'],
        ['things','Favorite things (one per line)','textarea'],['values','Personal values (one per line)','textarea'],
        ['quote','Personal quote','textarea'],['source','Attribution']];
      form('Edit profile',fields.map(([k,l,t])=>[k,l,t,g[k]]),v=>save('Edit profile',v));
    }
    const mast=div('mast'),brand=div('brand'),nav=div('nav');
    brand.textContent='My Glow';mast.append(brand,nav);root.append(mast);
    nav.setAttribute('role','group');nav.ariaLabel='My Glow sections';
    tabs.forEach((title,i)=>{
      const btn=b(title,()=>goTab(i));btn.ariaLabel=title;btn.dataset.icon=icons[i];
      btn.setAttribute('aria-pressed',String(ui.tab===i));nav.append(btn);
    });
    const columns=div('columns'),side=div('side'),body=div('body');
    columns.append(side,body);root.append(columns);
    const profile=div('profile'),frame=div('portrait');
    if(g.photo)frame.append(image(g.photo,'Profile photo'));
    else frame.append(n('span','♡'));
    profile.append(frame,n('h2',g.name||'My Glow'));
    picker(profile,g.photo?'Replace photo':'Add profile photo',false,photos=>save('Profile photo',{photo:photos[0].src}));
    if(g.photo)profile.append(b('Remove',()=>{if(confirm('Remove profile photo?'))save('Remove photo',{photo:''})}));
    side.append(profile);
    const about=card(side,'About Me');
    if(g.summary)about.append(n('p',g.summary));
    about.append(b('Edit profile',editProfile));
    const actions=div('actions');side.append(actions);
    if(ui.tab===1)return body;
    const split=div('split'),main=div('stack'),rail=div('stack');
    split.append(main,rail);
    function quote(parent){
      const q=card(parent,'Personal Quote');q.classList.add('mg-quote');
      if(g.quote)q.append(n('blockquote',g.quote),n('small',g.source||''));
      else q.append(b('Add a quote',editProfile));
    }
    function albumChoices(){return [['','Unsorted'],...g.albums.map(x=>[x.id,x.name])]}
    function editItem(key,item,kind,collection){
      const interest=key==='interests',photo=key==='photos';
      const label=interest?'interest':photo?'photo':'favorite';
      const defs=[['title',photo?'Caption':'Title','text',item?.title,[],!photo],['description','Description','textarea',item?.description]];
      if(photo)defs.push(['album','Album','select',item.album,albumChoices()],['favorite','Favorite','checkbox',item.favorite]);
      else{
        defs.push(['art','Illustration','select',item?.art||kind||art[0],art]);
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
    function feature(parent){
      const post=posts.find(x=>x.id===g.featured)||posts[0];
      const area=card(parent,'✎  My Blog',b('+ New post',create));
      if(post){
        const row=div('feature'),copy=div('copy');
        const src=post.image||post.blocks?.find(x=>x.type==='image')?.src;
        row.append(src?image(src,post.title):icon('Lake'));
        const text=post.blocks?.filter(x=>x.type==='text').map(x=>x.text).join(' ')||post.text||'';
        copy.append(n('h3',post.title),n('small',dateText(post.date||post.createdAt)),n('p',text.slice(0,175)+(text.length>175?'…':'')),b('Read more ›',()=>goTab(1,post)));
        row.append(copy);area.append(row);
      }else area.append(b('Open My Blog',()=>goTab(1)));
      const recent=card(parent,'Recent Posts',b('View all ›',()=>goTab(1)));
      for(const [i,x] of posts.filter(x=>x!==post).slice(0,3).entries()){
        const btn=b('',()=>goTab(1,x));btn.classList.add('mg-row');
        const src=x.image||x.blocks?.find(y=>y.type==='image')?.src;
        btn.append(src?image(src,x.title):icon(art[i+2]),n('strong',x.title),n('small',dateText(x.date||x.createdAt)));recent.append(btn);
      }
      if(!recent.querySelector('.mg-row'))recent.append(n('p','More published posts will appear here.'));
    }
    if(ui.tab===0){
      body.append(split);feature(main);
      const interests=card(rail,'♡ My Interests',b('Explore',()=>goTab(3)));
      strip(interests,g.interests.slice(0,5));
      const loving=card(rail,'♫ Currently Loving',b('View',()=>goTab(5)));
      for(const x of g.loving.slice(0,4)){
        const row=div('row');row.append(icon(x.art),n('strong',x.title));loving.append(row);
      }
      const gallery=card(rail,'My Gallery',b('Open',()=>goTab(4)));
      strip(gallery,g.photos.slice(0,4),true);quote(rail);
    }
    if(ui.tab===2){
      body.append(split);
      const story=card(main,'My Story',b('Edit profile',editProfile));
      const row=div('feature');row.append(icon('Lake'),n('p',g.story||''));story.append(row);
      for(const [parent,title,key] of [[main,'Favorite Things','things'],[rail,'Meaningful Values','values']]){
        const box=card(parent,title);
        const values=(g[key]||'').split('\n').filter(Boolean);
        values.forEach((value,i)=>{const row=div('row');row.append(icon(art[i%6]),n('strong',value));box.append(row)});
        if(!values.length)box.append(b('Add details',editProfile));
      }
      quote(rail);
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
          row.append(icon(item.art),n('strong',item.title),n('span',item.description));box.append(row);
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
      quote(body);
    }
  }
  return {paint,resize};
})();
