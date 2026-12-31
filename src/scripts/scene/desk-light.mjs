import {screenSources} from './screen-light.mjs'

// Only the part of the painting occupied by the desktop and its props.
const left=640,top=480,width=1032,height=440
const {max,min,round,ceil,floor,exp}=Math

// The red channel follows the grain, key tops and raised details in the art.
// Green is the independent specular response of dark or polished materials.
function receivers(mask,s,art){
  const {width:w,height:h}=mask
  const c=mask.getContext('2d',{willReadFrequently:true})
  c.setTransform(w/width,0,0,h/height,-left*w/width,-top*h/height)
  c.clearRect(left,top,width,height)
  c.lineJoin=c.lineCap='round'
  const response=(surface,shine)=>'rgb('+surface+','+shine+',0)'
  function paint(shape,surface,shine=0,line=0){
    const path=typeof shape==='string'?new Path2D(shape):shape
    c.fillStyle=c.strokeStyle=response(surface,shine)
    if(line){c.lineWidth=line;c.stroke(path)}
    else c.fill(path)
  }
  function curved(shape,x,y,u,v,stops){
    const gradient=c.createLinearGradient(x,y,u,v)
    for(const [at,surface,shine] of stops)gradient.addColorStop(at,response(surface,shine))
    c.fillStyle=gradient;c.fill(shape)
  }

  paint(s.wood,84,10)
  paint(s.mat,40,7)
  paint('M942 720L1008 650L1332 674L1329 696L1304 756L943 725Z',14)
  paint('M1344 731Q1345 754 1400 751Q1454 751 1443 727Z',10)
  paint('M891 814L1135 754L1138 783L1056 877L889 856Z',19)
  paint('M1209 612H1272V648H1209ZM1113 646L1324 637L1367 644L1310 664Z',61,10)
  paint('M1114 646L1311 659L1365 643',125,49,2)
  // The keyboard is lit from its back edge. Leave the front fascia dark.
  paint(s.keyboard,238,6)
  paint('M944 705L1294 733L1328 676',87,36,1.6)
  curved(s.mouse,1390,691,1380,741,[
    [0,119,128],[.18,91,90],[.51,52,34],[.87,18,4],[1,12,0]])
  paint('M1350 722Q1361 700 1373 696Q1382 691 1396 692',112,119,1.8)
  paint('M1364 701Q1378 698 1385 711L1395 725',43,16,1.5)

  // The mug faces the workflow. The metal cup and spool face the terminal.
  paint(s.coaster,56,3)
  paint(s.handle,56,4,10)
  curved(s.cup,1487,685,1585,685,[
    [0,78,76],[.13,79,51],[.39,66,21],[.75,24,1],[1,12,0]])
  paint('M1488 649Q1502 659 1553 654M1488 649Q1501 641 1566 646',120,116,2)
  paint(s.tin,107,10);paint(s.spool,148,17)
  curved(s.pens,888,600,967,600,[
    [0,29,0],[.38,62,7],[.75,150,34],[.91,182,53],[1,91,17]])
  paint('M877 502L901 563M906 487L919 561M963 523L941 562M923 516L929 564',132,26,4)
  paint('M888 562Q924 566 965 562M831 590Q863 585 893 590M732 652L825 661L876 650',154,83,2)
  paint('M876 596L876 635M946 569L946 638M826 663V681',125,78,3)
  // Hard edges take a little more light. Leave the handheld LCD untouched.
  paint(s.consoleTop,158,19)
  paint(s.consoleTop,179,78,2)
  paint('M968 780L1022 743L1118 756L1078 797Z',0)
  paint(s.board,198,21);paint(s.cartridge,135,17)
  paint('M1126 825L1181 787L1239 797M1234 849L1290 803L1374 814',125,71,2)
  const map=c.getImageData(0,0,w,h),p=map.data
  let texture
  if(art){
    c.drawImage(art,0,0,1672,941)
    texture=c.getImageData(0,0,w,h).data
  }
  for(let j=0;j<p.length;j+=4){
    if(!p[j+3])continue
    const luma=texture?(texture[j]+2*texture[j+1]+texture[j+2])/4:112
    const value=min(1,luma/202)
    p[j+3]*=(p[j]*(.085+.915*value*value)+p[j+1])/255
  }
  c.putImageData(map,0,0)
}

