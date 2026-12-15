// The open gate, rose and flying arches are built as facets in world space.
// Masonry and luminous inlays each use a single draw, including the standards.
import * as T from 'three'

const {PI, sin, cos, abs, max, min, sqrt, hypot} = Math
const TAU = 2*PI, SIDES = [-1,1]
const iron=0x21232a, slate=0x37383e, granite=0x545158, ash=0x78716a
const bronze=0x8c5a32, gold=0xd69f53, lead=0x14151a, copper=0x52382a
const amber=new T.Color(4.8,1.54,.14), flame=new T.Color(2.4,.36,.048)
const ruby=new T.Color(.98,.041,.007), ivory=new T.Color(6.4,3.81,.98)

// Keep the backlit skyline legible through the denser haze over the field.
function haze(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>',`
      #include <fog_vertex>
      #ifdef USE_FOG
        vFogDepth *= 0.71;
      #endif
    `)
  }
  return material
}

function masonry() {
  const wall={xyz:[],rgb:[]}, glass={xyz:[],rgb:[]}, palette=new Map()
  function tri(c,a,b,d) {
    const {xyz,rgb}=c.isColor ? glass : wall
    if(!palette.has(c)) palette.set(c,new T.Color(c))
    const {r,g,b:blue}=palette.get(c)
    xyz.push(...a,...b,...d)
    rgb.push(r,g,blue,r,g,blue,r,g,blue)
  }
  function face(c,a,b,d,e) {
    tri(c,a,b,d); tri(c,a,d,e)
  }
  function connect(c,lo,hi,caps=false) {
    for(let i=0;i<lo.length;i++) {
      const j=(i+1)%lo.length
      face(c,lo[i],lo[j],hi[j],hi[i])
      if(caps && i && j) {
        tri(c,lo[0],lo[j],lo[i]); tri(c,hi[0],hi[i],hi[j])
      }
    }
  }
  function block(c,x,y,z,w,h,d,taper=1) {
    const row=s=>{
      const a=w*.5*(s>0?taper:1),b=d*.5*(s>0?taper:1),v=y+s*h*.5
      return [[x-a,v,z-b],[x-a,v,z+b],[x+a,v,z+b],[x+a,v,z-b]]
    }
    connect(c,row(-1),row(1),true)
  }
  function column(c,x,z,lo,hi,r,top=r,n=8) {
    const ring=(y,w)=>Array.from({length:n},(_,i)=>{
      const a=(i+.5)*TAU/n
      return [x+cos(a)*w,y,z-sin(a)*w]
    })
    connect(c,ring(lo,r),ring(hi,top),true)
  }
  // Ruled supports can lean, turn or climb between arbitrary endpoints.
  function bar(c,a,b,w,d=w) {
    const A=new T.Vector3(...a), B=new T.Vector3(...b)
    const axis=B.clone().sub(A).normalize()
    const u=new T.Vector3(0,0,1)
    if(abs(axis.z)>.96) u.set(0,1,0)
    u.cross(axis).normalize().multiplyScalar(w/2)
    const v=new T.Vector3().crossVectors(axis,u).normalize().multiplyScalar(d/2)
    const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>
      p.clone().addScaledVector(u,s).addScaledVector(v,t).toArray())
    connect(c,corners(A),corners(B),true)
  }
  function finish(scene) {
    for(const batch of [wall,glass]) {
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(batch.xyz,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(batch.rgb,3))
      const opt={vertexColors:true,side:T.DoubleSide}
      if(batch===wall) geo.computeVertexNormals()
      const mat=batch===wall
        ? new T.MeshPhongMaterial({...opt,shininess:13,specular:0x312c24})
        : new T.MeshBasicMaterial(opt)
      const mesh=new T.Mesh(geo,haze(mat))
      mesh.name=batch===wall?'The open citadel':'Sun glass'
      scene.add(mesh)
    }
  }
  return {tri,face,block,column,bar,finish}
}

// A two-centred pointed arch. Offsetting the profile keeps successive ribs
// meeting at the crown, without filling the passage beneath.
function arc(r,h,t) {
  const R=(r*r+h*h)/(2*r)
  const a=Math.acos(1-r/R)*t
  return [r+R*(cos(a)-1),R*sin(a)]
}

function cathedral(build) {
  const {tri,face,block,column,bar}=build
  function arch(c,x,y,z,r,h,w,d,n=12) {
    for(const s of SIDES) {
      const section=j=>{
        const [u,v]=arc(r,h,j/n), [a,b]=arc(r+w,h+w*1.22,j/n)
        return [[x+s*u,y+v,z],[x+s*a,y+b,z],[x+s*a,y+b,z-d],[x+s*u,y+v,z-d]]
      }
      let prior=section(0)
      for(let j=1;j<=n;j++) {
        const next=section(j)
        for(let i=0;i<4;i++) face(c,prior[i],next[i],next[(i+1)%4],prior[(i+1)%4])
        prior=next
      }
    }
  }

  // Tall leaded windows, also used on the returns of the bell towers.
  function lancet(x,y,z,w,h,angle=0) {
    const c=cos(angle),s=sin(angle)
    const p=(u,v,d=0)=>[x+u*c+d*s,y+v,z-u*s+d*c]
    const panel=(tint,width,bottom,top,d)=>{
      const r=width*.5, spring=top-width*.98
      face(tint,p(-r,bottom,d),p(r,bottom,d),p(r,spring,d),p(-r,spring,d))
      for(const sign of SIDES) {
        let prev=p(sign*r,spring,d)
        for(let j=1;j<=5;j++) {
          const [a,b]=arc(r,width*.98,j/5), next=p(sign*a,spring+b,d)
          tri(tint,prev,next,p(0,spring,d)); prev=next
        }
      }
    }
    panel(bronze,w*1.16,-.12,h+.19,0)
    panel(lead,w*1.02,0,h,.06)
    panel(flame,w*.74,h*.047,h-w*.16,.1)
    panel(amber,w*.52,h*.1,h-w*.49,.13)
    const diamond=(tint,r,cy,dy,d)=>face(tint,p(-r,cy,d),p(0,cy-dy,d),p(r,cy,d),p(0,cy+dy,d))
    for(let j=0;j<3;j++) {
      const v=(.225+.218*j)*h
      diamond(lead,w*.43,v,h*.129,.15)
      diamond(j===1?ivory:amber,w*.32,v,h*.105,.17)
      diamond(j===1?flame:ruby,w*.175,v,h*.068,.19)
    }
    diamond(ivory,w*.121,h*.835,w*.31,.21)
    for(const sign of SIDES) bar(granite,p(sign*w*.585,-.19,.12),p(sign*w*.585,h-w,.12),w*.134,w*.146)
  }

  // A twelve-petalled rose with individual coloured panes, openwork rings,
  // a gilt bezel and a split central diamond.
  function rose(x,y,z,r) {
    const p=(a,m,d=0)=>[x+r*m*sin(a),y+r*m*cos(a),z+d]
    function ring(c,r0,r1,depth,n=48) {
      for(let i=0;i<n;i++) {
        const a=i*TAU/n,b=(i+1)*TAU/n
        face(c,p(a,r0,depth),p(b,r0,depth),p(b,r1,depth),p(a,r1,depth))
      }
    }
    for(let i=0;i<48;i++) {
      const a=i*TAU/48,b=(i+1)*TAU/48
      tri(lead,p(a,1.05),p(b,1.05),[x,y,z])
      face(i%2?slate:granite,p(a,1.08,-.68),p(b,1.08,-.68),p(b,1.08,.45),p(a,1.08,.45))
      face(i%2?granite:ash,p(a,1.08,.45),p(b,1.08,.45),p(b,.99,.25),p(a,.99,.25))
    }
    ring(gold,.94,1.015,.31)
    ring(flame,.875,.936,.29)
    ring(amber,.854,.89,.32)
    ring(bronze,.806,.85,.31)
    for(let i=0;i<12;i++) {
      const a=i*TAU/12
      const pane=(c,u,v,w,h,d)=>face(c,p(a,u,d),p(a+w,v,d),p(a,h,d),p(a-w,v,d))
      pane(ruby,.147,.593,.222,.843,.17)
      pane(amber,.18,.609,.171,.793,.19)
      pane(flame,.264,.607,.12,.734,.21)
      pane(ivory,.365,.591,.061,.696,.23)
      const b=a+PI/12
      face(flame,p(b,.31,.2),p(b+.093,.425,.2),p(b,.732,.2),p(b-.093,.425,.2))
      face(amber,p(b,.691,.21),p(b+.111,.779,.21),p(b,.849,.21),p(b-.111,.779,.21))
      const u=p(b,.96,.38)
      block(gold,...u,.24,.4,.24)
      bar(bronze,p(a,.127,.232),p(a,.37,.232),.09,.08)
    }
    ring(gold,.165,.247,.33,24)
    ring(amber,.14,.186,.36,24)
    for(const s of SIDES) {
      tri(ivory,[x+s*.09,y+r*.161,z+.41],[x+s*.09,y-r*.161,z+.41],[x+s*r*.105,y,z+.41])
    }
  }

  function finial(x,y,z,r,h) {
    block(slate,x,y+h*.16,z,r*1.4,h*.32,r*1.4,.81)
    block(bronze,x,y+h*.31,z,r*1.53,h*.052,r*1.53)
    column(iron,x,z,y+h*.33,y+h*.91,r,.079,6)
    column(gold,x,z,y+h*.84,y+h,.126,.016,5)
  }
  function spire(x,y,z,r,h) {
    column(iron,x,z,y,y+h*.13,r*1.09,r*.92)
    column(copper,x,z,y+h*.1,y+h*.17,r*.98,r*.87)
    column(slate,x,z,y+h*.17,y+h*.91,r*.86,.11)
    for(let j=0;j<8;j++) {
      const a=(j+.5)*PI/4
      bar(j%2?bronze:granite,[x+r*.86*cos(a),y+h*.16,z+r*.86*sin(a)],
        [x+.12*cos(a),y+h*.903,z+.12*sin(a)],.119,.119)
    }
    for(const t of [.27,.5,.73]) {
      const v=r*(.93-t)*1.25
      column(bronze,x,z,y+h*t,y+h*t+.27,v,v*.91)
    }
    column(iron,x,z,y+h*.83,y+h*.965,.27,.11)
    column(gold,x,z,y+h*.947,y+h,.36,.017,5)
    column(amber,x,z,y+h*.923,y+h*.939,.24)
  }
  function tower(x,z,w,h,main) {
    const front=z+w*.5, f=w/8
    block(slate,x,h*.5-2,z,w,h+4,w)
    block(iron,x,2.1,z,w+1.88,11.5,w+1.88,.91)
    block(granite,x,8.47,z,w+1.16,1.21,w+1.16,.9)
    const base=h*.61, belfry=h*.744
    for(const y of [base,belfry,h-.98]) {
      block(iron,x,y,z,w*1.105,.79,w*1.105)
      block(granite,x,y+.52,z,w*1.128,.26,w*1.128)
      block(bronze,x,y+.731,z,w*1.142,.19,w*1.142)
    }
    for(const side of SIDES) {
      const u=x+side*w*.443
      block(iron,u,h*.486,front,.91*f,h*.972,2.02*f,.75)
      column(granite,u,front+.85*f,-1,h-.6,.36*f,.27*f)
      column(bronze,u,front+1.19*f,9,base-.64,.085)
      for(const y of [9.3,base-1.14,belfry-1.15,h-1.39]) {
        block(granite,u,y,front+.39*f,1.14*f,.81,2.39*f)
        block(gold,u,y+.44,front+.39*f,1.21*f,.116,2.45*f)
      }
      for(const j of SIDES) {
        const d=z+j*w*.421
        block(iron,u,h-1.46,d,1.43*f,4.26,1.43*f,.76)
        const tip=main?11.74:7.53
        finial(u,h+.41,d,.93*f,tip)
        bar(bronze,[u,h+tip*.38,d],[x,h+tip*.76,z],.19,.21)
        bar(granite,[u,h+tip*.28,d],[x,h+tip*.66,z],.34,.29)
      }
      // The returns stay visible when looking diagonally across the arena.
      for(const k of SIDES) {
        lancet(x+side*(w*.5+.04),10,z+k*w*.196,w*.2,base-11,side*PI/2)
        lancet(x+side*(w*.5+.04),belfry+1.38,z+k*w*.196,w*.21,h-belfry-2.93,side*PI/2)
      }
    }
    for(let j=-1;j<=1;j++) {
      lancet(x+j*w*.234,belfry+1.18,front+.12,w*.184,h-belfry-2.41-abs(j)*1.33)
      lancet(x+j*w*.239,base+1.24,front+.12,w*.141,belfry-base-1.69)
      if(j) lancet(x+j*w*.34,9.78,front+.13,w*.078,base-10.95)
    }
    for(let j=-3;j<=3;j++) {
      block(iron,x+j*w*.133,h+.28,front, .68*f,1.31,.89*f)
      block(amber,x+j*w*.133,h+.36,front+.47*f, .194*f,.54,.09)
    }
    // Dressed stone feet and a recessed band of repeating blind arches.
    for(let j=-2;j<=2;j++) {
      const u=x+j*w*.168
      block(lead,u,5.01,front+.91,.89*f,4.64,.13)
      block(bronze,u,4.34,front+1,.156*f,3.27,.14)
      block(flame,u,6.19,front+1,.174*f,.47,.14)
      arch(ash,u,7.19,front+1.14,.486*f,.8*f,.125*f,.64,4)
      column(granite,u+.58*f,front+.98,1.79,7.23,.13*f,.13*f,5)
    }
    for(const side of SIDES) {
      const u=x+side*w*.451
      block(iron,u,6.91,front+1.51,1.18*f,15.72,2.31*f,.66)
      block(bronze,u,14.54,front+1.51,.96*f,.57,1.86*f)
      finial(u,14.82,front+1.51,.707*f,main?6.78:4.86)
      bar(granite,[u,12,front+2.11],[u,19,front+.06],.59,.61)
    }
    spire(x,h+.04,z,w*.583,main?20.2:14.4)
  }

  function flying(a,b,za,zb,lo,hi) {
    // The upper chord takes a straight line between the towers. Two curved
    // lower ribs leave the sky visible under the bridge and between the struts.
    const point=(t,dy)=>[a+(b-a)*t,hi+(lo-hi)*t+dy,za+(zb-za)*t]
    bar(iron,point(0,0),point(1,0),1.12,1.41)
    bar(bronze,point(0,.73),point(1,.73),.21,1.63)
    bar(granite,point(0,.99),point(1,.99),.25,1.81)
    const arcHeight=t=>-1.76-6.08*(1-sqrt(1-t*t))
    for(let j=0;j<10;j++) {
      const t=j/10,u=(j+1)/10
      bar(slate,point(t,arcHeight(t)),point(u,arcHeight(u)),.95,1.27)
      if(j%2) bar(granite,point(t,arcHeight(t)),point(t,.13),.38,1.12)
    }
  }
  const mid=-72, spring=7.42, front=mid+2.3
  // Recessed vault, bevels and a fine glowing thread at the inner reveal.
  for(const [tint,r,h,w,z,d] of [
    [iron,9.03,15.43,2.77,mid+.12,6.2],
    [bronze,9.03,15.43,.24,front-.87,1.86],
    [granite,9.27,15.72,.63,front-1.19,1.91],
    [flame,9.73,16.28,.12,front-.98,.19],
    [slate,9.9,16.49,.89,front-.53,2.48],
    [gold,10.75,17.52,.19,front-.29,2.97],
    [iron,10.94,17.75,.79,front,3.02],
    [ash,11.51,18.45,.27,front+.18,.62]
  ]) arch(tint,0,spring,z,r,h,w,d,17)

  for(const s of SIDES) {
    // Spandrels terminate at the sloping crown. No wall crosses the opening.
    let last=[11.68,0]
    for(let i=1;i<=20;i++) {
      const next=arc(11.68,18.53,i/20)
      face(slate,[s*last[0],spring+last[1],mid],[s*next[0],spring+next[1],mid],
        [s*next[0],35.1,mid],[s*last[0],35.1,mid])
      last=next
    }
    tri(slate,[0,35.1,mid],[s*12.02,35.1,mid],[0,44.19,mid])
    block(iron,s*10.38,2.47,mid-2.53,2.78,10.31,6.59)
    for(const [i,b] of [.0,.65,1.51,2.29].entries()) {
      const u=s*(9.36+b),z=front-1.24+i*.39
      column(i===1?ash:slate,u,z,-2,spring,.45,.33)
      for(const y of [2.8,6.53,7.21]) column(i===2?gold:granite,u,z,y-.23,y+.23,.52)
    }
    // Crockets, pinnacles, gabled roof and grouped lancets.
    for(let i=0;i<8;i++) {
      const [u,v]=arc(11.82,18.83,.15+.105*i)
      const x=s*u, y=v+spring
      finial(x,y-.21,front+.12,.32,1.67+i*.11)
    }
    bar(iron,[s*11.96,35,mid],[0,44,mid],1.43,4.26)
    bar(ash,[s*11.96,35.71,mid],[0,44.71,mid],.31,4.5)
    bar(gold,[s*11.96,35,front],[0,44,front],.22,.27)
    for(let i=0;i<3;i++) {
      const u=6.57+i*1.67
      lancet(s*u,23-i*2.5,mid+.151,1.29,12.92+i*1.17)
      finial(s*(u+.22),39.3-i*1.28,mid,.34,3.26)
    }
    lancet(s*2.1,37.12,mid+.08,1.46,3.36)
    tower(s*15.63,-73.04,8.11,46.2,true)
    tower(s*31.78,-76.91,6.29,31.27,false)
    for(const dz of [-2.8,3.26]) flying(s*18.87,s*28.91,-73+dz,-76.91+dz,24.15,35.17)
    flying(s*34.1,s*40,-74.84,-70.57,14.97,24.43)
    arch(slate,s*24.17,5.57,-73.28,4.57,8.66,1.01,5.6)
    arch(bronze,s*24.17,5.57,-73.13,4.6,8.71,.25,.44)
    arch(granite,s*24.17,5.57,-73.03,5.39,9.62,.21,.32)
    block(iron,s*40,6.91,-70.57,3.27,18.97,4.61,.68)
    block(ash,s*40,16.41,-70.57,2.94,.63,3.67)
    finial(s*40,16.78,-70.57,1.26,9.18)
  }
  rose(0,31.51,mid+.62,5.01)
  lancet(0,37.32,mid+.07,1.62,4.78)
  finial(0,43.49,mid,1.02,10.87)
  // Sunburst clasp at the keystone.
  for(const [tint,w,h,depth] of [[iron,1.88,2.77,.12],[gold,1.42,2.44,.18],[ruby,.92,1.65,.23],[ivory,.39,.94,.27]]) {
    const z=front+depth
    face(tint,[0,24.58-h,z],[w,24.58,z],[0,24.58+h,z],[-w,24.58,z])
  }
}

// Woven crimson and beaten-gold sun seal. The design is generated once into
// a small mipmapped texture, so it stays crisp as the standards recede.
function weave() {
  const w=384,h=1024,bytes=new Uint8Array(w*h*4)
  let seed=2371
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const u=i/(w-1),v=j/(h-1),x=2*u-1,y=(v-.381)*5.21
    const d=abs(x),r=hypot(x,y),a=Math.atan2(y,x)
    const lattice=abs(sin((x+y)*17)*sin((x-y)*17))
    const rays=cos(16*a),diamond=d+abs(y)*.62
    const goldLeaf= (d>.874 && d<.926) || (d>.955 && d<.978)
      || (v>.038 && v<.051) || (v>.062 && v<.069)
      || (v>.926 && v<.941) || (v>.954 && v<.965)
      || (d>.793 && d<.842 && cos(v*TAU*25)>.27)
      || (r>.489 && r<.553) || (r>.593 && r<.611)
      || (r>.57 && r<.783 && rays>.14+(r-.57)*3.87)
      || (diamond>.269 && diamond<.41 && d>.033)
      || (diamond<.176 && d>.031)
      || (d<.056 && abs(y)>.584 && abs(y)<1.267-d*9)
      || (v>.656 && v<.804 && abs(v+d*.132-.793)<.018)
      || (v>.598 && v<.756 && abs(v+d*.132-.737)<.006)
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const grain=seed/4294967296
    const k=(.74+.22*grain+.095*(i%2)-.068*(j%2))*(.965+.068*sin((v+u)*36))
    const idx=(j*w+i)*4
    const ink=1+.166*lattice-.21*max(0,v-.78)
    bytes[idx]=min(255,k*(goldLeaf?253:162*ink))
    bytes[idx+1]=k*(goldLeaf?185:11*ink)
    bytes[idx+2]=k*(goldLeaf?63:26*ink)
    bytes[idx+3]=255
  }
  const map=new T.DataTexture(bytes,w,h)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function createCitadel(scene,ground) {
  const build=masonry()
  cathedral(build)
  const {bar,block,column}=build
  const flags=[],indices=[],uv=[]
  const cols=16,rows=31
  function standard(x,y,z,w,h,angle,free) {
    const c=cos(angle),s=sin(angle)
    const p=(a,b,d)=>[x+a*c+d*s,y+b,z-a*s+d*c]
    const radius=free ? .073 : .178
    if(free) {
      const lo=ground(x,z)
      column(iron,x,z,lo-.46,y+.29,.126,.071)
      column(granite,x,z,lo-.53,lo+.49,.371,.29)
      column(iron,x,z,lo+.43,lo+1.16,.249,.187)
      for(const dy of [.46,1.06,1.46,2.76,3.16,y-lo-.19,y-lo+.32]) {
        column(bronze,x,z,lo+dy-.087,lo+dy+.082,.173)
        column(gold,x,z,lo+dy+.082,lo+dy+.124,.172)
      }
      column(amber,x,z,lo+2.84,lo+3.09,.13)
      for(const side of SIDES) {
        bar(bronze,p(0,.23,0),p(.334*side,.84,0),.078)
        bar(gold,p(.334*side,.84,0),p(0,1.76,0),.073)
      }
      column(amber,x,z,y+.41,y+.94,.017,.126,4)
      column(ivory,x,z,y+.94,y+1.53,.126,.012,4)
    } else {
      for(const sign of SIDES) {
        block(iron,x+sign*w*.476,y-.25,z-1.07,.51,1.26,3.13)
        block(gold,x+sign*w*.476,y-.25,z+.46,.57,.32,.27)
      }
    }
    bar(bronze,p(-w*.635,0,0),p(w*.635,0,0),radius*2,radius*2)
    for(const side of SIDES) {
      const a=w*.62*side
      bar(gold,p(a,0,0),p(a+radius*side*2,0,0),radius*3.4,radius*3.4)
      bar(amber,p(a+radius*1.9*side,0,0),p(a+radius*2.7*side,0,0),radius*2.1)
    }
    for(let j=-4;j<=4;j++) {
      const a=w*j*.113
      bar(gold,p(a,.052,.023),p(a,-radius*2.4,radius*1.43),radius*.87,radius*1.14)
    }
    const start=uv.length/2
    flags.push({x,y,z,w,h,c,s,free,start,offset:x*.839+z*.463})
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      uv.push(i/cols,j/rows)
      if(j===rows||i===cols) continue
      const a=start+j*(cols+1)+i,b=a+cols+1
      indices.push(a,b,a+1,b,b+1,a+1)
    }
  }
  for(const s of SIDES) {
    standard(s*15.63,27.81,-66.92,5.23,21.54,0,false)
    standard(s*31.78,18.49,-71.82,3.99,13.17,0,false)
    for(const [u,z,height,w] of [[10,6,10.87,2.38],[16,-29,12.13,2.77],[18,30,10.01,2.22]]) {
      standard(s*u,ground(s*u,z)+height,z,w,height*.561,-s*.207,true)
    }
  }
  build.finish(scene)
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(uv.length/2*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(pos.array.length),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  geo.setAttribute('normal',normal)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const map=weave()
  const mat=haze(new T.MeshPhongMaterial({
    side:T.DoubleSide,map,emissiveMap:map,emissive:0xffbc6d,emissiveIntensity:.37,
    specular:0x391e16,shininess:8
  }))
  const cloth=new T.Mesh(geo,mat)
  cloth.name='Standards of the divided sun'
  cloth.frustumCulled=false
  scene.add(cloth)

  function update(t,dt) {
    for(const {x,y,z,w,h,c,s,start,free,offset} of flags) {
      const phase=t*(free?3.57:1.86)+offset
      const gust=sin(t*.83+offset)*.37+.66
      for(let j=0;j<=rows;j++) {
        const v=j/rows, wave=phase-v*7
        const billow=sin(v*2.46)*(.127+.056*sin(wave))
        const drift=w*v*v*((free ? .38 : .19)*gust+.138*sin(wave))
        for(let i=0;i<=cols;i++) {
          const u=i/cols-.5, edge=abs(u)*2
          const fold=.048*sin(u*16+offset+v*1.73)+.031*sin(29*u-v*5+phase*.42)
          const ripple=sin(wave+u*5.4)+.44*sin(u*11.2+phase*1.37-v*12)
          const depth=(free ? .134 : .26)+w*max(0,billow+v*(fold+.087*ripple))
          const taper=v**5*(.143*edge+.048*(i%2))
          const hem=h*(v-taper)-w*v*v*(.111*gust+.073*ripple)
          const across=u*w*(1-.071*sin(v*3))+drift
          pos.setXYZ(start+j*(cols+1)+i,x+c*across+s*depth,y-hem,z-s*across+c*depth)
        }
      }
      // Finite differences along the weave avoid traversing every triangle.
      const data=pos.array, stride=3*(cols+1)
      for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
        const vert=start+j*(cols+1)+i, k=vert*3
        const a=i===cols?k:k+3,b=i?k-3:k,c=j===rows?k:k+stride,d=j?k-stride:k
        const ax=data[a]-data[b],ay=data[a+1]-data[b+1],az=data[a+2]-data[b+2]
        const bx=data[c]-data[d],by=data[c+1]-data[d+1],bz=data[c+2]-data[d+2]
        const nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax
        const len=1/sqrt(nx*nx+ny*ny+nz*nz+1e-14)
        normal.setXYZ(vert,nx*len,ny*len,nz*len)
      }
    }
    pos.needsUpdate=true
    normal.needsUpdate=true
  }
  update(0,0)
  return update
}
