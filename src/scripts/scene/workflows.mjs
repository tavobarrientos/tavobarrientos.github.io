import {emission} from './screen-light.mjs'

// Layout in the monitor's own coordinates. The terminal at (100,220)
// stays connected to the blue flying agent in every diagram.
const input=['terminal',100,220,'blue']
const output=['check',481,220,'blue']
const coder=['bot',202,128,'gold']
const reviewer=['bot',369,307,'purple']
const store=['store',205,220,'mint']
const layouts={
  memory:{
    nodes:{input,store,bot:['bot',290,108,'gold'],reply:['chat',375,220,'purple'],output},
    links:{
      load:['input','store'],
      ask:['store','bot',[205,108]],
      answer:['bot','reply',[375,108]],
      save:['reply','store',[375,332],[205,332]],
      send:['reply','output']
    },
    steps:['load','ask','answer','save','send']
  },
  review:{
    nodes:{input,coder,patch:['code',286,220,'mint'],reviewer,output},
    links:{
      assign:['input','coder',[100,128]],
      edit:['coder','patch',[286,128]],
      review:['patch','reviewer',[286,307]],
      merge:['reviewer','output',[481,307]]
    },
    steps:['assign','edit','review','merge']
  },
  router:{
    nodes:{input,choice:['fork',198,220,'mint'],fast:['mini',343,127,'gold'],deep:['large',343,311,'purple'],output},
    links:{
      route:['input','choice'],
      mini:['choice','fast',[254,220],[254,127]],
      large:['choice','deep',[254,220],[254,311]],
      short:['fast','output',[428,127],[428,220]],
      long:['deep','output',[428,311],[428,220]]
    },
    steps:['route','large','long'],
    test:['route','mini','short']
  },
  graph:{
    nodes:{
      input,hub:['graph',211,220,'gold'],
      a:['dot',243,105,'blue'],b:['dot',349,119,'purple'],c:['dot',369,220,'purple'],
      d:['dot',349,321,'purple'],e:['dot',243,335,'blue'],top:['three',481,220,'mint']
    },
    links:{
      focus:['input','hub'],
      a:['hub','a'],b:['hub','b'],c:['hub','c'],d:['hub','d'],e:['hub','e'],
      first:['b','top',[428,119],[428,220]],second:['c','top'],third:['d','top',[428,321],[428,220]]
    },
    steps:['focus','a b c d e','first','second','third']
  },
  tiles:{
    nodes:{
      input,lo:['lo',199,139,'gold'],hi:['hi',199,301,'purple'],
      mix:['bits',291,220,'blue'],pal:['palette',390,220,'mint'],screen:['display',481,220,'purple']
    },
    links:{
      low:['input','lo',[100,139]],high:['input','hi',[100,301]],
      bit0:['lo','mix',[291,139]],bit1:['hi','mix',[291,301]],
      index:['mix','pal'],pixel:['pal','screen']
    },
    steps:['low high','bit0','bit1','index','pixel']
  },
  stream:{
    nodes:{
      input,bot:['bot',196,220,'gold'],chunks:['wave',314,220,'purple'],
      text:['doc',457,139,'mint'],console:['terminal',457,301,'blue']
    },
    links:{
      start:['input','bot'],part:['bot','chunks'],
      append:['chunks','text',[375,220],[375,139]],
      write:['chunks','console',[375,220],[375,301]]
    },
    steps:['start','part','append write','part','append write','part','append write']
  },
  search:{
    nodes:{
      input,find:['lens',190,220,'gold'],a:['doc',286,115,'mint'],b:['doc',286,220,'mint'],
      c:['doc',286,325,'mint'],bot:['bot',382,220,'purple'],output
    },
    links:{
      query:['input','find'],
      a:['find','a',[190,115]],b:['find','b'],c:['find','c',[190,325]],
      one:['a','bot',[382,115]],two:['b','bot'],three:['c','bot',[382,325]],
      answer:['bot','output']
    },
    steps:['query','a b c','one two three','answer']
  },
  cache:{
    nodes:{input,store,hit:['hit',337,117,'mint'],bot:['bot',274,323,'gold'],save:['save',396,323,'purple'],output},
    links:{
      lookup:['input','store'],
      hit:['store','hit',[205,117]],read:['hit','output',[481,117]],
      miss:['store','bot',[205,323]],add:['bot','save'],send:['save','output',[481,323]]
    },
    steps:['lookup','miss','add','send'],
    test:['lookup','hit','read']
  },
  timeout:{
    nodes:{
      input,timer:['clock',197,110,'gold'],token:['stop',365,110,'coral'],
      tool:['tool',285,294,'purple'],output
    },
    links:{
      arm:['input','timer',[100,110]],
      limit:['timer','token'],cancel:['token','tool',[365,223],[285,223]],
      run:['input','tool',[100,294]],finish:['tool','output',[481,294]]
    },
    steps:['arm','limit','cancel','run','finish'],
    test:['arm run','limit','cancel']
  }
}