// Concentrate the dynamic work in a small linear RGB buffer. Only the
// receiver mask needs full resolution, and only when the crop or art changes.
export function deskScreenLight(desk){
  const canvas=desk.querySelector('.screen-bounce'),c=canvas.getContext('2d')
  const mask=document.createElement('canvas'),field=document.createElement('canvas')
  const w=field.width=172,h=field.height=74
  const f=field.getContext('2d'),pixels=f.createImageData(w,h)
  const energy=new Float32Array(w*h*3),smooth=new Float32Array(energy.length)
  const accent=new Float32Array(3)
  let shapes,previous=-1,theme,art,writing

  function pool(u,v,rx,ry,rgb,amount){
    if(amount<.001)return
    const x=(u-left)*w/width-.5,y=(v-top)*h/height-.5
    const a=rx*w/width,b=ry*h/height
    const x0=max(0,floor(x-a)),x1=min(w,ceil(x+a))
    const y0=max(0,floor(y-b)),y1=min(h,ceil(y+b))
    for(let j=y0;j<y1;j++){
      const row=1-((j-y)/b)**2
      let k=(j*w+x0)*3
      for(let i=x0;i<x1;i++,k+=3){
        const t=row-((i-x)/a)**2
        if(t<=0)continue
        const strength=amount*t*t
        energy[k]+=rgb[0]*strength
        energy[k+1]+=rgb[1]*strength
        energy[k+2]+=rgb[2]*strength
      }
    }
  }

  function project(u,v,rgb,flux,reach,focus){
    const x=u-14,y=668+.056*(u-1100)+.36*(v-490)
    // Preserve the hue of the small status icon against the blue light of
    // the idle editor. While typing, keep the reflection near the cursor.
    if(!writing&&u<1254){
      if(focus){
        for(let i=0;i<3;i++)accent[i]=rgb[i]**1.7
        rgb=accent
      }else flux*=.45
    }
    // Broad diffuse spill, then a confined reflection on the varnish.
    pool(x,y,reach*2.35,reach*1.68,rgb,flux*(focus ? .81 : .57))
    pool(x-41,y+101,reach*.91,184,rgb,flux*.43)
    if(!focus)return
    if(u<1254){
      pool(u-4,y,112,43,rgb,flux*.48)
      if(writing)pool(u-9,y,59,19,rgb,flux*.84)
      else pool(u,676,170,49,rgb,flux*1.13)
      pool(935+.10*(u-1080),605,109,137,rgb,flux*.65)
      pool(1001+.42*(u-1090),788,152,82,rgb,flux*.44)
    }else{
      // A moving reflection on the curved mouse and a narrower one on the cup.
      pool(1382+.20*(u-1370),705+.10*(v-490),39,19,rgb,flux*1.66)
      pool(1503+.075*(u-1370),670+.2*(v-490),46,100,rgb,flux*.91)
      pool(1270+.42*(u-1370),811,165,91,rgb,flux*.44)
    }
  }

  function composite(){
    f.putImageData(pixels,0,0)
    c.globalCompositeOperation='copy'
    c.drawImage(field,0,0,canvas.width,canvas.height)
    c.globalCompositeOperation='destination-in'
    c.drawImage(mask,0,0)
    c.globalCompositeOperation='source-over'
  }

  function resize(s,quality){
    shapes=s
    canvas.width=mask.width=round(width*quality)
    canvas.height=mask.height=round(height*quality)
    theme=null;previous=-1
  }
  function frame(t,activity,currentTheme){
    if(theme!==currentTheme){
      theme=currentTheme
      receivers(mask,shapes)
      const src=getComputedStyle(desk).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)?.[1]
      const image=art=new Image()
      if(src){
        image.src=src
        image.decode().then(()=>{
          if(art!==image)return
          receivers(mask,shapes,image)
          composite()
        }).catch(()=>{}) // Keep the geometric response when the texture is unavailable.
      }
      if(t===previous)composite()
    }
    if(previous>=0&&t-previous<.032)return
    const blend=previous<0?1:1-exp(-10*(t-previous))
    previous=t
    energy.fill(0)
    writing=activity.writing
    screenSources(activity,project)
    for(let i=0,j=0;i<smooth.length;i+=3,j+=4){
      for(let channel=0;channel<3;channel++){
        const k=i+channel
        smooth[k]+=(energy[k]-smooth[k])*blend
        pixels.data[j+channel]=255*smooth[k]/(1+.68*smooth[k])
      }
      pixels.data[j+3]=255
    }
    composite()
  }
  return {resize,frame}
}
