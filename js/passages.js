import {createWater} from './water.js?v=11';

const duration=1900, full='linear-gradient(#000,#000)';
const {PI,sin,cos,sqrt,pow}=Math;
const unit=x=>Math.max(0,Math.min(1,x));
function ease(a,b,x){
  const t=unit((x-a)/(b-a));
  return t*t*(3-2*t);
}
const fract=x=>x-Math.floor(x);
const seed=n=>fract(sin(n*67.173+21.49)*4387.15);
const pct=x=>(x*100).toFixed(2)+'%';
const stop=(a,p)=>'rgba(0,0,0,'+unit(a).toFixed(3)+') '+pct(p);
const paths={
  2:'M6 9Q15 3 23 8T42 9V37Q33 42 24 37T6 37Z M7 16Q15 11 23 15T41 16 M7 30Q15 25 23 29T41 30 M13 9V11 M22 11V13 M31 13V15 M37 12V14 M13 31V33 M22 32V34 M31 35V37 M37 34V36',
  3:'M3 24H8L11 17L15 32L20 6L25 41L30 12L34 31L38 20L40 24H45',
  4:'M8 39V21A16 16 0 0 1 40 21V39Z M24 6V39 M8 21H40 M4 43H44 M11 21L24 10L37 21',
  5:'M24 22Q10 24 9 15Q10 5 19 9Q25 12 24 22Q24 10 33 9Q43 10 39 18Q35 24 24 22Q40 22 39 32Q36 40 29 36Q24 32 24 22Q24 40 13 37Q4 32 11 25Q14 22 24 22 M21 22a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  6:'M3 21L45 6L29 40L20 30L14 37L15 25Z M15 25L45 6L20 30 M14 37L20 30',
  7:'M21 22A10 10 0 1 1 24 19L43 38L37 44L33 40L36 37L32 33L29 36L25 32L28 29Z M11 14a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0',
  8:'M26 3Q27 18 40 19Q27 20 26 35Q25 20 12 19Q25 18 26 3Z M13 27Q13 35 21 35Q13 36 13 44Q12 36 5 35Q12 35 13 27Z M39 4V12 M35 8H43'
};
function emblem(layer,n){
  const icon=layer.querySelector('.folio svg');
  if(!icon||!paths[n])return ()=>{};
  const old=icon.cloneNode(true), mark=document.createElementNS(icon.namespaceURI,'path');
  mark.setAttribute('d',paths[n]);
  icon.setAttribute('viewBox','0 0 48 48');
  icon.classList.add('passage-mark');
  icon.replaceChildren(mark);
  return ()=>icon.replaceWith(old);
}
function mask(n,t){
  const p=ease(n===7 ? .43 : .19,.86,t);
  if(p<=0)return 'linear-gradient(transparent,transparent)';
  if(p>=1)return full;
  if(n===3){
    const d=.68*p-.18, inside=Math.min(.5,d+.17), join=ease(.75,1,p);
    return 'linear-gradient(90deg,#000 '+pct(d)+','+stop(join,inside)+','+stop(join,1-inside)+',#000 '+pct(1-d)+')';
  }
  if(n===7){
    const d=.61*p;
    return 'linear-gradient(90deg,transparent '+pct(.5-d)+',#000 '+pct(.5-d*.82)+',#000 '+pct(.5+d*.82)+',transparent '+pct(.5+d)+')';
  }
  if(n===4||n===5||n===8){
    const extent=n===4?'81% 104%':'86% 89%';
    const center=n===8?'45% 61%':'50% 62%';
    const d=1.52*p-.26;
    return 'radial-gradient(ellipse '+extent+' at '+center+',#000 '+pct(d)+','+stop(ease(.6,1,p),d+.27)+')';
  }
  const d=1.3*p-.29;
  return 'linear-gradient('+(n===6?'64deg':'178deg')+',#000 '+pct(d)+',transparent '+pct(d+.28)+')';
}
function glow(g,x,y,rx,ry,color,a){
  if(rx<=0||ry<=0||a<.008)return;
  g.save();g.translate(x,y);g.scale(rx,ry);
  const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
  g.globalAlpha*=unit(a);g.fillStyle=grad;g.fillRect(-1,-1,2,2);
  g.restore();
}
function stroke(g,color,width,opacity){
  g.save();g.strokeStyle=color;g.lineWidth=width;g.globalAlpha*=unit(opacity);g.stroke();g.restore();
}
function star(g,x,y,r,color,a){
  if(r<.2)return;
  glow(g,x,y,r*2.7,r*2.7,color,a*.4);
  g.save();g.translate(x,y);g.scale(r*.76,r);
  g.globalAlpha*=unit(a);g.fillStyle=color;g.beginPath();
  g.moveTo(0,-1);
  for(let i=0;i<4;i++){g.quadraticCurveTo(.07,-.07,1,0);g.rotate(PI/2)}
  g.fill();g.restore();
}

