// Coordinates below belong to the illustration, not the viewport. The camera
// applies the same object-fit crop as #view, even in a narrow portrait window.
const W = 1600, H = 900, tau = 2 * Math.PI;
const {sin, cos, abs, PI} = Math;
const limit = v => Math.min(1, Math.max(0, v));
const smooth = v => { const n = limit(v); return n*n*(3 - 2*n); };
const fraction = n => n - Math.floor(n);
const seed = i => fraction(sin(i * 97.443 + 18.13) * 18822.364);
const pattern = Array.from({length:150}, (_,i) =>
  Array.from({length:6}, (_,j) => seed(i * 6 + j)));

function glow(g, x, y, rx, ry, color, opacity, angle = 0) {
  if (opacity < .004) return;
  g.save();
  g.translate(x,y);
  if (angle) g.rotate(angle);
  g.scale(rx,ry);
  const halo = g.createRadialGradient(0,0,0,0,0,1);
  halo.addColorStop(0,color);
  halo.addColorStop(.39,color + '84');
  halo.addColorStop(1,color + '00');
  g.globalAlpha *= opacity;
  g.fillStyle = halo;
  g.fillRect(-1,-1,2,2);
  g.restore();
}

// A slanted shaft of light with dust drifting into and out of focus.
function dust(g,t,x,y,rx,ry,slant,count=26) {
  const alpha = g.globalAlpha;
  g.fillStyle = '#fff8da';
  for (let i=0;i<count;i++) {
    const [a,b,c,d,e] = pattern[i];
    const phase = t*(.018 + c*.024) + b;
    const v = fraction(phase)*2 - 1;
    const u = a*2 - 1 + .085*cos(phase*9 + 4*d);
    const light = Math.max(0,1 - u*u - v*v);
    const opacity = alpha * light * (.12 + .42*sin(phase*12 + d*8)**4);
    if (opacity<.024) continue;
    const px=x + u*rx + v*slant;
    const py=y + v*ry + 7*sin(t*.56 + i);
    const r=.74 + e*1.85;
    g.globalAlpha=opacity;
    if (r>2.2) glow(g,px,py,r*1.9,r*1.9,'#fff9da',.95);
    else {
      g.beginPath();
      g.ellipse(px,py,r,.71*r,b*tau,0,tau);
      g.fill();
    }
  }
  g.globalAlpha=alpha;
}

// Reflected sunlight breaks into short, imperfectly aligned streaks.
function shimmer(g,t,x,y,rx,ry,count=24,angle=0) {
  const alpha=g.globalAlpha;
  g.fillStyle='#ffffea';
  for(let i=0;i<count;i++) {
    const [a,b,c,d,e] = pattern[i];
    const p=t*(.26 + .34*b) + c;
    const size=sin(fraction(p)*PI)**6;
    if (size<.04) continue;
    const offset=Math.floor(p);
    const u=fraction(a+offset*.38197)*2-1;
    const v=fraction(d+offset*.623)*2-1;
    const px=x + u*rx*(.65+.35*v) + 3*sin(t*1.7 + i);
    const py=y + v*ry + .95*cos(t*2.6 + i);
    const span=(2+e*6)*(.45+.55*size);
    g.globalAlpha=alpha*size*(.38+.48*e);
    g.save();
    g.translate(px,py);
    g.rotate(angle + .09*sin(i*23));
    if (e>.72) glow(g,0,0,span*2.5,span,'#ffefb5',.56);
    g.beginPath();
    g.moveTo(-span,0);
    g.quadraticCurveTo(-1,-.65,0,-1.05);
    g.lineTo(span,0);
    g.lineTo(1,1);
    g.fill();
    g.fillRect(-span*.71,2,span*.58,.68);
    if (e>.9) {
      g.beginPath();
      g.moveTo(-.87,0);g.lineTo(0,-span*.68);g.lineTo(.85,0);g.lineTo(0,span*.68);
      g.fill();
    }
    g.restore();
  }
  g.globalAlpha=alpha;
}

