// Render successive photographic plates as one unstable analogue signal.
// A narrow horizontal tracking fault travels through the scan, never a white flash.
const clamp = n => Math.max(0, Math.min(1,n));
const ramp = n => { const u=clamp(n); return u*u*(3-2*u) };

function snow() {
  const tile=document.createElement('canvas');
  tile.width=384;tile.height=256;
  const g=tile.getContext('2d'), cloud=g.createImageData(tile.width,tile.height);
  for(let i=0;i<cloud.data.length;i+=4){
    const v=14+Math.random()*152;
    cloud.data.set([v*.92,v,v*1.05,255],i);
  }
  g.putImageData(cloud,0,0);
  return tile;
}

export function createSignal({layer,mode,plates,reduced}){
  const canvas=layer.querySelector('canvas');
  const g=canvas.getContext('2d');
  if(!g)return {paint(){},destroy(){}};
  const receiver=document.createElement('canvas'), r=receiver.getContext('2d',{alpha:false});
  const noise=snow(), other=mode==='other';
  let width=0,height=0,edge,previous=-1;
  function size(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,1.75,Math.sqrt(1660000/(w*h)));
    const x=Math.round(w*d),y=Math.round(h*d);
    if(x===width&&y===height)return;
    width=canvas.width=receiver.width=x;
    height=canvas.height=receiver.height=y;
    edge=g.createRadialGradient(x*.5,y*.45,0,x*.5,y*.48,Math.hypot(x,y)*.52);
    edge.addColorStop(0,'rgba(0,3,11,0)');
    edge.addColorStop(.64,'rgba(1,5,9,.11)');
    edge.addColorStop(1,'rgba(0,2,8,.79)');
  }

  function scene(item,opacity){
    if(!item?.image||opacity<=0)return;
    const vertical=width/height<.8;
    const im=item.alternate&&vertical!==(item.image.naturalWidth<item.image.naturalHeight)
      ?item.alternate:item.image;
    const zoom=Math.max(width/im.naturalWidth,height/im.naturalHeight);
    const w=im.naturalWidth*zoom,h=im.naturalHeight*zoom;
    r.globalAlpha=opacity;
    r.drawImage(im,(width-w)*item.focus,(height-h)*.49,w,h);
    r.globalAlpha=1;
  }

  function iris(t,quiet){
    const im=plates[0].image;
    if(!im)return;
    // Two curved lids part, very briefly close, then hold still.
    const open=quiet?1:ramp((t-285)/370)*(1-.97*Math.exp(-(((t-3170)/76)**2)));
    const w=Math.min(width*1.12,height*.86), h=w*im.naturalHeight/im.naturalWidth;
    const y=height*.40;
    r.save();
    r.translate(width/2,y);
    r.beginPath();
    r.moveTo(-.5*w,.035*h);
    r.quadraticCurveTo(0,-h*open*1.14,.5*w,.035*h);
    r.quadraticCurveTo(0,h*open*1.1,-.5*w,.035*h);
    r.closePath();r.clip();
    r.globalAlpha=quiet?1:ramp((t-275)/160);
    r.drawImage(im,-w*.5,-h*.5,w,h);
    r.restore();
  }

  function interference(t,strength) {
    const band=(t*.00108+.24)%1;
    g.fillStyle='#03060a';
    g.fillRect(0,0,width,height);
    const line=Math.max(3,Math.round(height/140));
    // Adjacent lines share a clock. One group loses horizontal lock for
    // part of a second and rolls back into phase with the rest of the frame.
    for(let y=0;y<height;y+=line){
      const v=y/height;
      const loss=Math.exp(-(((v-band)/.038)**2));
      const wave=Math.sin(v*18-t*.012)+.6*Math.sin(v*42+t*.016);
      const shift=width*(.00065*wave+strength*(.023*wave+loss*.112+Math.sin(y+t*.02)*.004));
      const h=Math.min(line,height-y);
      g.drawImage(receiver,0,y,width,h,Math.round(shift),y,width,h);
    }
    g.save();
    g.globalCompositeOperation='screen';
    g.globalAlpha=.16*strength;
    g.drawImage(receiver,Math.round(.034*width*strength),0);
    g.restore();
    for(let i=0;i<3;i++){
      const y=((band+.37*i)%1)*height;
      g.fillStyle='rgba(170,218,224,'+(.02+strength*.25)+')';
      g.fillRect(0,y,width,Math.max(1,height*.0028));
      g.fillStyle='rgba(3,8,14,'+(.06+strength*.38)+')';
      g.fillRect(0,y+height*.005,width,height*.02);
    }
  }

  function paint(t) {
    size();
    if(!width||!height)return;
    const quiet=reduced.matches;
    r.fillStyle=other?'#000000':'#03070b';
    r.fillRect(0,0,width,height);
    let strength=0;
    if(other){
      iris(t,quiet);
      strength=.74*(1-ramp((t-180)/485))+.38*Math.exp(-(((t-3160)/85)**2));
    }else{
      let i=plates.length-1;
      while(i>=0&&plates[i].when>t)i--;
      if(i!==previous){
        previous=i;
        layer.dataset.shot=String(i);
      }
      const at=plates[i];
      if(at){
        const mix=ramp((t-at.when)/(quiet?470:115));
        if(i>0&&mix<1)scene(plates[i-1],1);
        scene(at,mix);
      }
      // Timed to the channel changes in the accompanying sound cue.
      strength=.91*Math.exp(-(((t-425)/183)**2))+.82*Math.exp(-(((t-8540)/177)**2));
      for(const cut of plates.slice(1))strength+=.66*Math.exp(-(((t-cut.when)/100)**2));
    }
    g.clearRect(0,0,width,height);
    const lead=other?1:ramp((t-85)/345);
    if(quiet){
      g.globalAlpha=lead;
      g.drawImage(receiver,0,0);
    }else{
      g.globalAlpha=lead;
      interference(t,strength);
      g.save();
      g.imageSmoothingEnabled=false;
      const scale=Math.max(1.5,width/630);
      g.scale(scale,scale);
      const dx=-Math.floor(Math.random()*noise.width),dy=-Math.floor(Math.random()*noise.height);
      g.globalAlpha=(other ? .033 : .084)+.61*strength;
      for(let x=dx;x<width/scale;x+=noise.width)
        for(let y=dy;y<height/scale;y+=noise.height)g.drawImage(noise,x,y);
      g.restore();
    }
    g.fillStyle=edge;
    g.fillRect(0,0,width,height);
    g.globalAlpha=1;
  }
  function destroy(){canvas.width=canvas.height=receiver.width=receiver.height=1}
  return {paint,destroy};
}
