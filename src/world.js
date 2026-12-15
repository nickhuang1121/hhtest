import {createCitadel} from './citadel.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {ground, obstacles, beaconPos} from './terrain.js'
import {createLegions} from './legions.js'
import {createFires} from './fires.js'

const {sin,cos,PI,max,min,abs,hypot}=Math
const V=T.Vector3
export function makeWorld(scene,loading) {
  let seed=773
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const texture=name=>{
    const map=new T.TextureLoader(loading).load(import.meta.env.BASE_URL+name+'.webp')
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  scene.fog=new T.FogExp2(0xb57c58,.0124)
  const skyMap=texture('skies')
  skyMap.repeat.y=1.48
  skyMap.offset.y=-.39
  const dome=new T.Mesh(new T.SphereGeometry(250,64,48).scale(-1,1,1),
    new T.MeshBasicMaterial({map:skyMap,toneMapped:false,fog:false,depthWrite:false}))
  dome.rotation.y=-PI/2
  dome.renderOrder=-100
  const sun=new T.DirectionalLight(0xffcd94,3.75)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{near:2,far:148,top:34,bottom:-34,left:-34,right:34})
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.035
  const fill=new T.DirectionalLight(0xbedaff,1.32)
  fill.position.set(20,16,30)
  scene.add(dome,sun,sun.target,fill,new T.HemisphereLight(0xc9dafa,0x9a7762,1.6))

  // A second, broad layer of noise in the vertex colours breaks up texture repetition.
  const map=texture('basalt')
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  const terrain=new T.PlaneGeometry(212,212,324,324).rotateX(-PI/2)
  const xyz=terrain.attributes.position
  const rgb=[]
  for(let i=0;i<xyz.count;i++){
    const x=xyz.getX(i),z=xyz.getZ(i),y=ground(x,z)
    xyz.setY(i,y+(rnd()-.5)*.08)
    const broad=sin(.43*x+.11*z+sin(x))*.13+.18*cos(z*.27-x*.13)+.08*sin(z*1.11+x*.41)
    const light=max(.19,.75+broad+rnd()*.21+min(.18,y*.3))
    rgb.push(light,light*.92,light*.88)
    terrain.attributes.uv.setXY(i,x/6,z/6)
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  terrain.computeVertexNormals()
  const floor=new T.Mesh(terrain,new T.MeshStandardMaterial({
    map,bumpMap:map,bumpScale:.23,roughness:.9,vertexColors:true
  }))
  floor.receiveShadow=true;scene.add(floor)
  const blocks=[],rocks=[],steel=[],lights=[],fires=[]
  const add=(list,c,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>list.push([c,x,y,z,w,h,d,rx,ry,rz])
  const rockColors=[0x493b36,0x443936,0x3a3535,0x6a5a50,0x564e47,0x252124]
  const pick=arr=>arr[Math.floor(rnd()*arr.length)]
  for(let i=0;i<4600;i++){
    const x=(rnd()-.5)*123,z=(rnd()-.5)*123,r=.04+.38*rnd()**4
    add(rocks,pick(rockColors),x,ground(x,z)-.05,z,r,r*.54,r*1.2,.7*rnd(),rnd()*6,rnd()*.6)
  }
  for(let i=0;i<200;i++){
    const x=(rnd()-.5)*115,z=(rnd()-.5)*120
    add(steel,pick([0x221f1d,0x483531,0x372a28]),x,ground(x,z)-.065,z,.1+rnd()*.4,.06+rnd()*.2,rnd()*1.6,.2*rnd(),6*rnd(),rnd()*.7)
  }
  // Broken, ribbed ramparts interspersed with piles of obsidian and burning wreckage.
  const wall=(x,z,r,h,angle,lit)=>{
    const y=ground(x,z)
    function part(c,u,v,w,sx,sy,sz,tilt=0,list=blocks){
      add(list,c,x+cos(angle)*u+sin(angle)*w,y+v,z-sin(angle)*u+cos(angle)*w,sx,sy,sz,0,angle,tilt)
    }
    part(0x463e3b,0,h*.33,0,r*1.54,h*1.13,r,0)
    part(0x252a2e,0,h*.83,0,r*1.69,h*.18,r*1.06)
    for(const i of [-1,1]){
      part(0x332f30,i*r*.61,h*.46,0,r*.3,h*1.28,r*1.13,i*.06)
      part(0x625047,i*r*.61,h*.83,0,r*.33,h*.18,r*1.18)
      part(0x1f2124,0,h*.58,i*r*.49,r,.33,r*.06)
      for(let k=-1;k<=1;k++)part(0xff5013,k*r*.26,h*.58,i*r*.53,r*.16,.06,.04,0,lights)
    }
    for(let j=0;j<5;j++)part(0x322c2a,r*(rnd()-.5),h*.92,(rnd()-.5)*r*.7,.065,.52+rnd()*1.87,.08,rnd()-.5,steel)
    for(let j=0;j<44;j++){
      const a=6.28*rnd(),d=r*(.7+rnd()*.65),s=r*(.07+rnd()*.25)
      add(rocks,pick(rockColors),x+sin(a)*d,y-.05,z+cos(a)*d,s,s*1.27,s*.83,rnd(),rnd(),rnd())
    }
    if(lit)fires.push([x+cos(angle)*.85*r,y,z-sin(angle)*.85*r,r*(z>10?.69:.94)])
  }
  for(const [x,z,r] of obstacles)wall(x,z,r,r*(1+rnd()*.43),rnd()*PI,true)
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const x=s*(38+rnd()*3),z=-49+i*10+rnd()*4
      if(i%3===0)wall(x,z,3.2,5+rnd()*10,rnd()*.45,true)
      else for(let j=0;j<21;j++){
        add(rocks,pick(rockColors),x+rnd()*3,ground(x,z)-.4,z+rnd()*8,1+rnd()*2,1.3+rnd()*2,1.2+rnd()*2,rnd(),rnd(),rnd())
      }
    }
    for(let i=0;i<9;i++){
      const x=-43+i*11,z=s*(54+4*rnd())
      if(i%3!==1)wall(x,z,4,2+rnd()*6,1+rnd(),i%2===0)
    }
  }
  for(const [x,z] of [[-10.7,28],[12.3,18],[-19,11],[24,-22],[-16,-26],[-4,-32]]){
    const y=ground(x,z)
    for(let i=0;i<13;i++)add(steel,0x251d19,x+rnd()*2-1,y,z+rnd()*2-1,.4,.3,rnd()*1.4,rnd(),rnd()*6,rnd())
    fires.push([x,y,z,1.2+rnd()])
  }
  // A ring of spires, bridges and antenna arrays around the outer city.
  for(let i=0;i<76;i++){
    const a=rnd()*6.28,r=78+rnd()*32,x=sin(a)*r,z=cos(a)*r
    if(abs(x)<32 && z< -65)continue
    const h=5+48*rnd()**2,w=1.8+5*rnd()
    add(steel,0x221f21,x,h*.32,z,w,h*.9,w)
    add(steel,0x201f21,x,h*.72,z,w*.54,h*.39,w*.58)
    add(steel,0x221e1e,x,h*.91,z,w*.16,h*.36,w*.23)
    for(const k of [-1,1])add(steel,0x302423,x+k*w*.54,h*.31,z,w*.13,h*.7,w*1.16,0,0,-k*.06)
    if(i%2===0)add(steel,0x281f21,x,h*.35,z,23,.85,2,0,a)
  }
  const batches=(list,geometry,mat,cast=false)=>{
    const mesh=new T.InstancedMesh(geometry,mat,list.length)
    const o=new T.Object3D()
    list.forEach(([c,x,y,z,w,h,d,rx,ry,rz],i)=>{
      o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz,'YXZ');o.updateMatrix()
      mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(c))
    })
    mesh.receiveShadow=true;mesh.castShadow=cast;scene.add(mesh)
  }
  const metal=new T.MeshStandardMaterial({metalness:.34,roughness:.82})
  batches(steel,new T.BoxGeometry(),metal,true)
  batches(blocks,new RoundedBoxGeometry(1,1,1,1,.043),new T.MeshStandardMaterial({map,roughness:.88,color:new T.Color(3,3,3)}),true)
  batches(rocks,new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({flatShading:true,roughness:.98}))
  batches(lights,new T.BoxGeometry(),new T.MeshBasicMaterial({color:new T.Color(6,4,1)}))
  const citadel=createCitadel(scene,ground),legions=createLegions(scene,ground),fire=createFires(scene,fires)
  const ash=new T.BufferGeometry(),dust=[]
  for(let i=0;i<1400;i++)dust.push(rnd()*84-42,rnd()*22,rnd()*90-43)
  ash.setAttribute('position',new T.Float32BufferAttribute(dust,3))
  const sparks=new T.Points(ash,new T.PointsMaterial({color:0xffad61,size:.055,transparent:true,opacity:.89,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(sparks)

  const beacon=new T.Group();scene.add(beacon)
  beacon.position.copy(beaconPos)
  const blue=new T.MeshBasicMaterial({color:0x35dfff,toneMapped:false,transparent:true,opacity:.8,blending:T.NormalBlending,depthWrite:false,side:T.DoubleSide})
  const mast=new T.Mesh(new T.CylinderGeometry(.06,.18,38,10),blue)
  mast.position.y=19;beacon.add(mast)
  const perimeter=new T.CylinderGeometry(10,10,.54,160,1,true)
  const pp=perimeter.attributes.position
  for(let i=0;i<pp.count;i++)pp.setY(i,ground(pp.getX(i),pp.getZ(i)-6)-beaconPos.y+.2+pp.getY(i))
  const boundary=new T.Mesh(perimeter,blue);beacon.add(boundary)
  return (game,cam,dt)=>{
    dome.position.copy(cam.position)
    const p=game.hero.p
    sun.target.position.set(Math.round(p.x/2)*2,0,Math.round(p.z/2)*2-8)
    sun.position.copy(sun.target.position).add(new V(-42,46,-43))
    beacon.visible=game.stage===1
    blue.opacity=.68+.16*sin(game.t*4)
    sparks.position.set((game.t*.9)%12-6,sin(game.t*.52)*2,0)
    legions(game.t,dt);citadel(game.t,dt);fire(game.t,dt)
  }
}