// Restrict the two kinds of rain to the exterior and the glass respectively.
function clip(g,points) {
  g.beginPath();
  for(const [x,y] of points) g.lineTo(x,y);
  g.closePath();
  g.clip();
}
function omit(g,x,y,rx,ry) {
  g.beginPath();
  g.rect(0,0,W,H);
  g.ellipse(x,y,rx,ry,0,0,tau);
  g.clip('evenodd');
}
function streaks(g,t,count,angle,amount) {
  const alpha=g.globalAlpha;
  const wind=angle + .025*sin(t*.79);
  const squall=.74+.19*sin(t*.87)+.07*cos(t*2.3);
  g.strokeStyle='#d7ebff';
  g.lineCap='round';
  for(let i=0;i<count;i++) {
    const [a,b,c,d,e] = pattern[i];
    const p=fraction(t*(.42+.4*c)+b);
    const y=p*980 - 40;
    const x=a*1720 - 60 + (y-450)*wind + 8*sin(t*.8+d*5);
    const len=10+e*42;
    g.globalAlpha=alpha*amount*squall*(.055+.23*d*d)*sin(PI*p);
    g.lineWidth=.64 + c*.78;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x+wind*len,y+len);
    g.stroke();
  }
  g.globalAlpha=alpha;
}

function glass(g,t,x,w,height) {
  const alpha=g.globalAlpha;
  for(let i=0;i<23;i++) {
    const [a,b,c,d,e]=pattern[i];
    const age=fraction(t*(.065+.075*d)+b);
    const r=1.26+1.82*c;
    // A bead sticks briefly to the pane, then accelerates again.
    const y=height*(age-.65*sin(age*tau)/tau);
    const px=x+a*w+2*sin(11*age+e*tau);
    const len=Math.min(110, y)*(.2+.8*sin(age*PI)**3);
    g.globalAlpha=alpha*sin(age*PI)*(.28+.45*e);
    const trace=g.createLinearGradient(px,y-len,px,y);
    trace.addColorStop(0,'#ffffff00');
    trace.addColorStop(1,'#f4fcff78');
    g.strokeStyle=trace;
    g.lineWidth=.7 + .42*c;
    g.beginPath();
    g.moveTo(px-1.4,y-len);
    g.bezierCurveTo(px-2,y-.6*len,px+2.2,y-.26*len,px,y);
    g.stroke();
    g.beginPath();
    g.ellipse(px,y,r,r*1.48,0,0,tau);
    g.fillStyle='#205a7f50';
    g.fill();
    g.strokeStyle='#f7ffffdc';
    g.beginPath();
    g.arc(px,y+.37*r,.86*r,.26,2.5);
    g.stroke();
    g.fillStyle='#ffffffc4';
    g.fillRect(px-.5*r,y-r,.6*r,.6*r);
  }
  g.globalAlpha=alpha;
}

function brightWindow(g,t) {
  g.save();
  // Curtain edges, mullions and the flowers standing in front of the glass.
  clip(g,[[486,0],[1346,0],[1447,627],[329,602]]);
  g.beginPath();
  g.rect(0,0,W,H);
  g.rect(0,175,W,32);
  g.clip('evenodd');
  for(const [x1,x2] of [[659,683],[943,967],[1229,1253]]) {
    g.beginPath();g.rect(0,0,W,H);g.rect(x1,0,x2-x1,H);g.clip('evenodd');
  }
  omit(g,1032,445,219,133);
  omit(g,1041,605,90,109);
  streaks(g,t,131,-.051,.94);
  glass(g,t,350,1080,621);
  g.restore();
}

function porchRain(g,t) {
  g.save();
  // The viewer is under the eaves. Leave the porch floor, pillar and pot dry.
  clip(g,[[168,207],[276,152],[369,68],[669,0],[1600,0],[1600,900],
    [1167,900],[278,776],[308,663],[216,599],[168,537]]);
  streaks(g,t,148,-.198,1.06);
  g.save();
  clip(g,[[384,169],[413,169],[490,462],[201,462]]);
  streaks(g,t,131,-.198,1.24);
  g.restore();
  g.globalAlpha*=.41;
  shimmer(g,t,395,555,42,37,10);
  shimmer(g,t+3,884,572,30,44,9);
  g.restore();
}

