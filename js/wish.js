// All draft and rendering work is local. Sharing requires a separate user action.
const $=id=>document.getElementById(id);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const ending=$('final');
const editor=$('wish');
const make=$('compose-card');
const field=$('letter-sheet');
const preview=$('postcard');
const alert=$('wish-state');
const painting=$('sky');
const savePhoto=$('save-photo');
const sendPhoto=$('send-photo');
const inscription=$('inscription');
const draftPath='wish:'+location.pathname;
const purpose=new TextEncoder().encode('wish-draft');
const b64=u=>btoa(String.fromCharCode(...u));
let lastWrite=0, currentBlob, currentUrl, unlocked, touched=false;
let making=false;

async function storeDraft(){
  const revision=++lastWrite;
  try{
    const content=editor.value;
    if(!content){
      localStorage.removeItem(draftPath);
      return;
    }
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const result=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:purpose},unlocked,new TextEncoder().encode(content));
    if(revision===lastWrite)localStorage.setItem(draftPath,b64(iv)+b64(new Uint8Array(result)));
  }catch{
    alert.textContent='这个浏览器无法保留草稿，写好后记得保存图片哦。';
  }
}
async function restore(){
  try{
    const saved=localStorage.getItem(draftPath);
    if(!saved)return;
    const value=Uint8Array.from(atob(saved),c=>c.charCodeAt(0));
    const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:value.slice(0,12),additionalData:purpose},unlocked,value.slice(12));
    if(!touched)editor.value=new TextDecoder().decode(clear);
  }catch{}
}
function update(){
  const count=editor.value.length;
  $('nchars').textContent=count+' / '+editor.maxLength;
  make.disabled=!editor.value.trim()||making;
}
function preparePicture(){
  if(!painting.getAttribute('src'))painting.src='assets/art/wish.webp';
}
function setReady(state){
  field.hidden=state;
  $('snapshot').hidden=!state;
  ending.classList.toggle('finished',state);
  alert.textContent=state?'把这张卡片发给我，我就知道啦。':'';
}
function wrap(ctx,message,w){
  const result=[];
  for(const para of message.split('\n')){
    let line='';
    const clusters=typeof Intl.Segmenter==='function'
      ? Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(para),v=>v.segment)
      : Array.from(para);
    for(const letter of clusters){
      if(ctx.measureText(line+letter).width>w&&line&&!/[。，！、？…）”]/u.test(letter)){
        result.push(line);
        line='';
      }
      line+=letter;
    }
    result.push(line);
  }
  return result;
}
function line(ctx,x,y,x2,y2){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
}
function star(c,x,y,r){
  c.save();c.translate(x,y);c.beginPath();c.moveTo(0,-r);
  for(let i=0;i<4;i++){
    c.quadraticCurveTo(.10*r,-.09*r,r,0);c.rotate(Math.PI/2);
  }
  c.fill();c.restore();
}
// Real artwork, legible type and the handwritten wish are composed at print resolution.
async function printCard(content){
  preparePicture();
  await Promise.all([
    Promise.race([painting.decode().catch(()=>{}),wait(5000)]),
    Promise.race([document.fonts.load('500 44px Lake').catch(()=>{}),wait(2500)])
  ]);
  const canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=1600;
  const g=canvas.getContext('2d');
  const serif='Lake,"Songti SC",serif';
  const message=content.trim().replace(/\n\s*\n+/g,'\n');
  let fontSize=46, lines;
  do{
    g.font='500 '+fontSize+'px '+serif;
    lines=wrap(g,message,955);
    if(lines.length<=7||fontSize<=34)break;
    fontSize-=2;
  }while(true);
  if(lines.length>12)throw new RangeError();
  const step=Math.min(82,Math.floor(654/Math.max(7,lines.length)));
  const blue='#1d3e60',light='#92adc5';
  g.fillStyle='#fffdf7';g.fillRect(0,0,1200,1600);
  const img=painting.naturalWidth?painting:$('cover-art');
  if(img.naturalWidth)g.drawImage(img,34,34,1132,637);
  else {g.fillStyle=blue;g.fillRect(34,34,1132,637)}
  g.fillStyle='white';g.font='italic 90px Georgia,serif';g.fillText('2027',90,164);
  g.strokeStyle=light;g.lineWidth=1.4;
  g.fillStyle='#466685';g.font='500 33px '+serif;
  g.fillText('我 的 新 年 心 愿',104,785);
  line(g,395,773,1045,773);star(g,1082,773,15);
  g.font='500 '+fontSize+'px '+serif;
  const first=830+Math.round(step*.68);
  for(let i=0;i<Math.max(7,lines.length);i++){
    g.strokeStyle='#c9d8e0';
    line(g,100,first+i*step+17,1100,first+i*step+17);
    if(lines[i]){
      g.fillStyle=blue;
      g.fillText(lines[i],106,first+i*step,992);
    }
  }
  g.strokeStyle='#95afbd';g.lineWidth=1.5;
  line(g,100,1496,548,1496);line(g,652,1496,1100,1496);
  g.fillStyle='#6595ac';
  star(g,600,1496,21);star(g,574,1484,6);star(g,624,1500,6);
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error()),'image/png'));
}
async function generate(){
  if(making||!editor.value.trim())return;
  editor.blur();
  making=true;
  const original=editor.value;
  editor.readOnly=true;
  update();field.classList.add('making');
  try{
    const [blob]=await Promise.all([printCard(original),wait(380)]);
    if(currentUrl)URL.revokeObjectURL(currentUrl);
    currentBlob=blob;
    currentUrl=URL.createObjectURL(blob);
    preview.src=currentUrl;
    savePhoto.href=currentUrl;
    sendPhoto.textContent=canShare()?'分享图片':canCopy()?'复制图片':'复制心愿';
    setReady(true);
    $('wish-scroll').scrollTop=0;
    if(!ending.hidden)savePhoto.focus({preventScroll:true});
  }catch(err){
    alert.textContent=err instanceof RangeError?'换行有些多，合并几行再写进卡片吧。':'图片暂时没有生成，心愿还在，请再试一次。';
  }finally{
    making=false;field.classList.remove('making');
    editor.readOnly=false;
    update();
  }
}
function photo(){
  return new File([currentBlob],'2027.png',{type:'image/png'});
}
function canShare(){
  try{return !!navigator.canShare?.({files:[photo()]})}catch{return false}
}
function canCopy(){
  return !!(navigator.clipboard?.write&&window.ClipboardItem);
}
async function share(){
  if(!currentBlob)return;
  try{
    if(canShare()){
      await navigator.share({files:[photo()]});
    }else if(canCopy()){
      await navigator.clipboard.write([new ClipboardItem({'image/png':currentBlob})]);
      alert.textContent='图片已复制，可以粘贴给我了。';
    }else{
      await navigator.clipboard.writeText(editor.value.trim());
      alert.textContent='心愿已复制，可以粘贴给我了。';
    }
  }catch(e){
    if(e.name!=='AbortError')alert.textContent='可以先保存图片，或长按卡片分享。';
  }
}

export function setupWish({again,letter,back}){
  editor.addEventListener('input',()=>{
    touched=true;alert.textContent='';
    update();storeDraft();
  });
  editor.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!e.isComposing)generate();
  });
  $('again').onclick=again;$('in-full').onclick=letter;$('to-end').onclick=back;
  make.onclick=generate;
  sendPhoto.onclick=share;
  $('rewrite').onclick=()=>{setReady(false);editor.focus()};
  return {
    preload:preparePicture,
    async open(key,name){
      unlocked=key;
      inscription.textContent=name;
      preparePicture();
      ending.hidden=false;
      $('wish-scroll').scrollTop=0;
      if(!touched)await restore();
      update();
    }
  };
}
