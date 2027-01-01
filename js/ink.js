// The graphite strokes are vector paths, so even very small fractions stay sharp.
// Each beat can also be read on its own after a jump from the transcript.
const ns='http://www.w3.org/2000/svg';
function node(tag,parent,properties={}) {
  const el=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(properties))el.setAttribute(k,v);
  parent?.append(el);
  return el;
}
const marks={
  0:[25,'M15 1C6 -1 1 14 2 25C3 40 20 36 22 12Q23 0 14 1'],
  1:[16,'M1 9Q8 5 12 1L7 34'],
  ',':[10,'M6 30Q6 36 1 41'],
  '×':[29,'M5 7Q12 18 22 28 M26 6L3 29'],
  '=':[32,'M1 13L30 11 M0 23L29 21']
};
const heart='M18 33C14 27 -5 17 1 6Q8 -3 18 9C26 -5 41 0 36 12Q33 20 18 33Z';

export function jot(paper,step,previous) {
  const sheet=node('svg',null,{viewBox:'0 0 1024 418','class':'jot','data-ink':step,'aria-hidden':'true'});
  const page=node('g',sheet,{transform:'rotate(-2 512 209)'});
  let ink=page;
  const {counts,labels}=paper;
  // Draw only newly added strokes. Static history, rotation and backtracking
  // must never require the reader to wait for the whole calculation.
  let ms=previous==null?520:0;
  const forward=previous==null ? (step===0? -1:step) : previous<=step?previous:step;
  function stroke(parent,d,at,duration=90,attributes={}){
    const path=node('path',parent,{d,...attributes});
    if(at>forward){
      path.setAttribute('pathLength','1');
      path.style.animation='pencil '+duration+'ms '+ms+'ms ease-out both';
      ms+=Math.round(duration*.78);
    }
    return path;
  }
  function pen(text,x,y,at,scale=1,color='currentColor'){
    const row=node('g',ink,{transform:'translate('+x+' '+y+') scale('+scale+')',stroke:color});
    let pos=0;
    for(const c of String(text)){
      const [w,d]=marks[c];
      const tilt=Math.round(3*Math.cos(x+pos));
      stroke(row,d,at,85,{transform:'translate('+pos+' '+Math.sin(pos+y)+') rotate('+tilt+' 12 18)'});
      pos+=w+2;
    }
  }
  function fraction(x,y,at,corrected=false){
    const color=corrected?'#b3434c':'currentColor';
    pen(corrected?'10':'1',x-(corrected?19:7),y-36,at,.84,color);
    stroke(ink,'M'+(x-26)+' '+y+' l53 -2',at,105,{stroke:color});
    pen('10',x-21,y+5,at,.84,color);
  }
  function caption(n,y,at){
    const item=node('text',page,{x:923,y});
    item.textContent=labels[n];
    if(at>forward)item.style.animation='dissolve .35s '+ms+'ms ease both';
  }
  const count=i=>counts[i].toLocaleString('en-US');
  pen(count(0),23,56,0);
  if(step>=1){
    pen('×',264,56,1);fraction(333,73,1);
    pen('×',392,56,1);fraction(461,73,1);
    if(step===1){pen('=',523,56,1);pen(count(2),585,56,1)}
  }
  if(step>=2){
    pen('×',520,56,2);fraction(589,73,2);
    pen('=',653,56,2);pen(count(3),715,56,2);
    caption(0,82,2);
  }
  // Indent shorter lines so the equals signs and marginalia line up.
  ink=node('g',page,{transform:'translate(130 0)'});
  if(step>=3){
    pen(count(3),136,161,3);
    pen('×',264,161,3);fraction(333,178,3);
    pen('×',392,161,3);fraction(461,178,3);
    pen('=',523,161,3);pen(count(5),585,161,3);
    caption(1,187,3);
  }
  if(step>=4){
    pen(count(5),188,267,4);
    pen('×',264,267,4);fraction(333,284,4);
    pen('=',523,267,4);pen(count(6),585,267,4);
    caption(2,293,4);
  }
  if(step>=6){
    const red={stroke:'#b3434c','stroke-width':4};
    stroke(ink,'M295 322 Q336 275 374 239 M300 315L376 246',6,285,red);
    fraction(432,284,6,true);
    stroke(ink,'M571 309L607 259',6,135,red);
    pen(count(5),624,265,6,1.05,red.stroke);
    stroke(ink,'M670 256C622 236 588 311 641 315S705 245 651 257',6,280,red);
  }
  if(step>=3)for(let i=0;i<10;i++){
    const show=(step===4&&i===0)||step>=5;
    const icon=node('g',page,{transform:'translate('+(237+i*57)+' '+(359+3*Math.sin(i*2))+') rotate('+(i%2?4:-7)+' 18 18)'});
    const attrs={stroke:show?'#b54154':'#796270','stroke-width':2.75,fill:show?'#c95564':'none',opacity:show ? .94 : step===3 ? .69 : .26};
    if((step===5&&forward===4&&i)||(step===3&&forward<3))icon.style.animation='warm-heart .38s '+(ms+65*i)+'ms both';
    node('path',icon,{...attrs,d:heart});
  }
  return sheet;
}