// A jacaranda loses whole, tubular blossoms. The narrow end leads as each
// blossom turns, with the blue-violet rim catching light on the upstroke.
function jacaranda(g,t) {
  for(let i=0;i<10;i++) {
    const [a,b,c,d,e]=pattern[i+6];
    const age=t*(.061+d*.054)+b;
    const p=fraction(age);
    const sway=t*(1.21+c*.38)+a*tau;
    const x=78+fraction(c+Math.floor(age)*.412)*1220 + 202*p + 57*sin(sway)+34*sin(t*.82);
    const y=43+716*p-15*cos(sway*1.82);
    const size=.56+.72*e;
    g.save();
    g.translate(x,y);
    g.rotate(-.95+.75*cos(sway)+.35*sin(sway*2));
    g.scale(size,size*(.32+.68*abs(sin(sway*1.3))));
    g.globalAlpha*=smooth(p*6)*smooth((1-p)*4)*(.56+.39*d);
    g.fillStyle=e>.62?'#af91ea':'#9574dd';
    g.beginPath();
    g.moveTo(-8,1);
    g.bezierCurveTo(-3,0,-2,-2,2,-3);
    g.bezierCurveTo(4,-4,5,-6,7,-4);
    g.quadraticCurveTo(10,-2,7,0);
    g.bezierCurveTo(9,4,4,6,2,3);
    g.quadraticCurveTo(-3,1,-8,2);
    g.fill();
    g.fillStyle='#6944a9ae';
    g.beginPath();
    g.ellipse(5.2,-.36,1.8,3.37,.13,0,tau);
    g.fill();
    g.strokeStyle='#e2d1ffdd';
    g.lineWidth=1.07;
    g.beginPath();
    g.moveTo(-6,1);
    g.quadraticCurveTo(.5,-1.5,5,-3.4);
    g.stroke();
    g.restore();
  }
}

// Keep the fixtures steady. Change only the soft glow in the evening air.
function lampHaze(lamps) {
  return (g,t)=>{
    for(const [x,y,size] of lamps) {
      const light=.5+.32*sin(.67*t+x*.002)+.18*cos(.89*t+y*.02);
      glow(g,x,y+size*.15,size,size*.71,'#ffab51',.028+.098*light);
      glow(g,x,y,size*.74,size*.13,'#ffedbd',.031+.124*light);
    }
  };
}

// The small lights stay fixed to the original strings and distant windows.
// Anchors are measured on the illustration once, so no runtime image sampling.
function nightLights(lamps,far=false) {
  return (g,t)=>{
    lamps.forEach(([x,y],i)=>{
      const [a,b,c]=pattern[i];
      const intensity=(.5+.5*sin(t*(.84+.88*b)+a*tau))**4;
      const r=far?6+5*c:18+15*c;
      glow(g,x,y,r,r,'#ffbe78',intensity*(far ? .31 : .25));
      glow(g,x,y,r*.3,r*.3,'#fff2cc',intensity*.42);
    });
  };
}

function club(g,t) {
  // The two lilac spots cross on the boards. Keep the microphone still.
  const warmth=(1+cos(t*.71))/2;
  for(const [x,tilt] of [[421,-.38],[1202,.38]]) {
    const power=.5+.5*sin(t*.93 + tilt*4);
    glow(g,x,94,102,64,'#e8cfff',.1+.16*power);
    glow(g,x-tilt*217,300,112,313,'#ba96fe',.07+.13*power,tilt);
    dust(g,t,x-tilt*314,323,132,252,-tilt*254,25);
  }
  glow(g,809,98,134,62,'#ffc397',.08+.17*warmth);
  glow(g,805,535,290,34,'#ffc691',.1+.18*warmth);
}

function dusk(g,t) {
  dust(g,t,844,424,549,294,-174,52);
  glow(g,892+19*sin(t*.45),279,408,208,'#ffddae',.038+.029*sin(t*.88));
}

