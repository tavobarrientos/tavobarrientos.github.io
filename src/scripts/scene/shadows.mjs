// Project the objects in the Studio painting onto its foreshortened desk.
// Only the lower third needs a shadow buffer. Coordinates match the two themes.
const left=418,top=620,width=1672-left,height=941-top
const {min,max,sin,cos,sqrt,hypot,PI}=Math

function oval(x,y,rx,ry){
  return Array.from({length:16},(_,i)=>{
    const a=i*PI/8
    return [x+rx*cos(a),y+ry*sin(a)]
  })
}

// Clockwise footprints on the desk, with estimated heights above it. A
// top offset is useful for the pencils leaning out of their holder.
function objects(){
  const items=[]
  function add(z,points,weight=1,lean=0){
    let x=0,y=0
    for(const [u,v] of points){x+=u;y+=v}
    x/=points.length;y/=points.length
    const radius=max(...points.map(([u,v])=>hypot(u-x,v-y)))
    const rays=z<37?shortRays:z<80?mediumRays:longRays
    items.push({x,y,z,points,radius,weight,lean,rays})
  }
  // Monitor stand, lamp base and upright.
  add(13,[[1005,647],[1298,641],[1367,652],[1315,671],[1005,656]],.78)
  add(25,oval(1601,687,85,17))
  add(106,oval(1599,672,12,6),.62)
  // Parts tray, solder spool and pencil holder.
  add(25,[[731,670],[792,659],[878,671],[826,685]])
  add(56,oval(862,642,30,6))
  add(88,oval(927,642,37,9))
  add(147,oval(910,642,5,3),.68,-35)
  add(160,oval(923,643,4.5,3),.67,-16)
  add(123,oval(941,642,6,3),.69,23)
  // Keyboard, mouse and ceramic mug.
  add(34,[[945,718],[1009,667],[1328,692],[1299,750]])
  add(41,oval(1397,734,46,13))
  add(99,oval(1536,741,47,11))
  // Handheld, exposed circuit board and game cartridge.
  add(26,[[890,832],[1017,762],[1137,779],[1060,869],[1041,875],[894,851]])
  add(12,[[1125,835],[1182,795],[1241,804],[1201,849]],.87)
  add(16,[[1232,862],[1289,812],[1377,824],[1333,881]])
  return items
}

// Return only the wood and desk mat visible between objects. This mask is
// baked on resize so a moving shadow cannot paint over a key, screen or cup.
function deskMask(w,h,shapes){
  const mask=document.createElement('canvas')
  mask.width=w;mask.height=h
  const c=mask.getContext('2d')
  c.scale(w/width,h/height);c.translate(-left,-top)
  c.fill(shapes.wood)
  c.globalCompositeOperation='destination-out'
  for(const shape of [shapes.bezel,shapes.pens,shapes.spool,shapes.tin,shapes.mouse,
    shapes.cup,shapes.coaster,shapes.keyboard,shapes.consoleTop,shapes.board,shapes.cartridge])c.fill(shape)
  c.lineWidth=11;c.stroke(shapes.handle)
  c.fill(new Path2D(
    'M1003 635L1300 619L1369 639L1367 659L1317 671L1004 655Z'+
    'M1546 648L1647 642L1672 660V698Q1638 707 1582 700Z'+
    'M944 701L1008 648L1330 672L1329 696L1299 750L945 722Z'+
    'M891 819L1014 738L1134 754L1137 779L1059 869Q1053 877 1027 873L893 852Z'+
    'M1124 826L1182 786L1242 795L1241 804L1201 849L1125 836Z'+
    'M1231 849L1290 803L1377 814L1377 826L1334 881L1232 862Z'))
  return mask
}

