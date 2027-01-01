// Transparent, CSS-pixel scene. The photograph/illustration stays in the DOM.
// The canvas only resamples the art under the lens and the traveling crest.
const TAU = Math.PI * 2;
const FALL = 0.43;
const DURATION = 1.90;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
const cos = Math.cos, sin = Math.sin;

function stops(gradient, colors) {
  for (const [position, color] of colors) gradient.addColorStop(position, color);
  return gradient;
}

// Match the visible portion of an object-fit:cover image, including its CSS crop.
function artRectangle(canvas,image) {
  if (!image?.naturalWidth || !image.complete) return null;
  const box = image.getBoundingClientRect();
  const base = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const style = getComputedStyle(image);
  const [u,v] = style.objectPosition.split(' ');
  const offset = (d,p) => p?.endsWith('%') ? d*parseFloat(p)/100 : parseFloat(p) || 0;
  let {width,height} = box;
  if (style.objectFit === 'cover') {
    const z = Math.max(width/image.naturalWidth, height/image.naturalHeight);
    width = image.naturalWidth*z;
    height = image.naturalHeight*z;
  } else if (style.objectFit !== 'fill') return null;
  return {image, x:box.left-base.left+offset(box.width-width,u),
    y:box.top-base.top+offset(box.height-height,v), width,height};
}

