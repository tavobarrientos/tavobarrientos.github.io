import {design, pose} from './model.mjs'
import {renderer} from './renderer.mjs'
import {rest} from './software.mjs'
import {signals} from './signals.mjs'

const {min,max,hypot,cos,sin,abs,exp,PI}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const linear=(a,b,q)=>a+(b-a)*q
const motionQuery='(prefers-reduced-motion: reduce)'

// Returns a function that stops the scene and frees its GPU context.
export function start(stage){
  const get=q=>stage.querySelector(q),fleet=get('.fleet'),toggle=get('#motion')
  const space=get('.space')
  const reduce=matchMedia(motionQuery)
  const life=new AbortController(),{signal}=life
  let paused=reduce.matches||'paused' in stage.dataset,visible=true,raf=0,last=0,t=0,w,h,portrait,view
  const room=document.documentElement.dataset
  const dimming=()=>room.lamp==='off' ? (room.theme==='light' ? .36 : 1) : 0
  let shade=dimming(),targetShade=shade
  const bots=Array.from(stage.querySelectorAll('.agent'),(el,i)=>({
    el,i,r:0,x:0,y:0,vx:0,vy:0,lift:0,flash:0,power:0,working:false,drag:null,
    yaw:rest[i][0],pitch:rest[i][1],bank:rest[i][2],eye:[0,0,1],
    nextBlink:2.75+i*1.14,boost:0,model:null
  }))
  const visual=signals(get('.signal'),bots)
  const pointer={x:0,y:0,here:false}
  const showPaused=()=>{
    toggle.title=paused?'Play animation':'Pause animation'
    toggle.setAttribute('aria-label',toggle.title)
    stage.classList.toggle('paused',paused)
  }
  const measure=()=>{
    w=stage.clientWidth;h=stage.clientHeight
    if(!w||!h)return
    for(const b of bots){
      b.r=b.el.offsetWidth*.5
      b.ox=b.el.offsetLeft;b.oy=b.el.offsetTop
      b.x=b.ox;b.y=b.oy
      b.vx=b.vy=0
      if(b.drag&&b.el.hasPointerCapture(b.drag.id))b.el.releasePointerCapture(b.drag.id)
      b.drag=null
      b.el.classList.remove('held')
    }
    portrait=bots[0].ox<w*.57
    view?.resize(w,h);visual.resize(w,h,portrait)
    draw(true)
  }
  function confine(b){
    const gap=b.r*1.09
    const bounds=[['x','vx',gap,w-gap],['y','vy',gap+45,h-gap-46]]
    for(const [key,v,lo,hi] of bounds){
      if(b[key]<lo||b[key]>hi){
        b[key]=clamp(b[key],lo,hi)
        if(!b.drag)b[v]*=-.58
      }
    }
  }
  function collide(a,b){
    const dx=b.x-a.x,dy=b.y-a.y,dist=max(.01,hypot(dx,dy))
    const overlap=(a.r+b.r)*1.13-dist
    if(overlap<=0)return
    const nx=dx/dist,ny=dy/dist
    const ma=a.drag?0:1/(a.r*a.r),mb=b.drag?0:1/(b.r*b.r)
    if(!ma&&!mb)return
    const wa=ma/(ma+mb),wb=1-wa
    a.x-=nx*overlap*wa;a.y-=ny*overlap*wa
    b.x+=nx*overlap*wb;b.y+=ny*overlap*wb
    const impulse=min(2700,max(0,((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*1.68))
    if(impulse>330)a.flash=b.flash=1
    a.vx-=nx*impulse*wa;a.vy-=ny*impulse*wa
    b.vx+=nx*impulse*wb;b.vy+=ny*impulse*wb
  }
  function advance(dt){
    t+=dt
    if(shade!==targetShade){
      shade=linear(shade,targetShade,1-exp(-dt*12))
      if(abs(targetShade-shade)<.001)shade=targetShade
    }
    for(const b of bots){
      const {r,i}=b
      b.flash=max(0,b.flash-dt*1.34)
      b.boost=max(0,b.boost-dt*.92)
      // All lengths are CSS pixels. Lift balances gravity around the moving
      // formation. Under-damped springs preserve a little momentum on release.
      const phase=t*(1.14+.097*i)+i*2.63
      const air=r*(i?.18:.112)
      const bias=b.ox+air*sin(.81*phase)+air*.36*cos(1.6*phase)
      const level=b.oy+air*cos(1.39*phase)+air*.32*sin(2.1*phase)-.065*r*b.power
      if(!b.drag){
        const pull=19+i*1.65,gravity=440,thrust=gravity+(b.y-level)*pull
        b.vx+=(pull*(bias-b.x)-5.4*b.vx)*dt
        b.vy+=(gravity-thrust-5.4*b.vy)*dt
        b.x+=b.vx*dt;b.y+=b.vy*dt
      }
    }
    collide(bots[0],bots[1]);collide(bots[0],bots[2]);collide(bots[1],bots[2])
    for(const b of bots){
      confine(b)
      const {x,y,r,i}=b
      const gx=pointer.x-x,gy=pointer.y-y
      const range=pointer.here?clamp(1-hypot(gx,gy)/max(.57*w,4.5*r),0,1):0
      // Glance at the workflow while working. A drag or nearby pointer
      // always takes priority over the glance.
      const target=visual.monitor
      const attention=target&&!b.drag&&!b.boost?b.power*(1-range)*.42:0
      const dx=clamp(gx/r,-1,1)*range+(attention?attention*clamp((target.x-x)/(2*r),-1,1):0)
      const dy=clamp(gy/r,-1,1)*range+(attention?attention*clamp((target.y-y)/(2*r),-1,1):0)
      const k=1-exp(-dt*7.1),wave=t*1.5+i*6.8
      b.yaw=linear(b.yaw,rest[i][0]+.094*sin(wave*.63)+dx*.51+clamp(b.vx/(r*21),-.42,.42),k)
      b.pitch=linear(b.pitch,rest[i][1]+.065*sin(wave)+dy*.29+clamp(b.vy/(r*30),-.19,.19),k)
      b.bank=linear(b.bank,rest[i][2]+.069*cos(wave*.71)-.104*dx-clamp(b.vx/(r*16),-.55,.55),k)
      b.lift=linear(b.lift,clamp(b.vy/(r*2),-1,1)+(b.drag?1:0),k)
      b.eye[0]=linear(b.eye[0],dx*.112+sin(wave*.45)*.035,k)
      b.eye[1]=linear(b.eye[1],-dy*.082+cos(wave*.61)*.014,k)
      if(t>b.nextBlink+.115)b.nextBlink=t+3.5+2.64*abs(sin(t*2.64+i*3.17))
      b.eye[2]=clamp(abs(t-b.nextBlink)*11,.095,1)
    }
  }
  function draw(force){
    for(const b of bots){
      const dx=b.x-b.ox,dy=b.y-b.oy
      b.el.style.transform='translate3d('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px,0) translate(-50%,-50%)'
      if(b.model){
        const roll=b.boost?PI*(1-cos(PI*b.boost)):0
        pose(b.model,b.yaw+roll,b.pitch,b.bank,b.lift,t)
      }
    }
    visual.frame(t,force||paused)
    view?.frame(w,h,t,force||paused,shade)
    visual.reflect(t,force||paused,view?space:null)
  }
  function animate(now){
    raf=0
    if(paused||!visible||document.hidden)return
    let elapsed=last?clamp((now-last)/1000,0,.065):.016
    last=now
    // Bounded substeps keep contact and spring forces stable on slow phones.
    while(elapsed>0){
      const dt=min(.008333,elapsed)
      advance(dt);elapsed-=dt
    }
    draw(false)
    raf=requestAnimationFrame(animate)
  }
  function playback(){
    if(raf)cancelAnimationFrame(raf)
    raf=0;last=0
    if(!signal.aborted&&!paused&&visible&&!document.hidden)raf=requestAnimationFrame(animate)
  }
  function reset(){
    stage.classList.remove('used')
    for(const b of bots){
      if(b.drag&&b.el.hasPointerCapture(b.drag.id))b.el.releasePointerCapture(b.drag.id)
      b.drag=null;b.el.classList.remove('held')
      b.vx=b.vy=b.boost=b.lift=0
      b.x=b.ox;b.y=b.oy
      ;[b.yaw,b.pitch,b.bank]=rest[b.i]
      b.eye=[0,0,1];b.flash=paused?0:.94
      b.nextBlink=t+2.75+b.i*1.14
    }
    pointer.here=false
    draw(true)
  }
  function activate(b,x=0,y=-1,spin=false){
    stage.classList.add('used')
    if(paused){
      b.x+=x*b.r*.37;b.y+=y*b.r*.37;confine(b);draw(true)
    }else{
      b.vx=x*b.r*6.85;b.vy=y*b.r*5.5;b.flash=1
      if(spin){b.boost=1;b.vy=-3.25*b.r}
    }
  }
  function wire(b){
    const el=b.el
    el.disabled=false
    el.addEventListener('pointerdown',event=>{
      if(event.button!==0||b.drag)return
      event.preventDefault()
      const {clientX,clientY,pointerId}=event
      b.drag={id:pointerId,x:clientX,y:clientY,ox:b.x,oy:b.y,start:performance.now(),time:performance.now(),moved:false}
      b.vx=b.vy=0;b.boost=0
      el.setPointerCapture(pointerId)
      el.classList.add('held')
      stage.classList.add('used')
    })
    el.addEventListener('pointermove',event=>{
      const d=b.drag
      if(!d||d.id!==event.pointerId)return
      const now=performance.now(),delta=max(.009,(now-d.time)/1000)
      const x=event.clientX-d.x,y=event.clientY-d.y
      if(!d.moved&&hypot(x,y)<3)return
      d.moved=true
      const X=d.ox+x,Y=d.oy+y
      b.vx=clamp(linear(b.vx,(X-b.x)/delta,.61),-1550,1550)
      b.vy=clamp(linear(b.vy,(Y-b.y)/delta,.61),-1550,1550)
      b.x=X;b.y=Y;confine(b);d.time=now
      if(paused)draw(false)
    })
    const release=event=>{
      const d=b.drag
      if(!d||d.id!==event.pointerId)return
      b.drag=null;el.classList.remove('held')
      if(el.hasPointerCapture(d.id))el.releasePointerCapture(d.id)
      if(!d.moved&&event.type==='pointerup')activate(b,0,-1,true)
      else{
         const damping=exp(-max(0,performance.now()-d.time-48)/48)
         b.vx*=damping;b.vy*=damping
         if(!paused)b.flash=1
      }
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,release)
    el.addEventListener('click',e=>{if(e.detail===0)activate(b,0,-1,true)})
    el.addEventListener('keydown',e=>{
       const arrows={ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1],ArrowLeft:[-1,0]}
       if(e.key in arrows){e.preventDefault();activate(b,...arrows[e.key])}
    })
  }
  stage.addEventListener('pointermove',e=>{
    const bounds=stage.getBoundingClientRect()
    pointer.x=e.clientX-bounds.left;pointer.y=e.clientY-bounds.top
    pointer.here=true
  },{passive:true})
  stage.addEventListener('pointerleave',()=>pointer.here=false)
  stage.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')pointer.here=false})
  toggle.onclick=()=>{
    paused=!paused;showPaused();playback()
  }
  get('#regroup').onclick=reset
  reduce.addEventListener('change',()=>{paused=reduce.matches;showPaused();playback()},{signal})
  document.addEventListener('visibilitychange',playback,{signal})
  const onscreen=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;playback()
  })
  onscreen.observe(stage)
  const size=new ResizeObserver(()=>{if(w!==stage.clientWidth||h!==stage.clientHeight)measure()})
  size.observe(stage)
  const lighting=new MutationObserver(()=>{
    targetShade=dimming()
    if(paused||reduce.matches||!visible){
      shade=targetShade
      draw(true)
    }
  })
  lighting.observe(document.documentElement,{attributeFilter:['data-theme','data-lamp']})
  measure();showPaused()
  for(const b of bots)wire(b)
  stage.classList.add('ready')
  playback()
  const atlas=new Image()
  atlas.src='/relay/pc-light.webp'
  // Posters occupy the same coordinates and remain interactive during GPU startup.
  atlas.decode().then(()=>{
    if(signal.aborted)return
    for(const b of bots)b.model=design(b.i!==0,b.i)
    const setView=next=>{
      view=next
      view.resize(w,h)
      draw(true)
      fleet.classList.add('rendered')
    }
    setView(renderer(space,bots,atlas,setView))
  }).catch(()=>{})
  return ()=>{
    life.abort()
    for(const observer of [onscreen,size,lighting])observer.disconnect()
    playback()
    view?.dispose?.()
  }
}