// Contact print rolling through the gate, lit from behind the perforations.
function reel(g,w,h,t,s){
  const size=s*.117, speed=1-pow(1-t,2.3);
  g.save();g.translate(w*.5,h*.5);g.rotate(-.021);
  const tint=g.createLinearGradient(-w/2,0,w/2,0);
  tint.addColorStop(0,'#ff7d2c88');tint.addColorStop(.24,'#ffae550e');
  tint.addColorStop(.7,'#cb862c06');tint.addColorStop(1,'#ff9b4166');
  g.fillStyle=tint;g.fillRect(-w*.56,-h*.58,w*1.12,h*1.16);
  const spacing=h*.8;
  for(let y=-h+speed*spacing*1.9;y>-h-spacing;y-=spacing){
    if(y>h*.6)continue;
    g.fillStyle='#180f19aa';g.fillRect(-w*.55,y,w*1.1,size*.63);
    g.fillStyle='#ffdda866';g.fillRect(-w*.55,y,w*1.1,1);
  }
  for(const side of [-1,1]){
    const x=side*(w*.5-1.46*size);
    g.fillStyle='#1e1322be';g.fillRect(x-size,-h*.6,2*size,h*1.2);
    g.fillStyle='#ffe6b890';g.fillRect(x-side*size,-h*.6,1,h*1.2);
    for(let y=-h*.59+fract(speed*spacing*1.9/(1.9*size))*1.9*size;y<h*.6;y+=1.9*size){
      g.beginPath();
      if(g.roundRect)g.roundRect(x-size*.53,y,size*1.06,size*.83,size*.17);
      else g.rect(x-size*.53,y,size*1.06,size*.83);
      g.fillStyle='#efd8b1a3';g.fill();
    }
  }
  for(let i=0;i<7;i++){
    const x=w*(seed(i+33)-.5)+1.4*sin(8*t+i);
    g.fillStyle='#ffe2ae20';g.fillRect(x,-h*.6,.5+seed(i),h*1.2);
  }
  for(let i=0;i<44;i++){
    const x=w*(seed(i+51)-.5), y=h*(fract(seed(i+82)+speed*.72)-.5);
    g.fillStyle=i%6===0?'#2b191cd0':'#ffedc9a0';
    g.beginPath();g.ellipse(x,y,.45+seed(i),.64+seed(i+3)*1.4,i,0,PI*2);g.fill();
  }
  glow(g,-w*.44,h*(.34-.56*t),w*.28,h*.64,'#ffa552',.34);
  g.restore();
}

