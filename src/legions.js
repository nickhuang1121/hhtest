// Scenery beyond the playable field. One instance batch per moving joint and
// livery. No physics bodies, lights or shadow passes are needed for these ranks.
import * as T from 'three'

const { sin, cos, PI, min, max, sqrt } = Math
const V = T.Vector3, TAU = PI * 2
const BLACK = 0x14181d, IRON = 0x30343b, GREY = 0x58626a, EDGE = 0x8a9195
const LIGHT = -1, SIDES = [-1, 1]
const clamp = x => max(0, min(1, x))
const smooth = x => (x = clamp(x), x*x*(3 - 2*x))

// Flat plate facets with optional chamfers, taper and shear. A two-texel
// emission mask keeps running lights in the same draw as the metalwork.
function foundry() {
  const pos = [], colors = [], uv = [], pigments = new Map()
  function tri(c, a, b, d) {
    if (!pigments.has(c)) pigments.set(c, new T.Color(c === LIGHT ? BLACK : c))
    const tint = pigments.get(c)
    for (const p of [a, b, d]) {
      pos.push(p.x, p.y, p.z)
      colors.push(tint.r, tint.g, tint.b)
      uv.push(c === LIGHT ? .75 : .25, .5)
    }
  }
  function shell(c, lo, hi) {
    for (let i = 0, n = lo.length; i < n; i++) {
      const j = (i+1)%n
      tri(c, lo[i], hi[i], hi[j])
      tri(c, lo[i], hi[j], lo[j])
      if (i && j) {
        tri(c, lo[0], lo[i], lo[j])
        tri(c, hi[0], hi[j], hi[i])
      }
    }
  }
  function box(c, x, y, z, w, h, d, { bevel = 0, taper = 1, dx = 0, dz = 0, roll = 0, pitch = 0, yaw = 0 } = {}) {
    const a = w/2, b = d/2, k = min(bevel, a*.94, b*.94)
    const loop = k ? [[k-a,-b],[a-k,-b],[a,k-b],[a,b-k],[a-k,b],[k-a,b],[-a,b-k],[-a,k-b]]
      : [[-a,-b],[a,-b],[a,b],[-a,b]]
    const rot = new T.Euler(pitch, yaw, roll), mid = new V(x,y,z)
    const profile = s => loop.map(([u,v]) => {
      const scale = s > 0 ? taper : 1
      return new V(u*scale + dx*s/2, s*h/2, v*scale + dz*s/2).applyEuler(rot).add(mid)
    })
    shell(c, profile(-1), profile(1))
  }
  function hub(c, x, y, z, length, radius, axis = 'x', taper = 1, n = 8) {
    const ring = s => Array.from({length:n}, (_,i) => {
      const angle = (i+.5)*TAU/n, r = s > 0 ? radius*taper : radius
      const a = cos(angle)*r, b = sin(angle)*r, l = length*s/2
      if (axis === 'x') return new V(x+l, y+b, z+a)
      if (axis === 'z') return new V(x+b, y+a, z+l)
      return new V(x+a, y+l, z+b)
    })
    shell(c, ring(-1), ring(1))
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
  }
  return {box, hub, finish}
}

