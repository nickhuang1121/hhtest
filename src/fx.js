import * as T from 'three'
import { ground } from './terrain.js'

// All of the animated geometry is instanced. CPU work during update is
// limited to advancing ages and recycling finished instances.
const stride = 14
const PI2 = Math.PI * 2
const random = Math.random
const zero = new T.Vector3()
const vertexHeader = `
  attribute vec4 spawn;    // initial position, radius
  attribute vec4 flight;   // velocity or endpoint, duration
  attribute vec4 pigment;  // linear RGB, elapsed seconds
  attribute vec2 style;    // type, phase
  varying vec3 vInk;
  varying vec4 vState;
  varying vec2 vUv;
`
const fragmentHeader = `
  varying vec3 vInk;
  varying vec4 vState;
  varying vec2 vUv;
`
const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Segment extrusion in view space preserves both perspective and a legible
// minimum width on distant silhouettes. Clip before projecting near the eye.
const rayVertex = vertexHeader + `
  uniform float viewportHeight;
  vec3 arc(float t) {
    return spawn.xyz + flight.xyz * ((1.0-exp(-2.1*t))/2.1) - vec3(0., 7.8*t*t, 0.);
  }
  void main() {
    float t = pigment.w;
    float life = t / flight.w;
    bool spark = style.x > .5;
    vec3 p = spawn.xyz;
    vec3 q = flight.xyz;
    if (spark) {
      p = arc(max(0., t-.028));
      q = arc(t+.009);
    }
    vec3 a = (viewMatrix * vec4(p,1.)).xyz;
    vec3 b = (viewMatrix * vec4(q,1.)).xyz;
    if (max(-a.z, -b.z) < .12) {
      gl_Position = vec4(0.,0.,2.,1.);
      return;
    }
    if (a.z > -.12) a = mix(a,b,(-.12-a.z)/(b.z-a.z));
    if (b.z > -.12) b = mix(b,a,(-.12-b.z)/(a.z-b.z));
    vec2 dir = b.xy/(-b.z) - a.xy/(-a.z);
    vec2 side = length(dir) < .00001 ? vec2(0.,1.) : normalize(vec2(-dir.y,dir.x));
    float along = position.x*.5+.5;
    vec3 point = mix(a,b,along);
    float pixel = (-2.*point.z) / (viewportHeight*projectionMatrix[1][1]);
    float width = spawn.w * (spark ? mix(.36,1.,along) : 1.-.52*life);
    float span = max(width,pixel*(spark ? .78 : 1.21));
    point.xy += side * position.y * span * 4.5;
    vInk = pigment.rgb;
    vState = vec4(life,style,clamp(width/span,.38,1.));
    vUv = vec2(along,position.y);
    gl_Position = projectionMatrix * vec4(point,1.);
  }
`
const rayFragment = fragmentHeader + `
  void main() {
    float life = vState.x;
    bool spark = vState.y>.5;
    float d = abs(vUv.y);
    float core = 1.-smoothstep(.035,.158,d);
    float halo = exp(-d*d*5.8);
    float power = (1.-life) * vState.w;
    float hot = exp(-abs(vUv.x - life*3.8)*24.);
    if (spark) {
      power *= smoothstep(0.,.65,vUv.x);
      hot = vUv.x * (1.-life);
    } else {
      power *= (1.-life*.42);
    }
    vec3 c = vInk * (.69+2.8*core+hot) + vec3(.86+hot)*core;
    gl_FragColor = vec4(c, power * mix((spark ? .23 : .44)*halo,1.,core));
` + output

const puffVertex = vertexHeader + `
  void main() {
    float t = pigment.w;
    float life = t/flight.w;
    bool flash = style.x == 0.;
    vec3 p = spawn.xyz + flight.xyz * (1.-exp(-life*3.2));
    vec4 center = viewMatrix * vec4(p,1.);
    float radius = spawn.w * (flash ? .8+.4*life : .19+.88*(1.-exp(-life*4.2)));
    float rot = flash ? 0. : style.y + life * sin(style.y*7.);
    float c = cos(rot), s = sin(rot);
    center.xy += mat2(c,s,-s,c) * position.xy * radius;
    vUv = position.xy;
    vInk = pigment.rgb;
    vState = vec4(life,style,smoothstep(.08,.36*radius+.13,-center.z));
    gl_Position = projectionMatrix * center;
  }
`
const puffFragment = fragmentHeader + `
  uniform sampler2D curl;
  void main() {
    float life = vState.x;
    float d2 = dot(vUv,vUv);
    if (d2>1.) discard;
    if (vState.y == 0.) {
      float core = exp(-d2*79.);
      float halo = exp(-d2*5.6);
      float glint = exp(-abs(vUv.y)*49.) * exp(-abs(vUv.x)*2.8);
      float power = (1.-life)*(1.-life)*vState.w;
      gl_FragColor = vec4(vInk*(1.4+3.*core) + vec3(2.*core+glint),
                          min(1.,(core+.57*halo+glint)*power));
    } else {
      vec2 uv = vUv*.197 + vec2(vState.z,vState.z*.43);
      vec2 eddy = vec2(texture2D(curl,uv*1.94+life*.14).r-.5,
                       texture2D(curl,uv*1.51-life*.09).r-.5);
      uv += eddy*.087;
      float n = texture2D(curl,uv).r;
      float cloud = .64-d2 + (n-.5)*1.25 + eddy.x*.42;
      float shape = smoothstep(.0,.42,cloud) * (1.-smoothstep(.62,1.,d2));
      float opacity = shape*vState.w;
      if (vState.y < 0.) {
        float rim = texture2D(curl,uv+vec2(-.009,.017)).r;
        float light = clamp(.38 + (n-rim)*2.1 + (n-.5)*1.65,0.,1.);
        vec3 smoke = mix(vec3(.018,.019,.022), vec3(.19,.153,.121), light);
        smoke += vInk*(.9+n) * exp(-life*10.);
        opacity *= smoothstep(.015,.11,life)*(1.-smoothstep(.22,1.,life));
        gl_FragColor = vec4(smoke,.74*opacity);
      } else {
        float heat = smoothstep(.04,.81,cloud + .48 - life*1.25);
        vec3 fire = vInk * (.69+heat*2.86) + vec3(1.35,.88,.66)*heat*heat;
        gl_FragColor = vec4(fire,opacity * (1.-life)*(.48+.52*heat));
      }
    }
` + output

