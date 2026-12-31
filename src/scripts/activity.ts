import { chart, colors, defaults, describe, displayDate, periods, totalText, validate, views } from './contributions'
import type { Day, Options } from './contributions'
import { bottomSheet } from './bottomSheet'

const prefsKey='relay-github-options-v1'
const cachePrefix='relay-github-calendar-v1-'
const hour=3600000
function read(key:string){
  try {return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}
}
function write(key:string,value:unknown){
  try {localStorage.setItem(key,JSON.stringify(value))}catch{/* Storage may be disabled. */}
}
// Saved choices, else what the component asked for.
function choices(asked:DOMStringMap):Options{
  const saved=read(prefsKey)??asked
  return {
    months:Object.keys(periods).includes(saved?.months)?saved.months:defaults.months,
    view:views.includes(saved?.view)?saved.view:defaults.view,
    color:colors.includes(saved?.color)?saved.color:defaults.color
  }
}

// Returns a function that drops every listener, observer and timer.
export function mountActivity(root:HTMLElement){
  const life=new AbortController(),{signal}=life
  const owner=root.dataset.owner!,cacheKey=cachePrefix+owner
  const find=<T extends HTMLElement=HTMLElement>(q:string)=>root.querySelector<T>(q)!
  const open=find<HTMLButtonElement>('.gh-open'), settings=find('.gh-settings')
  const trigger=document.querySelector<HTMLButtonElement>('.gh-trigger')!
  const dialog=document.querySelector<HTMLDialogElement>('#gh-dialog')!
  const sheet=bottomSheet(dialog,{signal})
  dialog.addEventListener('keydown',event=>event.stopPropagation())
  const popoverOpen=()=>open.getAttribute('aria-expanded')==='true'
  const choicesList=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-choice]'))
  const refresh=find<HTMLButtonElement>('.gh-refresh'),fresh=find('[data-fresh]')
  const plot=find('.gh-plot'), grid=find('.gh-cells'), tip=find('.gh-tip'),axis=find('.gh-axis')
  let days:Day[]=[], checked=0
  const options=choices(root.dataset)
  const cache=read(cacheKey)
  if(cache)try{
    const cached=validate(cache.data)
    if(cache.time<=Date.now()){days=cached;checked=cache.time}
  }catch{}
  let data:ReturnType<typeof chart>
  let cursor=-1, highlighted:HTMLElement|undefined
  const weekly=()=>options.view==='weekly'
  const length=()=>weekly()?data.weeks.length:data.rows.length
  function detail(index:number){
    if(!weekly()){
      const row=data.rows[index]
      return describe(row.count)+' · '+displayDate(row.date)
    }
    const {from,to,count}=data.weeks[index]
    const first=displayDate(from).split(',')[0]
    const last=from.slice(0,7)===to.slice(0,7)?displayDate(to).split(' ').slice(1).join(' '):displayDate(to)
    const range=from===to?displayDate(from):first+'–'+last
    return describe(count)+' · '+range
  }
  function hide(){
    tip.hidden=true
    highlighted?.removeAttribute('data-current')
    highlighted=undefined
  }
  function select(index:number,show=true){
    cursor=Math.max(0,Math.min(index,length()-1))
    plot.setAttribute('aria-valuenow',String(cursor+1))
    const label=detail(cursor)
    plot.setAttribute('aria-valuetext',label)
    hide()
    if(!show)return
    const cell=grid.children[cursor] as HTMLElement
    highlighted=cell
    cell.dataset.current=''
    tip.textContent=label
    tip.hidden=false
    tip.style.setProperty('--width',grid.offsetWidth+'px')
    tip.style.setProperty('--x',(cell.offsetLeft+cell.offsetWidth/2)+'px')
  }
  // Reset the CSS animation before rendering, even during a previous sweep.
  function sweep(){
    grid.style.animationName='none'
    void getComputedStyle(grid).animationName
    grid.style.removeProperty('animation-name')
  }
  function render(first=false){
    data=chart(days,options.months)
    const {rows,weeks,total,ticks,columns,offset,start,end}=data
    root.dataset.color=options.color
    root.dataset.months=options.months
    root.dataset.view=options.view
    find('[data-total]').textContent=totalText(total)
    const stale=Date.now()-Date.parse(end)>2*86400000
    const through='Through '+displayDate(end)
    find('[data-period]').textContent=stale?displayDate(end):periods[options.months]
    fresh.textContent=through
    const summary=describe(total)+' on GitHub, '+displayDate(start)+' – '+displayDate(end)
    if(!first)find('[data-summary]').textContent=summary
    find('.gh-heading a').setAttribute('aria-label',summary+'. View GitHub profile')
    open.setAttribute('aria-label','Configure GitHub activity, '+periods[options.months]+', '+(weekly()?'weekly bars':'daily grid'))
    for(const button of choicesList)button.setAttribute('aria-pressed',String(options[button.dataset.choice as keyof Options]===button.value))
    grid.style.setProperty('--cols',String(columns))
    grid.style.setProperty('--first',String(offset+1))
    const cells=document.createDocumentFragment()
    for(let i=0;i<length();i++){
      const cell=document.createElement('i')
      if(weekly()){
        const height=weeks[i].count/data.max*100
        cell.style.height=height+'%'
        if(!height)cell.className='l0'
      }else cell.className='l'+rows[i].level
      cells.append(cell)
    }
    grid.replaceChildren(cells)
    axis.replaceChildren(...ticks.map(t=>{
      const label=document.createElement('span')
      label.textContent=t.label
      label.style.left=t.left+'%'
      return label
    }))
    plot.setAttribute('aria-label',summary+'. Explore '+(weekly()?'weeks':'days'))
    plot.setAttribute('aria-valuemax',String(length()))
    select(length()-1,false)
  }

  // The chart appears with its first valid calendar and hides if there is none.
  function reveal(){
    root.hidden=trigger.hidden=!days.length
    trigger.disabled=!days.length
    if(!days.length||root.classList.contains('gh-ready'))return
    root.classList.add('gh-ready')
    root.removeAttribute('aria-busy')
    plot.tabIndex=0
    plot.setAttribute('role','slider')
    plot.setAttribute('aria-describedby','gh-help')
    plot.setAttribute('aria-valuemin','1')
  }

  function configure(show:boolean){
    hide()
    settings.hidden=!show
    open.setAttribute('aria-expanded',String(show))
    settings.classList.remove('gh-compact','gh-below')
    if(show){
      const rect=root.getBoundingClientRect()
      const above=rect.top-document.querySelector('.topbar')!.getBoundingClientRect().bottom
      const below=window.innerHeight-rect.bottom
      const required=settings.offsetHeight+18
      if(above<required)settings.classList.add(below>=required?'gh-below':'gh-compact')
    }
  }
  function dismiss(){
    configure(false)
    open.focus({preventScroll:true})
  }

  // Use the same plot and controls in both layouts. In the dialog the controls
  // follow the chart in reading order and stay open while exploring it.
  trigger.addEventListener('click',()=>{
    configure(false)
    root.append(settings)
    dialog.append(root)
    settings.hidden=false
    sheet.show()
    void update()
  })
  dialog.addEventListener('close',()=>{
    if(dialog.open)return
    configure(false)
    plot.before(settings)
    dialog.before(root)
  })
  const size=new ResizeObserver(()=>{
    if(trigger.getClientRects().length){
      if(popoverOpen())configure(false)
    }else if(dialog.open)sheet.closeImmediately()
    else if(document.readyState==='complete')void update()
  })
  size.observe(trigger)

  open.addEventListener('click',event=>{
    configure(settings.hidden)
    if(!settings.hidden&&event.detail===0)settings.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll:true})
  })
  find('.gh-close').addEventListener('click',dismiss)
  for(const button of choicesList){
    button.addEventListener('click',()=>{
      const key=button.dataset.choice as keyof Options
      if(options[key]===button.value)return
      if(key==='months'||key==='view'){
        sweep()
      }
      Object.assign(options,{[key]:button.value})
      write(prefsKey,options)
      render()
    })
  }
  document.addEventListener('pointerdown',e=>{
    const target=e.target as Node
    if(popoverOpen()&&!settings.contains(target)&&!open.contains(target))configure(false)
    if(!plot.contains(target))hide()
  },{signal})
  document.addEventListener('focusin',e=>{
    if(popoverOpen()&&!settings.contains(e.target as Node)&&e.target!==open)configure(false)
  },{signal})
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    if(popoverOpen())dismiss()
    hide()
  },{signal})
  window.addEventListener('resize',()=>{hide();if(popoverOpen())configure(true)},{signal})
  window.addEventListener('scroll',()=>{
    if(popoverOpen()&&settings.classList.contains('gh-compact'))configure(false)
  },{passive:true,signal})
  plot.addEventListener('focus',()=>{if(plot.matches(':focus-visible'))select(cursor)})
  plot.addEventListener('blur',hide)
  plot.addEventListener('keydown',event=>{
    const step=weekly()?1:7
    const targets:Record<string,number>={
      ArrowLeft:cursor-step,ArrowRight:cursor+step,ArrowUp:cursor+(weekly()?1:-1),ArrowDown:cursor+(weekly()?-1:1),Home:0,End:length()-1
    }
    if(Object.hasOwn(targets,event.key)){
      event.preventDefault()
      select(targets[event.key])
    }
  })
  function explore(e:PointerEvent){
    if(popoverOpen())return
    const b=grid.getBoundingClientRect()
    const style=getComputedStyle(grid)
    const xGap=parseFloat(style.columnGap)||0
    const yGap=parseFloat(style.rowGap)||0
    const col=Math.floor((e.clientX-b.left+xGap/2)*data.columns/(b.width+xGap))
    const row=Math.floor((e.clientY-b.top+yGap/2)*7/(b.height+yGap))
    const i=weekly()?col:col*7+row-data.offset
    if(col<0||col>=data.columns||row<0||row>6||i<0||i>=length()){hide();return}
    if(cursor!==i||tip.hidden)select(i)
  }
  grid.addEventListener('pointerdown',explore)
  grid.addEventListener('pointermove',explore)
  grid.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse')hide()})
  grid.addEventListener('pointercancel',hide)

  // Static Astro page, no tokens. Refresh only public contribution counts, after load.
  async function update(manual=false){
    if(refresh.disabled||(!manual&&(document.hidden||Date.now()-checked<hour||(days.length&&!root.getClientRects().length))))return
    refresh.disabled=true
    if(manual)fresh.textContent='Updating…'
    try{
      const response=await fetch('https://github-contributions-api.jogruber.de/v4/'+owner+'?y=last',{
        credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000),
        cache:manual?'reload':'default'
      })
      if(signal.aborted)return
      if(!response.ok)throw Error('Unavailable')
      const body=await response.json()
      const history=validate(body)
      if(signal.aborted)return
      if(days.length&&history.at(-1)!.date<days.at(-1)!.date)throw Error('Stale response')
      checked=Date.now()
      write(cacheKey,{time:checked,data:{total:{lastYear:body.total.lastYear},contributions:history}})
      if(JSON.stringify(history)!==JSON.stringify(days)){
        const first=!days.length
        days=history
        if(first)sweep()
        render(first)
        reveal()
      }
      fresh.textContent=(manual?'Updated · ':'Through ')+displayDate(days.at(-1)!.date)
    }catch{
      if(signal.aborted)return
      if(days.length)fresh.textContent='Saved data · '+displayDate(days.at(-1)!.date)
      else reveal()
      checked=Date.now()-hour+600000
    }finally{refresh.disabled=false}
  }
  if(days.length){
    render(true)
    reveal()
  }
  refresh.addEventListener('click',()=>update(true))
  if(document.readyState==='complete')void update()
  else window.addEventListener('load',()=>update(),{once:true,signal})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void update()},{signal})
  const timer=window.setInterval(()=>update(),hour)
  return ()=>{
    life.abort()
    size.disconnect()
    clearInterval(timer)
  }
}