function infantry({paint, trim, shell}) {
  const body = foundry(), thigh = foundry(), shin = foundry()
  const {box} = body
  // All figures face local +Z. Their origin is the hip swivel.
  box(BLACK, 0,.02,0, .53,.27,.39)
  box(shell, 0,.43,.08, .49,.68,.38, {taper:1.39,dz:.16})
  box(trim, 0,.61,.315, .56,.25,.16, {pitch:.25})
  box(IRON, 0,.86,.23, .38,.38,.37, {taper:.88,bevel:.083})
  box(BLACK,0,.9,.401,.367,.117,.058,{bevel:.026})
  box(trim,0,.819,.44,.092,.147,.04,{taper:.6})
  box(trim,0,1.048,.23,.081,.143,.419,{taper:.74})
  box(trim,0,.56,.399,.104,.175,.055,{taper:1.54})
  box(BLACK,0,.13,.28,.6,.091,.097)
  box(trim,0,.13,.34,.133,.108,.048,{roll:PI*.25})
  box(0x7b1822,0,-.106,.243,.222,.442,.06,{pitch:-.16,taper:1.26})
  box(LIGHT, 0,.9,.42, .32,.069,.046)
  box(paint, 0,1.04,.225, .4,.133,.41, {taper:.83,bevel:.085})
  box(IRON, 0,.52,-.241, .56,.681,.31, {pitch:.19})
  box(LIGHT, 0,.641,-.401, .32,.064,.048)
  for (const s of SIDES) {
    box(trim,s*.395,.53,.15,.4,.063,.516,{roll:-s*.25,bevel:.092})
    box(trim,s*.41,.667,.15,.065,.28,.513,{roll:-s*.25})
    box(BLACK,s*.20,.616,-.457,.172,.36,.128,{bevel:.035})
    body.hub(trim,s*.2,.682,-.535,.05,.096,'z')
    body.hub(LIGHT,s*.2,.682,-.567,.03,.059,'z')
    box(shell, s*.39,.426,.21, .246,.42,.31, {dz:-.15})
    box(paint, s*.395,.635,.145, .37,.312,.497, {roll:-s*.25,taper:.83,bevel:.086})
    box(GREY, s*.225,.54,-.337,.122,.511,.25,{pitch:.19,taper:1.2})
    box(GREY, s*.32,.36,.477, .22,.22,.575, {pitch:-.29,yaw:s === 1 ? -.79 : .1})
  }
  box(trim,-.305,.537,1.165,.243,.261,.053)
  box(BLACK,-.305,.531,.776,.216,.241,.99)
  box(shell,-.305,.57,.76,.233,.233,.494)
  box(LIGHT,-.305,.542,1.28,.126,.105,.027)
  thigh.box(IRON,0,-.252,0,.253,.538,.289,{taper:1.12})
  shin.box(shell,0,-.193,0,.264,.493,.31,{taper:1.14})
  shin.box(paint,0,-.058,.153,.241,.202,.133,{taper:1.23,pitch:.2})
  shin.box(trim,0,-.182,.171,.24,.037,.044)
  shin.box(BLACK,0,-.425,.065,.265,.176,.431)
  return [body.finish(), thigh.finish(), shin.finish()]
}