// Two musical phrases travel through one another with different carrier phases.
function voices(g,w,h,t,s){
  const center=.608*h, progress=ease(.01,.93,t);
  for(const side of [1,-1]){
    const c=side===1?'#96efff':'#ffc6a5';
    const lead=1.15*progress, peak=lead-.149, amp=s*(.19+.12*sin(PI*t));
    g.save();g.translate(side===1?0:w,center);g.scale(side,1);
    for(let line=0;line<5;line++){
      let x=0,y=0;
      const count=Math.max(1,Math.ceil(w*lead/5));
      g.beginPath();
      for(let j=0;j<=count;j++){
        const u=lead*j/count, delta=u-peak;
        const envelope=Math.exp(-delta*delta*48)*(.6+.4*cos(32*delta));
        x=w*u;
        y=side*(s*.063*sin(13*u-t*4)+amp*envelope*sin(46*u-8*t+line*.32+side)+s*.01*line);
        g.lineTo(x,y);
      }
      if(!line){stroke(g,c,9,.075);stroke(g,c,3,.24)}
      stroke(g,line===0?'#faffff':c,line===0?1.45:.87,line===0 ? .91 : .55-line*.067);
      if(!line)star(g,x,y,s*.043,'#fffefa',.85);
    }
    glow(g,peak*w,0,s*.85,s*.41,c,.26);
    g.restore();
  }
  const meeting=sin(PI*ease(.35,.75,t));
  glow(g,w*.5,center,s*.88,s*.045,'#fffbe3',meeting*.8);
  star(g,w*.5,center,meeting*s*.105,'#fffdf0',meeting);
}

// Amber panes and their foreshortened pools of light on the floor.
function home(g,w,h,t,s){
  const a=s*.29, b=s*.24;
  g.save();g.translate(w/2,h*.62);
  const light=ease(.12,.5,t);
  glow(g,0,0,a*3,b*3,'#ff9854',.58*light);
  for(let i=0;i<4;i++){
    const k=ease(.12+i*.09,.35+i*.09,t), x=i%2?a*.046:-a, y=i<2?-b:b*.055;
    g.fillStyle='#0b163c94';g.fillRect(x,y,a*.95,b*.95);
    const beam=g.createLinearGradient(x,y,x+a,y+b);
    beam.addColorStop(0,'#fffde0');beam.addColorStop(1,'#ffb054');
    g.save();g.globalAlpha*=k*.95;g.fillStyle=beam;g.fillRect(x,y,a*.95,b*.95);
    g.restore();
  }
  g.beginPath();g.rect(-a-2,-b-2,a*2+4,b*2+4);g.rect(-a-5,-b-5,a*2+10,b*2+10);
  g.moveTo(-a*1.29,b+6);g.lineTo(a*1.29,b+6);
  stroke(g,'#ffeac3',1.2,.81);
  const floor=g.createLinearGradient(0,b,0,b*3.2);
  floor.addColorStop(0,'#ffcb80a0');floor.addColorStop(1,'#ffcb8000');
  g.globalAlpha*=ease(.33,.65,t);
  for(const side of [-1,1]){
    g.fillStyle=floor;g.beginPath();g.moveTo(side*a*.06,b+6);
    g.lineTo(side*a,b+6);g.lineTo(side*a*2.3,b*3.2);g.lineTo(side*a*.18,b*3.2);g.fill();
  }
  glow(g,0,b+6,a*2.2,b*.3,'#fff1ad',.69);
  for(let i=0;i<17;i++){
    const x=(seed(i)-.5)*a*4,y=b*(1.4-2.5*seed(27+i)-t);
    glow(g,x,y,2.7,2.7,'#ffeda9',.66);
  }
  g.restore();
}

