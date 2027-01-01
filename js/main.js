import {createWater} from './water.js?v=11';
import {createSound} from './sound.js?v=12';
import {createPassage} from './passages.js?v=12';
import {createEcho} from './echo.js?v=12';
import {createAtmosphere} from './atmosphere.js?v=7';
import {createCinema} from './cinema.js?v=8';
import {setupWish} from './wish.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  if (text!=null) node.textContent=text;
  return node;
};
const click = (name,handler) => $(name).addEventListener('click',handler);
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const portrait=matchMedia('(max-aspect-ratio: 4/5)');
const sceneSource=art=>(portrait.matches && book?.portraits?.[art]) || art;
const stage=$('stage'), topbar=document.querySelector('.top'), view=$('view'), passage=$('passage');
const dialog=$('popup'), scroll=$('manuscript'), quote=$('quote'), entry=$('entry');
const water=createWater($('water')), interlude=$('chapter-transition');
const air=createAtmosphere($('atmosphere'));
const wish=setupWish({
  back:()=>render(frames.length-1,true),
  letter:()=>showPaper(0),
  again:()=>render(0)
});
const prefs={size:100,pace:reduced.matches?4:2,autoPace:2,volume:50,manual:null,frame:0,latest:0,edition:0};
const storage='reading:'+location.pathname;
try {
  const saved=JSON.parse(localStorage.getItem(storage));
  for (const key of Object.keys(prefs)) if (Number.isFinite(saved?.[key])) prefs[key]=saved[key];
} catch {}
function save(){try{localStorage.setItem(storage,JSON.stringify(prefs));}catch{}}
let toastTime;
function toast(message){
  clearTimeout(toastTime);
  $('tip').textContent=message;
  $('tip').hidden=false;
  toastTime=setTimeout(()=>$('tip').hidden=true,2800);
}