export function createWater(canvas,{cover=document.getElementById('cover-art'),onCrest}={}) {
  const g = canvas.getContext('2d', {alpha:true});
  if (!g) return {splash: () => Promise.resolve(), destroy() {}};
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const previousSize = [canvas.style.width,canvas.style.height];
  canvas.style.width = canvas.style.height = '100%';
  let w,h,u,dpr,art,frame,timeout,resizeObserver,promise,resolve;
  let x=.5, y=.46, time=0, last=-1, start=null, done=false, destroyed=false;
  const born = performance.now();
  // Stable positions, no per-frame random flicker.
  const glints = Array.from({length:44}, (_,i) => [
    ((.437+i*.618034)%1)-.5, ((.612+i*.414214)%1)-.5, i*5.61, (i%7===0)
  ]);

  function glow(cx,cy,rx,ry,color,opacity) {
    if (opacity<.003 || rx<=0 || ry<=0) return;
    g.save();
    g.translate(cx,cy);
    g.scale(rx,ry);
    const gradient = g.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color+'00');
    g.globalAlpha *= clamp(opacity);
    g.fillStyle = gradient;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }

  function glint(cx,cy,r,opacity,vertical=1) {
    if (opacity<.01) return;
    glow(cx,cy,r*1.7,r*1.7,'#f6fbff',opacity*.48);
    g.save();
    g.globalAlpha *= clamp(opacity);
    g.translate(cx,cy);
    g.scale(r,r*vertical);
    g.fillStyle='#fffef1';
    g.beginPath();
    g.moveTo(0,-1);
    g.quadraticCurveTo(.08,-.08,1,0);
    g.quadraticCurveTo(.08,.08,0,1);
    g.quadraticCurveTo(-.08,.08,-1,0);
    g.quadraticCurveTo(-.08,-.08,0,-1);
    g.fill();
    g.restore();
  }

  function bead(px,py,r,opacity) {
    if (r<.25 || opacity<=0) return;
    g.save();
    g.globalAlpha*=clamp(opacity);
    g.beginPath();
    g.arc(px,py,r,0,TAU);
    g.fillStyle='rgba(22,84,115,.52)';
    g.fill();
    g.lineWidth=Math.min(1,.38*r);
    g.strokeStyle='#f2ffff';
    g.stroke();
    g.fillStyle='#fff';
    g.beginPath();
    g.arc(px-.32*r,py-.35*r,.37*r,0,TAU);
    g.fill();
    g.restore();
  }

  function drop(cy,r,tail,stretch) {
    glow(0,cy,4*r,4.5*r,'#ffeac8',.28);
    glow(0,cy,2.1*r,2.6*r,'#bceaff',.35);
    g.save();
    g.translate(0,cy);
    g.scale(r,r*stretch);
    const top=1+1.25*tail;
    // Tear shape draws back towards a sphere as surface tension catches up.
    const shape=new Path2D();
    shape.moveTo(0,-top);
    shape.bezierCurveTo(.55-.52*tail,-top,1,-.55-.12*tail,1,0);
    shape.bezierCurveTo(1,.57,.56,1,0,1);
    shape.bezierCurveTo(-.56,1,-1,.57,-1,0);
    shape.bezierCurveTo(-1,-.55-.12*tail,-.55+.52*tail,-top,0,-top);
    shape.closePath();
    g.save();
    g.clip(shape);
    // Inverted image inside the sphere, chilled at the rim.
    if (art) {
      g.save();
      g.globalAlpha*=.68;
      g.scale(-2/art.width,-2/art.height);
      g.drawImage(art.image,-art.width/2,-art.height/2,art.width,art.height);
      g.restore();
    }
    g.fillStyle=stops(g.createLinearGradient(0,-top,.38,1),[
      [0,'#ecfffff0'],[.25,'#a7dcffc4'],[.57,'#03529559'],
      [.69,'#1b6ca0a1'],[.84,'#77cbe58f'],[1,'#e5faffec']
    ]);
    g.fill(shape);
    g.fillStyle=stops(g.createRadialGradient(-.04,.035,.21,-.04,.05,1.2),[
      [0,'#125e9400'],[.54,'#2f85b33a'],[.72,'#00497694'],
      [.81,'#5eafdfa1'],[.9,'#9ee1ff4e'],[1,'#cefbff11']
    ]);
    g.fill(shape);
    // Sky and reflected light refracted by the meniscus.
    g.fillStyle=stops(g.createLinearGradient(0,.12,0,.94),[
      [0,'#ffebbb00'],[.53,'#ffefb18a'],[1,'#fffef4']
    ]);
    g.beginPath();
    g.moveTo(-.84,.05);
    g.bezierCurveTo(-.46,.6,.4,.05,.79,.28);
    g.bezierCurveTo(.61,1.04,-.71,1.18,-.84,.05);
    g.fill();
    g.fillStyle='#f8ffffe8';
    g.beginPath();
    g.moveTo(-.85,-.03);
    g.bezierCurveTo(-.9,-.46,-.47,-.92,-.15,-.88-.61*tail);
    g.bezierCurveTo(-.14,-.66,-.74,-.59,-.85,-.03);
    g.fill();
    g.strokeStyle='#f5ffffcf';
    g.lineCap='round';
    g.lineWidth=.046;
    g.beginPath();
    g.arc(.025,0,.87,-.84,.52);
    g.stroke();
    g.fillStyle='#fff';
    for(const [dx,dy,rx,ry] of [[-.48,-.46,.12,.2],[-.69,-.13,.048,.07],[.53,.61,.15,.058],[.25,.73,.044,.034]]) {
      g.beginPath();
      g.ellipse(dx,dy,rx,ry,dx<0?.64:-.72,0,TAU);
      g.fill();
    }
    g.restore();
    g.lineWidth=2.4/r;
    g.strokeStyle='#0e568e44';
    g.stroke(shape);
    g.lineWidth=1.05/r;
    g.strokeStyle='#f3fffff0';
    g.stroke(shape);
    g.restore();
    glint(-r*.63,cy-.55*r*stretch,r*.56,.8+.19*sin(time*3.4),1.5);
    glint(r*.54,cy+.7*r*stretch,r*.33,.8);
  }

  function wave(radius,depth,weight,opacity,phase,refract=false) {
    if (opacity<.008 || radius<1 || radius*Math.min(depth,1)>Math.max(h*y,h*(1-y))+w) return;
    const n = Math.ceil(Math.min(240,64+radius*.2));
    const path = new Path2D();
    for (let i=0;i<n;i++) {
      const a=i*TAU/n;
      const bend=sin(a*7+phase)*.008 + sin(a*13-2*phase)*.004;
      const ri=radius*(1+bend);
      path.lineTo(ri*cos(a),ri*depth*sin(a));
    }
    path.closePath();
    g.save();
    g.globalAlpha*=clamp(opacity);
    if (refract && art && radius>20) {
      // Only the narrow traveling wavefront repaints the actual cover.
      g.save();
      g.clip(path);
      g.beginPath();
      g.rect(-w*x,-h*y,w,h);
      g.ellipse(0,0,radius*.917,radius*.917*depth,0,0,TAU);
      g.clip('evenodd');
      g.globalAlpha*=.7;
      g.scale(1.042,1.042);
      g.drawImage(art.image,art.x-w*x,art.y-h*y,art.width,art.height);
      g.restore();
    }
    g.lineWidth=weight*2;
    g.strokeStyle='#15456052';
    g.translate(0,weight*.96);
    g.stroke(path);
    g.translate(0,-weight*.96);
    // Thin caustics survive at grazing angles while the broad crest dissolves.
    if (refract && radius>40) {
      g.lineWidth=weight*7;
      g.strokeStyle='#bef8ff22';
      g.stroke(path);
      g.lineWidth=weight*2.3;
      g.strokeStyle='#dcfcff24';
      g.stroke(path);
    }
    g.strokeStyle=stops(g.createLinearGradient(-radius,0,radius,radius*.09),[
      [0,'#e8faff18'],[.08,'#e9ffffde'],[.25,'#f9fcff2c'],
      [.36,'#fff1bbeb'],[.5,'#ffffffa6'],[.62,'#fffde2'],
      [.8,'#f3ffff69'],[.91,'#deffffc7'],[1,'#e8faff38']
    ]);
    g.lineWidth=weight;
    g.stroke(path);
    g.restore();
  }

  function impact(t) {
    const splash=t/.34;
    if (splash<1) {
      // Opening splash crown. The tips flare out, then collapse onto the lake.
      const radius=u*(9+34*splash);
      const height=u*25*Math.pow(sin(splash*Math.PI),.74);
      g.save();
      g.globalAlpha*=1-ease(splash);
      g.lineWidth=u;
      g.beginPath();
      g.moveTo(-radius*.61,1);
      for(let i=0;i<=9;i++) {
        const x=radius*(i/4.5-1), z=height*(.7+.26*cos(4*i)) + 3*u*sin(7*i);
        if(i===0)g.lineTo(x,-z);
        else g.quadraticCurveTo(x-radius/10,height*.32,x,-z);
      }
      g.lineTo(radius*.61,1);
      g.quadraticCurveTo(0,radius*.36,-radius*.61,1);
      g.fillStyle=stops(g.createLinearGradient(0,-height,0,6),[
        [0,'#ffffffde'],[.45,'#90ecff8c'],[.83,'#10619133'],[1,'#f8ffffe8']
      ]);
      g.strokeStyle='#fffcecbd';
      g.fill(); g.stroke();
      g.restore();
    }
    // The rising jet narrows before detaching into a secondary bead.
    const jet=(t-.068)/.355;
    if (jet>0 && jet<1) {
      const height=u*40*sin(jet*Math.PI)*(1-.62*ease((jet-.3)/.45));
      const width=u*18*(1-jet);
      g.save();
      g.globalAlpha*=1-ease((jet-.65)/.35);
      g.beginPath();
      g.moveTo(-width,0);
      g.bezierCurveTo(-width*.17,0,-width*.45,-height,0,-height);
      g.bezierCurveTo(width*.45,-height,width*.17,0,width,0);
      g.fillStyle=stops(g.createLinearGradient(-width*.34,0,width*.34,0),[
        [0,'#eeffffd9'],[.39,'#6ed1f6bf'],[.72,'#2a6a9d8a'],[1,'#fbffffcf']
      ]);
      g.fill();
      g.restore();
    }
    const lift=(t-.167)/.438;
    if(lift>0 && lift<1) {
      const y=u*(-29-90*lift+119*lift*lift);
      bead(0,y,4.6*u,ease(lift*12));
    }
    if(t<.7) for(let i=0;i<19;i++) {
      const a=i*2.4;
      const d=.22+.36*(.5+.5*sin(i*17));
      const z=t/d;
      if(z>=1) continue;
      const radius=u*(12+z*(65+36*sin(i*7)));
      const y=radius*.18*sin(a)-u*840*d*d*z*(1-z);
      const x=cos(a)*radius;
      const r=u*(.9+(i%4)*.56);
      bead(x,y,r,1-ease(z*z));
    }
  }

  function draw(now) {
    const elapsed=start===null ? -1 : Math.max(0, (now-start)/1000);
    time=motion.matches ? 0 : (now-born)/1000;
    const t=motion.matches ? -1 : elapsed-FALL;
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,w,h);
    g.save();
    g.translate(x*w,y*h);
    if (motion.matches && start!==null) g.globalAlpha=1-ease(elapsed/.26);
    const quiet=1-ease((t+.1)/.45);
    const near=clamp(1-Math.abs(t+.02)/.25);
    for (const [a,b,f,star] of glints) {
      const opacity=(.5+.5*sin(f+time*1.36))**3*(1-ease((t-.3)/.88));
      if (opacity<.02) continue;
      const px=a*w*.87+u*3*sin(time+f);
      const py=b*h*.7+u*4*sin(time*.8+f);
      if (Math.abs(px)<105*u && py>12*u && py<160*u) continue;
      if (star) glint(px,py,u*4.7,opacity*.8);
      else glow(px,py,2.7*u,2.7*u,'#fffee8',opacity*.74);
    }
    if (quiet>0) {
      const pulse=(.88+.12*sin(time*1.6))*quiet;
      glow(0,3*u,70*u,13*u,'#0d4e76',pulse*.56);
      glow(0,0,78*u,7.5*u,'#e1ffff',pulse*.94);
      glow(0,0,29*u,3.2*u,'#fffcdf',pulse);
      for(let i=0;i<3;i++) {
        const age=(time*.22+i/3+.08)%1;
        const radius=u*(13+96*age);
        wave(radius,.151,1.2*u,quiet*.69*sin(Math.PI*age),time+i);
      }
      wave(u*(28+1.7*sin(time*2.3)),.173,1.4*u,pulse,time);
      for (let i=1; i<=14; i++) {
        const a=i*2.4, r=u*(37+6*(i%9)+2*sin(time+a));
        const strength=(.5+.5*sin(1.8*time+a))**2;
        const px=r*cos(a), py=r*.16*sin(a);
        glow(px,py,u*(3+i%8),u*1.1,'#fffee2',pulse*strength);
      }
      glint(-16*u,-u,9*u,pulse,.44);
      glint(23*u,3*u,4.7*u,pulse);
    }
    if (t<=0) {
      const p=motion.matches ? 0 : clamp(elapsed/FALL);
      const cy=u*(-107+3*sin(time*1.6)*(1-p)+105*p*p);
      const stretch=1+.14*sin(p*Math.PI)-.31*ease((p-.94)/.06);
      const radius=u*19*(1-.085*sin(p*Math.PI));
      drop(cy,radius,1-ease(p),stretch);
      glow(0,1,48*u,8*u,'#fff9c7',near*.82);
    } else {
      const rMax=Math.hypot(w*.58,h*1.25);
      const progress=clamp(t/1.47);
      // Near field uses a low incident angle; perspective opens towards the edges.
      const depth=.17+.33*ease(progress);
      const waveHeight=1-ease((t-.71)/.75);
      for (const [delay,amp] of [[0,1],[.048,.62],[.14,.35],[.34,.3],[.59,.34]]) {
        const p=(t-delay)/1.47;
        if(p<=0) continue;
        const r=9*u + rMax*p*(.52+.64*p);
        // The wipe follows the leading rim, even after a resize.
        if(delay===0)onCrest?.(r,depth,t);
        const intensity=waveHeight*amp*ease(p*22);
        wave(r,depth,(1.6+2*p)*u,intensity,time+delay*5,delay===0||delay===.14);
        if (delay===0 || delay===.59) wave(r*.968,depth,.76*u,intensity*.92,time+delay*5);
      }
      const flash=(1-ease(t/.36));
      glow(0,0,u*145,u*66,'#ffe3a0',flash*.84);
      glow(0,0,u*89,u*17,'#fdffff',flash*.98);
      glint(0,0,u*61,.44*flash*flash,.27);
      impact(t);
    }
    g.restore();
  }

  function clear() {
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,canvas.width,canvas.height);
  }
  function resize() {
    if (destroyed || done) return;
    w=canvas.clientWidth || innerWidth || 1;
    h=canvas.clientHeight || innerHeight || 1;
    dpr=Math.min(devicePixelRatio || 1,2,Math.sqrt(3500000/(w*h)));
    u=Math.min(1.36,Math.max(.63,Math.min(h/810, w/490)));
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    art=artRectangle(canvas,cover);
    draw(performance.now());
  }
  function tick(now) {
    if (done || destroyed || (motion.matches && start===null)) return;
    const age=now-start;
    if (start!==null && age>=(motion.matches ? 260 : 1000*DURATION)) return finish();
    if (start!==null || now-last>=32) {
      draw(now);
      last=now;
    }
    frame=requestAnimationFrame(tick);
  }
  function refresh() {
    if (done || destroyed) return;
    cancelAnimationFrame(frame);
    resize();
    frame=requestAnimationFrame(tick);
  }
  function finish() {
    if (done) return;
    done=true;
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    clear();
    resolve?.();
  }
  function splash(nx=.5,ny=.46) {
    if (destroyed) return Promise.resolve();
    if (promise) return promise;
    promise=new Promise(r=>{resolve=r;});
    x=clamp(nx); y=clamp(ny);
    art=artRectangle(canvas,cover);
    start=performance.now();
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(tick);
    // Also complete in background tabs where animation frames are suspended.
    timeout=setTimeout(finish,motion.matches ? 290 : 1000*DURATION+60);
    return promise;
  }
  function destroy() {
    if (destroyed) return;
    destroyed=true;
    finish();
    resizeObserver?.disconnect();
    window.removeEventListener('resize',resize);
    cover?.removeEventListener('load',resize);
    if (motion.removeEventListener) motion.removeEventListener('change',refresh);
    else motion.removeListener(refresh);
    [canvas.style.width,canvas.style.height]=previousSize;
    canvas.width=canvas.height=1;
    art=null;
  }
  cover?.addEventListener('load',resize);
  window.addEventListener('resize',resize,{passive:true});
  if (motion.addEventListener) motion.addEventListener('change',refresh);
  else motion.addListener(refresh);
  if (typeof ResizeObserver!=='undefined' && canvas.parentElement) {
    resizeObserver=new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement);
  }
  refresh();
  return {splash,destroy};
}