// Two connected-looking layers, a horizontal wake and a broken vertical
// corona. The mesh follows the same height field as the battlefield.
const waveVertex = vertexHeader + `
  uniform sampler2D heights;
  void main() {
    float life = pigment.w / flight.w;
    float front = spawn.w * life * (1.64-.64*life);
    bool corona = abs(position.z)>1.5;
    float side = sign(position.z);
    float width = .4 + sqrt(spawn.w)*.235;
    float r = front + (corona ? 0. : side*width);
    vec2 xz = spawn.xz + position.xy * max(.001,r);
    float h = texture2D(heights,xz/120.+.5).r*12. - 4.;
    float offset = corona ? (side+1.)*.5*width : 0.;
    vec3 point = vec3(xz.x,h+.145+offset,xz.y);
    vInk = pigment.rgb;
    vState = vec4(life,corona ? 1. : 0.,side,style.y);
    vUv = position.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
  }
`
const waveFragment = fragmentHeader + `
  uniform sampler2D curl;
  void main() {
    float life = vState.x;
    vec2 uv = vUv*1.8 + vec2(vState.w,life*.47);
    float n = texture2D(curl,uv).r;
    float d = vState.z;
    float fade = 1.-smoothstep(.63,1.,life);
    float power, core;
    if (vState.y>.5) {
      d = d*.5+.5;
      power = max(0.,1.-d/(n*n+.04));
      core = exp(-d*24.);
    } else {
      core = exp(-abs(d)*23.);
      float wake = exp(-abs(d+.55)*18.);
      power = (.59*exp(-abs(d)*2.8) + .48*wake + .81*core) * (.33+n);
    }
    gl_FragColor = vec4(vInk*(1.+2.*core)+vec3(.82)*core,min(power*fade,1.));
` + output

