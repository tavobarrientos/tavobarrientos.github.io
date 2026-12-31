// Contribution calendar: options, checks and layout. No browser APIs, so the
// component can use it at build time.
export type Day = {date:string, count:number, level:number}
export const periods = {'3':'3 months','6':'6 months','12':'Last year'} as const
export type Months = keyof typeof periods
export const views = ['calendar','weekly'] as const
export const colors = ['sky','green','violet','amber'] as const
export type Options = {months:Months, view:typeof views[number], color:typeof colors[number]}
export const defaults:Options = {months:'12',view:'calendar',color:'sky'}
const day = 86400000
const iso = (time:number)=>new Date(time).toISOString().slice(0,10)
const monthName = new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'})
const dateName = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const displayDate = (date:string)=>dateName.format(Date.parse(date))
export const totalText = (n:number)=>n.toLocaleString('en-US')
export const describe = (n:number)=>totalText(n)+' contribution'+(n===1?'':'s')

// A response must describe a complete, consecutive contribution calendar for one year.
// Never overwrite a working graph with partial, future, or inconsistent data.
export function validate(data:{contributions:Day[],total:{lastYear:number}}):Day[] {
  const rows=data?.contributions
  if(!Array.isArray(rows)||rows.length<365||rows.length>372)throw Error('Incomplete calendar')
  const first=Date.parse(rows[0].date)
  let sum=0
  for(const [index,row] of rows.entries()){
    if(!Number.isSafeInteger(row.count)||row.count<0||row.count>10000000||
       !Number.isInteger(row.level)||row.level<0||row.level>4||
       row.date!==iso(first+index*day))throw Error('Invalid contribution')
    sum+=row.count
  }
  if(sum!==data.total?.lastYear||Date.parse(rows[rows.length-1].date)>Date.now()+day)
    throw Error('Calendar date or total mismatch')
  return rows.map(({date,count,level})=>({date,count,level}))
}

// GitHub starts columns on Sunday and includes boundary weeks in its annual total.
// Shorter ranges use trailing calendar months, clamping to the last day of a month.
export function chart(days:Day[],months:Months){
  const end=days[days.length-1].date
  const until=new Date(end)
  const year=until.getUTCFullYear(), month=until.getUTCMonth()-Number(months)
  const cutoff=Math.min(Date.UTC(year,month,until.getUTCDate()),Date.UTC(year,month+1,0))
  const rows=months==='12'?days:days.filter(row=>Date.parse(row.date)>cutoff)
  const start=rows[0].date
  const offset=new Date(start).getUTCDay()
  const columns=Math.ceil((rows.length+offset)/7)
  const weeks:{from:string,to:string,count:number}[]=[]
  const ticks:{label:string,left:number}[]=[]
  let total=0
  for(const [i,row] of rows.entries()){
    const column=Math.floor((offset+i)/7)
    const week=weeks[column]??={from:row.date,to:row.date,count:0}
    week.count+=row.count
    week.to=row.date
    total+=row.count
    if(row.date.endsWith('-01')&&column<columns-1){
      ticks.push({label:monthName.format(Date.parse(row.date)),left:column/columns*100})
    }
  }
  const max=Math.max(1,...weeks.map(w=>w.count))
  return {start,end,offset,columns,rows,weeks,total,max,ticks}
}