// Hand-drawn sepals around a tiny fertile centre. Open from the middle outwards.
function blossom(g,x,y,r,angle,c){
  if(r<.5)return;
  g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r*.87);
  for(let i=0;i<4;i++){
    g.rotate(PI*.5);
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-.45,-.22,-.67,-.89,-.1,-1.02);
    g.bezierCurveTo(.44,-1.12,.56,-.44,0,0);
    g.fillStyle=i%2?c:'#a3bdeed6';g.fill();
    stroke(g,'#f9f8ff',.043,.86);
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-.1,-.22,-.055,-.7);
    stroke(g,'#f3eaff',.045,.62);
  }
  g.beginPath();g.arc(0,0,.13,0,PI*2);g.fillStyle='#fff6c6';g.fill();g.restore();
}
function shower(g,w,h,t,s){
  const x=w/2,y=h*.617;
  g.beginPath();
  for(let i=0;i<w/15+10;i++){
    const r=seed(i+2), l=s*(.031+.13*r);
    const py=h*(fract(seed(i+1)+t*(1.5+r))*1.2-.1);
    const px=w*(1.18*seed(i)-.04)-py*.14;
    g.moveTo(px,py);g.lineTo(px-l*.14,py+l);
  }
  stroke(g,'#c5e1ff',1,.3);
  glow(g,x,y,s*.86,s*.5,'#bda2ff',.31);
  const colors=['#879ce5ee','#9ac6f9ef','#d4b6ffeb','#b6adffdf','#cbbde6f2'];
  for(let i=24;i>=0;i--){
    const d=sqrt(i/24), a=i*2.39996;
    const k=ease(.06+d*.35,.4+d*.35,t);
    const r=s*(.102+.036*seed(i+8))*k;
    blossom(g,x+cos(a)*d*s*.38,y+sin(a)*d*s*.282,r,a+k*.29,colors[i%5]);
  }
  for(let i=0;i<5;i++){
    const a=i*2.4, k=sin(PI*ease(.39+i*.05,.68+i*.05,t));
    star(g,x+s*.3*cos(a),y+s*.23*sin(a),s*.049*k,'#f7fbff',k);
  }
}
function flight(g,w,h,t,s){
  const p=ease(.025,.96,t), u=s*.17;
  const at=a=>[w*(1.28*a-.15),h*.607+s*(.23*sin(PI*(a*2.84-.39))-.72*a*a+.265)];
  for(let i=0;i<13;i++){
    const a=seed(i)*6.28+4*t;
    const x=fract(seed(i+1)+.36*t)*w, y=h*(seed(i+4)*.84+.36*t-.1)+s*.06*sin(a);
    g.save();g.translate(x,y);g.rotate(a);
    const r=s*(.029+.049*seed(i+13));
    g.scale(r,r*(.24+.75*Math.abs(cos(a))));
    g.beginPath();g.moveTo(-1,0);g.bezierCurveTo(-.33,-.33,.71,-1,1,-.2);
    g.quadraticCurveTo(.94,.17,.66,.22);g.quadraticCurveTo(.39,.64,-1,0);
    g.fillStyle=i%2?'#c7b5ffc7':'#d1ccffd0';g.fill();stroke(g,'#eeebff',.068,.7);g.restore();
  }
  const [x,y]=at(p), [x2,y2]=at(p+.001);
  const from=Math.max(0,p-.61);
  g.beginPath();for(let i=0;i<=74;i++)g.lineTo(...at(from+(p-from)*i/74));
  const tail=g.createLinearGradient(at(from)[0],0,x+.01,0);
  tail.addColorStop(0,'#c7efff00');tail.addColorStop(1,'#f4fff9ee');
  stroke(g,tail,4,.16);
  g.setLineDash([s*.046,s*.038]);stroke(g,tail,1.4,1);g.setLineDash([]);
  glow(g,x,y,u*2.8,u*2.8,'#ade8ff',.27);
  g.save();g.translate(x,y);g.rotate(Math.atan2(y2-y,x2-x));g.scale(u,u);
  g.scale(1,.87+.13*cos(20*t));
  for(const [shape,color] of [
    [[1.28,-.12,-1.15,-.68,-.61,-.02],'#fffdf1'],
    [[1.28,-.12,-.61,-.02,-.46,.5],'#85b4de'],
    [[-.46,.5,-.25,.17,.28,.03],'#6480ad'],
    [[1.28,-.12,-.58,.13,-.88,.7],'#cfecff']
  ]){
    g.beginPath();for(let i=0;i<shape.length;i+=2)g.lineTo(shape[i],shape[i+1]);
    g.closePath();g.fillStyle=color;g.fill();stroke(g,'#fffef3',.027,.89);
  }
  g.restore();
}
function door(g,w,h,t,s){
  const x=w/2, y=h*.622;
  const open=ease(.43,.86,t), half=w*.61*open;
  const light=ease(.21,.5,t)*(1-ease(.69,.9,t));
  const start=y-s*.58, end=y+s*.54;
  // The two lit jambs move at the same rate as the feathered image mask.
  for(const side of [-1,1]){
    const edge=x+side*half*.9;
    glow(g,edge,y,s*.286,s*1.62,'#ffb65c',light*.52);
    const strip=g.createLinearGradient(0,start,0,end);
    strip.addColorStop(0,'#fff2ce00');strip.addColorStop(.64,'#ffedbb');
    strip.addColorStop(.92,'#fff2d7');strip.addColorStop(1,'#fff2d700');
    g.save();g.globalAlpha=light;g.fillStyle=strip;
    g.fillRect(edge-1,0,2,h);g.restore();
  }
  const reach=ease(.04,.41,t), rotating=ease(.31,.56,t);
  const bow=x-s*(.89-.52*reach);
  g.save();g.globalAlpha*=1-ease(.49,.69,t);
  g.translate(bow,y);g.scale(s,s);g.rotate(-.18*(1-reach));
  g.scale(1,.22+.78*Math.abs(cos(PI*rotating)));
  g.beginPath();
  g.arc(0,0,.134,0,PI*2);g.moveTo(.09,0);g.arc(0,0,.09,0,PI*2);
  g.moveTo(.135,-.019);g.lineTo(.558,-.019);g.lineTo(.558,.096);
  g.lineTo(.506,.096);g.lineTo(.506,.045);g.lineTo(.465,.045);
  g.lineTo(.465,.079);g.lineTo(.423,.079);g.lineTo(.423,.019);g.lineTo(.135,.019);
  g.moveTo(.207,-.045);g.lineTo(.207,.042);
  stroke(g,'#ffb66d',.033,.49);stroke(g,'#fff1c5',.011,.99);
  g.restore();
  star(g,x,y,s*.114*sin(PI*ease(.28,.64,t)),'#fffad0',.97);
  glow(g,x,y,s*1.08,s*.65,'#ffcc89',light*.32);
  const fan=g.createLinearGradient(0,end-8,0,h);
  fan.addColorStop(0,'#ffdf8b99');fan.addColorStop(1,'#ffdfa800');
  g.globalAlpha=light;
  g.beginPath();g.moveTo(x-half,end-8);g.lineTo(x+half,end-8);
  g.lineTo(w,h);g.lineTo(-s,h);g.closePath();g.fillStyle=fan;g.fill();
}
function comet(g,w,h,t,s){
  const surface=h*.61, p=1-pow(1-ease(.015,.68,t),1.17);
  const tx=a=>w*(.902-.452*a), ty=a=>h*(.07+.54*a)+s*.098*sin(a*PI);
  const x=tx(p),y=ty(p), tail=Math.max(0,p-.53), after=ease(.63,.94,t);
  for(let i=0;i<26;i++){
    const sx=seed(181+i)*w, sy=h*seed(299+i)*.53;
    const a=.26+.6*(.5+.5*cos(t*8+i*23));
    if(i%5===1)star(g,sx,sy,s*.023,'#eafaff',a);
    else glow(g,sx,sy,2.4,2.4,'#f2ffff',a);
  }
  const beam=g.createLinearGradient(tx(tail),ty(tail),x+.1,y);
  beam.addColorStop(0,'#b8e8ff00');beam.addColorStop(.77,'#cdf9ff99');beam.addColorStop(1,'#fffadf');
  for(let line=-1;line<=1;line++){
    g.beginPath();
    for(let i=0;i<=38;i++){
      const k=tail+(p-tail)*i/38;
      g.lineTo(tx(k),ty(k)+s*.039*line*(1-i/38));
    }
    if(!line){stroke(g,beam,s*.077,.08*(1-after));stroke(g,beam,s*.026,.32*(1-after))}
    stroke(g,beam,line ? .75 : 1.7,(1-after)*(line ? .52 : 1));
  }
  star(g,x,y,s*(.069+.069*ease(.49,.69,t))*(1-after),'#e5fcff',1);
  const arrival=ease(.33,.61,t), extent=ease(.48,.94,t);
  glow(g,x,surface,s*.91,s*.067,'#99e3ff',arrival*.72);
  for(let i=0;i<65;i++){
    const k=seed(i+27), off=seed(i+89)-.5, intensity=pow(.5+.5*sin(i*2.31+t*18),2);
    const rx=x+off*s*(.15+k*1.4)+s*.039*sin(32*t+17*k);
    const ry=surface+h*.36*k*k;
    const a=arrival*intensity*(1-k*.69);
    glow(g,rx,ry,s*(.028+.143*k),.92+2*k,'#c9f0ff',a);
    if(i%11===0)star(g,rx,ry,s*.046*a,'#fff7e7',a);
  }
  for(let i=0;i<3;i++){
    const r=s*(1.57*extent-i*.25);
    if(r<=1)continue;
    g.beginPath();g.ellipse(x,surface,r,r*.095,0,0,PI*2);
    stroke(g,'#cff9ff',1.35,(1-extent)*.63);
  }
}