function eveningSky(g,t) {
  for(let i=0;i<22;i++){
    const [a,b,c,d]=pattern[i];
    const brightness=.58*(.5+.5*sin(t*(.8+c)+tau*d))**3;
    glow(g,275+1028*a,32+232*b,2.8,2.8,'#eff7ff',brightness);
  }
}

const scenes = {
  'cinema/audience':(g,t)=>dust(g,t,788,278,402,241,-92,46),
  'cinema/sleeve':(g,t)=>{
    glow(g,174,77,259,165,'#ffc28f',.1+.1*sin(t));
    glow(g,1454,72,326,212,'#c89af8',.1+.1*cos(t*.85));
    dust(g,t,636,476,535,326,-155,46);
  },
  'cinema/hello':dusk,
  'cinema/sprint':dusk,
  'cinema/hello-tall':dusk,
  'cinema/sprint-tall':dusk,
  'cinema/nearby':jacaranda,
  'cinema/nearby-tall':jacaranda,
  'cinema/afterglow':eveningSky,
  'cinema/glance':eveningSky,
  'cinema/porch':lampHaze([[556,427,99],[839,480,66],[1006,329,75]]),
  'cinema/umbrella':(g,t)=>{
    g.save();
    clip(g,[[0,0],[516,0],[439,424],[294,603],[244,900],[0,900]]);
    streaks(g,t,103,-.08,.97);
    shimmer(g,t,214,572,159,42,28);
    g.restore();
  },
  'cinema/summer-rain':(g,t)=>{
    streaks(g,t,129,-.11,1.01);
    shimmer(g,t,658,417,320,155,46,-.02);
  },
  'cinema/tide':(g,t)=>shimmer(g,t,1366,301,242,178,43,.08),
  'cinema/waves':(g,t)=>shimmer(g,t,798,279,227,274,58,-.098),
  'cinema/coastline':(g,t)=>shimmer(g,t,959,386,104,87,33),
  'cinema/stars':(g,t)=>dust(g,t,767,294,612,181,-103,35),
  'cinema/boxes':(g,t)=>dust(g,t,596,423,305,267,-236,39),
  'cinema/breakfast':(g,t)=>dust(g,t,793,306,352,264,-179,29),
  'cinema/endless':(g,t)=>dust(g,t,926,403,511,305,-132,40),
  'california/lights':nightLights([
    [63,478],[154,601],[175,495],[177,362],[193,205],[301,100],[316,553],
    [332,206],[444,408],[475,242],[555,476],[573,268],[649,428],[750,500],
    [760,198],[771,303],[772,666],[881,344],[913,537],[1026,550],[1031,95],
    [1107,458],[1179,631],[1264,323],[1270,468],[1299,581],[1498,269],
    [1500,423],[1516,656],[1516,553]
  ]),
  'california/valley':nightLights([
    [488,317],[526,364],[546,294],[616,327],[688,299],[736,363],[754,291],
    [836,411],[852,290],[910,359],[945,274],[1025,286],[1028,400],[1114,284],
    [1128,369],[1166,462],[1202,338],[1250,468],[1308,322],[1367,329],
    [1374,402],[1424,288],[1467,337],[1555,327]
  ],true),
  'california/window':(g,t)=>{
    g.save();
    // Curtain, pothos, cup and the windowsill all sit inside the pane.
    clip(g,[[421,0],[1551,0],[1551,706],[321,706],[321,558],[251,514],[251,404],[350,198]]);
    omit(g,449,726,96,76);
    streaks(g,t,105,-.052,.63);
    glass(g,t,264,1265,710);
    g.restore();
  },
  'california/vista':lampHaze([
    [205,62,45],[268,113,50],[487,81,51],[597,35,52],[729,47,47],[881,10,51]
  ]),
  'california/shop':lampHaze([
    [299,142,81],[363,141,85],[1546,309,59],[1584,308,59],
    [431,403,56],[597,407,55],[746,410,57],[908,413,56],[1071,417,55],[1249,421,54]
  ]),
  'california/lot':lampHaze([
    [207,130,82],[271,131,82],[1405,137,79],[1462,137,79],
    [465,280,48],[496,280,48],[1083,281,48],[1112,281,48],
    [608,354,26],[972,353,26],[792,399,48]
  ]),
  'california/lot-portrait':lampHaze([
    [187,360,76],[261,360,76],[1388,364,76],[1454,364,76],
    [452,415,46],[487,415,46],[1076,415,46],[1111,415,46],
    [598,438,27],[977,438,27],[790,456,45]
  ]),
  'california/royce':(g,t)=>dust(g,t,473,366,281,268,209,35),
  'california/powell':(g,t)=>dust(g,t,1114,381,256,269,-229,33),
  'california/jacaranda':jacaranda,
  'california/palms':(g,t)=>dust(g,t,594,485,355,264,193,33),
  'california/citrus':(g,t)=>dust(g,t,624,525,360,233,201,35),
  'california/poppies':(g,t)=>dust(g,t,640,590,449,140,44,27),
  'california/college':(g,t)=>dust(g,t,549,412,286,228,194,25),
  'california/commencement':(g,t)=>dust(g,t,436,274,186,213,217,28),
  'california/kitchen':(g,t)=>dust(g,t,604,393,253,203,-167,32),
  'california/rubidoux':(g,t)=>dust(g,t,433,462,245,179,96,22),
  'california/showers':porchRain,
  'california/pier':(g,t)=>{
    g.save();
    // Keep glints on the surf, clear of the hut, pilings and the dry sand.
    clip(g,[[792,483],[1516,455],[1600,440],[1600,622],[792,541]]);
    shimmer(g,t,1220,524,384,42,36,.016);
    shimmer(g,t+5,1502,475,99,27,20,-.012);
    g.restore();
  },
  'california/water':(g,t)=>{
    g.save();
    g.globalAlpha*=.28;
    shimmer(g,t,1015,563,18,39,16);
    shimmer(g,t+2,652,576,72,16,12);
    g.restore();
  },
  'art/rain':brightWindow,
  'art/club':club,
  'art/lake':(g,t)=>{
    shimmer(g,t,326,323,201,114,15,-.19);
    shimmer(g,t+2,1294,621,262,206,32,-.15);
    shimmer(g,t+5,756,470,204,139,9,-.13);
  },
  'art/bouquet':(g,t)=>dust(g,t,955,308,397,293,-249,39),
  'art/violet':(g,t)=>dust(g,t,688,321,603,276,-159,31),
  'art/empty':(g,t)=>dust(g,t,693,480,354,318,-271,46),
  'art/lived':(g,t)=>dust(g,t,758,504,323,282,-301,49),
  'art/field':(g,t)=>dust(g,t,607,683,430,127,-42,28),
  'art/supper':(g,t)=>dust(g,t,731,251,187,185,0,21),
  'california/florist':(g,t)=>dust(g,t,795,437,326,346,-226,47)
};

