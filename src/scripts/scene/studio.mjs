import {taskSequence,tokenize} from './tasks.mjs'
import {monitorFlow} from './workflows.mjs'
import {emission} from './screen-light.mjs'

// The terminal, workflow and handheld share the flight clock. Nothing runs
// in a background tab, or while the animation control is paused.
const {sin,cos,min,max}=Math
const cycle=12,testsEnd=10.52

function prepareTask(panel,task,activity){
  panel.querySelector('[data-prompt]').textContent=task.prompt
  panel.querySelectorAll('[data-source]').forEach((line,i)=>{
    const text=task.code[i]
    if(line.textContent===text)return
    line.replaceChildren(...tokenize(text).map(({word,fill})=>{
      const span=document.createElementNS(line.namespaceURI,'tspan')
      span.setAttribute('fill',fill)
      span.textContent=word
      return span
    }))
  })
  let at=.3
  // Recalculate the typing schedule only at task boundaries.
  const rows=Array.from(panel.querySelectorAll('[data-add]'),(el,index)=>{
    let text=''
    const inks=[]
    const spans=Array.from(el.querySelectorAll('tspan'),span=>{
      const from=text.length,word=span.textContent
      const ink=emission(span.getAttribute('fill'))
      inks.push(...Array(word.length).fill(ink))
      text+=word
      return {span,word,from}
    })
    const start=at,indent=text.length-text.trimStart().length
    const times=Array.from(text,(char,i)=>{
      if(i>=indent)at+=.042+.027*sin(2.1*i)**2+(char===' ' ? .031 : 0)
      return at
    })
    at+=text.endsWith(';') ? .33 : .16
    const caret=el.querySelector('[data-caret]')
    let count=-1
    el.setAttribute('opacity','0')
    return {start,update(time,next,writing){
      if(time<start)return
      let chars=times.length
      while(chars>0&&times[chars-1]>time)chars--
      if(count!==chars){
        for(const {span,word,from} of spans){
          const part=word.slice(0,max(0,chars-from))
          if(span.textContent!==part)span.textContent=part
        }
        caret.setAttribute('transform','translate('+(1+7.44*chars)+' 0)')
        el.setAttribute('opacity','1')
        count=chars
      }
      const active=writing&&time<next&&(chars<times.length||time%1<.6)
      if(active!==(caret.getAttribute('opacity')==='1'))caret.setAttribute('opacity',active?'1':'0')
      if(writing&&time<next){
        // Follow the actual line, character spacing and colour of the patch.
        const v=(106.4+14.2*index)/170,offset=22+.89*7.44*chars
        activity.tx=1002-17*v+(251+7*v)/250*offset
        activity.ty=415+164*v+(-16+20*v)/250*offset
        activity.ink=inks[max(0,chars-1)]
      }
    }}
  })
  // Leave at least two seconds for the test phase before the final signal.
  const rate=max(1,at/(testsEnd-2))
  const end=at/rate
  return (time,flow,opacity)=>{
    const cursor=time*rate
    const writing=cursor<at
    activity.tx=1113;activity.ty=468
    activity.ink=emission('#a6fcff')
    let progress=0
    rows.forEach((row,i)=>{
      const until=rows[i+1]?.start??at
      row.update(cursor,until,writing)
      progress+=min(1,max(0,(cursor-row.start)/(until-row.start)))
    })
    // Advance with the five lines of the patch. Blend in elapsed time so
    // a brace on a line of its own never makes a signal jump.
    const phase=writing ? .65*progress/rows.length+.35*time/end : min(1,(time-end)/(testsEnd-end))
    activity.coverage=progress/rows.length
    flow(phase,!writing,opacity)
    return writing
  }
}

function terminal(desk,activity){
  const panel=desk.querySelector('[data-task]')
  const state=panel.querySelector('[data-state]')
  const busy=panel.querySelector('[data-busy]')
  const done=panel.querySelector('[data-done]')
  const testingInk=emission(busy.getAttribute('stroke')),passedInk=emission(done.getAttribute('stroke'))
  const queue=taskSequence()
  const selectFlow=monitorFlow(desk,activity)
  let turn=-1,task,type,flow,last='',spin=-1
  return elapsed=>{
    const index=Math.floor(elapsed/cycle),time=elapsed%cycle
    if(turn!==index){
      turn=index
      task=queue.next().value
      type=prepareTask(panel,task,activity)
      flow=selectFlow(task.flow)
    }
    const opacity=String(min(1,(cycle-time)/.32,turn===0?1:time/.23))
    if(panel.getAttribute('opacity')!==opacity)panel.setAttribute('opacity',opacity)
    const writing=type(time,flow,opacity),complete=time>=testsEnd
    const message=writing?'Editing '+task.file:complete?'Tests passed':'Running tests'
    activity.writing=writing
    activity.opacity=Number(opacity)
    if(!writing)activity.ink=complete?passedInk:testingInk
    if(last!==message){
      last=message
      state.textContent=message
      state.setAttribute('fill',complete?'#83ebc2':writing?'#cfddff':'#ffd197')
      done.setAttribute('opacity',complete?'1':'0')
      busy.setAttribute('opacity',complete?'0':'1')
    }
    const angle=Math.floor(time*10)*36
    if(!complete&&spin!==angle){
      spin=angle
      busy.setAttribute('transform','rotate('+angle+')')
    }
  }
}

export function studioDisplay(desk){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const activity={levels:new Float32Array(3),travel:new Float32Array(3)}
  const type=terminal(desk,activity)
  const ship=desk.querySelector('[data-ship]'),jet=desk.querySelector('[data-jet]')
  const ridge=desk.querySelector('[data-ridge]')
  let frame=-1
  return t=>{
    // A lower refresh rate suits the small displays without redrawing the
    // vector layer for every GPU frame on high refresh rate devices.
    const tick=Math.floor(t*30)
    if(tick===frame)return activity
    frame=tick
    const time=tick/30
    // In reduced motion leave the full result with its final route visible.
    const still=tick===0&&reduce.matches
    type(still?cycle-1:time)
    if(still){activity.levels.fill(0);activity.travel.fill(-1)}
    const y=4.5*sin(1.74*time),angle=4*sin(1.74*time-.7)
    ship.setAttribute('transform','translate(0 '+y+') rotate('+angle+')')
    jet.setAttribute('transform','scale('+(.92+.09*cos(time*19))+' 1)')
    ridge.setAttribute('transform','translate('+(-(time*12%128))+' 0)')
    return activity
  }
}