// A top view of the tapered CRT case. Bake a small set of soft edge
// profiles once, then interpolate between them during flight. No per-frame
// blur, pixel readback, or dependency on canvas filter support.
const levels=8
let profiles
function footprint(t){
  const map=document.createElement('canvas')
  const n=map.width=map.height=128
  const c=map.getContext('2d'),pixels=c.createImageData(n,n)
  const radius=.19+.51*t,blur=.12+1.2*t*t
  for(let j=0;j<n;j++){
    const z=4.6*((j+.5)/n-.5)
    const v=Math.abs(z)-.75+radius
    const halfWidth=.81+.12*max(-.75,min(.75,z))
    for(let i=0;i<n;i++){
      const u=Math.abs(4.6*((i+.5)/n-.5))-halfWidth+radius
      const distance=hypot(max(0,u),max(0,v))+min(max(u,v),0)-radius
      const a=max(0,min(1,.5-distance/(2*blur)))
      const p=(j*n+i)*4
      pixels.data[p+1]=6;pixels.data[p+2]=25
      pixels.data[p+3]=Math.round(255*a*a*(3-2*a))
    }
  }
  c.putImageData(pixels,0,0)
  return map
}

// Project the rig's X and Z axes onto the desk. Its lowest point sets the
// clearance, so even a bank, a spin or a paused drag changes the shadow.
function projectBody(c,b,ox,oy,scale){
  const r=b.r/scale,x=(b.x-ox)/scale,y=(b.y-oy)/scale
  if(!r||x<left-3*r||x>left+width+3*r)return
  const m=b.model?.rig.matrixWorld.elements
  const yaw=b.yaw??0
  const xx=m?.[0]??cos(yaw),xz=m?.[2]??-sin(yaw)
  const zx=m?.[8]??sin(yaw),zz=m?.[10]??cos(yaw)
  const roll=m?.[4]??-sin(b.bank),pitch=m?.[6]??0
  const low=m?max(1.01*m[5],.81*m[5]+.82*Math.abs(m[1])+.71*Math.abs(m[9])):1.01
  const bottom=y+r*low
  const plane=756+.048*(x-1000)
  const gap=max(0,plane-bottom)
  const t=gap/(gap+1.52*r)
  const cx=x-r*roll*.34*(1-t)+.105*t*r*(x-1500)/hypot(x-1500,170)
  const cy=min(909,max(plane,bottom)+.116*r-.052*gap)
  const rx=r*(.92+.61*t+.30*Math.abs(roll))
  const rz=r*(.92+.61*t+.30*Math.abs(pitch))
  const depth=.30+.12*t
  const opacity=.76-.68*t
  const level=t*levels,index=Math.floor(level),mix=level-index
  c.save()
  c.transform(rx*xx,rx*(.065*xx+depth*xz),rz*zx,rz*(.065*zx+depth*zz),cx,cy)
  // Compensate for source-over so the interior stays at the target opacity.
  c.globalAlpha=opacity*(1-mix)/(1-opacity*mix)
  c.drawImage(profiles[index],-2.3,-2.3,4.6,4.6)
  if(mix>0){
    c.globalAlpha=opacity*mix
    c.drawImage(profiles[index+1],-2.3,-2.3,4.6,4.6)
  }
  // The glowing coil softly fills the middle of its own contact shadow.
  // Keep the outer silhouette visible even over a bright desk reflection.
  if(b.power>.002){
    c.globalCompositeOperation='destination-out'
    c.globalAlpha=.50*b.power*(1-t)
    c.drawImage(profiles[levels],-1.45,-1.45,2.9,2.9)
  }
  c.restore()
}

export function agentShadows(canvas,shapes,quality){
  profiles??=Array.from({length:levels+1},(_,i)=>footprint(i/levels))
  const density=min(.62,quality*.86)
  const w=canvas.width=Math.round(width*density),h=canvas.height=Math.round(height*density)
  const base=canvas.getContext('2d'),ground=deskMask(w,h,shapes)
  const layer=document.createElement('canvas'),tops=document.createElement('canvas')
  layer.width=tops.width=w;layer.height=tops.height=h
  const c=layer.getContext('2d'),faces=tops.getContext('2d')
  const rise=19*h/height
  // Lower objects catch the same projection slightly higher than the mat.
  // Leave the upright surfaces and both luminous displays unobstructed.
  faces.scale(w/width,h/height);faces.translate(-left,-top)
  for(const shape of [shapes.keyboard,shapes.consoleTop,shapes.board,shapes.cartridge,shapes.mouse])faces.fill(shape)
  return (bots,ox,oy,scale)=>{
    c.clearRect(0,0,w,h)
    c.save()
    c.scale(w/width,h/height);c.translate(-left,-top)
    for(const bot of bots)projectBody(c,bot,ox,oy,scale)
    c.restore()
    base.clearRect(0,0,w,h)
    base.drawImage(layer,0,0)
    base.globalCompositeOperation='destination-in'
    base.drawImage(ground,0,0)
    base.globalCompositeOperation='source-over'
    c.globalCompositeOperation='destination-in'
    c.drawImage(tops,0,rise)
    c.globalCompositeOperation='source-over'
    base.globalAlpha=.76
    base.drawImage(layer,0,-rise)
    base.globalAlpha=1
  }
}