// The URL fragment and the CryptoKey stay in this page's memory.
let key, book;
async function bytes(path) {
  for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),attempt?45000:14000);
    try{
      const res=await fetch(path, {referrerPolicy:'no-referrer',credentials:'omit',
        signal:controller.signal, cache:attempt?'reload':'default'});
      if(res.ok)return await res.arrayBuffer();
    }catch{ /* Retry transient connection failures without stopping the reader. */ }
    finally{clearTimeout(timeout)}
    await wait(250*(attempt+1));
  }
  throw Error('unavailable');
}
async function unseal(name){
  const value=await bytes('data/'+name+'.bin'+(name==='letter'?'?v=10':''));
  return crypto.subtle.decrypt({name:'AES-GCM',iv:value.slice(0,12),additionalData:new TextEncoder().encode(name)},key,value.slice(12));
}
const music=new Map();
function load(track){
  const id=track.file;
  if(!music.has(id)){
    const task=/^[abc]$/.test(id)?unseal(id):bytes('assets/audio/'+id+'.mp3');
    music.set(id,task);
    task.catch(()=>{if(music.get(id)===task)music.delete(id)});
    if(music.size>3) music.delete(music.keys().next().value);
  }
  return music.get(id);
}
const sound=createSound({load,save,prefs,onError:toast});
const echo=createEcho({sound,unseal,reduced,notify:toast});
const frames=[], blocks=[], first=[], pages=[];
let pos=0, running=false, busy=false, textMode=false, ended=false, auto=false;
let typing=0, timer, turn=null;
const cinema=createCinema({view,layer:$('montage'),air,unseal,source:sceneSource,reduced,dialog,notify:toast});
const number=n=>String(n).padStart(2,'0');
const current=()=>frames[pos];
function flatten(){
  cinema.configure(book.plates,book.paper);
  // Older bookmarks refer to the sentence before new passages were inserted.
  const insertions=book.insertions||[];
  for(const [at,count] of insertions.slice(prefs.edition)){
    if(prefs.frame>=at)prefs.frame+=count;
    if(prefs.latest>=at)prefs.latest+=count;
  }
  prefs.edition=insertions.length;
  book.chapters.forEach((chapter,ch)=>{
    first[ch]=frames.length;
    chapter.forEach(block=>{
      const b=blocks.length;
      blocks.push({from:frames.length,count:block.lines.length,art:block.art,ch});
      block.lines.forEach((text,j)=>frames.push({
        text, ch, b, cut:book.cuts?.[frames.length], ink:book.ink?.[frames.length],
        accent:book.accents?.[frames.length],
        art:block.shots?.[j]||block.art, track:block.track||0, offset:block.offset??0
      }));
    });
  });
  $('speaker').textContent=book.speaker;
  document.querySelector('.trail').replaceChildren(...first.slice(1).map(()=>el('i')));
  pos=Math.min(Math.max(0,prefs.frame|0),frames.length-1);
  prefs.latest=Math.min(frames.length-1,Math.max(pos,prefs.latest|0));
  sound.setTracks(book.tracks);
  const musicIndex=prefs.manual??current().track;
  load(book.tracks[musicIndex]).catch(()=>{});
  cinema.prime(current());
}
async function prepare(fragment){
  if(!fragment) return '请从收到的完整链接打开这封信。也可以把链接粘贴在这里。';
  if(!crypto.subtle) return '请使用系统浏览器，通过 HTTPS 打开完整链接。';
  try{
    if(!/^[A-Za-z0-9_-]{43}$/.test(fragment)) throw Error('invalid');
    const source=atob(fragment.replaceAll('-','+').replaceAll('_','/')+'=');
    key=await crypto.subtle.importKey('raw',Uint8Array.from(source,c=>c.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt']);
    const [intro,decrypted]=await Promise.all([unseal('v11'),unseal('letter')]);
    const decoder=new TextDecoder();
    echo.configure(JSON.parse(decoder.decode(intro)));
    book=JSON.parse(decoder.decode(decrypted));
    return '';
  }catch(error){
    return error.message==='unavailable'||error.name==='TypeError'?'暂时没有读到信，检查网络后请再试一次。':'这条链接不完整或已失效，请检查井号后面的部分。';
  }
}
const ready=prepare(location.hash.slice(1));
window.addEventListener('hashchange',()=>location.reload());
async function enter(){
  if(running||busy)return;
  busy=true;
  flatten();
  sound.unlock();
  entry.classList.add('leaving');
  const reducedNow=reduced.matches;
  const animation=water.splash(.5,.46);
  const pause=wait(reducedNow?100:920);
  await pause;
  sound.start(current());
  stage.hidden=false;
  if(!view.firstElementChild){
    const cover=$('cover-art').cloneNode();
    cover.removeAttribute('id');
    view.append(cover);
  }
  entry.classList.add('depart');
  running=true;
  render(pos);
  await animation;
  water.destroy();
  entry.hidden=true;
  $('advance').focus({preventScroll:true});
  busy=false;
}
echo.submit(ready,enter,error=>{
  $('why').textContent=error;
  if(!dialog.open)showDialog('key');
});
function submitLink(){
  const value=$('private-link').value.trim().split('#').pop().trim();
  if(!/^[A-Za-z0-9_-]{43}$/.test(value)){
    $('why').textContent='请粘贴完整链接，包括井号后面的内容。';
    return;
  }
  $('private-link').value='';
  history.replaceState(null,'',location.pathname+'#'+value);
  location.reload();
}
click('paste',submitLink);
$('private-link').addEventListener('keydown',e=>{if(e.key==='Enter') submitLink()});

// A rotation can select a different portrait composition.
function recompose(){
  if(!running||!current()||textMode||ended)return;
  if(turn)endTurn(true);
  cinema.cancel();
  cinema.show(current());
  peek();
}
portrait.addEventListener('change',recompose);
reduced.addEventListener('change',recompose);
function peek(){
  echo.prime(pos);
  if(pos>=frames.length-8)wish.preload();
  // Warm just the next cue. Keep compressed bytes until the actual cut.
  if(sound.following && !navigator.connection?.saveData){
    const change=frames.slice(pos+1,pos+3).find(f=>f.track!==current().track);
    if(change)load(book.tracks[change.track]).catch(()=>{});
  }
  const upcoming=frames.slice(pos+1,pos+10).find(f=>f.art!==current().art||f.cut?.kind!==current().cut?.kind);
  cinema.prime(upcoming);
}
function remember(){
  prefs.frame=pos;
  prefs.latest=Math.max(pos,prefs.latest);
  save();
}
function schedule(){
  clearTimeout(timer);
  if(ended||turn||echo.active||textMode||typing||dialog.open||document.hidden||document.body.classList.contains('clean'))return;
  if(pos===0) timer=setTimeout(()=>render(1),6500);
  else if(auto) {
    const period=([198,160,125,94,61][prefs.autoPace]||125);
    const minimum=echo.atCue(pos)?7200:({year:3450,drive:3550,arrival:2600})[current().cut?.kind]||0;
    timer=setTimeout(advance,Math.max(minimum,1200+period*Math.max(12,current().text.length)));
  }
}
function setAuto(on){
  auto=on;
  $('auto').setAttribute('aria-pressed',String(on));
  schedule();
}
// Use the same span in the dialogue, transcript and letter. Slice only the
// visible prefix so an accent never gives away the next typed character.
function words(frame, text=frame.text.trim()){
  if(!frame.accent)return text;
  const offset=text===frame.text?0:frame.text.length-frame.text.trimStart().length;
  const start=frame.accent[0]-offset, end=frame.accent[1]-offset;
  if(text.length<=start)return text;
  const copy=document.createDocumentFragment();
  const accent=el('span','accent',text.slice(start,end));
  // Reserve the rest of this short phrase so it never jumps to another line.
  if(text.length<end)accent.dataset.tail=frame.text.slice(offset+text.length,offset+end);
  copy.append(text.slice(0,start),accent,text.slice(end));
  return copy;
}
function finish(){
  cancelAnimationFrame(typing);typing=0;
  passage.replaceChildren(words(current()));
  stage.classList.remove('typing');
  fit();
  schedule();
}
function fit(){
  if(!running||textMode||ended||!pos)return;
  const box=$('letterbox');
  box.style.fontSize='';
  if(!passage.clientHeight)return;
  let sz=parseFloat(getComputedStyle(box).fontSize);
  while((passage.scrollHeight>passage.clientHeight+2||box.getBoundingClientRect().top<topbar.offsetHeight+15)&&sz>12){
    sz-=.5;
    box.style.fontSize=sz+'px';
  }
}
function type(){
  const speed=[78,51,30,15,0][prefs.pace]||0;
  if(!speed){finish();return}
  const letters=Array.from(current().text.trim());
  const times=[];
  let total=0;
  const seasons=current().cut?.kind==='year';
  for(const c of letters){
    // Let the first pass through the year fall on the changes of season.
    if(seasons) total=Math.max(total,({夏:760,秋:1570,冷:2430})[c]||0);
    times.push(total);
    total+=speed*(/[，、]/u.test(c)?2.7:/[？。！…\n]/u.test(c)?4.5:1);
  }
  const start=performance.now();
  let count=0;
  stage.classList.add('typing');
  passage.textContent='';
  function reveal(now){
    const previous=count;
    while(count<letters.length&&times[count]<=now-start)count++;
    if(count===letters.length){finish();return}
    if(count!==previous)passage.replaceChildren(words(current(),letters.slice(0,count).join('')));
    typing=requestAnimationFrame(reveal);
  }
  typing=requestAnimationFrame(reveal);
}
function epigraph(){
  const [words,by]=current().text.split('\n');
  const parts=words.replace(/^“|”$/gu,'').match(/[^。]+。?/gu)||[words];
  quote.replaceChildren(...parts.map(line=>el('span',null,line)),el('small',null,by),el('i','hint'));
}
// Navigation commits immediately. Keep the outgoing line in place while it
// fades, and start the new typewriter and auto-read clocks after the cut.
function startTurn(frame,instant,changed){
  const cover=view.lastElementChild;
  const job={instant,changed,mask:'linear-gradient(transparent,transparent)'};
  turn=job;
  interlude.dataset.chapter=frame.ch;
  interlude.querySelector('span').textContent=number(frame.ch);
  interlude.hidden=false;
  stage.classList.add('changing');
  job.transition=createPassage({chapter:frame.ch,layer:interlude,cover,
    reveal(mask){
      job.mask=mask;
      job.image?.style.setProperty('--opening',mask);
    }
  });
  cinema.show(frame).then(()=>{
    const image=view.lastElementChild;
    if(turn!==job||!image||image===cover||parseFloat(getComputedStyle(image).paddingBottom)>0)return;
    job.image=image;
    image.style.setProperty('--opening',job.mask);
    image.classList.add('rising');
  });
  job.transition.splash().then(()=>{if(turn===job)endTurn()});
}
function cancelTurn(){
  if(!turn)return;
  turn.transition.destroy();
  turn.image?.classList.remove('rising');
  turn.image?.style.removeProperty('--opening');
  turn=null;
  interlude.hidden=true;
  stage.classList.remove('changing');
}
function endTurn(skip=false){
  const {instant,changed}=turn;
  cancelTurn();
  present(skip||instant,changed);
}
function render(to,instant=false){
  cancelTurn();
  clearTimeout(timer);
  cancelAnimationFrame(typing);typing=0;
  const previous=current();
  pos=Math.min(frames.length-1,Math.max(0,to));
  const frame=current();
  const changed=previous.art!==frame.art;
  const crossing=frame.ch>0&&previous.ch!==frame.ch&&!ended&&!reduced.matches;
  $('cue-note').hidden=true;
  ended=false;
  remember();
  sound.follow(frame);
  if(crossing)startTurn(frame,instant,changed);
  else{
    cinema.show(frame);
    present(instant,changed);
  }
  peek();
}
function present(instant,changed){
  const frame=current();
  const intro=pos===0;
  stage.classList.remove('typing','ended');
  stage.classList.toggle('intro',intro);
  $('letterbox').hidden=intro;
  $('final').hidden=true;
  $('turn').classList.toggle('call',pos===frames.length-1);
  $('turn').setAttribute('aria-label',pos===frames.length-1?'写下心愿':'下一句');
  $('letterbox').classList.toggle('swap',changed);
  quote.hidden=!intro;
  topbar.hidden=intro;
  $('cue-note').hidden=!echo.atCue(pos);
  if(intro){
    epigraph();
    schedule();
  }else{
    $('chapter-no').textContent=number(frame.ch);
    document.querySelectorAll('.trail i').forEach((n,i)=>{
      n.className=i+1===frame.ch?'on':i+1<frame.ch?'past':'';
    });
    // Measure full copy before the first character to keep the text anchored.
    passage.style.height='auto';
    passage.replaceChildren(words(frame));
    fit();
    passage.style.height=(passage.getBoundingClientRect().height+.5)+'px';
    if(instant)finish();else type();
  }
}
function resizing(){
  if(!running||turn||textMode||ended||pos===0)return;
  passage.style.height='auto';
  finish();
}
window.addEventListener('resize',resizing);
document.fonts.ready.then(resizing);
function lastPage(){
  if(dialog.open)dialog.close();
  if(textMode)hidePaper(frames.length-1);
  document.body.classList.remove('clean');
  if(pos!==frames.length-1)render(frames.length-1,true);
  if(turn)endTurn(true);
  ended=true;
  cinema.cancel();
  cancelAnimationFrame(typing);typing=0;
  setAuto(false);
  stage.classList.add('ended');
  $('letterbox').hidden=true;
  topbar.hidden=false;
  wish.open(key,book.speaker);
}
function advance(){
  if(!running||dialog.open||textMode||echo.active)return;
  if(document.body.classList.contains('clean')){clean();return}
  if(ended)return;
  if(turn){endTurn(true);return}
  if(typing){finish();return}
  if(echo.atCue(pos)){
    clearTimeout(timer);
    $('cue-note').hidden=true;
    echo.play(()=>cinema.show(frames[pos+1])).then(leaveMemory);
    return;
  }
  if(pos===frames.length-1){lastPage();return}
  render(pos+1);
}
function leaveMemory(){
  if(!echo.atCue(pos))return;
  render(pos+1);
  $('advance').focus({preventScroll:true});
}
click('omit',leaveMemory);
function back(){
  if(!running||textMode||dialog.open)return;
  if(document.body.classList.contains('clean')){clean();return}
  setAuto(false);
  render(ended?pos:Math.max(0,pos-1),true);
}
function clean(){
  if(ended)return;
  if(turn)endTurn(true);
  document.body.classList.toggle('clean');
  schedule();
}
click('advance',advance);
click('previous',back);
click('turn',advance);
click('auto',()=>setAuto(!auto));
for(const id of ['previous','auto','turn','clean','full']){
  click(id,event=>{
    if(event.detail>0&&!textMode&&!ended)$('advance').focus({preventScroll:true});
  });
}
click('clean',clean);
click('read',()=>showPaper());
click('paper-exit',()=>hidePaper());
click('replay',()=>{
  dialog.close();setAuto(false);
  if(textMode)hidePaper(0);else render(0);
});
function full(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>toast('当前浏览器暂不支持全屏。'));
}
$('full').hidden=!document.fullscreenEnabled;
click('full',full);

// The long-form reader and the transcript use the very same cue boundaries.
function buildPaper(){
  const frag=document.createDocumentFragment();
  let section;
  for(const block of blocks){
    if(first[block.ch]===block.from){
      section=el('section','page');
      const art=new Image();
      art.alt='';art.loading='lazy';art.decoding='async';
      cinema.thumbnail(art,book.pages?.[block.ch]||block.art);
      section.append(art);
      if(block.ch)section.append(el('h2',null,number(block.ch)));
      frag.append(section);
    }
    const p=el('p');
    for(const f of frames.slice(block.from,block.from+block.count))p.append(words(f,f.text));
    p.title='从这一段继续剧情';
    p.onclick=()=>hidePaper(block.from);
    section.append(p);
    pages.push(p);
  }
  scroll.append(frag);
  const invite=el('button',null,'写下心愿');
  invite.id='paper-wish';
  invite.insertAdjacentHTML('afterbegin','<svg><use href="#i-quill"/></svg>');
  invite.onclick=lastPage;
  scroll.append(invite);
}
let marked=-1, paperSpot=null;
function mark(b){
  if(b===marked)return;
  if(marked>=0)pages[marked].classList.remove('mark');
  pages[b].classList.add('mark');
  marked=b;
  $('page-num').textContent=number(blocks[b].ch);
}
let seekLock=false;
function seekPaper(frame,restore=false){
  pos=frame;
  mark(current().b);
  seekLock=true;
  const target=pages[current().b].getBoundingClientRect().top+scroll.scrollTop;
  scroll.scrollTop=restore&&paperSpot?.frame===frame?target+paperSpot.offset:(pos?target-scroll.clientHeight*.32:0);
  sound.follow(current());
  remember();
  requestAnimationFrame(()=>requestAnimationFrame(()=>seekLock=false));
}
function showPaper(at=pos){
  cancelTurn();
  if(ended){ended=false;stage.classList.remove('ended');$('final').hidden=true}
  setAuto(false);
  clearTimeout(timer);
  cancelAnimationFrame(typing);typing=0;
  textMode=true;
  cinema.cancel();
  if(!pages.length)buildPaper();
  stage.hidden=true;
  $('paper').hidden=false;topbar.hidden=false;
  document.body.classList.add('reading');
  seekPaper(at,at!==0);
  scroll.focus({preventScroll:true});
}
function hidePaper(at=pos){
  paperSpot={frame:pos,offset:-pages[marked].getBoundingClientRect().top};
  textMode=false;
  $('paper').hidden=true;
  stage.hidden=false;
  document.body.classList.remove('reading');
  render(at,true);
  $('advance').focus({preventScroll:true});
}
let scrollFrame;
scroll.addEventListener('scroll',()=>{
  cancelAnimationFrame(scrollFrame);
  if(!textMode||seekLock)return;
  scrollFrame=requestAnimationFrame(()=>{
    if(!textMode||seekLock)return;
    let best=0, min=Infinity;
    const baseline=scroll.clientHeight*.32;
    for(let i=0;i<pages.length;i++){
      const rect=pages[i].getBoundingClientRect();
      const distance=Math.max(0,rect.top-baseline,baseline-rect.bottom);
      if(distance<min){best=i;min=distance}
      if(rect.top>baseline)break;
    }
    if(scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-2)best=pages.length-1;
    if(best!==marked){
      mark(best);
      pos=blocks[best].from;
      remember();
      sound.follow(current());
    }
  });
},{passive:true});

const labels={options:'阅读设置',music:'音乐',log:'回看',index:'目录',key:'收信'};
function showDialog(kind){
  if(turn)endTurn(true);
  clearTimeout(timer);
  if(running&&!ended)(textMode?scroll:$('advance')).focus({preventScroll:true});
  $('popup-title').textContent=labels[kind];
  dialog.dataset.kind=kind;
  for(const panel of $('panels').children)panel.hidden=panel.id!==(kind+'-panel');
  if(kind==='log'||kind==='index')list(kind);
  dialog.showModal();
  $('panels').scrollTop=0;
  const selected=dialog.querySelector('#'+kind+'-panel .chosen');
  if(selected)selected.scrollIntoView({block:kind==='log'?'end':'center'});
}
function jump(i){
  dialog.close();
  document.body.classList.remove('clean');
  if(textMode)seekPaper(i);
  else {setAuto(false);render(i,true)}
}
function list(kind){
  const index=kind==='index';
  const targets=index?first:frames.map((_,i)=>i).slice(0,prefs.latest+1);
  const frag=document.createDocumentFragment();
  for(const i of targets){
    const f=frames[i];
    const row=el('button',index?'index-item':'history');
    row.classList.toggle('chosen',index?f.ch===current().ch:i===pos);
    if(index||!i||f.art!==frames[i-1].art){
      const pic=new Image();
      pic.loading='lazy';pic.alt='';cinema.thumbnail(pic,index?(book.pages?.[f.ch]||f.art):f.art);
      row.append(pic);
    }else row.append(el('small',null,number(f.ch)));
    if(index)row.append(el('small',null,number(f.ch)));
    const label=el('span');
    label.append(index?f.text.split('\n')[0]:words(f));
    row.append(label);
    row.onclick=()=>jump(i);
    frag.append(row);
  }
  if(index){
    const card=el('button','wish-shortcut','写下心愿');
    card.insertAdjacentHTML('afterbegin','<svg><use href="#i-quill"/></svg>');
    card.onclick=lastPage;
    frag.append(card);
  }
  $(kind+'-panel').replaceChildren(frag);
}
for(const [button,kind] of Object.entries({log:'log',chapters:'index','paper-index':'index',song:'music',options:'options'})){
  click(button,()=>showDialog(kind));
}
click('dismiss',()=>dialog.close());
dialog.addEventListener('click',e=>{
  const {left,right,top,bottom}=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom))dialog.close();
});
dialog.addEventListener('close',()=>{
  if(!running||ended)return;
  schedule();
  (textMode?scroll:$('advance')).focus({preventScroll:true});
});
function settings(){
  document.documentElement.style.setProperty('--size',prefs.size/100);
  $('size-out').textContent=prefs.size+'%';
  $('pace-out').textContent=['很慢','慢','适中','快','立即显示'][prefs.pace];
  $('auto-out').textContent=['很慢','慢','适中','快','很快'][prefs.autoPace];
}
for(const [id,key] of Object.entries({size:'size',pace:'pace','auto-pace':'autoPace'})){
  const input=$(id);
  input.value=prefs[key];
  input.addEventListener('input',()=>{
    prefs[key]=input.valueAsNumber;
    settings();save();resizing();
  });
}
settings();