const artwork={2:reel,3:voices,4:home,5:shower,6:flight,7:door,8:comet};
export function createPassage({chapter,layer,cover,reveal}){
  const canvas=layer.querySelector('canvas'), n=Number(chapter);
  if(n===1){
    const water=createWater(canvas,{cover,onCrest(radius,depth,age){
      const edge=ease(.46,.96,age);
      reveal(edge===1?full:'radial-gradient(ellipse '+radius+'px '+radius*depth+'px at 50% 55%,#000 74%,'+stop(edge,1.25)+')');
    }});
    return {splash:()=>water.splash(.5,.55),destroy:water.destroy};
  }
  const reset=emblem(layer,n);
  const g=canvas.getContext('2d',{alpha:true});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,s,dpr,frame,timer,start,done=false,promise,resolve;
  function size(){
    w=canvas.clientWidth||innerWidth||1;h=canvas.clientHeight||innerHeight||1;
    s=Math.min(w*.36,h*.239,298);
    dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2800000/(w*h)));
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    g.lineJoin=g.lineCap='round';
  }
  function finish(cancel=false){
    if(done)return;
    done=true;
    cancelAnimationFrame(frame);clearTimeout(timer);
    window.removeEventListener('resize',size);
    if(!cancel)reveal(full);
    canvas.width=canvas.height=1;
    reset();resolve?.();
  }
  function draw(now){
    if(done)return;
    const t=unit((now-start)/duration);
    if(t>=1||motion.matches)return finish();
    reveal(mask(n,t));
    g.clearRect(0,0,w,h);g.save();
    artwork[n](g,w,h,t,s);
    g.restore();
    frame=requestAnimationFrame(draw);
  }
  function splash(){
    if(done)return Promise.resolve();
    if(promise)return promise;
    promise=new Promise(r=>{resolve=r});
    if(!g||!artwork[n]||motion.matches){finish();return promise}
    start=performance.now();
    size();
    window.addEventListener('resize',size,{passive:true});
    timer=setTimeout(()=>finish(),duration);
    draw(start);
    return promise;
  }
  return {splash,destroy:()=>finish(true)};
}