function sceneKey(url) {
  return String(url || '').split(/[?#]/)[0].match(/(?:^|\/)((?:art|california|cinema)\/[\w-]+)\.\w+$/)?.[1] || '';
}

export function createAtmosphere(container) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', {alpha:true});
  if (!g) return {show(){},destroy(){}};
  const root = container.closest('#stage') || container.parentElement;
  const view = root?.querySelector('#view');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  canvas.width=canvas.height=1;
  container.append(canvas);
  let previous, current, lastKey, width, height, frame, timer, previousTick;
  let clock=0, transition=0, duration=1.32, inView=true, disposed=false;

  function illustration(key) {
    return view && Array.from(view.querySelectorAll('img')).find(node=>sceneKey(node.dataset.art || node.src)===key);
  }

  function camera(layer) {
    if (!layer) return;
    const img = illustration(layer.key);
    if (img?.naturalWidth) {
      layer.aspect=img.naturalWidth / img.naturalHeight;
      const style=getComputedStyle(img);
      layer.insets=parseFloat(style.paddingBottom)/img.clientHeight || 0;
      const position=style.objectPosition.split(' ');
      layer.x=parseFloat(position[0])/100;
      layer.y=parseFloat(position[1])/100;
    }
    const vh=height*(1-(layer.insets||0));
    const w=Math.max(width,vh*layer.aspect), h=w/layer.aspect;
    layer.transform=[w/W,0,0,h/H,(width-w)*layer.x,(vh-h)*layer.y];
  }

  function cancel() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    previousTick=0;
  }
  function sleep() {
    cancel();
    // Dropping the backing store also clears any remaining light or rain.
    if (canvas.width>1 || canvas.height>1) canvas.width=canvas.height=1;
  }
  function paint(layer,alpha) {
    if(!layer || alpha<.001)return;
    g.setTransform(...layer.transform);
    g.globalAlpha=alpha;
    layer.draw(g,clock);
  }
  function tick(now) {
    if (disposed || document.hidden || motion.matches) return sleep();
    const dt=previousTick?Math.min(.11,(now-previousTick)/1000):0;
    previousTick=now;
    clock+=dt;
    transition+=dt;
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,width,height);
    if (previous) {
      const opacity=previous.initial*(1-smooth(transition/.96));
      if (opacity<.001) previous=null;
      else paint(previous,opacity);
    }
    if (current) {
      current.alpha=smooth(transition/duration);
      paint(current,current.alpha);
    }
    if (!current && !previous) return sleep();
    // Don't wake at the native refresh rate of a 120 Hz phone.
    timer=setTimeout(()=>{frame=requestAnimationFrame(tick)}, 33);
  }

  function refresh() {
    if (disposed) return;
    cancel();
    if ((!current && !previous) || !inView || motion.matches || document.hidden ||
        container.closest('[hidden],#stage.ended') || !container.clientWidth || !container.clientHeight ||
        getComputedStyle(container).visibility!=='visible') return sleep();
    const w=container.clientWidth,h=container.clientHeight;
    const dpr=Math.min(window.devicePixelRatio || 1,1.5,Math.sqrt(1700000/(w*h)));
    width=Math.max(1,Math.round(w*dpr));
    height=Math.max(1,Math.round(h*dpr));
    if (canvas.width!==width) canvas.width=width;
    if (canvas.height!==height) canvas.height=height;
    camera(previous);
    camera(current);
    frame=requestAnimationFrame(tick);
  }

  function show(url) {
    if (disposed) return;
    const key=sceneKey(url);
    if (lastKey===key)return;
    lastKey=key;
    if (current) {
      current.initial=current.alpha;
      previous=current;
    } else if (previous) previous.initial*=1-smooth(transition/.96);
    transition=0;
    duration=key.startsWith('california/lot')?2.16:key==='art/club'||key==='art/bouquet'?1.85:1.32;
    const draw=scenes[key];
    current = draw ? {key,draw,alpha:0,aspect:W/H,x:.5,y:.5} : null;
    refresh();
  }

  const mutations=new MutationObserver(refresh);
  const attributes={attributes:true,attributeFilter:['class','hidden','style']};
  mutations.observe(container,attributes);
  if (root) mutations.observe(root,attributes);
  if (view) mutations.observe(view,{childList:true});
  view?.addEventListener('load',refresh,true);
  const resize=window.ResizeObserver && new ResizeObserver(refresh);
  resize?.observe(container);
  const intersection=window.IntersectionObserver && new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    refresh();
  });
  intersection?.observe(container);
  window.addEventListener('resize',refresh,{passive:true});
  document.addEventListener('visibilitychange',refresh);
  if (motion.addEventListener) motion.addEventListener('change',refresh);
  else motion.addListener(refresh);

  function destroy() {
    if(disposed)return;
    disposed=true;
    sleep();
    mutations.disconnect();
    resize?.disconnect();
    intersection?.disconnect();
    view?.removeEventListener('load',refresh,true);
    window.removeEventListener('resize',refresh);
    document.removeEventListener('visibilitychange',refresh);
    if (motion.removeEventListener) motion.removeEventListener('change',refresh);
    else motion.removeListener(refresh);
    canvas.remove();
  }
  return {show,destroy};
}