function colossus({paint, trim, shell, enemy}) {
  const body = foundry(), thigh = foundry(), shin = foundry(), boot = foundry()
  const {box, hub} = body
  hub(BLACK,0,.12,0,7.83,1.52)
  box(IRON,0,.69,0,6.5,2.75,4.8,{bevel:.8,taper:1.13})
  for (let j=0; j<3; j++) hub(j===1 ? GREY : BLACK, 0,1.99+.64*j,-.15, .59,2.77+.185*j,'y')
  // Bridge, forward observation blister and segmented brow.
  box(IRON,0,5.78,0,9.47,5.44,7.72,{bevel:1.5,taper:1.26,dz:.74})
  box(shell,0,8.36,-.38,12.04,2.71,8.33,{bevel:1.8,taper:.81})
  box(GREY,0,6.75,3.82,5.49,4.23,3.52,{bevel:.92,taper:1.11,dz:1.02})
  box(BLACK,0,6.23,5.47,4.39,2.79,2.62,{bevel:.65,taper:1.21,dz:.74})
  box(paint,0,5.33,5.33,3.49,1.54,3.31,{bevel:.57,taper:1.21,dz:.7})
  box(LIGHT,0,6.56,6.91,3.16,.48,.25)
  box(shell,0,7.81,5.29,5.95,1.65,4.91,{bevel:1.26,taper:.69,dz:-.82})
  box(trim,0,7.87,5.42,.54,1.68,4.81,{taper:.79,dz:-.82})
  for (let i=-2; i<=2; i++) box(BLACK,i*.503,5.28,7.1,.255,.84,.17,{pitch:.57})
  box(IRON,0,9.69,-1,5.65,1.3,5.37,{bevel:.86,taper:.78})
  hub(BLACK,0,10.41,-1,.62,1.91,'y')
  box(paint,0,11,-1,3.84,.92,2.87,{bevel:.48,taper:.81})
  // Aerials and the starboard signal mast break up the skyline.
  for (let i=0; i<3; i++) {
    const h = [4.4, 2.7, 1.77][i]
    box(IRON,1.7-.55*i,11.19+h/2,-1,.15,h,.15,{taper:.48})
  }
  box(LIGHT,1.7,15.57,-1,.18,.27,.18)
  for (const s of SIDES) {
    box(shell,3.11*s,.25,.32,2.41,3.34,4.33,{taper:.84,bevel:.56,roll:s*.25})
    box(trim,2.61*s,.48,2.61,.49,2.59,.16,{roll:s*.25})
    box(GREY,s*3.2,2.76,1.4,.66,3.08,.66,{roll:s*-.33})
    box(shell,3.74*s,5.65,3.2,3.23,4.06,2.01,{bevel:.63,taper:1.19,roll:-s*.27})
    for (let j=0; j<3; j++) box(j===0 ? LIGHT : BLACK,s*(3.28+.12*j),4.79+.44*j,4.3,1.56,.188,.16,{roll:-s*.16})
    // Huge split shoulder shells, vent gills, service decks and catwalk rails.
    hub(BLACK,6.6*s,6.85,0,5.95,2.59)
    box(IRON,7.39*s,7.57,0,6.13,4.93,7.11,{bevel:1.07,roll:-s*.12})
    box(paint,7.63*s,8.68,0,6.93,4.05,8.73,{bevel:1.41,taper:.78,roll:-s*.12})
    box(trim,8.41*s,8.53,.091,.79,4.14,8.85,{taper:.78,roll:-s*.12})
    box(BLACK,7.82*s,7.81,4.2,2.16,1.37,.34,{roll:-s*.13})
    for(let j=0;j<3;j++) box(j===0 ? LIGHT : GREY,7.82*s,7.42+j*.38,4.39,1.58,.16,.18,{roll:-s*.13})
    for(let j=0;j<5;j++) box(GREY,s*10.63,8.29,-2.09+j*.91,.31,2.18,.33,{roll:s*.17,pitch:-.2})
    box(IRON,s*6.71,10.88,-.54,3.75,.41,4.48)
    for(let j=0;j<5;j++) box(BLACK,s*6.71,11.09,-2+j*.75,3.06,.24,.33,{pitch:.26})
    if (enemy) {
      box(shell,s*9.18,11.44,-1.02,1.19,4.96,4.66,{taper:.36,dz:-1.77,roll:-s*.22,bevel:.35})
      box(trim,s*9.24,11.54,.69,.39,4.82,.22,{taper:.54,dz:-3.24,roll:-s*.22})
    } else {
      box(trim,s*8.33,11.19,-1.13,1.52,1.22,4.92,{taper:.74,bevel:.4})
      box(IRON,s*8.33,11.29,1.25,.86,.49,.26)
    }
    box(GREY,s*5.39,11.87,1.17,4.53,.12,.12)
    for(let j=0;j<4;j++) box(GREY,s*(3.21+j*1.45),11.11,1.17,.097,1.57,.097)
    // Paired shielded drive banks with tall offset exhaust cowls.
    const height = enemy ? 6.26 : 3.84
    box(IRON,s*4.33,8.8,-4.51,4.32,6.44,4.37,{bevel:.51})
    for(let j=0; j<2; j++) {
      const x=s*(3.54+j*1.78), h=height-j*1.03
      hub(BLACK,x,11+h/2,-4.73,h,.86,'y')
      hub(shell,x,10.6+h/2,-4.73,h*.67,1.02,'y')
      hub(GREY,x,10.73+h,-4.73,.66,.991,'y')
      hub(LIGHT,x,11.12+h,-4.73,.16,.716,'y')
    }
    // The lower articulated pods hang below the main deck.
    box(BLACK,s*8.34,3.72,-.16,2.66,4.19,3.42,{pitch:.15})
    hub(GREY,s*8.4,2.77,-.35,4.19,1.74)
    hub(BLACK,s*10.46,2.77,-.35,.53,1.19)
    box(shell,s*8.74,1.87,2.17,3.73,3.7,8.17,{bevel:.54,taper:1.12,pitch:.13})
    box(paint,s*8.74,1.74,3.32,3.91,3.9,1.62,{pitch:.13})
    box(IRON,s*8.74,1.46,6.25,3.52,3.72,1.43,{bevel:.47,pitch:.13})
    hub(BLACK,s*8.74,1.46,6.98,.48,1.34,'z')
    hub(LIGHT,s*8.74,1.46,7.26,.24,.84,'z')
    hub(GREY,s*8.74,1.46,7.42,.14,.49,'z')
    for(let j=0;j<8;j++) {
      const angle=j*PI/4
      box(j%2?GREY:shell,s*8.74+1.34*cos(angle),1.46+1.34*sin(angle),7.19,.49,.73,.52,{roll:angle})
    }
    for(let j=0;j<4;j++) box(GREY,s*10.72,2.03,-.98+j*.78,.21,2.62,.39,{pitch:.24})
  }
  thigh.hub(BLACK,0,0,0,4.66,1.71)
  thigh.box(IRON,0,-3.12,0,2.76,6.42,3.41,{bevel:.67,taper:1.35})
  thigh.box(shell,0,-2.75,1.31,3.91,3.91,2.07,{bevel:.61,taper:1.13})
  thigh.box(trim,0,-2.75,2.43,.71,3.88,.23,{pitch:.06})
  shin.hub(BLACK,0,0,0,4.93,1.92)
  shin.box(IRON,0,-3.24,0,3.21,6.61,3.22,{bevel:.52})
  shin.box(shell,0,-3.19,1.04,4.34,5.95,3.41,{bevel:.77,taper:.74})
  shin.box(paint,0,-.29,1.8,3.84,2.93,2.13,{bevel:.57,taper:1.11,pitch:.11})
  shin.box(BLACK,0,-.31,2.97,2.58,.85,.24)
  shin.box(LIGHT,0,-.31,3.07,1.95,.33,.23)
  shin.box(GREY,0,-4.33,2.74,1.74,2.97,.25,{taper:.63,pitch:-.076})
  for(let j=0;j<3;j++) shin.box(IRON,0,-4.76+.43*j,2.93,.84,.18,.27,{pitch:.31})
  for(const s of SIDES) {
    thigh.box(EDGE,1.54*s,-3.51,-1.1,.42,5.48,.42)
    thigh.box(BLACK,1.54*s,-2.66,-1.1,.64,3.76,.64)
    shin.hub(EDGE,2.39*s,0,0,.26,1.19)
    shin.hub(IRON,2.56*s,0,0,.21,.71)
    shin.box(GREY,1.28*s,-3.98,-1.88,.48,5.25,.48,{pitch:-.094})
    boot.box(IRON,1.39*s,-.87,1.86,2.33,1.36,4.37,{bevel:.44,taper:.77,dz:-.62})
    boot.box(GREY,1.39*s,-1.2,3.5,1.46,.74,1.11,{pitch:-.42})
  }
  boot.hub(BLACK,0,0,0,4.49,1.48)
  boot.box(BLACK,0,-1,-.53,5.59,1.33,6.22,{bevel:.95})
  boot.box(shell,0,-.18,.15,5.39,1.62,5.41,{bevel:.87,taper:.71})
  return [body.finish(),thigh.finish(),shin.finish(),boot.finish()]
}