window.addEventListener('keydown',e=>{
  if(dialog.open||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  if(!running)return;
  if(ended&&!textMode){
    if(e.key==='Escape'){
      if(document.activeElement===$('wish'))$('wish').blur();
      else render(frames.length-1,true);
    }
    return;
  }
  if(textMode){
    if(e.key==='Escape'){ e.preventDefault();hidePaper() }
    return;
  }
  if((e.key==='Enter'||e.key===' ')&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.matches(':focus-visible')&&document.activeElement!==$('touch'))return;
  const command={
    ' ':advance,Enter:advance,ArrowRight:advance,ArrowLeft:back,
    ArrowUp:()=>showDialog('log'),PageUp:back,PageDown:advance,
    h:clean,H:clean,f:full,F:full,l:()=>showDialog('log'),a:()=>setAuto(!auto),
    Escape:()=>{if(document.body.classList.contains('clean'))clean();else setAuto(false)}
  }[e.key];
  if(typeof command==='function'){e.preventDefault();if(!e.repeat)command()}
});
let wheelAt=0;
stage.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaY)<12||!running||dialog.open||textMode||ended||performance.now()-wheelAt<500)return;
  wheelAt=performance.now();
  if(e.deltaY<0)showDialog('log');else advance();
},{passive:true});
let touch;
const zone=$('advance');
zone.addEventListener('touchstart',e=>{
  touch=e.touches.length===1?e.touches[0]:null;
},{passive:true});
zone.addEventListener('touchend',e=>{
  if(!touch)return;
  const dx=e.changedTouches[0].clientX-touch.clientX;
  const dy=e.changedTouches[0].clientY-touch.clientY;
  touch=null;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){
    e.preventDefault();
    dx>0?back():advance();
  }else if(Math.abs(dy)>65){
    e.preventDefault();
    dy<0?advance():showDialog('log');
  }
},{passive:false});
document.addEventListener('visibilitychange',()=>{if(running)schedule()});
