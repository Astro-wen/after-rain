import {jot} from './ink.js?v=8';

// A cue has a lasting background and, sometimes, a short sequence above it.
// Only swap decoded frames. A navigation ticket supersedes in-flight decodes.
export function createCinema({view, layer, air, unseal, source, reduced, dialog, notify}) {
  const encrypted = new Map();
  const warm = new Map();
  let plates = {}, ticket = 0, current = '', signature = '', reel = null;

  let paper;
  function configure(lookup, sheet) { plates = lookup || {}; paper = sheet; }

  // Personal illustrations use the same local-only key as the letter.
  // Keep the small compressed blobs for this document's lifetime, never the key in storage.
  function urlFor(art) {
    const id = plates[art];
    // This file replaces an illustration at a URL used in older editions.
    if (!id) return art==='assets/art/club.webp' ? art+'?v=7' : art;
    if (!encrypted.has(id)) {
      const task = unseal(id).then(data=>URL.createObjectURL(new Blob([data],{type:'image/webp'})));
      encrypted.set(id,task);
      task.catch(()=>encrypted.delete(id));
    }
    return encrypted.get(id);
  }

  async function thumbnail(img, art) {
    try { img.src = await urlFor(art); }
    catch { img.remove(); }
  }

  async function load(art, priority) {
    const img = new Image();
    img.alt = '';
    img.fetchPriority = priority;
    img.src = await urlFor(art);
    try { await img.decode(); }
    catch (error) {
      if (plates[art]) throw error;
      img.src = art+'?retry=1';
      await img.decode();
    }
    return img;
  }

  function prepare(art) {
    if (warm.has(art) || current===art) return;
    const task = load(art,'low');
    warm.set(art, task);
    task.catch(()=>{ if (warm.get(art)===task) warm.delete(art); });
    if (warm.size>7) warm.delete(warm.keys().next().value);
  }

  async function image(art) {
    const cached = warm.get(art);
    if (cached) {
      warm.delete(art);
      try { return await cached; } catch {}
    }
    return load(art,'high');
  }

  function inserts(frame) {
    const cue = frame.cut;
    if (!cue || (reduced.matches && !['year','duet'].includes(cue.kind))) return [];
    return cue.images.map(source);
  }

  function prime(frame) {
    if (!frame || navigator.connection?.saveData) return;
    prepare(source(frame.art));
    inserts(frame).forEach(prepare);
  }

  function clear() {
    reel?.remove();
    reel = null;
  }

  function suspend() {
    if (!reel) return;
    reel.classList.toggle('frozen', document.hidden || dialog.open);
  }
  new MutationObserver(suspend).observe(dialog,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',suspend);

  function compose(cue, pictures) {
    const panel = document.createElement('div');
    panel.dataset.kind = cue.kind;
    pictures.forEach((img,i)=>{
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.append(img);
      if (cue.labels) {
        const place = document.createElement('span');
        place.textContent = cue.labels[i];
        cell.append(place);
        const light = document.createElement('i');
        cell.append(light);
      }
      panel.append(cell);
    });
    if (cue.kind==='drive' || cue.kind==='arrival' || cue.kind==='echo') {
      const gleam=document.createElement('i');
      gleam.className='glint';
      panel.append(gleam);
    }
    if (cue.kind !== 'duet' && !reduced.matches) {
      panel.addEventListener('animationend', event=>{
        if (reel===panel && event.target===panel && !event.pseudoElement) clear();
      });
    }
    reel = panel;
    layer.append(panel);
    suspend();
  }

  function replace(img, art, fast) {
    current = art;
    img.dataset.scene = art.split('/').pop().split('.')[0];
    img.dataset.art = art;
    if (fast) img.classList.add('covered');
    while(view.children.length>1)view.firstElementChild.remove();
    const old=view.lastElementChild;
    view.append(img);
    // A portrait composition can have a transparent lower margin. Let the
    // preceding image dissolve out of that margin too, before discarding it.
    if (old && !fast && !reduced.matches && parseFloat(getComputedStyle(img).paddingBottom)>0) {
      old.classList.add('outgoing');
    }
    air.show(art);
    const discard = ()=>{
      if(view.lastElementChild===img)while(view.children.length>1)view.firstElementChild.remove();
    };
    if (fast || reduced.matches) discard();
    else {
      img.addEventListener('animationend',discard,{once:true});
      setTimeout(discard,3700);
    }
  }

  function cancel() {
    ticket++;
    signature='';
    clear();
  }

  async function show(frame) {
    const art = source(frame.art), cue = frame.cut;
    const id = art+'|'+(cue?.kind || '')+'|'+(cue?.images.join() || '')+'|'+(frame.ink??'');
    if (id===signature) return;
    const request = ++ticket;
    signature=id;
    const from=reel?.dataset.ink;
    clear();
    const extras = inserts(frame);
    const base = current!==art ? image(art) : null;
    const panels = Promise.all(extras.map(image)).catch(()=>[]);
    try {
      const main = await base;
      if (request!==ticket) return;
      // Wait briefly for cut-ins, never hold up a reader on a slow connection.
      const permanent = cue?.kind==='duet';
      const batch = extras.length
        ? await Promise.race([panels,new Promise(done=>setTimeout(()=>done([]),1450))]) : [];
      if (request!==ticket) return;
      if (main) replace(main,art,batch.length && ['year','duet'].includes(cue.kind));
      if (paper && frame.ink!=null) {
        reel=jot(paper,frame.ink,from==null?null:Number(from));
        if(from==null)reel.classList.add('unfold');
        layer.append(reel);
        suspend();
      }
      else if (batch.length) compose(cue,batch);
      else if (permanent || (cue?.kind==='year' && extras.length)) {
        const late = await panels;
        if (request===ticket && late.length) compose(cue,late);
      }
    } catch {
      if (request===ticket) {
        signature='';
        notify('画面载入失败，翻回这一句可以重试。');
      }
    }
  }
  return {configure,show,cancel,prime,thumbnail};
}