function transport({paint, trim, shell}) {
  const a = foundry(), {box, hub} = a
  box(IRON,0,-.23,0,3.86,10.75,3.22,{pitch:PI/2,bevel:.66,taper:.83})
  box(shell,0,-.24,5.12,3.38,4.58,3.19,{pitch:PI/2,bevel:.69,taper:.53,dz:.68})
  box(BLACK,0,.83,4.75,3.09,1.13,3.04,{bevel:.38,taper:.72,dz:-1.37})
  box(paint,0,1.57,2.44,2.91,.61,4.05,{taper:.7,dz:-.93})
  box(BLACK,0,-1.78,-.42,2.99,.58,7.74)
  for(const s of SIDES) {
    const wing = {roll:-PI*s/2,taper:.34,dz:-3.84,dx:s*.58}
    box(shell,s*5.07,0,-1.22,.95,7.64,6.84,wing)
    box(trim,s*5.07,.022,1.14,.99,7.64,.72,{...wing,dz:-5.44})
    box(paint,s*8.12,.46,-3.81,.47,1.93,2.96,{dz:-1.65,taper:.51,roll:-s*.31})
    box(LIGHT,s*8.75,0,-2.06,.25,.24,.43)
    box(IRON,s*3.91,-.12,-.97,2.21,8.11,2.33,{bevel:.48,pitch:PI/2,taper:.88})
    box(paint,s*3.91,-.12,1.65,2.24,1.28,2.31,{bevel:.48,pitch:PI/2})
    hub(BLACK,s*3.91,-.12,3.12,.49,.96,'z')
    hub(GREY,s*3.91,-.12,-5.12,1.51,1.19,'z',.92)
    hub(BLACK,s*3.91,-.12,-5.92,.36,1.03,'z')
    hub(LIGHT,s*3.91,-.12,-6.16,.19,.74,'z')
    box(GREY,s*1.47,1.76,-4.21,.48,3.94,4.88,{taper:.42,dz:-2.67,roll:-s*.41})
    box(BLACK,s*1.7,-1.13,3.91,.78,.97,3.67,{pitch:.12})
    box(LIGHT,s*1.7,-1.36,5.78,.56,.24,.16)
    for (let i=0;i<4;i++) box(GREY,1.93*s,-.18,-3.9+1.3*i,.17,2.1,.24)
  }
  return a.finish()
}