// The lit edges stay on the contact footprint. The far edges are the top
// silhouette projected away from the light. Joining the two keeps the shadow
// attached even when the emitter passes directly over an object.
function silhouette(c,points,lx,ly,k){
  c.beginPath()
  let previous=-1
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],[u,v]=points[(i+1)%points.length]
    const f=(u-x)*(ly-y)>(v-y)*(lx-x)?k:0
    if(previous!==f)c.lineTo(x+(x-lx)*f,y+(y-ly)*f)
    c.lineTo(u+(u-lx)*f,v+(v-ly)*f)
    previous=f
  }
  c.closePath()
  c.fill()
}

// Fixed samples over the luminous base of the agent. They separate along
// the projection, keeping the contact sharp and the far end soft, without
// a full-scene blur or random motion from frame to frame.
const disk=count=>Array.from({length:count},(_,i)=>{
  const a=i*PI*(3-sqrt(5)),d=sqrt(i/count)
  return [cos(a)*d,sin(a)*d*.58]
})
const shortRays=disk(7),mediumRays=disk(11),longRays=disk(17)

export function deskShadows(canvas,shapes,quality,day){
  const density=min(.54,quality*.76)
  const w=canvas.width=Math.round(width*density),h=canvas.height=Math.round(height*density)
  const base=canvas.getContext('2d')
  const mask=deskMask(w,h,shapes),props=objects()
  const layer=document.createElement('canvas')
  layer.width=w;layer.height=h
  const c=layer.getContext('2d')
  c.scale(w/width,h/height);c.translate(-left,-top)
  c.fillStyle='#020619'
  function clear(){base.clearRect(0,0,w,h)}
  function cast(light,x,surfaceY,altitude,reach,r,power){
    // In this view the light's foot is behind its glossy reflection.
    const foot=surfaceY-.24*altitude-.37*r
    const elevation=116+.65*altitude+.1*r
    const size=32+.54*r
    c.clearRect(left,top,width,height)
    c.globalCompositeOperation='lighter'
    for(const prop of props){
      const dx=prop.x-x,dy=prop.y-foot
      const d=hypot(dx,(prop.y-surfaceY)*1.66)
      const range=reach*1.47+prop.radius*.88
      const proximity=min(1,max(0,(1-d/range)*1.65))
      if(proximity<=.01)continue
      // Bound grazing projections as the light nears the worktop.
      const k=prop.z/hypot(max(35,elevation-prop.z),hypot(dx,dy*1.55,prop.radius)*.51)
      const lx=x-prop.lean*(1+1/k)
      c.globalAlpha=proximity*prop.weight/prop.rays.length
      for(const [u,v] of prop.rays)silhouette(c,prop.points,lx+u*size,foot+v*size,k)
    }
    c.globalAlpha=1
    c.globalCompositeOperation='destination-in'
    c.drawImage(mask,left,top,width,height)
    // Obstruct only this source's colored reflection. A second active agent
    // can still throw its own light into the first agent's shadow.
    light.save()
    light.globalAlpha=.93
    light.globalCompositeOperation='destination-out'
    light.drawImage(layer,left,top,width,height)
    light.restore()
    base.globalAlpha=power*(day ? .29 : .55)
    base.drawImage(layer,0,0)
  }
  return {clear,cast}
}
