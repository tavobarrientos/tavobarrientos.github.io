// Orthographic CPU path for browsers without hardware acceleration and for SSR posters.
// Keep a transformed vertex buffer per group. Rasterize indexed, front-facing triangles.
const {floor,ceil,min,max,abs,exp,sqrt,round}=Math
export const tint=[[29,212,255],[255,132,30],[166,124,255]]
export const rest=[[-.465,.16,-.126],[.46,-.12,.20],[-.39,.10,-.20]]
export function raster(model, atlas, out, depth, size, lookX=0,lookY=0,blink=1,power=0,shade=0,screen) {
 const scale=size*.25,cen=size*.5,style=model.variant
 const [cr,cg,cb]=tint[style]
 const dim=shade*(1-.44*power),ar=1-.58*dim,ag=1-.43*dim,ab=1-.22*dim
 const soft=.54/scale, inv=1/(2*soft)
 const lit=screen&&screen.some(v=>v>0)
 let fillR=0,fillG=0,fillB=0
 if(lit)for(let j=0;j<12;j+=3){
   fillR+=.024*screen[j];fillG+=.024*screen[j+1];fillB+=.024*screen[j+2]
 }
 depth.fill(-Infinity);out.fill(0)
 for(const g of model.groups){
   const {position,normal,illumination,materialId}=g.geometry.attributes
   const v=position.array,n=normal.array,a=illumination.array,kind=materialId.array
   const index=g.geometry.index.array,m=g.object.matrixWorld.elements
   const xy=g.transformed??=new Float32Array(position.count*5)
   for(let j=0,k=0;j<v.length;j+=3,k+=5){
     const x=v[j],y=v[j+1],z=v[j+2],nx=n[j],ny=n[j+1],nz=n[j+2]
     xy[k]=cen+(x*m[0]+y*m[4]+z*m[8]+m[12])*scale
     xy[k+1]=cen-(x*m[1]+y*m[5]+z*m[9]+m[13])*scale
     xy[k+2]=x*m[2]+y*m[6]+z*m[10]+m[14]
     xy[k+3]=nx*m[0]+ny*m[4]+nz*m[8];xy[k+4]=nx*m[1]+ny*m[5]+nz*m[9]
   }
   for(let j=0;j<index.length;j+=3){
     const ai=index[j],bi=index[j+1],ci=index[j+2]
     const A=ai*5,B=bi*5,C=ci*5
     const x1=xy[A],y1=xy[A+1],x2=xy[B],y2=xy[B+1],x3=xy[C],y3=xy[C+1]
     const dx=x2-x1,dy=y2-y1,ux=x3-x1,uy=y3-y1
     const det=dx*uy-dy*ux
     if(det>=-.000001)continue
     const l=max(0,ceil(min(x1,x2,x3))),r=min(size-1,floor(max(x1,x2,x3)))
     const t=max(0,ceil(min(y1,y2,y3))),b=min(size-1,floor(max(y1,y2,y3)))
     if(l>r||t>b)continue
     const id=kind[ai],tile=style&&(id===4||id===5)?id+(style===1?4:6):id
     const receiver=id!==4&&id!==5&&id!==14
     const shaded=dim!==0&&receiver
     const response=id===12?.84:id===3?1:id===13?.56:id===6?.11:.36
     const offset=(tile%4+((tile>>2)*1024))*256
     const dp=uy/det,dq=-dy/det
     for(let y=t;y<=b;y++){
       let p=(uy*(l-x1)-ux*(y-y1))/det, q=(dx*(y-y1)-dy*(l-x1))/det
       for(let x=l;x<=r;x++,p+=dp,q+=dq){
         const f=1-p-q
         if(p<-.00001||q<-.00001||f<-.00001)continue
         const slot=y*size+x
         const z=xy[A+2]*f+xy[B+2]*p+xy[C+2]*q
         if(depth[slot]>=z)continue
         depth[slot]=z
         const nx=xy[A+3]*f+xy[B+3]*p+xy[C+3]*q,ny=xy[A+4]*f+xy[B+4]*p+xy[C+4]*q
         const o=(offset+round(127.5*(1+nx))+1024*round(127.5*(1-ny)))*4
         const ao=a[ai]*f+a[bi]*p+a[ci]*q
         let red=atlas[o]*ao,green=atlas[o+1]*ao,blue=atlas[o+2]*ao
         if(shaded){red*=ar;green*=ag;blue*=ab}
         // Same four incoming LCD lobes and material response as WebGL.
         if(lit&&receiver){
           let dx=.7*nx+.3*(x-cen)/scale,dy=.7*ny+.3*(cen-y)/scale,gain=response
           if(id===1){
             const u=(v[3*ai]*f+v[3*bi]*p+v[3*ci]*q)/.674
             const h=(v[3*ai+1]*f+v[3*bi+1]*p+v[3*ci+1]*q-.138)/.485
             dx=.36*nx+.64*u;dy=.36*ny+.64*h
             gain=.13+.36*min(1,u*u*u*u+h*h*h*h)
           }
           const ix=dx>0?0:3,iy=dy>0?6:9,xx=dx*dx,yy=dy*dy
           const R=fillR+xx*screen[ix]+yy*screen[iy]
           const G=fillG+xx*screen[ix+1]+yy*screen[iy+1]
           const B=fillB+xx*screen[ix+2]+yy*screen[iy+2]
           const peak=.32*max(R,G,B),factor=gain*ao
           red+=factor*(R*255-(peak+.62*R)*red)
           green+=factor*(G*255-(peak+.62*G)*green)
           blue+=factor*(B*255-(peak+.62*B)*blue)
         }
         if(id===1){
           const u=v[3*ai]*f+v[3*bi]*p+v[3*ci]*q
           const vPos=v[3*ai+1]*f+v[3*bi+1]*p+v[3*ci+1]*q
           const X=abs(u-lookX),Y=vPos-lookY
           const ex=X-.244,ey=max(0,abs(Y-.246)/blink-.084)
           const sx=max(0,X-.155),sy=Y+.067-.073*min(1,X*X/.024025)
           const d=min(sqrt(ex*ex+ey*ey)-.054,sqrt(sx*sx+sy*sy)-.029)
           const glow=.51*exp(-max(0,d)*24)+.13*exp(-max(0,d)*8)
           const spot=max(0,min(1,.5-d*inv)),core=max(0,min(1,.5-(d+.018)*inv))
           red+=glow*cr+spot*cr+core*117
           green+=glow*cg+spot*cg+core*109
           blue+=glow*cb+spot*cb+core*115
           if(power){
             const rx=u/.674,ry=(vPos-.138)/.485
             const emission=power*(.13+.29*min(1,rx*rx*rx*rx+ry*ry*ry*ry)+.54*glow)
             red+=emission*cr;green+=emission*cg;blue+=emission*cb
           }
         }else if(power){
           if(id===4||id===5||id===14){
             red+=power*(.56*cr+105);green+=power*(.56*cg+105);blue+=power*(.56*cb+105)
           }else if(id===2||id===6){
             red+=power*.24*cr;green+=power*.24*cg;blue+=power*.24*cb
           }else if(id===12){
             const rim=power*max(0,min(1,(nx*nx+ny*ny-.42)*1.85))
             red+=rim*(.47*cr-.18*red);green+=rim*(.47*cg-.18*green);blue+=rim*(.47*cb-.18*blue)
           }
         }
         const k=slot*4
         out[k]=red;out[k+1]=green;out[k+2]=blue;out[k+3]=255
       }
     }
   }
 }
}