// Soft, depth-tested flares. Quad widths in world units let distant engine
// blooms dwindle with perspective without relying on hardware point sizes.
function flares() {
  return new T.ShaderMaterial({
    transparent:true, blending:T.AdditiveBlending, depthWrite:false,
    vertexShader:`
      varying vec2 p;
      varying vec3 tint;
      void main(){
        vec4 center = modelViewMatrix * instanceMatrix[3];
        p = uv*2.0-1.0;
        tint = instanceColor * exp(-0.000055*center.z*center.z);
        center.xy += position.xy * instanceMatrix[0].x;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec3 tint;
      void main(){
        float r2 = dot(p,p);
        float weight = 1.85*exp(-r2*46.) + .42*exp(-r2*5.);
        gl_FragColor = vec4(tint * weight, 1.);
      }`
  })
}

export function createLegions(scene, ground) {
  let seed = 77
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296
  const mask = new T.DataTexture(Uint8Array.of(0,0,0,255,255,255,255,255),2,1)
  mask.needsUpdate = true
  const batches = []
  function batch(name, geometry, material, limit) {
    const mesh = new T.InstancedMesh(geometry,material,limit)
    mesh.name = name
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    batches.push(mesh)
    scene.add(mesh)
    return mesh
  }
  const contact = batch('Ground contact',new T.PlaneGeometry(1,1).rotateX(-PI/2),new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv; void main(){float d=length(vUv-.5);gl_FragColor=vec4(.035,.02,.015,.54*(1.-smoothstep(.06,.50,d)));}'
  }),300)
  function shade(x,y,z,r){
    billboard.makeScale(r,1,r*.92).setPosition(x,y+.085,z)
    contact.setMatrixAt(contact.count++,billboard)
  }
  const glow = batch('Running lights',new T.PlaneGeometry(),flares(),256)
  const streak = batch('Pulse trails',new T.OctahedronGeometry(.5),new T.MeshBasicMaterial({
    transparent:true, blending:T.AdditiveBlending, depthWrite:false, fog:false, toneMapped:false
  }),96)
  const frame = new T.Object3D(), joint = new T.Object3D()
  const matrix = new T.Matrix4(), billboard = new T.Matrix4()
  const rgb = new T.Color(), axis = new V(0,0,1)
  const tip = new V(), point = new V(), aim = new V()
  function flare(p, size, color, amount=1) {
    if (size<=0 || glow.count>=glow.instanceMatrix.count) return
    billboard.makeScale(size,size,size).setPosition(p)
    glow.setMatrixAt(glow.count,billboard)
    glow.setColorAt(glow.count++,rgb.copy(color).multiplyScalar(amount))
  }
  function bolt(from, to, u, size, color) {
    if (u<0 || u>1 || streak.count>=streak.instanceMatrix.count) return
    const k = clamp(u*1.14), tail = clamp((u-.11)*1.15)
    tip.lerpVectors(from,to,k)
    if (u<.16) flare(from,size*3*(1-u/.16),color)
    if (u>.87) flare(to,size*4.4*sin((u-.87)*PI/.13),color)
    flare(tip,.94*size,color,.76)
    if (k<=tail) return
    aim.subVectors(to,from)
    const span = aim.length()*(k-tail)
    joint.position.lerpVectors(from,to,(k+tail)/2)
    joint.quaternion.setFromUnitVectors(axis,aim.normalize())
    joint.scale.set(size*.147,size*.147,span)
    joint.updateMatrix()
    streak.setMatrixAt(streak.count,joint.matrix)
    streak.setColorAt(streak.count++,color)
  }
  function place(mesh, x=0,y=0,z=0, pitch=0,yaw=0,roll=0) {
    joint.position.set(x,y,z)
    joint.rotation.set(pitch,yaw,roll)
    joint.scale.setScalar(1)
    joint.updateMatrix()
    mesh.setMatrixAt(mesh.count++,matrix.multiplyMatrices(frame.matrix,joint.matrix))
  }
  const teams = [false,true].map(enemy => {
    const style = enemy
      ? {paint:0x891020,trim:0xc39858,shell:0x37323b,enemy}
      : {paint:0x203768,trim:0xe3b865,shell:0x343d50,enemy}
    const material = new T.MeshPhongMaterial({
      vertexColors:true, specular:0x373332, shininess:15, emissiveMap:mask,
      emissive:enemy?0xff420f:0x2bbaff, emissiveIntensity:3.7
    })
    const color = new T.Color(enemy ? 0xff6128 : 0x50dfff)
    const troops = infantry(style).map((g,i)=>batch('Infantry '+i,g,material,i?288:144))
    const walkers = colossus(style).map((g,i)=>batch('Colossus '+i,g,material,i?6:3))
    const ships = batch('Transports',transport(style),material,3)
    return {troops,walkers,ships,color,sign:enemy?1:-1}
  })
  // Each file moves independently. A brief halt near the front and a staggered
  // fall at the end of a run keep the line of contact from sliding en masse.
  const columns = [], shots = []
  for (const side of SIDES) for(let i=0;i<9;i++) {
    const files = []
    for (const team of teams) {
      const members = [], period = 17.5 + random()*6, offset = random()*period
      for(let j=0; j<8; j++) members.push({
        shift: offset + (j+random()*.38)*period/8,
        x: side*(43.7 + i*2.83 + random()*1.19),
        phase:random()*TAU, scale:.86+random()*.26, loc:new V(), progress:0
      })
      files.push({team,period,members})
    }
    columns.push(files)
    for(let j=0; j<6; j++) {
      const origin = j%2
      shots.push({
        source:files[origin], target:files[1-origin], rate:.42+random()*.96,
        offset:random()*12, slot:(random()*8)|0, victim:(random()*8)|0,
        start:new V(),end:new V(),cycle:-1
      })
    }
  }

  function march(t) {
    for (const files of columns) for(const {team,period,members} of files) {
      const {sign, troops:[torso,thigh,shin]} = team
      for(const soldier of members) {
        const {shift,phase,x,scale,loc} = soldier
        const age = (t+shift)%period, left=period-age
        const run = min(age,period-2.15)
        const speed = 41/(period-2.15)
        const distance = run*speed - 1.36*sin(run*1.17+phase)
        const stride = distance*3.21/scale+phase
        const drive = smooth((left-1.82)*1.77)
        const drop = smooth((1.33-left)*1.86)
        const xx = x+.74*sin(phase+t*.87)
        const zz = -2.2+sign*(distance-46)+2.37*cos(x*.33)
        const size = scale*(.08+.92*smooth(age*1.38))
        const hipHeight = .924+.034*drive*cos(stride*2)
        loc.set(xx,ground(xx,zz)+size*(hipHeight-.72*drop-1.03*smooth((.73-left)*1.65)),zz)
        shade(xx,ground(xx,zz),zz,size*2.22)
        soldier.progress=age/period
        frame.position.copy(loc)
        frame.rotation.set(-1.58*drop, (sign===1?0:PI)+.136*sin(t+phase),.037*sin(stride),'YXZ')
        frame.scale.setScalar(size)
        frame.updateMatrix()
        torso.setColorAt(torso.count,rgb.setScalar(.85+.29*sin(phase)))
        place(torso,0,0,0,.11*drive,.076*cos(stride))
        for(const s of SIDES) {
          const lift = max(0,-s*sin(stride))*drive
          const reach = s*(.35*cos(stride)*drive+.148*(1-drive))
          const h = hipHeight-.087-.193*lift
          const knee = Math.acos(min(1,(h*h+reach*reach-.51**2-.43**2)/(.51*.86)))
          const swing = -Math.atan2(reach,h)-Math.atan2(.43*sin(knee),.51+.43*cos(knee))
          place(thigh,s*.158,0,0,swing)
          place(shin,s*.158,-.51*cos(swing),-.51*sin(swing),swing+knee)
        }
        if(left>.97 && left<1.33) flare(point.copy(loc).addScaledVector(axis,sign*.37),2.1*sin((1.33-left)*PI/.36),team.color,.84)
      }
    }
    for (const shot of shots) {
      const time=(t+shot.offset)/shot.rate, cycle=Math.floor(time)
      if (cycle!==shot.cycle) {
        shot.cycle=cycle
        const a=shot.source.members[(shot.slot+cycle)%8], b=shot.target.members[(shot.victim+cycle*3)%8]
        shot.active = a.progress<.934 && b.progress<.94 && a.progress>.033 && b.progress>.033
        if (!shot.active) continue
        shot.start.copy(a.loc)
        shot.start.y+=a.scale*.52
        shot.start.z+=shot.source.team.sign*1.32
        shot.end.copy(b.loc)
        shot.end.y+=b.scale*.48
        shot.duration = .091+shot.start.distanceTo(shot.end)*.0047
      }
      if (shot.active) bolt(shot.start,shot.end,(time-cycle)*shot.rate/shot.duration,1.1,shot.source.team.color)
    }
  }

  // Planted foot positions are sampled from the walker path at the middle
  // of each support interval; only the unloaded foot interpolates forward.
  const giants = [
    [1,-39,-55,1.22,.59,3.1,1.13],
    [0, 41,-58,1.02,-.93,2.78,4.1],
    [1, 62,-65,.87,-.51,2.66,2.8],
    [0,-63,-76,.77,.79,2.74,7.4],
    [0, 84, 16,.97,-2.79,2.83,.1],
    [1,-85, -8,.89,.85,2.63,5.5]
  ].map(([team,x,z,scale,yaw,period,offset])=>({
    ...teams[team],x,z,scale,yaw,period,offset,
    feet:SIDES.map(side=>({side})),end:new V(),start:new V(),cycle:-1
  }))
  function advance(t) {
    for(const giant of giants) {
      const {x,z,scale,yaw,period,offset,feet,color,walkers:[body,thigh,shin,boot]} = giant
      const p = t/period + offset, path = 5.7*sin(p*.73)
      const c = cos(yaw), s = sin(yaw), sway = -.43*sin(p*PI)
      const xx = x+scale*(path*s+sway*c), zz = z+scale*(path*c-sway*s)
      let yy = ground(xx,zz)+scale*(12.66+.24*cos(TAU*p))
      for (const foot of feet) {
        const u=p+(foot.side>0?1:0), phase=u%2
        const last=p-phase+.5, lift=phase<1?0:sin(PI*(phase-1))**2
        const prior=5.7*sin(last*.73), next=5.7*sin((last+2)*.73)
        const forward=prior+(next-prior)*smooth(phase-1)
        const lateral=foot.side*3.56
        const fx=x+scale*(lateral*c+forward*s), fz=z+scale*(forward*c-lateral*s)
        foot.y=ground(fx,fz)+scale*(1.42+1.31*lift)
        shade(fx,ground(fx,fz),fz,10*scale)
        foot.z=forward-path
        foot.x=lateral-sway
        foot.angle=lift*.19*Math.sign(next-prior)
        yy=min(yy,foot.y+scale*sqrt(12.79**2-foot.z**2))
      }
      frame.position.set(xx,yy,zz)
      frame.scale.setScalar(scale)
      frame.rotation.set(0,yaw,0)
      frame.updateMatrix()
      for(const foot of feet) {
        const h=(yy-foot.y)/scale
        const knee=Math.acos(clamp((h*h+foot.z**2-6.3**2-6.68**2)/(2*6.3*6.68)))
        const swing=-Math.atan2(foot.z,h)-Math.atan2(6.68*sin(knee),6.3+6.68*cos(knee))
        place(thigh,foot.x,0,0,swing)
        place(shin,foot.x,-6.3*cos(swing),-6.3*sin(swing),swing+knee)
        place(boot,foot.x,-h,foot.z,foot.angle)
      }
      place(body,0,0,0,.024*sin(p*PI),.15*sin(p*.98),.024*sin(p*PI))
      flare(point.set(0,6.55,7.24).applyMatrix4(matrix),7.5*scale,color,.7)
      if (sin(t*4.37+offset)>.4) flare(point.set(1.7,15.58,-1).applyMatrix4(matrix),2.3*scale,color)
      const time=(t+offset*3)/(3.8+scale), cycle=Math.floor(time)
      if (cycle!==giant.cycle) {
        giant.cycle=cycle
        giant.start.set(cycle%2?8.74:-8.74,1.46,7.65).applyMatrix4(matrix)
        const tx=Math.sign(x)*(Math.abs(x)<40?54+cos(cycle)*7:49+offset*1.4)
        const tz=Math.abs(x)<40?-53:-7+21*sin(cycle+offset)
        giant.end.set(tx,ground(tx,tz)+1,tz)
      }
      bolt(giant.start,giant.end,(time-cycle)*8.5,5.4,color)
    }
  }

  const convoy = [
    [0, 4.9,-69,37,.77,32,.18],
    [0, 4.9,-63,32,.59,53,.18],
    [1,-9.6,-32,24,.68,146,.25],
    [1,-11,-44,28,.47,169,.21],
    [0, 7.4,-19,26,.58,266,-.22],
    [1,-5.2,-89,51,1.13,49,-.41]
  ]
  function fly(t) {
    for(const [team,speed,z,height,size,offset,slope] of convoy) {
      const {ships,color}=teams[team]
      const x=Math.sign(speed)*((Math.abs(speed)*t+offset)%360-180)
      const phase=t*.52+offset
      const yaw=Math.atan2(Math.sign(speed),slope*Math.sign(speed))
      frame.position.set(x,height+1.83*sin(phase*.43),z+x*slope+3*cos(phase*.33))
      frame.rotation.set(.068*cos(phase*.43),yaw,.16*sin(phase*.54),'YXZ')
      frame.scale.setScalar(size)
      frame.updateMatrix()
      place(ships)
      for (const s of SIDES) {
        flare(point.set(s*3.91,-.12,-6.81).applyMatrix4(frame.matrix),size*(5+.35*sin(t*23)),color)
        if (sin(6.56*t+offset)>.68) flare(point.set(s*8.75,0,-2.06).applyMatrix4(frame.matrix),size*2.81,color)
      }
    }
  }

  // Absolute time keeps animations stable across pauses and frame skips.
  function update(t,dt) {
    for (const mesh of batches) mesh.count=0
    march(t)
    advance(t)
    fly(t)
    for (const mesh of batches) {
      mesh.instanceMatrix.needsUpdate=true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate=true
    }
  }
  update(0)
  return update
}
