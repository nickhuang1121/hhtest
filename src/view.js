import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {titanScale} from './titans.js'
import {makeGallery} from './gallery.js'
import {makeWorld} from './world.js'
import {makeMech,loadOcclusion} from './mechs.js'
import {makeFx} from './fx.js'
import {ground,obstacles} from './terrain.js'
const V=T.Vector3, {sin,cos,max,min,random}=Math
const cyan=0x50eaff,hot=0xff5d21
export function buildView(canvas,sound,options) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.1
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.08,370)
  let quality,scale,failedShader,ready
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    failedShader=gl.getProgramInfoLog(program)||gl.getShaderInfoLog(vs)||gl.getShaderInfoLog(fs)||'著色器無法編譯'
    console.error(failedShader)
  }
  function resize(){
    quality=+options.quality
    scale=min(devicePixelRatio,[.85,1.28,2][quality],Math.sqrt([1050000,1960000,3456000][quality]/(innerWidth*innerHeight)))
    renderer.setPixelRatio(scale)
    renderer.setSize(innerWidth,innerHeight,false)
    renderer.shadowMap.enabled=quality>0
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  scene.environment=pmrem.fromScene(studio,.042).texture
  scene.environmentIntensity=.38
  studio.dispose();pmrem.dispose()
  let gallery
  function displayModel(t,dt){
    gallery.render(t,dt)
    if(failedShader)throw Error(failedShader)
  }
  let updateWorld
  ready=new Promise((resolve,reject)=>{
    const manager=new T.LoadingManager(resolve,undefined,url=>reject(Error('無法讀取 '+url)))
    new T.FileLoader(manager).setResponseType('arraybuffer').load(import.meta.env.BASE_URL+'armour.bin',loadOcclusion)
    updateWorld=makeWorld(scene,manager)
  })
  const fx=makeFx(scene)
  const beamLight=new T.PointLight(cyan,0,17)
  const blastLight=new T.PointLight(hot,0,27)
  scene.add(beamLight,blastLight)
  const ringMat=new T.MeshBasicMaterial({color:0xff3300,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,opacity:.85,depthWrite:false})
  const circles=[]
  const cache={},actors=new Map()
  let shake=0,zoom=0,fps=0,elapsed=0,frames=0
  const ray=new T.Ray()
  const spot=new T.Vector3()
  const gradient=document.createElement('canvas')
  gradient.width=gradient.height=64
  const ctx=gradient.getContext('2d')
  const fade=ctx.createRadialGradient(32,32,3,32,32,32)
  fade.addColorStop(0,'#000e');fade.addColorStop(.58,'#0008');fade.addColorStop(1,'#0000')
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64)
  const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(gradient),transparent:true,depthWrite:false})
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  function rig(unit){
    if(!actors.has(unit)){
      const pool=cache[unit.kind]??=[]
      let obj=pool.pop()
      if(!obj){
        obj=makeMech(unit.kind)
        if(unit.kind==='boss'){
          obj.shadow=new T.Group()
          const soles=[new T.Mesh(plane,shadowMat),new T.Mesh(plane,shadowMat)]
          obj.shadow.add(...soles)
          obj.floor=(i,x,z,lift)=>{
            const y=obj.root.rotation.y,p=obj.root.position
            const dx=(x*cos(y)+z*sin(y))*titanScale
            const dz=(z*cos(y)-x*sin(y))*titanScale
            const h=ground(p.x+dx,p.z+dz)-p.y
            soles[i].position.set(dx,h+.09,dz)
            soles[i].scale.setScalar(6.7-lift*1.26)
            return h/titanScale
          }
        }else{
          obj.shadow=new T.Mesh(plane,shadowMat)
          obj.shadow.scale.setScalar(3.1)
        }
        obj.paint=obj.mesh.material
      }
      actors.set(unit,obj)
      scene.add(obj.root,obj.shadow)
    }
    return actors.get(unit)
  }
  function release(unit){
    const model=actors.get(unit)
    scene.remove(model.root,model.shadow)
    cache[unit.kind].push(model)
    actors.delete(unit)
  }
  function reset(){
    for(const u of actors.keys())release(u)
    for(const c of circles)c.visible=false
    fx.clear()
    shake=zoom=beamLight.intensity=blastLight.intensity=0
    frames=elapsed=fps=0
    resize()
  }
  function aim(game,input,dt){
    const h=game.hero
    const yaw=input.yaw, pitch=input.pitch
    zoom=T.MathUtils.damp(zoom,input.focus?1:0,13,dt)
    const behind=(4.5-zoom*1.12)*cos(pitch)
    const offset=-min(1.35,camera.aspect*1.08)+zoom*.19
    const pivot=h.p.clone().add(new V(0,2.44,0))
    const move=new V(cos(yaw)*offset-sin(yaw)*behind,.15-sin(pitch)*4.35,sin(yaw)*offset+cos(yaw)*behind)
    let fraction=1
    for(const [x,z,r] of obstacles){
      for(let i=1;i<=9;i++){
        const k=i/9
        if((pivot.x+move.x*k-x)**2+(pivot.z+move.z*k-z)**2<r**2 && pivot.y+move.y*k<ground(x,z)+r*1.55) {
          fraction=min(fraction,max(.24,k-.115));break
        }
      }
    }
    camera.position.copy(pivot).addScaledVector(move,fraction)
    camera.position.y=max(camera.position.y,ground(camera.position.x,camera.position.z)+.35)
    camera.rotation.set(pitch,-yaw,0,'YXZ')
    camera.fov=62-zoom*16+game.dash*32
    camera.updateProjectionMatrix()
    camera.getWorldDirection(ray.direction)
    ray.origin.copy(camera.position)
    if(options.shake && shake>.001) {
      camera.rotation.z+=(random()-.5)*shake*.11
      camera.position.y+=(random()-.5)*shake
      camera.position.x+=(random()-.5)*shake
    }
    shake*=Math.exp(-dt*10)
    return ray
  }
  const rumble=n=>shake=max(shake,n)
  const flash=(p,value)=>{
    blastLight.position.copy(p);blastLight.position.y+=1.5
    blastLight.intensity=value
  }
  function event(type,a,b,c) {
    switch(type){
      case 'shot': {
        const from=rig(a).muzzle.getWorldPosition(new V())
        const hero=a.kind==='hero'
        fx.beam(from,b,hero?cyan:0x88caff,hero?.066:.044,.115)
        if(c||b.y<ground(b.x,b.z)+.7)fx.burst(b,0xffab4a,hero?.36:.24)
        if(hero){
          beamLight.position.copy(from);beamLight.intensity=12
          sound.play('shot');rumble(.037)
        }else sound.play('shot',.23)
        break
      }
      case 'hit':sound.play('hit',.61);break
      case 'kill':
      case 'down':{
        const large=a.kind==='boss',size=large?11:1.55
        const p=a.p.clone().add(new V(0,size*.65,0))
        fx.burst(p,hot,size);flash(p,size*62)
        if(large){fx.ring(a.p,hot,27,1.6);fx.beam(p,p.clone().add(new V(10,140,-9)),0xffca76,3,1.27)}
        sound.play('blast',large?1:.56);rumble(large?.56:.083)
        break
      }
      case 'hurt':sound.play('hurt');rumble(.21);break
      case 'wave':fx.ring(a.p,cyan,15,.51);fx.burst(a.p,cyan,1.25);rumble(.16);sound.play('pulse');break
      case 'boost':fx.burst(a.p,cyan,.77);sound.play('dash');break
      case 'warn':sound.play('incoming',.45);break
      case 'strike': {
        const p=a.p.clone();p.y=ground(p.x,p.z)
        const color=a.friend?0xffe190:0xff4914
        fx.beam(p,p.clone().add(new V(16,130,-15)),color,a.friend?2.35:.95,.8)
        fx.ring(p,color,a.r,.53);fx.burst(p,color,a.friend?4.2:2.1)
        flash(p,400);rumble(a.friend?.35:.2);sound.play('blast',.85)
        break
      }
      case 'incoming':sound.play('incoming',.38);break
      case 'step':sound.play('step');break
      case 'stage':sound.play('stage');break
    }
  }
  function render(game,dt){
    if(quality!==+options.quality)resize()
    const live=[game.hero,...game.foes,...game.allies.filter(u=>u.hp>0)]
    for(const u of actors.keys())if(!live.includes(u))release(u)
    for(const u of live){
      const m=rig(u)
      m.root.position.copy(u.p)
      m.root.rotation.y=-u.yaw
      m.root.visible=u!==game.hero || camera.position.distanceTo(spot.copy(u.p).add(new V(0,2,0)))>1.87
      m.shadow.position.copy(u.p);if(!m.floor)m.shadow.position.y+=.095
      const raise=T.MathUtils.smoothstep(Math.max(.46-u.cd,u.recoil*.44,u.linger),0,.34)
      m.animate(game.t,u.speed,u.recoil,u.pitch,raise,null,m.floor)
      if(m.paint)m.paint.color.setScalar(1+u.flash*35)
    }
    circles.forEach(c=>c.visible=false)
    game.marks.forEach((mark,i)=>{
      let ring=circles[i]
      if(!ring){
        ring=new T.Mesh(new T.CylinderGeometry(1,1,.62,96,1,true),ringMat.clone())
        scene.add(ring);circles.push(ring)
      }
      ring.visible=true
      ring.material.color.setHex(mark.friend?0xffed89:0xff2000)
      ring.material.opacity=.53+.35*sin(game.t*16)
      ring.scale.set(mark.r,1,mark.r)
      ring.position.set(mark.p.x,0,mark.p.z)
      const pos=ring.geometry.attributes.position
      for(let k=0;k<pos.count;k++){
        pos.setY(k,ground(mark.p.x+mark.r*pos.getX(k),mark.p.z+mark.r*pos.getZ(k))+(k<97?.55:-.08))
      }
      pos.needsUpdate=true
    })
    if(dt>0 && random()<dt*1.35){
      const x=(random()<.5?-1:1)*(37+random()*25),z=random()*85-50
      const p=new V(x,ground(x,z),z)
      fx.burst(p,hot,2+random()*4);sound.play('blast',.19,x*.014)
    }
    updateWorld(game,camera,dt)
    beamLight.intensity*=Math.exp(-dt*22);blastLight.intensity*=Math.exp(-dt*8)
    fx.update(dt)
    for(const b of game.bolts)fx.beam(b.p,spot.copy(b.p).addScaledVector(b.v,-.077),0xff4011,.117,.001)
    renderer.render(scene,camera)
    if(failedShader)throw Error(failedShader)
    frames++;elapsed+=dt
    if(elapsed>=1){fps=Math.round(frames/elapsed);frames=elapsed=0}
  }
  return {ready,aim,render,event,reset,camera,resize,displayModel,
    get gallery(){return gallery??=makeGallery(renderer,scene.environment)},
    get fps(){return fps}}
}
