import {createSignal} from './signal.js?v=12';

const $=id=>document.getElementById(id);
const digits=text=>text.normalize('NFKC').replace(/\D/g,'');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Accept a whole date pasted into any field, and native numeric keyboards
// that do not offer separators. No form values go into storage or a URL.
function dateFields(fields,clear){
  const fill=(text)=>{
    const parts=text.normalize('NFKC').trim().match(/^(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*$/);
    const raw=digits(text);
    if(!parts&&raw.length!==8)return false;
    const group=parts?parts.slice(1):[raw.slice(0,4),raw.slice(4,6),raw.slice(6)];
    fields.forEach((field,i)=>field.value=group[i]);
    fields[2].focus();
    clear();
    return true;
  };
  fields.forEach((field,i)=>{
    field.addEventListener('focus',()=>field.select());
    field.addEventListener('paste',e=>{
      if(fill(e.clipboardData?.getData('text')||''))e.preventDefault();
    });
    field.addEventListener('input',e=>{
      clear();
      if(e.isComposing||fill(field.value))return;
      const separated=/\D$/.test(field.value.normalize('NFKC'));
      field.value=digits(field.value).slice(0,i?2:4);
      if(!field.value||e.inputType?.startsWith('delete'))return;
      if((!i&&field.value.length===4)||(i===1&&(field.value.length===2||Number(field.value)>1||separated)))fields[i+1].focus();
    });
    field.addEventListener('keydown',e=>{
      if(e.key==='Backspace'&&!field.value&&i>0){e.preventDefault();fields[i-1].focus()}
      if(i<2&&['/','.','-',' ','Enter'].includes(e.key)){
        e.preventDefault();
        if(field.value)fields[i+1].focus();
      }
    });
  });
  return ()=>{
    const [year,month,day]=fields.map(el=>el.value.trim());
    if(year.length!==4||!month||!day)return '';
    const test=new Date(Date.UTC(+year,+month-1,+day));
    if(test.getUTCFullYear()!==+year||test.getUTCMonth()!==+month-1||test.getUTCDate()!==+day)return '';
    return year+month.padStart(2,'0')+day.padStart(2,'0');
  };
}

export function createEcho({sound,unseal,reduced,notify}){
  const layer=$('signal'),entry=$('entry'),form=$('threshold'),stage=$('stage');
  const header=document.querySelector('.top'),exit=$('leave-signal'),question=$('question');
  const fields=Array.from(form.querySelectorAll('input'));
  const read=dateFields(fields,()=>$('entry-feedback').textContent='');
  let script,active=null,submitted=false;
  const cache=new Map();
  async function image(id){
    const data=await unseal(id);
    const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
    try{
      const plate=new Image();
      plate.src=url;
      await plate.decode();
      return plate;
    }finally{URL.revokeObjectURL(url)}
  }
  function preload(mode){
    if(cache.has(mode))return cache.get(mode);
    const other=mode==='other';
    const shots=other?[[0,script.image,.5]]:script.shots;
    const reel={audio:null,plates:shots.map(([when,id,focus,tall])=>({when,id,focus,tall}))};
    cache.set(mode,reel);
    reel.ready=Promise.allSettled([
      ...reel.plates.map(async plate=>{
        const portrait=plate.tall&&matchMedia('(max-aspect-ratio: 4/5)').matches;
        const first=portrait?plate.tall:plate.id;
        const second=portrait?plate.id:plate.tall;
        try{
          plate.image=await image(first);
          if(second&&!navigator.connection?.saveData){
            image(second).then(im=>plate.alternate=im).catch(()=>{});
          }
        }catch{
          if(second)plate.image=await image(second);
        }
      }),
      (async()=>{reel.audio=await sound.decodeEffect(await unseal(other?script.audio:script.track))})()
    ]);
    return reel;
  }
  function prime(pos){
    if(script&&pos<=script.after&&pos>=script.after-7)preload('memory');
  }
  function atCue(pos){return script&&pos===script.after}
  function stop(){
    if(!active)return;
    const job=active;
    active=null;
    cancelAnimationFrame(job.tick);
    clearTimeout(job.deadline);
    job.silence?.();
    job.signal?.destroy();
    cache.delete(job.mode);
    layer.hidden=true;
    layer.className='';
    delete layer.dataset.mode;
    delete layer.dataset.shot;
    document.body.classList.remove('detuned');
    entry.inert=stage.inert=header.inert=false;
    question.textContent='';
    job.complete();
  }
  async function play(mode,prepareReturn){
    if(active)return;
    const other=mode==='other', reel=preload(mode);
    const job={mode};
    active=job;
    const done=new Promise(resolve=>job.complete=resolve);
    layer.dataset.mode=mode;
    layer.setAttribute('aria-label',other?'回声':'回忆');
    exit.firstElementChild.textContent=other?'返回':'跳过回忆';
    exit.querySelector('use').setAttribute('href',other?'#i-back':'#i-auto');
    entry.inert=stage.inert=header.inert=true;
    layer.className='waiting';
    layer.hidden=false;
    exit.focus({preventScroll:true});
    // Warm the scene several lines in advance. A connection failure must
    // always leave a usable path back to the letter.
    await Promise.race([reel.ready,done,pause(15000)]);
    if(job!==active)return;
    if(reel.plates.some(plate=>!plate.image)){
      stop();
      notify(other?'画面未能载入，请再试一次。':'回忆未能完整载入，继续读信。');
      return;
    }
    job.signal=createSignal({layer,mode,plates:reel.plates,reduced});
    job.silence=sound.effect(reel.audio);
    layer.className='receiving';
    if(!other)document.body.classList.add('detuned');
    const start=performance.now();
    let last=-100;
    function run(now){
      if(active!==job)return;
      const t=now-start;
      if(!other&&t>=9600){stop();return}
      if(t-last>=(other&&t>4100?70:30)){
        job.signal.paint(t);
        last=t;
        if(other&&t>=1090&&!question.textContent)question.textContent=script.question;
        if(prepareReturn&&t>=6750){prepareReturn();prepareReturn=null}
        if(!other&&t>8600)layer.classList.add('clearing');
      }
      job.tick=requestAnimationFrame(run);
    }
    run(start);
    if(!other)job.deadline=setTimeout(stop,9900);
    return done;
  }

  function submit(ready,enter,locked){
    ready.then(error=>{if(error)locked(error)});
    // Keep the whole date, including its submit button, above a soft keyboard.
    const viewport=window.visualViewport;
    function fitForm(){
      if(entry.hidden||!viewport)return;
      const raised=innerHeight-viewport.height>100&&viewport.scale===1;
      entry.classList.toggle('raised',raised);
      form.style.top=raised?(viewport.offsetTop+Math.max(4,(viewport.height-form.offsetHeight)*.55))+'px':'';
    }
    viewport?.addEventListener('resize',fitForm);
    viewport?.addEventListener('scroll',fitForm);
    entry.addEventListener('click',e=>{
      if(!form.contains(e.target)&&!submitted&&!active){
        const missing=fields.find(field=>!field.value);
        if(missing)missing.focus();
        else form.requestSubmit();
      }
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(submitted||active)return;
      const value=read();
      if(!value){
        $('entry-feedback').textContent='请填入完整的出生年月日。';
        (fields.find(f=>!f.value)||fields[0]).focus();
        return;
      }
      submitted=true;
      sound.wake();
      const slow=setTimeout(()=>$('entry-feedback').textContent='正在打开信件…',900);
      const error=await ready;
      clearTimeout(slow);
      $('entry-feedback').textContent='';
      if(error){submitted=false;locked(error);return}
      const other=value===script.other;
      if(!other&&value!==script.open){
        $('entry-feedback').textContent='好像记错了，再想一想？';
        fields[0].focus();fields[0].select();
        submitted=false;
        return;
      }
      document.activeElement?.blur();
      if(other){
        form.reset();
        await play('other');
        submitted=false;
        fields[0].focus({preventScroll:true});
      }else{
        await enter();
        form.reset();
        viewport?.removeEventListener('resize',fitForm);
        viewport?.removeEventListener('scroll',fitForm);
      }
    });
  }

  layer.addEventListener('click',stop);
  document.addEventListener('keydown',e=>{
    if(!active||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(['Escape','Enter',' ','ArrowRight','ArrowLeft','PageUp','PageDown','Tab'].includes(e.key)){
      e.preventDefault();
      if(e.key!=='Tab'&&!e.repeat)stop();
    }
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop()});
  return {submit,prime,atCue,play:prepareReturn=>play('memory',prepareReturn),
    configure(value){script=value},get active(){return !!active}};
}
