import {deskShadows,agentShadows} from './shadows.mjs'
import {deskScreenLight} from './desk-light.mjs'

// Light receivers in the Studio painting's 1672 × 941 coordinate system.
// The left quarter is outside the desk, so it needs no pixel buffer.
const width=1672,height=941,left=width/4
const {min,max,sin,cos,hypot}=Math
const clamp=(v,a,b)=>min(b,max(a,v))

function surfaces(){
  const path=d=>new Path2D(d)
  const wood=path('M418 727L798 672L970 632L1672 658V941H1260L418 837Z')
  const mat=path('M742 729L1014 649L1492 712L1406 803Q1399 810 1388 807L744 734Z')
  const keyboard=path('M945 702L1008 649L1328 672L1296 733L946 706Z')
  const mouse=path('M1348 732Q1353 689 1393 691Q1433 694 1444 731Q1444 748 1397 745Q1365 744 1348 732Z')
  const cup=path('M1487 649C1487 641 1582 640 1585 650L1581 725Q1578 749 1535 750Q1492 748 1488 726Z')
  const handle=path('M1583 669C1624 656 1628 734 1581 724')
  const coaster=path('M1477 744C1476 729 1603 729 1602 746L1601 755C1594 769 1482 766 1477 755Z')
  const tin=path('M730 651L781 642L879 649L879 674L833 684L731 670Z')
  const spool=path('M831 590Q862 584 894 590L884 595V636L895 640Q863 650 831 640L840 636V594Z')
  const pens=path('M887 562Q926 568 968 562L962 645Q947 654 896 647Z')
  const consoleTop=path('M892 816L1016 738L1129 754Q1140 756 1132 765L1059 841Q1051 850 1030 849L904 832Q890 829 892 816Z')
  const board=path('M1123 828L1182 787L1241 797L1196 842Z')
  const cartridge=path('M1232 853L1290 803L1375 814L1326 869Z')
  const lamp=path('M1425 342Q1444 284 1501 276L1517 234Q1544 228 1566 243L1556 284Q1587 307 1582 379Q1550 396 1425 342Z')
  const bezel=path('M978 606L999 407L1531 367L1516 627Z')
  const screen=path('M984 588L1002 415L1524 377L1509 604Z')
  // The mat and the handheld overlap, so cut out their combined silhouette.
  const gloss=new Path2D(wood)
  gloss.addPath(path('M741 729L1014 649L1492 712L1400 812L1137 779L1056 874L892 855L889 816L965 764L741 735Z'))
  for(const shape of [coaster,board,cartridge,tin])gloss.addPath(shape)
  const rounded=[
    [cup,1536,697,50,52],[mouse,1396,719,49,28],[pens,927,605,39,46],
    [spool,862,617,30,29],[lamp,1508,327,81,53]
  ]
  return {wood,mat,keyboard,mouse,cup,handle,coaster,tin,spool,pens,consoleTop,board,cartridge,lamp,bezel,screen,gloss,rounded}
}

