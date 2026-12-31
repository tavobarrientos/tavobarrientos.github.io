import {studioDisplay} from './studio.mjs'
import {deskReflections} from './reflections.mjs'
import {monitorGlass} from './glass.mjs'
import {screenLight} from './screen-light.mjs'

// Light travels on curved links between pairs of moving transceivers.
const {sin,cos,min,max,PI}=Math
const tau=PI*2
const sample=(t,a,b,c,d)=>{
  const s=1-t
  return s*s*(s*a+3*t*b)+t*t*(3*s*c+t*d)
}
const mix=(rgb,a)=>'rgba('+rgb+','+a+')'
const charge=['31,206,255','255,150,43','169,102,255']
const colors=[['108,212,255','190,241,255','255,188,116','213,180,255'],['56,113,235','99,149,245','255,138,67','150,97,242']]
export function signals(canvas,bots){
  const ctx=canvas.getContext('2d')
  let w,h,stack,d,port,monitor
  const desk=canvas.parentElement.querySelector('.workdesk')
  const display=studioDisplay(desk)
  const reflections=deskReflections(desk,bots,charge)
  const glass=monitorGlass(desk,bots)
  const screen=screenLight(bots)
  const intensity=new Float32Array(bots.length)
  let previousTime=0
  let seed=371
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const stars=Array.from({length:69},()=>[random(),random(),random(),random()])
  const lights={}
  function light(x,y,size,hue,opacity=1){
    let halo=lights[hue]
    if(!halo){
       halo=lights[hue]=document.createElement('canvas')
       halo.width=halo.height=128
       const c=halo.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
       for(const [loc,a] of [[0,.96],[.07,.73],[.19,.38],[.52,.098],[1,0]])g.addColorStop(loc,mix(hue,a))
       c.fillStyle=g;c.fillRect(0,0,128,128)
    }
    ctx.globalAlpha=opacity
    ctx.drawImage(halo,x-size,y-size,size*2,size*2)
    ctx.globalAlpha=1
  }
  function point(x,y,r,a){
    ctx.fillStyle='rgba(255,255,255,'+a+')'
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
  }
  function illuminate(b,x,y){
    const hue=charge[b.i],power=b.power,r=b.r
    // Bake a broad coloured reflection and a tighter rim once per case.
    const key='case'+b.i
    let aura=lights[key]
    if(!aura){
      aura=lights[key]=document.createElement('canvas')
      aura.width=aura.height=256
      const c=aura.getContext('2d')
      // Keep the solid caster outside the sprite. Only its soft light
      // should show when the case turns away from the viewer.
      c.shadowColor=mix(hue,1)
      c.shadowOffsetX=256
      c.beginPath();c.roundRect(48-256,58,160,140,35)
      c.shadowBlur=38;c.fill()
      c.shadowBlur=22;c.fill()
    }
    ctx.save()
    ctx.translate(b.x,b.y);ctx.rotate(-b.bank)
    ctx.globalAlpha=.9*power
    ctx.drawImage(aura,-1.66*r,-1.66*r,3.32*r,3.32*r)
    ctx.restore()
    light(x,y,r*1.22,hue,power)
    ctx.save()
    ctx.translate(x,y);ctx.rotate(-b.bank);ctx.scale(1,.29)
    light(0,0,r*1.36,hue,power)
    ctx.restore()
    // Project the tip through the rig so its light follows a spin or a drag.
    const tip=b.model?.antenna
    if(tip){
      const m=tip.object.matrixWorld.elements
      const ax=b.x+r*(m[12]+m[4]*tip.bulbY),ay=b.y-r*(m[13]+m[5]*tip.bulbY)
      light(ax,ay,r*.6+8*d,hue,power)
      light(ax,ay,r*.21+3*d,hue,power)
    }
  }
  function stream(a,b,u,v,k,l,hue,T,offset,alpha=1,receiver){
    const line=(i)=>{
      const m=i*d
      ctx.beginPath()
      ctx.moveTo(a.x,a.y)
      ctx.bezierCurveTo(u+m*.24,v+m*1.41,k+m*.68,l-m*.51,b.x,b.y)
    }
    line(0)
    ctx.lineWidth=6*d
    ctx.strokeStyle=mix(hue,.09*alpha)
    ctx.stroke()
    ctx.lineWidth=d*1.2
    ctx.strokeStyle=mix(hue,.78*alpha)
    ctx.stroke()
    for(const i of [-18,-6,8,25]){
      line(i+3*sin(offset+T*.7))
      ctx.strokeStyle=mix(hue,(Math.abs(i)<10?.33:.16)*alpha)
      ctx.lineWidth=.76*d;ctx.stroke()
    }
    for(let i=0;i<41;i++){
      const q=(i/41+offset+.068*T)%1
      const x=sample(q,a.x,u,k,b.x),y=sample(q,a.y,v,l,b.y)
      point(x+d*8*sin(22*i+T*.32),y+d*13*cos(31*i-T*.61),d*(.4+Math.abs(sin(181*i))*.65),alpha*(.4+.29*cos(T*2+i)))
    }
    for(let i=0;i<2;i++){
      const q=(.147*T+offset+i*.51)%1
      const x=sample(q,a.x,u,k,b.x),y=sample(q,a.y,v,l,b.y)
      light(x,y,(i?12:24)*d,hue,alpha*.81)
      point(x,y,(i?1.4:2)*d,alpha*.98)
      for(let j=1;j<9;j++){
        const t=max(q-j*.0045,0)
        point(sample(t,a.x,u,k,b.x),sample(t,a.y,v,l,b.y),.99*d,alpha*(1-j/10)*.58)
      }
    }
    // A brighter packet rides the existing link just ahead of the handoff.
    if(receiver&&receiver.travel>=0&&receiver.travel<.72){
      const f=receiver.travel/.72,s=sin(f*PI),rgb=charge[receiver.i]
      const q=receiver===a?1-f:f
      const x=sample(q,a.x,u,k,b.x),y=sample(q,a.y,v,l,b.y)
      line(0)
      ctx.strokeStyle=mix(rgb,.44*s)
      ctx.lineWidth=2.4*d;ctx.stroke()
      light(x,y,34*d,rgb,s)
      light(x,y,13*d,rgb,s)
      point(x,y,2.6*d,s)
    }
  }
  return {
    get monitor(){return monitor},
    reflect(t,force,space){glass.frame(t,force,space,w,h)},
    resize(width,height,portrait){
       w=width;h=height;stack=portrait;d=max(.65,min(1.5,w/1300))
       // Map the workflow's first node in the painting to the canvas after cropping.
       const bounds=canvas.getBoundingClientRect(),box=desk.getBoundingClientRect()
       reflections.resize(box,bounds)
       glass.resize(box,bounds)
       screen.resize(box,bounds)
       port={x:box.left-bounds.left+.771*box.width,y:box.top-bounds.top+.52*box.height}
       monitor={x:port.x+.056*box.width,y:port.y}
       const ratio=min(2,devicePixelRatio,Math.sqrt(2300000/(w*h)))
       canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
       ctx.setTransform(ratio,0,0,ratio,0,0)
    },
    frame(T,force){
       const dt=max(0,T-previousTime)
       previousTime=T
       const activity=display(T)
       screen.frame(activity,dt)
       for(const b of bots){
         b.travel=activity.travel[b.i]
         if(dt){
           // Fast attack and a softer falloff, both on the pausable flight clock.
           const delta=activity.levels[b.i]-intensity[b.i]
           intensity[b.i]+=delta*(1-Math.exp(-dt*(delta>0?18:9)))
           if(intensity[b.i]<.001)intensity[b.i]=0
         }
         b.power=intensity[b.i]
         const active=b.power>.48
         if(b.working!==active){
           b.working=active
           b.el.toggleAttribute('data-working',active)
         }
       }
       reflections.frame(T,force,activity)
       const day=document.documentElement.dataset.theme==='light'
       const [sky,ice,apricot,lilac]=colors[+day]
       ctx.clearRect(0,0,w,h)
       for(let n=0;n<min(stars.length,Math.ceil(w*h/8000));n++){
         const [a,b,c,z]=stars[n]
         const r=(.32+1.07*c*c)*d
         const x=(.29+.71*a)*w+4*cos(z*tau+.11*T),y=.7*h*b+6*sin(a*tau+.13*T)
         const glow=(.34+.21*cos(c*8+T*(.4+z*.6)))*(.46+z)
         if(c>.91)light(x,y,9*d,ice,glow*.65)
         point(x,y,r,glow)
       }
       const [blue,amber,violet]=bots
       const r=blue.r
       // Messages travel from the diagram to the coordinator, then to the two workers.
       const strength=day?.88:.96
       light(port.x,port.y,.28*r,sky,.60+.21*cos(5*T))
       if(stack){
         // Route the link under the code pane and above the console.
         stream(port,blue,port.x-.05*r,port.y+1.82*r,blue.x+2*r,blue.y+.33*r,sky,T,.68,strength,blue)
         stream(amber,blue,amber.x-1.52*r,amber.y-.15*r,blue.x-1.33*r,blue.y-.81*r,apricot,T,.31,.85,amber)
         stream(blue,violet,blue.x+1.38*r,blue.y+.79*r,violet.x-1.49*r,violet.y-.57*r,lilac,T,.83,.81,violet)
       }else{
         stream(port,blue,port.x-.47*r,port.y-.2*r,blue.x+1.32*r,blue.y-.23*r,sky,T,.68,strength,blue)
         stream(amber,blue,amber.x-r*.45,blue.y+.7*r,blue.x-r*1.12,blue.y+r*1.84,apricot,T,.41,.94,amber)
         stream(blue,violet,blue.x+r*1.39,blue.y-r*1.49,violet.x+.6*r,violet.y-r*1.97,lilac,T,.93,.93,violet)
       }
       for(const b of bots){
          const hue=[sky,apricot,lilac][b.i]
          light(b.x,b.y,b.r*2.14,hue,.31)
          const thrust=b.r*(1.01+.02*sin(3*T+b.i))
          const x=b.x+sin(b.bank)*thrust,y=b.y+cos(b.bank)*thrust
          if(b.power)illuminate(b,x,y)
          light(x,y,b.r*.65,hue,.66)
          ctx.save()
          ctx.translate(x,y);ctx.rotate(-b.bank);ctx.scale(1,.25)
          light(0,0,b.r*.77,hue,.94)
          ctx.restore()
          if(b.flash>0){
             const t=1-b.flash
             ctx.beginPath();ctx.arc(b.x,b.y,b.r*(.73+1.86*t),0,tau)
             ctx.strokeStyle=mix(hue,.78*(1-t))
             ctx.lineWidth=(2.8-2*t)*d;ctx.stroke()
             for(let j=0;j<18;j++){
               const a=j/18*tau+b.i+.25*t,s=(.85+(1.76+sin(232*j)*.62)*t)*b.r
               light(b.x+s*cos(a),b.y+s*sin(a),10*d,hue,b.flash)
             }
          }
       }
    }
  }
}
