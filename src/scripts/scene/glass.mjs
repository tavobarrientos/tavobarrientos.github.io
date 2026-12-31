// The live LCD is made of a painted background, this reflection pass, and
// the vector terminal and graph in front. All use the same desk coordinates.
const left=980,top=380,width=544,height=220
const {min,max,round}=Math

function coating(canvas){
  const mask=document.createElement('canvas')
  mask.width=canvas.width;mask.height=canvas.height
  const c=mask.getContext('2d')
  c.scale(mask.width/width,mask.height/height)
  c.translate(-left,-top)
  // Cap the combined reflection, even when two agents overlap. Allow more
  // glint on the workflow side than behind the syntax-highlighted code.
  const tint=c.createLinearGradient(990,0,1510,0)
  for(const [x,alpha] of [[0,.05],[.51,.056],[.59,.102],[1,.122]]){
    tint.addColorStop(x,'rgba(255,255,255,'+alpha+')')
  }
  c.fillStyle=tint
  c.fill(new Path2D('M1003 420L1515 388L1506 593L986 584Z'))
  return mask
}

export function monitorGlass(desk,bots){
  const canvas=desk.querySelector('.monitor-glass')
  const c=canvas.getContext('2d')
  let mask,scale,ox,oy,previous=-1,painted=false
  function resize(box,bounds){
    scale=box.width/1672
    ox=box.left-bounds.left;oy=box.top-bounds.top
    // A small backing surface gives the soft focus of a coated display.
    const density=max(.3,min(.62,scale*.62))
    canvas.width=round(width*density)
    canvas.height=round(height*density)
    c.scale(canvas.width/width,canvas.height/height)
    c.translate(-left,-top)
    mask=coating(canvas)
    previous=-1;painted=false
  }

  // Sample the live render in the same frame, before WebGL discards its
  // drawing buffer. The CPU renderer already has an isolated canvas per rig.
  function frame(t,force,space,w,h){
    if(!scale||(!force&&t-previous<.032))return
    previous=t
    if(painted)c.clearRect(left,top,width,height)
    painted=false
    for(const b of bots){
      if(!b.r)continue
      const x=(b.x-ox)/scale,y=(b.y-oy)/scale,r=b.r/scale
      const inside=min(x-1003+.104*(y-420),1515-x-.044*(y-388),
        y-420+.0625*(x-1003),584+.017*(x-986)-y)
      const overlap=min(1,(inside/r+1.1)/1.18)
      if(overlap<=.035)continue
      const source=b.view?.canvas||space||b.el.querySelector('img')
      if(!source?.width||('naturalWidth' in source&&!source.naturalWidth))continue
      // The virtual image sits behind the angled pane. Its smaller scale
      // and off-axis position let it move past the body in the foreground.
      const cx=1250+.86*(x-1250)-1.04*r-13
      const cy=492+.80*(y-492)-.24*r
      const size=r*.72
      if(cx+1.5*size<left||cy+1.5*size<top)continue
      const f=overlap*overlap*(3-2*overlap)
      c.save()
      c.globalAlpha=f*(.88+.12*b.power)
      c.transform(-size,.031*size,-.058*size,.95*size,cx,cy)
      if(source===space){
        const sx=source.width/w,sy=source.height/h
        // Sample only the agent's neighborhood, never the hero or the text.
        c.beginPath()
        c.roundRect(-1.33,-1.46,2.66,2.8,.54)
        c.clip()
        c.drawImage(source,(b.x-b.r*1.5)*sx,(b.y-b.r*1.5)*sy,3*b.r*sx,3*b.r*sy,-1.5,-1.5,3,3)
      }else{
        c.drawImage(source,-2,-2,4,4)
      }
      c.restore()
      painted=true
    }
    if(!painted)return
    c.globalCompositeOperation='destination-in'
    c.drawImage(mask,left,top,width,height)
    c.globalCompositeOperation='source-over'
  }
  return {resize,frame}
}
