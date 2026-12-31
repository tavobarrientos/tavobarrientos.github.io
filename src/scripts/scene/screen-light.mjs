// Approximate a wide, emissive LCD with a row of soft sources, the active
// terminal glyphs, and the bright nodes of the graph. The four RGB lobes
// are evaluated once per rig and sampled with its rotating surface normals.
const {sqrt,exp}=Math
const backlight=[.13,.36,1],code=[.12,.69,1]
const inks=new Map()
export function emission(hex){
  if(!inks.has(hex)){
    // Undo the display's transfer curve before mixing incident colours.
    const n=parseInt(hex.slice(1),16)
    inks.set(hex,[n>>16,(n>>8)&255,n&255].map(v=>(v/255)**2.2))
  }
  return inks.get(hex)
}

// Both the flying cases and the desk receive the same light sources, in
// illustration space. The last flag identifies the sharp, moving highlights.
export function screenSources(activity,add){
  const {opacity,nodes,ink,tx,ty,writing,coverage}=activity
  for(let i=0;i<4;i++)add(1057+129*i,503-i*4,backlight,.13,137,false)
  add(1103,520,code,opacity*(.085+.12*coverage),123,false)
  add(tx,ty,ink,opacity*(writing ? .4 : .65),writing?102:126,true)
  for(const n of nodes){
    // Apply the same shear and half-scale as the SVG in Workflow.
    const u=1245+.5*(n.x-.047*n.y),v=380.8+.5*(n.y-.016*n.x)
    add(u,v,n.ink,n.flux*opacity,106,true)
  }
}

export function screenLight(bots){
  let scale,ox,oy,x,y,r
  const light=new Float32Array(12)
  for(const bot of bots)bot.screen=new Float32Array(12)

  // Horizontal and vertical lobes point right, left, up and down. Broaden
  // the source by the receiver radius to let the near edge catch light first.
  function add(u,v,rgb,flux,reach){
    const dx=u-x,dy=y-v,d2=dx*dx+dy*dy
    const q=d2/((reach+.42*r)**2)
    if(q>=6||flux<=0)return
    const falloff=flux*(1-q/6)**2/((1+q)*(1+q))
    const inv=1/sqrt(d2+(42+.52*r)**2)
    const sx=dx*inv,sy=dy*inv
    for(let i=0;i<3;i++){
      const a=falloff*rgb[i]
      light[i]+=a*(1+sx)**2
      light[i+3]+=a*(1-sx)**2
      light[i+6]+=a*(1+sy)**2
      light[i+9]+=a*(1-sy)**2
    }
  }

  function resize(box,bounds){
    scale=box.width/1672
    ox=box.left-bounds.left;oy=box.top-bounds.top
  }
  function frame(activity,dt){
    if(!scale)return
    for(const b of bots){
      x=(b.x-ox)/scale;y=(b.y-oy)/scale;r=b.r/scale
      light.fill(0)
      screenSources(activity,add)
      // Soften changes in syntax and handoffs. Follow rapid drags directly,
      // including manual movement with the animation clock paused.
      const travel=Math.hypot(x-(b.lx??x),y-(b.ly??y))
      const blend=dt&&b.lx!=null ? 1-exp(-dt*11-travel/28) : 1
      b.lx=x;b.ly=y
      for(let i=0;i<12;i++){
        const value=light[i]/(1+.58*light[i])
        b.screen[i]+=blend*(value-b.screen[i])
        if(b.screen[i]<.0001)b.screen[i]=0
      }
    }
  }
  return {resize,frame}
}