const colors={blue:'#629dff',gold:'#ffb260',purple:'#bb91ff',mint:'#62e0d1',coral:'#ff8a85'}
// The blue coordinator owns I/O and storage. The amber worker also runs
// the timeout guard. Violet handles the other worker branch.
const agentFor={blue:0,mint:0,gold:1,coral:1,purple:2}

// Trim connections to the icon edges and round only the interior corners.
function toward(p,q,d){
  const dx=q[0]-p[0],dy=q[1]-p[1],s=d/Math.hypot(dx,dy)
  return [p[0]+dx*s,p[1]+dy*s].map(v=>+v.toFixed(2))
}
function dock(node,next){
  const {x,y}=node
  const scale=node.icon==='dot'?13/Math.hypot(next[0]-x,next[1]-y):
    1/Math.max(Math.abs(next[0]-x)/30,Math.abs(next[1]-y)/20)
  return [x+(next[0]-x)*scale,y+(next[1]-y)*scale].map(v=>+v.toFixed(2))
}
function pathBetween(a,b,via){
  const start=dock(a,via[0]??[b.x,b.y]),end=dock(b,via.at(-1)??[a.x,a.y])
  const points=[start,...via,end]
  let d='M'+start
  for(let i=1;i<points.length-1;i++){
    const p=points[i],prev=points[i-1],next=points[i+1]
    const distance=q=>Math.hypot(q[0]-p[0],q[1]-p[1])
    const r=Math.min(32,distance(prev)/2,distance(next)/2)
    d+='L'+toward(p,prev,r)+'Q'+p+' '+toward(p,next,r)
  }
  return d+'L'+end
}

export function diagram(name){
  const spec=layouts[name]
  const nodes=Object.entries(spec.nodes).map(([key,[icon,x,y,color]])=>({key,icon,x,y,color:colors[color],agent:agentFor[color]}))
  const byKey=Object.fromEntries(nodes.map(n=>[n.key,n]))
  const links=Object.entries(spec.links).map(([key,[from,to,...via]])=>{
    const a=byKey[from],b=byKey[to]
    return {key,from,to,d:pathBetween(a,b,via),color:b.color,sender:a.agent,receiver:b.agent}
  })
  const sequence=steps=>steps.map(step=>step.split(' ').map(key=>links.findIndex(link=>link.key===key)))
  const steps=sequence(spec.steps)
  return {nodes,links,steps,test:spec.test?sequence(spec.test):steps}
}

export const nodeCount=Math.max(...Object.values(layouts).map(l=>Object.keys(l.nodes).length))
export const linkCount=Math.max(...Object.values(layouts).map(l=>Object.keys(l.links).length))

// Crossfade at the moving head of the monitor signal. A fork can light
// several agents at once, but repeated links never add up to overexposure.
export function relayStep(activity,graph,links,progress,opacity){
  const {levels,travel}=activity
  levels.fill(0)
  travel.fill(-1)
  const t=Math.min(1,Math.max(0,(progress-.30)/.43))
  const mix=t*t*(3-2*t)
  for(const i of links){
    const {sender,receiver,from}=graph.links[i]
    levels[sender]=Math.max(levels[sender],opacity*(sender===receiver?1:1-mix))
    levels[receiver]=Math.max(levels[receiver],opacity*mix)
    if(sender!==receiver||from==='input')travel[receiver]=progress
  }
}

