import {raster,tint} from './software.mjs'

// Shared orthographic view, one depth buffer, one baked lighting atlas. Geometry
// and the model matrices come from the Three.js rig. Colours are display sRGB.
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float illumination;
layout(location=3) in float materialId;
uniform mat4 world;
uniform vec4 view;
out vec3 norm;
out float light;
out vec2 local;
out vec2 plane;
flat out int material;
void main() {
 vec3 p=(world*vec4(position,1.)).xyz;
 gl_Position=vec4(view.xy+p.xy*view.zw,-p.z*.4,1.);
 norm=mat3(world)*normal;
 light=illumination;
 material=int(materialId);
 local=position.xy;
 plane=p.xy;
}`
const fragment=`#version 300 es
precision highp float;
in vec3 norm;
in float light;
in vec2 local;
in vec2 plane;
flat in int material;
uniform sampler2D atlas;
uniform vec3 hue;
uniform vec3 gaze;
uniform float power;
uniform vec3 ambient;
uniform vec3 screen[4];
uniform int paint;
out vec4 fragColor;
void main() {
 int m=material;
 if (m==4 || m==5) m+=paint;
 vec2 origin=vec2(float(m%4),float(m/4))*256.;
 vec2 uv=(origin+vec2(128.)+vec2(127.5,-127.5)*normalize(norm).xy)/1024.;
 vec3 col=texture(atlas,uv).rgb*light;
 // Let the LCD rake across the case and curved glass, before the face
 // and the agent's own LEDs emit light. Match the portable renderer.
 if(material!=4 && material!=5 && material!=14){
   col*=ambient;
   vec2 d=.7*norm.xy+.3*plane;
   float response=material==12?.84:material==3?1.:material==13?.56:material==6?.11:.36;
   if(material==1){
     vec2 uvGlass=(local-vec2(0.,.138))/vec2(.674,.485);
     vec2 sq=uvGlass*uvGlass;
     d=.36*norm.xy+.64*uvGlass;
     response=.13+.36*min(1.,dot(sq,sq));
   }
   vec3 spill=d.x*d.x*(d.x>0.?screen[0]:screen[1])
             +d.y*d.y*(d.y>0.?screen[2]:screen[3])
             +.024*(screen[0]+screen[1]+screen[2]+screen[3]);
   float peak=max(spill.r,max(spill.g,spill.b));
   // Leave room for the baked highlights on the light plastic.
   col+=light*response*(spill-(.32*peak+.62*spill)*col);
 }
 if(material==1) {
   vec2 e=local-gaze.xy;
   float eye=length(vec2(abs(e.x)-.244,max(0.,abs(e.y-.246)/gaze.z-.084)))-.054;
   float smile=length(vec2(max(0.,abs(e.x)-.155),e.y+.067-.073*min(1.,e.x*e.x/.024025)))-.029;
   float d=min(eye,smile);
   float aa=max(.0008,.55*fwidth(d));
   float glow=.51*exp(-24.*max(0.,d))+.13*exp(-8.*max(0.,d));
   col+=hue*(glow+1.-smoothstep(-aa,aa,d))+vec3(.46,.43,.45)*(1.-smoothstep(-aa,aa,d+.018));
   vec2 uvGlass=(local-vec2(0.,.138))/vec2(.674,.485);
   vec2 sq=uvGlass*uvGlass;
   col+=hue*power*(.13+.29*min(1.,dot(sq,sq))+.54*glow);
 } else if(material==4 || material==5 || material==14) {
   col+=power*(hue*.56+vec3(.41));
 } else if(material==2 || material==6) {
   col+=power*hue*.24;
 } else if(material==12) {
   float rim=clamp((dot(norm.xy,norm.xy)-.42)*1.85,0.,1.);
   col+=power*rim*(.47*hue-.18*col);
 }
 fragColor=vec4(col,1.);
}`
function hardware(gl,bots,texture) {
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,source)
   gl.compileShader(shader)
   gl.attachShader(program,shader)
   gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const uniform=key=>gl.getUniformLocation(program,key)
 const view=uniform('view'),world=uniform('world'),hue=uniform('hue'),paint=uniform('paint'),gaze=uniform('gaze')
 const power=uniform('power'),ambient=uniform('ambient')
 const screen=uniform('screen[0]')
 gl.enable(gl.CULL_FACE)
 gl.enable(gl.DEPTH_TEST)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 for(const bot of bots){
   for(const g of bot.model.groups){
     g.vao=gl.createVertexArray()
     gl.bindVertexArray(g.vao)
     const buffer=(target,values)=>{
       gl.bindBuffer(target,gl.createBuffer())
       gl.bufferData(target,values,gl.STATIC_DRAW)
     }
     ;['position','normal','illumination','materialId'].forEach((name,i)=>{
       const attr=g.geometry.getAttribute(name)
       buffer(gl.ARRAY_BUFFER,attr.array)
       gl.enableVertexAttribArray(i)
       gl.vertexAttribPointer(i,attr.itemSize,gl.FLOAT,false,0,0)
     })
     buffer(gl.ELEMENT_ARRAY_BUFFER,g.geometry.index.array)
   }
 }
 return {
   resize(w,h) {
     const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(3350000/(w*h)))
     gl.canvas.width=Math.round(w*ratio)
     gl.canvas.height=Math.round(h*ratio)
     gl.viewport(0,0,gl.canvas.width,gl.canvas.height)
   },
   frame(w,h,t,force,shade=0){
     gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
     for(const bot of bots){
       const {x,y,r,i,eye}=bot
       if(!r)continue
       gl.uniform4f(view,x*2/w-1,1-y*2/h,r*2/w,r*2/h)
       gl.uniform3fv(hue,tint[i].map(c=>c/255))
       gl.uniform1i(paint,[0,4,6][i])
       gl.uniform3fv(gaze,eye)
       gl.uniform1f(power,bot.power)
       gl.uniform3fv(screen,bot.screen)
       const dim=shade*(1-.44*bot.power)
       gl.uniform3f(ambient,1-.58*dim,1-.43*dim,1-.22*dim)
       for(const g of bot.model.groups){
         gl.uniformMatrix4fv(world,false,g.object.matrixWorld.elements)
         gl.bindVertexArray(g.vao)
         gl.drawElements(gl.TRIANGLES,g.geometry.index.count,gl.UNSIGNED_SHORT,0)
       }
     }
   }
 }
}
function portable(bots,texture){
  const src=document.createElement('canvas')
  src.width=src.height=1024
  const surface=src.getContext('2d',{willReadFrequently:true})
  surface.drawImage(texture,0,0)
  const atlas=surface.getImageData(0,0,1024,1024).data
  for(const bot of bots)bot.view=bot.el.querySelector('canvas').getContext('2d')
  let frame=0,previous=-1
  return {
    resize(){
      for(const b of bots){
        const w=Math.round(Math.min(b.i?386:758,b.r*4*Math.min(1.7,Math.max(1.25,window.devicePixelRatio))))
        b.view.canvas.width=b.view.canvas.height=w
        b.buffer=b.view.createImageData(w,w)
        b.depth=new Float32Array(w*w)
      }
      previous=-1
    },
    frame(w,h,t,force,shade=0){
      if(!force&&t-previous<.032)return
      for(const b of bots){
        // Alternate the small rigs, keeping all translations at display refresh rate.
        if(!force&&previous>=0&&b.i&&b.i-1===(frame&1)&&!b.drag)continue
        raster(b.model,atlas,b.buffer.data,b.depth,b.buffer.width,...b.eye,b.power,shade,b.screen)
        b.view.putImageData(b.buffer,0,0)
      }
      previous=t;frame++
    }
  }
}
export function renderer(canvas,bots,texture,onLoss){
  let gl
  try{
    gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:false})
    if(gl){
      const gpu=hardware(gl,bots,texture)
      const lost=()=>{
        canvas.hidden=true
        onLoss(portable(bots,texture))
      }
      canvas.addEventListener('webglcontextlost',lost,{once:true})
      // Release the context on purpose, without waking the software fallback.
      gpu.dispose=()=>{
        canvas.removeEventListener('webglcontextlost',lost)
        gl.getExtension('WEBGL_lose_context')?.loseContext()
      }
      return gpu
    }
  }catch{}
  canvas.hidden=true
  return portable(bots,texture)
}