// Bake an opacity map once per size. The luminance of the existing artwork
// retains wood grain, spaces between keys and the shadows under the props.
function receiverMap(canvas,shapes,art){
  const {wood,mat,keyboard,mouse,cup,handle,coaster,tin,spool,pens,consoleTop,board,cartridge,lamp,bezel,screen}=shapes
  const mask=document.createElement('canvas')
  const w=mask.width=canvas.width,h=mask.height=canvas.height
  const c=mask.getContext('2d',{willReadFrequently:true})
  const sx=w/(width-left)
  c.setTransform(sx,0,0,h/height,-left*sx,0)
  const paint=(shape,value,stroke=0)=>{
    if(typeof shape==='string')shape=new Path2D(shape)
    c.fillStyle=c.strokeStyle='rgb('+value+',0,0)'
    if(stroke){c.lineWidth=stroke;c.stroke(shape)}
    else c.fill(shape)
  }
  c.lineJoin=c.lineCap='round'
  // Wall, shelving, articulated lamp, monitor casing and the LCD.
  paint('M418 0H1672V941H418Z',30)
  paint('M1220 115L1672 74V263L1212 299Z',88)
  paint('M1575 270L1655 387L1597 596V656',178,19)
  paint(lamp,170)
  paint('M1426 341Q1447 283 1502 276M1513 239L1503 274M1582 283L1657 387L1598 579',255,4)
  paint(bezel,68)
  paint('M979 581L999 407L1518 368M1511 620L1516 421',235,3)
  paint('M981 590L1511 605',186,2)
  paint(screen,0)
  paint('M1205 614L1270 616V653H1204Z',130)
  paint(wood,195)
  paint('M1546 648L1647 642L1672 664V698Q1644 705 1582 700Z',90)
  paint('M1002 640L1245 632L1367 642L1365 660L1318 671L1010 652Z',88)
  paint(mat,77)
  // Raised surfaces catch more light than the recesses beneath them.
  paint('M945 722L1009 651L1330 674L1328 700L1299 751L947 723Z',25)
  paint(coaster,40)
  paint('M1349 732Q1347 749 1402 750Q1449 752 1445 732Z',24)
  paint('M888 815L1139 758L1138 783L1052 879L885 853Z',51)
  for(const [shape,response] of [[tin,152],[spool,167],[pens,125],[keyboard,166],
      [mouse,83],[cup,104],[consoleTop,157],[board,145],[cartridge,135]]){
    paint(shape,response)
    paint(shape,197,1.8)
  }
  paint(handle,139,10)
  paint('M876 503L900 564M906 487L918 562M963 523L940 564M923 515L929 564',196,6)
  paint('M830 591Q861 585 894 591M887 561Q924 567 964 561M1488 649Q1531 660 1584 649M946 703L1009 650L1328 673',255,2.6)
  paint('M1487 716Q1532 736 1583 721L1578 740Q1531 759 1494 739Z',48)
  paint('M730 652L824 659L876 650M893 819L1016 738L1128 754M1364 699Q1378 687 1407 695',239,2)
  paint('M967 781L1022 744L1118 758L1076 796Z',97)
  const surface=c.getImageData(0,0,w,h)
  let texture
  if(art){
    c.drawImage(art,0,0,width,height)
    texture=c.getImageData(0,0,w,h).data
  }
  const p=surface.data
  for(let j=0;j<p.length;j+=4){
    const l=texture?(texture[j]+2*texture[j+1]+texture[j+2])/4:82
    const base=p[j]>=230?.73:.31
    p[j+3]=p[j]*(base+(1-base)*min(1,l/147))
  }
  c.putImageData(surface,0,0)
  return mask
}

function makeLight(color){
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=192
  const c=sprite.getContext('2d'),g=c.createRadialGradient(96,96,0,96,96,96)
  for(const [at,a] of [[0,1],[.14,.91],[.34,.66],[.55,.31],[.78,.075],[1,0]]){
    g.addColorStop(at,'rgba('+color+','+a+')')
  }
  c.fillStyle=g;c.fillRect(0,0,192,192)
  return sprite
}