// One set of SVG elements is reused across tasks. Only the live signals
// update on each frame. Lines and symbols move at the task boundary.
export function monitorFlow(desk,activity){
  const canvas=desk.querySelector('[data-flow]')
  const wires=Array.from(canvas.querySelectorAll('[data-wire]'),el=>{
    const packet=el.querySelector('[data-packet]')
    const [tail,head]=packet.querySelectorAll('use')
    return {el,path:el.querySelector('path'),packet,tail,head}
  })
  const nodes=Array.from(canvas.querySelectorAll('[data-node]'),el=>({
    el,shape:el.querySelector('[data-shape]'),symbol:el.querySelector('[data-symbol]'),pulse:el.querySelector('[data-pulse]')
  }))

  return name=>{
    const graph=diagram(name)
    activity.nodes=graph.nodes
    canvas.setAttribute('data-flow',name)
    wires.forEach(({el,path,packet},i)=>{
      const link=graph.links[i]
      el.setAttribute('display',link?'inline':'none')
      if(!link)return
      path.setAttribute('d',link.d)
      el.setAttribute('color',link.color)
      packet.setAttribute('opacity','0')
    })
    nodes.forEach(({el,shape,symbol,pulse},i)=>{
      const node=graph.nodes[i]
      el.setAttribute('display',node?'inline':'none')
      if(!node)return
      node.ink=emission(node.color)
      el.setAttribute('transform','translate('+node.x+' '+node.y+')')
      el.setAttribute('color',node.color)
      shape.setAttribute('transform',node.icon==='dot'?'scale(.44 .66)':'scale(1)')
      symbol.setAttribute('href','#wf-'+node.icon)
      pulse.setAttribute('opacity','0')
    })
    let current,step=-1
    return (phase,testing,opacity)=>{
      const steps=testing?graph.test:graph.steps
      const position=phase*steps.length
      const index=Math.min(steps.length-1,Math.floor(position))
      const progress=position-index
      relayStep(activity,graph,steps[index],progress,Number(opacity))
      if(canvas.getAttribute('opacity')!==opacity)canvas.setAttribute('opacity',opacity)
      if(current!==steps||step!==index){
        current=steps
        step=index
        // Dim the unused branch for this particular example or test run.
        const selected=new Set(steps.flat())
        const included=new Set(),active=new Set(),arriving=new Set()
        graph.links.forEach(({from,to},i)=>{
          const {el,packet}=wires[i]
          const lit=steps[index].includes(i)
          if(selected.has(i)){included.add(from);included.add(to)}
          if(lit){active.add(from);arriving.add(to)}
          el.setAttribute('opacity',lit?'1':selected.has(i)?'.86':'.3')
          packet.setAttribute('opacity',lit?'1':'0')
        })
        graph.nodes.forEach(({key},i)=>{
          const node=nodes[i]
          node.el.setAttribute('opacity',included.has(key)?'1':'.38')
          graph.nodes[i].base=(included.has(key) ? .052 : .019)*(graph.nodes[i].icon==='dot' ? .42 : 1)
          node.pulse.setAttribute('opacity','0')
          node.source=active.has(key)
          node.destination=arriving.has(key)
        })
      }
      // A short coloured tail and white head track the same curved path.
      // During the completed state the destination stays lit.
      for(const i of steps[index]){
        const {tail,head,packet}=wires[i]
        const distance=progress*113
        tail.setAttribute('stroke-dashoffset',String(21-distance))
        head.setAttribute('stroke-dashoffset',String(1-distance))
        packet.setAttribute('opacity',String(Math.min(1,(1-progress)*5)))
      }
      const split=.46/Math.sqrt(steps[index].length)
      for(let i=0;i<graph.nodes.length;i++){
        const {pulse,source,destination}=nodes[i]
        const node=graph.nodes[i]
        node.flux=node.base
        if(source||destination){
          const k=source?Math.max(0,1-progress*1.55):Math.max(0,(progress-.46)/.54)
          pulse.setAttribute('opacity',k.toFixed(3))
          // Split the signal between its endpoints, including parallel paths.
          const share=source?1-progress:progress
          node.flux+=split*(.64*share+.36*k)
        }
      }
    }
  }
}