function texture(n, data) {
  const tex = new T.DataTexture(data,n,n,T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

function turbulence() {
  const n=128, data=new Float32Array(n*n)
  // Tileable value noise, sampled at two drifting scales by the shaders.
  for (let m=4, amp=.93; m<=n; m*=2, amp*=.54) {
    const grid=Float32Array.from({length:m*m}, () => (random()-.5)*amp)
    for(let j=0; j<n; j++) for(let i=0; i<n; i++) {
      const u=i*m/n, v=j*m/n, x=Math.floor(u), y=Math.floor(v)
      let a=u-x, b=v-y
      a=a*a*(3-2*a); b=b*b*(3-2*b)
      const x1=(x+1)%m, y1=(y+1)%m
      data[j*n+i]+=(1-b)*((1-a)*grid[y*m+x]+a*grid[y*m+x1])
                      +b*((1-a)*grid[y1*m+x]+a*grid[y1*m+x1])
    }
  }
  const tex=texture(n,Uint8Array.from(data,x=>Math.max(0,Math.min(255,128+x*216))))
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  return tex
}

function terrainMap() {
  const n=240, data=new Uint8Array(n*n)
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*120/n-60, z=(Math.floor(i/n)+.5)*120/n-60
    data[i]=Math.round(255*(ground(x,z)+4)/12)
  }
  const tex=texture(n,data)
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping
  return tex
}

function geometry(wave) {
  const geo=new T.InstancedBufferGeometry()
  const pts=[], indices=[]
  if (wave) {
    for(let layer=1; layer<=2; layer++) {
      for(let j=0; j<=160; j++) {
        const t=j*PI2/160, x=Math.cos(t), y=Math.sin(t)
        const i=pts.length/3
        pts.push(x,y,-layer,x,y,layer)
        if(j<160) indices.push(i,i+1,i+2,i+2,i+1,i+3)
      }
    }
  } else {
    pts.push(-1,-1,0,1,-1,0,1,1,0,-1,1,0)
    indices.push(0,1,2,0,2,3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setIndex(indices)
  geo.instanceCount=0
  return geo
}

export function makeFx(scene) {
  const uniforms={
    curl:{value:turbulence()},
    heights:{value:terrainMap()},
    viewportHeight:{value:900}
  }
  const viewport=new T.Vector4(), color=new T.Color(), motion=new T.Vector3()
  const pools=[]

  function pool(name, max, vertexShader, fragmentShader, additive=true, wave=false) {
    const geo=geometry(wave)
    const values=new Float32Array(max*stride)
    const buffer=new T.InstancedInterleavedBuffer(values,stride).setUsage(T.DynamicDrawUsage)
    for (const [key,n,offset] of [['spawn',4,0],['flight',4,4],['pigment',4,8],['style',2,12]]) {
      geo.setAttribute(key,new T.InterleavedBufferAttribute(buffer,n,offset))
    }
    const mat=new T.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, transparent:true, depthWrite:false,
      side:T.DoubleSide, forceSinglePass:true,
      blending:additive ? T.AdditiveBlending : T.NormalBlending
    })
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    mesh.renderOrder=22+pools.length
    mesh.frustumCulled=false
    mesh.visible=false
    if (vertexShader===rayVertex) mesh.onBeforeRender=(renderer)=>{
      renderer.getCurrentViewport(viewport)
      uniforms.viewportHeight.value=Math.max(1,viewport.w)
    }
    scene.add(mesh)
    let next=0
    function dirty() {
      mesh.visible=geo.instanceCount>0
      if (!mesh.visible) return
      const pending=buffer.updateRanges[0]
      if (pending) pending.count=geo.instanceCount*stride
      else buffer.addUpdateRange(0,geo.instanceCount*stride)
      buffer.needsUpdate=true
    }
    pools.push({
      clear() {geo.instanceCount=next=0; mesh.visible=false},
      update(dt) {
        if (!geo.instanceCount) return
        for(let i=0;i<geo.instanceCount;) {
          const j=i*stride
          values[j+11]+=dt
          if (values[j+11]<values[j+7]) {i++; continue}
          const end=(--geo.instanceCount)*stride
          if (j!==end) values.copyWithin(j,end,end+stride)
        }
        dirty()
      }
    })
    return (p,v,r,duration,type)=>{
      const slot=geo.instanceCount<max ? geo.instanceCount++ : next++%max
      const j=slot*stride
      p.toArray(values,j)
      values[j+3]=r
      v.toArray(values,j+4)
      values[j+7]=Math.max(.001,duration)
      color.toArray(values,j+8)
      values[j+11]=0
      values[j+12]=type
      values[j+13]=random()*PI2
      dirty()
    }
  }

  const smoke=pool('Drifting smoke',224,puffVertex,puffFragment,false)
  const wave=pool('Concussion waves',18,waveVertex,waveFragment,true,true)
  const glow=pool('Plasma and flash',320,puffVertex,puffFragment)
  const ray=pool('Energy trails',1536,rayVertex,rayFragment)

  function beam(a,b,tint,width=.05,duration=.13) {
    color.set(tint)
    ray(a,b,width,duration,0)
    glow(a,zero,width*10,Math.min(.105,duration),0)
  }

  function burst(p,tint,size=1) {
    if (!(size>0)) return
    color.set(tint)
    const scale=Math.sqrt(size), small=size<.52
    glow(p,zero,size*2.25,.103+.086*scale,0)
    const puffs=small ? 1 : Math.min(19,Math.ceil(3+size*3.1))
    for(let i=0;i<puffs;i++) {
      const a=i*2.39996+random()*.63, r=size*random()*.71
      motion.set(Math.cos(a)*r,size*(.1+random()*.85),Math.sin(a)*r)
      glow(p,motion,size*(.5+random()*.64),(.21+.26*random())*scale,1)
      motion.y+=scale*(.63+random()*1.17)
      motion.x+=size*.36
      smoke(p,motion,size*(.85+random()*.74),(.99+random()*1.03)*scale,-1)
    }
    const sparks=Math.min(124,Math.ceil(4+size*20))
    for(let i=0;i<sparks;i++) {
      const a=random()*PI2, up=random()*1.55-.55, r=Math.sqrt(1-up*up)
      motion.set(Math.cos(a)*r,up,Math.sin(a)*r).multiplyScalar((6+random()*16)*scale)
      ray(p,motion,(.014+.03*random())*scale,(.19+.64*random())*scale,1)
    }
  }

  function ring(p,tint,radius,seconds=.68) {
    color.set(tint)
    wave(p,zero,radius,seconds,0)
  }

  return {
    beam,burst,ring,
    update(dt) {for (const batch of pools) batch.update(dt)},
    clear() {for (const batch of pools) batch.clear()}
  }
}
