// A flying compact computer. Coordinates are local, with the CRT looking along +Z.
// Each part shares its indexed geometry between WebGL, CPU rendering and posters.
import {BufferGeometry,Float32BufferAttribute,Group,Vector3,Matrix4,Euler} from 'three'
const {PI,cos,sin,min}=Math
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const tr=(x=0,y=0,z=0,rx=0,ry=0,rz=0)=>new Matrix4().makeRotationFromEuler(new Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
const glass=1,slate=2,metal=3,accent=4,lamp=5,black=6,resin=12,trim=13,orange=14
export function design(small=false,variant=0){
 const groups=[]
 function section(pivot){
   const batch={pivot,xyz:[],amb:[],skin:[],faces:[]}
   groups.push(batch)
   return batch
 }
 let part=section(V())
 // Sweep rounded rectangular profiles. Each ring specifies depth, half-width,
 // half-height, corner radius, occlusion and optional vertical centre.
 function shell(mat,profile,t=tr(),steps=small?4:8){
   const base=part.xyz.length/3, count=4*(steps+1)
   for(let j=0;j<profile.length;j++){
     const [z,w,h,r,light=1,y=0]=profile[j]
     for(let i=0;i<count;i++){
       const k=Math.floor(i/(steps+1)),a=(k+i%(steps+1)/steps)*PI/2
       const x=(k===0||k===3?w-r:r-w)+r*cos(a)
       const pt=V(x,y+(k<2?h-r:r-h)+r*sin(a),z).applyMatrix4(t).sub(part.pivot)
       part.xyz.push(pt.x,pt.y,pt.z)
       part.amb.push(light)
       part.skin.push(mat)
       if(j){
         const q=base+(j-1)*count+i,p=base+(j-1)*count+(i+1)%count
         part.faces.push(q,p,q+count,p,p+count,q+count)
       }
     }
   }
 }
 const drum=(mat,profile,t,n=small?3:6)=>shell(mat,profile.map(([z,r,l])=>[z,r,r,r,l]),t,n)
 const plate=(mat,w,h,r,t,light=1)=>{
   const b=min(.007,w*.4,h*.4)
   shell(mat,[[-.012,w,h,r,.65],[0,w,h,r,light],[b,w-b,h-b,Math.max(0,r-b),light],[b,0,0,0,light]],t,small?2:4)
 }
 // Tapered two-piece injection-moulded enclosure, including the seam behind the bezel.
 shell(resin,[
   [-.803,0,0,0],[-.803,.59,.59,.106],[-.8,.63,.635,.14],[-.783,.675,.68,.158],
   [-.754,.702,.704,.162],[-.703,.72,.723,.17],[-.50,.78,.769,.176],
   [-.42,.798,.788,.18],[.142,.878,.844,.185],[.17,.879,.843,.185],
   [.18,.87,.837,.181,.63],[.19,.86,.83,.18,.4]
 ])
 shell(slate,[[.165,.875,.84,.18],[.216,.88,.844,.18]])
 shell(resin,[
   [.197,.875,.838,.182,.68],[.207,.885,.85,.187],[.233,.892,.856,.19],
   [.48,.908,.862,.192],[.542,.908,.862,.192],[.589,.898,.853,.178],
   [.628,.878,.834,.167],[.658,.846,.806,.153],[.675,.808,.772,.137],
   [.68,.789,.754,.127],[.68,.777,.63,.156,1,.102],[.68,.772,.590,.167,.99,.138],
   [.673,.759,.578,.17,.92,.138],[.637,.725,.543,.164,.69,.138],[.631,.714,.532,.157,.55,.138]
 ])
 // Recessed CRT gasket and polished, curved front glass.
 const screen=tr(0,.138)
 shell(slate,[[.627,.729,.549,.171],[.649,.719,.536,.161],[.658,.702,.519,.151],
              [.67,.69,.501,.15],[.671,.678,.491,.151]],screen)
 shell(black,[[.67,.682,.495,.15],[.68,.671,.481,.143],[.668,.656,.47,.146]],screen)
 const base=part.xyz.length/3
 const n=small?18:34
 for(let row=0;row<=n;row++){
   for(let col=0;col<=n;col++){
     const x=2*col/n-1,y=2*row/n-1
     const p=Math.pow
     const u=x*(1-.105*p(y,8)*p(x,6)),v=y*(1-.13*p(x,8)*p(y,6))
     const depth=.679+.132*(1-u*u)*(1-v*v)+.024*(1-u*u-v*v)
     part.xyz.push(.674*u,.138+.485*v,depth)
     part.amb.push(1-.29*Math.pow(Math.max(Math.abs(x),Math.abs(y)),10))
     part.skin.push(glass)
     if(row&&col){
       const a=base+(row-1)*(n+1)+col-1
       part.faces.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)
     }
   }
 }
 // Floppy drive, eject switch, luminous status light and small striped case badge.
 const face=(x,y,z=.682)=>tr(x,y,z)
 plate(trim,.296,.055,.032,face(.345,-.603),.83)
 plate(black,.284,.039,.026,face(.345,-.603,.691))
 plate(slate,.246,.008,.006,face(.339,-.626,.697))
 plate(trim,.065,.019,.012,face(.55,-.703))
 plate(accent,.057,.014,.011,face(.55,-.703,.692))
 drum(trim,[[.674,.059],[.684,.05],[.687,.039],[.687,0]],tr(-.084,-.602))
 drum(orange,[[.685,.038],[.7,.035],[.705,0]],tr(-.084,-.602))
 plate(trim,.086,.079,.023,face(-.587,-.601))
 plate(slate,.077,.067,.016,face(-.587,-.601,.694))
 for(let j=0;j<3;j++)plate([orange,accent,lamp][j],.013,.041,.008,tr(-.625+.038*j,-.601,.703,0,0,-.31))
 // Recessed vents on both side walls, aligned to the shell taper.
 for(const side of [-1,1]){
   function panel(y,z,d=0){
     return tr(side*(.858+.142*z+d),y,z,0,side*(PI/2+.141))
   }
   for(let i=0;i<8;i++){
     const z=-.349+.059*i
     plate(trim,.0195,.154,.018,panel(.397,z),.92)
     plate(black,.013,.148,.013,panel(.397,z,.006),.93)
   }
   for(const z of [-.306,.06]){
     drum(trim,[[-.01,.038],[.004,.033],[.007,0]],panel(-.57,z))
     drum(slate,[[.005,.022],[.009,.018],[.009,0]],panel(-.57,z),3)
   }
   if(!small)for(let j=0;j<4;j++)plate(slate,.166,.014,.012,panel(-.38+j*.056,-.122))
 }
 for(let j=0;j<7;j++){
   const z=-.33+j*.059
   plate(slate,.29,.016,.014,tr(0,.832+.099*z,z,-PI/2-.10))
 }
 // Port panel visible when the agent rolls.
 plate(trim,.502,.162,.044,tr(0,-.35,-.804,0,PI),.82)
 for(let i=0;i<4;i++)plate(black,.088,.055,.011,tr(-.33+.22*i,-.35,-.817,0,PI))
 for(let j=0;j<5;j++)plate(slate,.356,.018,.012,tr(0,.08+j*.079,-.805,0,PI))
 // A stepped plinth carrying a concealed levitation coil.
 const baseplate=tr(0,-.796,.026,PI/2)
 shell(trim,[[-.03,.66,.526,.116,.59],[.071,.66,.526,.116,.63],[.107,.645,.514,.114],
             [.128,.612,.498,.105],[.131,0,0,0]],baseplate)
 shell(slate,[[.13,.574,.46,.11],[.157,.567,.456,.109],[.182,.536,.444,.109],[.182,0,0,0]],baseplate)
 shell(accent,[[.18,.508,.383,.112],[.205,.465,.345,.095],[.205,0,0,0]],baseplate)
 shell(lamp,[[.203,.46,.341,.085],[.218,.439,.32,.075],[.219,0,0,0]],baseplate)
 // A single spring aerial with a coloured signal bulb instead of wings.
 const side=variant===1?-1:1,stem=V(side*.52,.8,-.205)
 const antenna=section(stem)
 part=antenna
 const tilt=tr(stem.x,stem.y,stem.z,-PI/2,0,0)
 const length=[.32,.26,.285][variant]
 antenna.bulbY=length+.078
 drum(slate,[[-.05,.094],[.055,.092],[.072,.075],[.074,0]],tilt)
 drum(metal,[[.074,.057],[.114,.055],[.127,.046],[.127,0]],tilt)
 drum(metal,[[.127,.018],[length,.014]],tilt)
 drum(accent,[[length-.025,.036],[length+.01,.056],[length+.041,.062],[length+.077,.051],[length+.096,0]],tilt)
 drum(lamp,[[length+.046,.062],[length+.076,.054],[length+.099,.033],[length+.11,0]],tilt)
 const rig=new Group()
 for(const g of groups){
   const geo=new BufferGeometry()
   geo.setAttribute('position',new Float32BufferAttribute(g.xyz,3))
   geo.setAttribute('illumination',new Float32BufferAttribute(g.amb,1))
   geo.setAttribute('materialId',new Float32BufferAttribute(g.skin,1))
   geo.setIndex(g.faces)
   geo.computeVertexNormals()
   g.geometry=geo
   delete g.xyz;delete g.amb;delete g.skin;delete g.faces
   g.object=new Group()
   g.object.position.copy(g.pivot)
   rig.add(g.object)
 }
 return {rig,groups,variant,antenna,side}
}

export function pose(model,yaw,pitch,bank,lift,time){
 const {rig,antenna,side}=model
 rig.rotation.set(pitch,yaw,bank,'ZXY')
 antenna.object.rotation.z=-side*(.27+.056*sin(3.8*time+model.variant)+.19*lift)
 antenna.object.rotation.x=-.08+.14*lift
 rig.updateMatrixWorld(true)
}