export function deskReflections(desk,bots,colors){
  const canvas=desk.querySelector('.reflections')
  const shadowCanvas=desk.querySelector('.desk-shadows')
  const flightCanvas=desk.querySelector('.agent-shadows')
  const room=document.documentElement.dataset
  const display=deskScreenLight(desk)
  let ctx,shapes,lights,mask,scale,ox,oy,quality,theme,previous=-1,lit=false
  let shadows,extra,flight,previousLamp
  function resize(box,bounds){
    scale=box.width/width
    ox=box.left-bounds.left;oy=box.top-bounds.top
    // Reuse the texture for crop changes and for small shifts of mobile browser chrome.
    const resolution=Math.ceil(clamp(scale*min(devicePixelRatio,1.5),.4,1)*20)/20
    if(quality!==resolution){
      quality=resolution;mask=null
      shapes??=surfaces()
      flight=agentShadows(flightCanvas,shapes,quality)
      display.resize(shapes,quality)
    }
    previous=-1
  }
  function prepare(){
    theme=room.theme
    if(!ctx){
      ctx=canvas.getContext('2d')
      lights=colors.map(makeLight)
    }
    canvas.width=Math.round((width-left)*quality)
    canvas.height=Math.round(height*quality)
    const sx=canvas.width/(width-left)
    ctx.setTransform(sx,0,0,canvas.height/height,-left*sx,0)
    shadows=deskShadows(shadowCanvas,shapes,quality,theme==='light')
    extra=null
    const url=getComputedStyle(desk).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)?.[1]
    mask=receiverMap(canvas,shapes)
    if(!url)return
    const art=new Image()
    art.src=url
    const initial=mask
    art.decode().then(()=>{
      if(mask===initial){
        mask=receiverMap(canvas,shapes,art)
        if(room.lamp==='off')draw()
      }
    }).catch(()=>{}) // The geometric material map also works without pixel access.
  }

  function glow(ctx,sprite,x,y,rx,ry,strength){
    if(strength<.002)return
    ctx.globalAlpha=min(1,strength)
    ctx.drawImage(sprite,x-rx,y-ry,2*rx,2*ry)
  }

  function project(ctx,b){
    const sprite=lights[b.i],r=b.r/scale
    // Project the emitter, including its roll, onto the foreshortened worktop.
    const x=(b.x-ox)/scale+sin(b.bank)*r*.72,y=(b.y-oy)/scale+cos(b.bank)*r*.82
    const surfaceY=clamp(705+.064*(x-980)+.075*(y-360)+.53*max(0,y-695),660,890)
    const altitude=max(0,surfaceY-y)
    const reach=153+.58*r+.39*altitude
    const power=b.power/(1+(altitude/(441+r))**2)
    const lens=(dx,dy,rx,ry,intensity)=>glow(ctx,sprite,dx,dy,rx,ry,intensity)
    // Light around the source falls onto the wall, lamp and monitor surround.
    lens(x,y-r*.36,250+r,231+r,b.power*.63)
    // Let broad light reach the raised objects above the plane of the desk.
    lens(x,surfaceY,reach*1.28,126+altitude*.18,power*.89)
    // Only exposed varnish carries the long, narrow reflection.
    ctx.save()
    ctx.clip(shapes.wood)
    ctx.clip(shapes.gloss,'evenodd')
    const reflected=x+.052*(x-1120)
    lens(reflected,surfaceY+68,reach*.42,181,power*.56)
    lens(reflected,surfaceY+82,reach*.18,141,power*.37)
    ctx.restore()
    // Rounded surfaces have a sliding highlight on the side facing the source.
    for(const [shape,cx,cy,rx,ry] of shapes.rounded){
      const dx=x-cx,dy=y-cy
      const direct=max(0,1-hypot(dx/370,dy/535))
      const bounce=max(0,1-hypot(dx/285,(surfaceY-cy)/208))
      const strength=max(b.power*direct**1.45,power*bounce*.84)
      if(strength<.015)continue
      const u=dx/hypot(dx,109)
      ctx.save();ctx.clip(shape)
      lens(cx+rx*u*.8,cy-ry*.36,rx*.92,ry*1.65,strength*.64)
      lens(cx+rx*u*.84,cy-ry*.31,rx*.21,ry*1.43,strength*.8)
      ctx.restore()
    }
    shadows.cast(ctx,x,surfaceY,altitude,reach,r,b.power)
  }
  function draw(){
    if(!bots.some(b=>b.power>.002)){
      if(lit){
        ctx.clearRect(left,0,width-left,height)
        shadows.clear()
      }
      lit=false
      return
    }
    if(!mask||theme!==room.theme)prepare()
    lit=true
    ctx.clearRect(left,0,width-left,height)
    shadows.clear()
    ctx.globalCompositeOperation='screen'
    let first=true
    for(const b of bots){
      if(b.power<=.002)continue
      if(first){
        project(ctx,b)
        first=false
        continue
      }
      // During a handoff or parallel task, shade each light independently.
      if(!extra){
        const layer=document.createElement('canvas')
        layer.width=canvas.width;layer.height=canvas.height
        extra=layer.getContext('2d')
        extra.setTransform(ctx.getTransform())
        extra.globalCompositeOperation='screen'
      }
      extra.clearRect(left,0,width-left,height)
      project(extra,b)
      ctx.globalAlpha=1
      ctx.drawImage(extra.canvas,left,0,width-left,height)
    }
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='destination-in'
    ctx.drawImage(mask,left,0,width-left,height)
    ctx.globalCompositeOperation='source-over'
  }
  return {
    resize,
    frame(t,force,activity){
      if(!scale)return
      if(activity)display.frame(t,activity,room.theme)
      const lamp=room.lamp
      if(!force&&t-previous<.032&&lamp===previousLamp&&(lamp!=='off'||theme===room.theme))return
      previous=t;previousLamp=lamp
      // Every body blocks ambient light, even between monitor tasks.
      flight(bots,ox,oy,scale)
      if(lamp==='off')draw()
    }
  }
}
