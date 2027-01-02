(function () {
  const dialog = document.getElementById('dashboardProfile');
  const form = dialog.querySelector('form');
  const name = form.elements.displayName;
  const bridge = window.DashboardSyncBridge;

  function displayName() {
    return [state.profile?.displayName,state.myGlow?.name,bridge.accountDisplayName]
      .find(value=>typeof value==='string'&&value.trim())?.trim().slice(0,80)||'';
  }

  // Only the Sanctuary mounts a visible identity. The editor stays global.
  let book=null;
  function mountBook(root){
    const avatar=document.createElement('button');
    avatar.type='button';
    avatar.className='peter-profile-photo';
    avatar.setAttribute('aria-label','Edit your profile');
    avatar.title='Edit your profile';
    const picture=document.createElement('img');picture.alt='';
    const initial=document.createElement('span');
    avatar.append(picture,initial);
    const details=document.createElement('div');details.className='peter-profile-details';
    const firstName=document.createElement('strong');firstName.className='peter-profile-name';
    const date=document.createElement('time');date.className='peter-profile-date';
    const time=document.createElement('time');time.className='peter-profile-time';
    details.append(firstName,date,time);
    const greeting=document.createElement('span');greeting.className='peter-profile-greeting';
    root.append(avatar,details,greeting);
    book={root,avatar,picture,initial,firstName,date,time,greeting};
    picture.onerror=()=>{if(book?.picture===picture)showFallback()};
    picture.onload=()=>{if(book?.picture===picture){picture.hidden=false;initial.hidden=true}};
    avatar.onclick=openProfile;
    updateGreeting();
  }

  const photoField=document.createElement('label');
  photoField.textContent='Profile photo';
  const file=document.createElement('input');
  file.type='file';
  file.accept='image/jpeg,image/png,image/webp,image/avif,image/gif';
  photoField.append(file);
  const removePhoto=document.createElement('button');
  removePhoto.type='button';
  removePhoto.className='quiet-photo-action';
  removePhoto.textContent='Remove photo';
  const photoStatus=document.createElement('p');
  photoStatus.setAttribute('role','status');
  form.querySelector('.actions').before(photoField,removePhoto,photoStatus);
  const photoPattern=/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  let draftPhoto='', uploadGeneration=0, reading=false, cropImage=null;
  const crop=document.createElement('fieldset');
  crop.className='profile-crop';
  const preview=document.createElement('canvas');preview.width=preview.height=160;
  preview.setAttribute('aria-label','Profile photo preview');
  const cropInputs={};
  for(const [key,text,min,max,value] of [['zoom','Zoom',1,3,1],['x','Horizontal position',0,100,50],['y','Vertical position',0,100,50]]){
    const label=document.createElement('label');label.textContent=text;
    const control=document.createElement('input');control.type='range';control.min=min;control.max=max;control.step=key==='zoom'?'.01':'1';control.value=value;
    cropInputs[key]=control;control.oninput=paintCrop;label.append(control);crop.append(label);
  }
  crop.prepend(preview);crop.hidden=true;
  photoField.after(crop);
  function resetCrop(){cropInputs.zoom.value=1;cropInputs.x.value=50;cropInputs.y.value=50}
  function paintCrop(){
    if(!cropImage)return;
    const {naturalWidth:w,naturalHeight:h}=cropImage;
    const size=Math.min(w,h)/Number(cropInputs.zoom.value);
    const context=preview.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,160,160);
    context.drawImage(cropImage,(w-size)*cropInputs.x.value/100,(h-size)*cropInputs.y.value/100,size,size,0,0,160,160);
    draftPhoto=preview.toDataURL('image/jpeg',.8);
  }
  async function loadCrop(source){
    const image=new Image();image.src=source;await image.decode();return image;
  }

  function avatarPhoto() {
    const photo=state.profile?.photo;
    return typeof photo==='string'&&photoPattern.test(photo)?photo:'';
  }
  function showFallback(){
    if(!book)return;
    const {picture,initial}=book;
    picture.hidden=true;
    initial.hidden=false;
    const letters=displayName().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('');
    if(letters)initial.textContent=letters.toUpperCase();
    else initial.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="16" cy="10" r="5"/><path d="M5 28a11 10 0 0 1 22 0"/></svg>';
  }
  function updateAvatar(){
    if(!book)return;
    const {picture,avatar}=book;
    const alternate=state.myGlow?.photo;
    const photo=avatarPhoto()||(!state.profile&&typeof alternate==='string'&&photoPattern.test(alternate)?alternate:'');
    if(!photo){picture.removeAttribute('src');showFallback()}
    else if(picture.getAttribute('src')!==photo){showFallback();picture.src=photo}
    else if(!picture.naturalWidth)showFallback();
    avatar.title='Edit your profile';
  }
  function openProfile(){
    uploadGeneration++;
    reading=false;
    draftPhoto=avatarPhoto();
    cropImage=null;crop.hidden=true;resetCrop();
    if(draftPhoto){
      const generation=uploadGeneration;
      loadCrop(draftPhoto).then(image=>{
        if(generation!==uploadGeneration)return;
        cropImage=image;crop.hidden=false;
        preview.getContext('2d').drawImage(image,0,0,160,160);
      }).catch(()=>{});
    }
    file.value='';
    removePhoto.disabled=!draftPhoto;
    photoStatus.textContent='';
    name.value=displayName();
    name.setCustomValidity('');
    if(!dialog.open)dialog.showModal();
  }
  const signOut=document.getElementById('fbSignOut');
  // Keep Sign out in Settings beside Account access.
  document.querySelector('.fb-sync-actions').append(signOut);
  document.getElementById('editDashboardProfile').remove();
  window.DashboardProfile={open:openProfile,refresh:updateGreeting,displayName,mountBook};

  file.onchange=async()=>{
    const photo=file.files[0];
    if(!photo)return;
    const generation=++uploadGeneration;
    reading=true;
    photoStatus.textContent='Preparing photo…';
    try{
      if(photo.size>20*1024*1024)throw new Error('Choose a photo under 20 MB.');
      const url=URL.createObjectURL(photo);
      try{
        const image=await loadCrop(url);
        if(generation!==uploadGeneration)return;
        cropImage=image;resetCrop();crop.hidden=false;paintCrop();
      }finally{URL.revokeObjectURL(url)}
      removePhoto.disabled=false;
      photoStatus.textContent='Photo ready. Select Save profile to apply it.';
    }catch(error){
      if(generation===uploadGeneration)photoStatus.textContent='Choose a photo your browser can open.';
    }finally{
      if(generation===uploadGeneration)reading=false;
    }
  };
  removePhoto.onclick=()=>{
    uploadGeneration++;
    reading=false;
    draftPhoto='';cropImage=null;crop.hidden=true;
    file.value='';
    removePhoto.disabled=true;
    photoStatus.textContent='Photo will be removed when you save.';
  };
  dialog.addEventListener('close',()=>{if(!dialog.open){uploadGeneration++;reading=false}});

  const localDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
  const localTime=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
  function updateGreeting(){
    if(!book)return;
    if(!book.root.isConnected){book=null;return;}
    const now=new Date(),hour=now.getHours();
    const salutation=hour<5||hour>=21?'Good night':hour<12?'Good morning':'Good evening';
    const userName=displayName(),first=userName.split(/\s+/)[0]||'Friend';
    book.firstName.textContent=first;book.firstName.title=userName||'Friend';
    book.date.textContent=localDate.format(now);
    book.date.dateTime=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    book.time.textContent=localTime.format(now);
    book.time.dateTime=String(hour).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    book.greeting.textContent=salutation;
    updateAvatar();
  }

  dialog.querySelector('[data-profile-cancel]').onclick = () => dialog.close();
  name.oninput = () => name.setCustomValidity('');
  form.onsubmit = event => {
    event.preventDefault();
    if(reading){photoStatus.textContent='Wait for the photo to finish preparing.';return}
    const value = name.value.trim();
    if (!value) {
      name.setCustomValidity('Enter the name you want to see on your dashboard.');
      name.reportValidity();
      return;
    }
    state.profile = { ...state.profile, displayName: value };
    if(draftPhoto)state.profile.photo=draftPhoto;
    else delete state.profile.photo;
    save();
    updateGreeting();
    window.dispatchEvent(new Event("dashboard:profile-changed"));
    dialog.close();
  };
  window.addEventListener('dashboard:account-changing', () => {
    if (dialog.open) dialog.close();
  });
  window.addEventListener('dashboard:data-applied', updateGreeting);
  window.addEventListener('dashboard:profile-changed', updateGreeting);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateGreeting()});
  updateGreeting();
  setInterval(updateGreeting, 1000);
})();
