import * as T from 'three'
import {isTitan,rigTitan,titanParts} from './titans.js'
import {helmet} from './helmets.js'
import {backpack} from './pack.js'
import {legs} from './greaves.js'
import {shoulder,breastplate,sleeves} from './plates.js'

const V=T.Vector3, {cos,sin,PI}=Math
const cache=new Map()
const styles={
  hero: [0xefa708,0xb28118,0x9d9b8b,0x272423,0x10dcff],
  ally: [0xffb602,0xd88906,0xa9a9a4,0x292727,0xff2909],
  foe:  [0x1b675f,0x377e72,0x9a9893,0x1e2427,0xff3611],
  elite:[0x25232b,0xb18437,0x99999a,0x15151b,0xf1240f],
  guard:[0x354b32,0x7b784d,0x8e8d80,0x202123,0xff3c0a],
  boss: [0x25242c,0xc58d4d,0x988e7f,0x18181c,0x55d9fc],
  auric:[0xeaa714,0xc68d50,0x948d81,0x191820,0x61cfff]
}
export const suits=Object.keys(styles)
let unit=0,grain
const occlusion=new Map()
export function loadOcclusion(data){
  const view=new DataView(data)
  let offset=0
  for(const name of suits){
    if(offset===view.byteLength)break
    const count=view.getUint32(offset,true)
    offset+=4
    occlusion.set(name,new Uint8Array(data,offset,count))
    offset+=count
  }
}
// A packed, tileable field. Red is worn paint, green is corrosion and
// blue marks bright steel hairline scratches exposed on the top coat.
function forge(){
  if(grain)return grain
  const n=512,data=new Uint8Array(n*n*4)
  let seed=43742
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const base=Float32Array.from({length:65536},r)
  function noise(x,y,s){
    x*=s/n;y*=s/n
    const i=x|0,j=y|0,dx=x-i,dy=y-j
    const v=(x,y)=>base[(x%s)+(y%s)*256]
    return (v(i,j)*(1-dx)+v(i+1,j)*dx)*(1-dy)+(v(i,j+1)*(1-dx)+v(i+1,j+1)*dx)*dy
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=(j*n+i)*4
    data[p]=255*(.21*noise(i,j,16)+.31*noise(i,j,64)+.27*noise(i,j,128)+.21*r())
    data[p+1]=255*(.43*noise(i,j,4)+.21*noise(i,j,16)+.2*noise(i,j,32)+.16*r())
    data[p+2]=0;data[p+3]=255
  }
  for(let i=0;i<930;i++){
    let x=r()*n,y=r()*n,a=r()*PI,k=1+Math.floor(1+r()**5*46)
    for(let j=0;j<k;j++){
      x+=cos(a);y+=sin(a)
      const p=(((x+n)|0)%n+(((y+n)|0)%n)*n)*4
      data[p+2]=Math.floor(90+150*r())
    }
  }
  grain=new T.DataTexture(data,n,n)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.magFilter=T.LinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true
  return grain
}
function panoply(giant){
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1})
  mat.customProgramCacheKey=()=>giant?'titan':'infantry'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.weather={value:forge()}
    const info='varying vec3 localPoint; varying vec3 shellNormal; varying vec3 surface; varying vec3 lamps;\n'
    shader.vertexShader=info+'attribute vec3 finish; attribute vec3 luminous;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n localPoint=position; shellNormal=normal; surface=finish; lamps=luminous;')
    shader.fragmentShader=info+'uniform sampler2D weather;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 tri = pow(abs(shellNormal),vec3(4.0));
      tri /= max(dot(tri,vec3(1.0)),.0001);
      vec3 loc=localPoint*1.28;
      vec3 patina=texture2D(weather,loc.yz).rgb*tri.x+texture2D(weather,loc.xz).rgb*tri.y+texture2D(weather,loc.xy).rgb*tri.z;
      float bare=max(smoothstep(.709,.847,patina.r),patina.b*.78)*surface.z;
      float dust=(1.-smoothstep(.05,.68,localPoint.y+patina.g*.21-.08))*.35;
      diffuseColor.rgb*=.38+patina.g*.75+patina.r*.42;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.062,.03,.008),dust);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.36,.31),bare);
      `)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=mix(surface.x,.78,bare);')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(surface.y+.34*(patina.r-.5)+dust*.42,.27,.91);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=lamps;')
    if(giant)shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      T.ShaderChunk.fog_fragment.replace('mix( gl_FragColor.rgb, fogColor, fogFactor )','mix( gl_FragColor.rgb, fogColor, .57*fogFactor )'))
  }
  return mat
}

// Collapse the bind pose to one indexed skin. Each rigid piece stays with its
// own joint, including the equipment on the arms, rather than stretching it.
function bake(pieces,style){
  const items=[],joints=[]
  let size=0,count=0
  for(const [id,group] of Object.entries(pieces)){
    const joint=joints.length
    joints.push(id)
    group.updateMatrixWorld(true)
    group.traverse(o=>{
      if(!o.isMesh)return
      const p=o.geometry.attributes.position
      size+=p.count;count+=o.geometry.index?.count??p.count
      items.push({joint,o})
    })
  }
  const g=new T.BufferGeometry(), indices=size>65535?new Uint32Array(count):new Uint16Array(count)
  const attrib=(name,n,Type=Float32Array,norm=false)=>{
    const attr=new T.BufferAttribute(new Type(size*n),n,norm)
    g.setAttribute(name,attr)
    return attr
  }
  const position=attrib('position',3),normal=attrib('normal',3),color=attrib('color',3)
  const finish=attrib('finish',3),light=attrib('luminous',3)
  const skin=attrib('skinIndex',4,Uint8Array),weight=attrib('skinWeight',4,Uint8Array,true)
  const shading=occlusion.get(style.kind)
  const baked=shading?.length===size
  const p=new V(),n=new V()
  let index=0,first=0
  for(const {joint,o} of items){
    const {geometry:a,material:m}=o
    const mat=new T.Matrix3().getNormalMatrix(o.matrixWorld)
    const paint=m.color,hex=paint.getHex()
    const dark=Math.max(paint.r,paint.g,paint.b)<.035
    const plated=hex===style.armor||hex===style.trim
    const grey=Math.max(paint.r,paint.g,paint.b)-Math.min(paint.r,paint.g,paint.b)<.102
    const gilt=isTitan(style.kind)&&hex===style.trim
    const metal=gilt?.69:plated?.43:dark?.38:grey?.72:.45
    const rough=gilt?.34:plated?.388:dark?.51:grey?.351:.49
    const hue=m.emissive?.clone().multiplyScalar(m.emissiveIntensity)||new T.Color(0)
    const src=a.attributes.position
    for(let i=0;i<src.count;i++){
      p.fromBufferAttribute(src,i).applyMatrix4(o.matrixWorld)
      n.fromBufferAttribute(a.attributes.normal,i).applyMatrix3(mat).normalize()
      const j=first+i
      position.setXYZ(j,p.x,p.y,p.z);normal.setXYZ(j,n.x,n.y,n.z)
      const inner=Math.abs(p.x)<.18 && p.y<1.4
      const ao=(inner?.86:1)*(.81+.19*n.y)*(baked?.21+.79*(shading[j]/255)**1.4:1)
      color.setXYZ(j,paint.r*ao,paint.g*ao,paint.b*ao)
      light.setXYZ(j,hue.r,hue.g,hue.b)
      finish.setXYZ(j,metal,rough,dark?.29:plated?1:.71)
      skin.setX(j,joint);weight.setX(j,1)
    }
    const length=a.index?.count??src.count,ix=a.index?.array
    const flip=o.matrixWorld.determinant()<0
    for(let i=0;i<length;i++){
      const ii=flip?i+1-i%3+(1-i%3):i
      indices[index++]=first+(ix?ix[ii]:ii)
    }
    first+=src.count
  }
  g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingSphere()
  return {geometry:g,joints}
}
function pattern(kind){
  const [armor,trim,metal,dark,light]=styles[kind]
  const style={kind,armor,trim,metal,dark,light}
  if(isTitan(kind)){
    const model=bake(titanParts(style),style)
    cache.set(kind,model)
    return model
  }
  const parts=legs(style)
  const {body,head,left,right,kit}=Object.fromEntries(['body','head','left','right','kit'].map(key=>[key,parts[key]=new T.Group()]))
  const skull=helmet(style)
  skull.position.set(0,2.515,-.207)
  skull.scale.setScalar(kind==='boss'?1.04:1.055)
  head.add(skull)
  breastplate(body,style)
  shoulder(body,-1,style);shoulder(body,1,style)
  body.add(backpack(style))
  const tip=sleeves(left,right,kit,style)
  const model={...bake(parts,style),tip}
  cache.set(kind,model)
  return model
}
export function makeMech(kind='hero'){
  const boss=kind==='guard',single=boss||kind==='hero',elite=kind==='elite'
  const {geometry,joints,tip}=cache.get(kind)||pattern(kind)
  const root=new T.Group(),mesh=new T.SkinnedMesh(geometry,panoply(isTitan(kind)))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.boundingSphere=new T.Sphere(new V(0,1.54,0),2.38)
  root.name=kind;root.add(mesh)
  if(isTitan(kind))return rigTitan(kind,root,mesh,joints)
  const bones={}
  function bind(name,parent,position){
    const b=new T.Bone()
    b.position.set(...position)
    b.name=name;bones[name]=b
    parent.add(b);return b
  }
  const hip=bind('hip',mesh,[0,1.3,0]),body=bind('body',hip,[0,.17,0])
  const head=bind('head',body,[0,1.024,-.173])
  const left=bind('left',body,[-.582,.575,0]),right=bind('right',body,[.582,.575,0])
  const kit=bind('kit',body,[single?-.582:0,.575,0])
  const limbs=['L','R'].map((name,i)=>{
    const s=i?1:-1
    const thigh=bind('thigh'+name,hip,[s*.235,0,0])
    const shin=bind('shin'+name,thigh,[0,-.555,0])
    const foot=bind('foot'+name,shin,[0,-.585,0])
    return {s,thigh,shin,foot}
  })
  const muzzle=new T.Object3D()
  muzzle.position.set(...tip).sub(new V(single?-.582:0,2.045,0))
  kit.add(muzzle)
  mesh.bind(new T.Skeleton(joints.map(name=>bones[name])))
  root.addEventListener('removed',()=>mesh.skeleton.dispose())
  let phase=single?0:++unit%12*2.38,prev
  const spread=elite?0:kind==='foe'?.207:kind==='ally'?.169:boss?.14:.086
  const heel=new T.Quaternion(),angles=new T.Euler()
  const grips=[[-.343,1.72,-.866],[.258,1.851,-.615]].map((xyz,i)=>{
    const arm=i?right:left
    const local=new V(...xyz).sub(new V(0,2.045,0))
    const shoulder=new V(arm.position.x,0,0)
    const rest=local.clone().sub(shoulder)
    return {arm,local,shoulder,length:rest.length(),from:rest.normalize()}
  })
  const socket=new V(),to=new V()
  function animate(t,speed=0,fire=0,aimPitch=0,ready=0){
    const dt=prev===undefined?0:T.MathUtils.clamp(t-prev,0,.08)
    prev=t
    const stride=T.MathUtils.clamp(Math.abs(speed),0,1)
    const recoil=T.MathUtils.clamp(fire,0,1)
    const elevation=T.MathUtils.clamp(aimPitch,-1.18,1.18)
    phase=(phase+dt*(boss?5.3:15.7)*(.39+.61*stride))%(2*PI)
    const swing=sin(phase)*stride,step=cos(phase)*stride
    const stance=.035+(boss?.238:elite?.235:.149)*(1-stride)
    const reach=Math.sqrt(1.14**2-(spread*(1-stride))**2)*cos(stance)
    hip.position.y=.148+reach+.004*sin(t*2.3)-.087*stride-.036*cos(phase*2)*stride
    hip.position.x=-.029*swing
    body.rotation.set(-.111*stride+elevation*.27+.033*recoil+.007*sin(t*2.27),-.075*step+.017*recoil,.026*swing)
    head.rotation.set(-.038+.5*elevation-body.rotation.x*.57,-body.rotation.y*.84+.035*sin(t*1.3),0)
    const action=elevation*.72-body.rotation.x+.035*recoil
    left.rotation.x=elite?-.28*step*(1-ready)+1.24*ready+.18*recoil:action
    right.rotation.x=single||elite?.46*step-.046:action
    left.rotation.y=right.rotation.y=0
    left.position.z=.102*recoil
    right.position.z=single?0:.102*recoil
    kit.rotation.set(action,0,0)
    kit.position.z=.102*recoil
    if(boss)right.rotation.x=kit.rotation.x*.16+.12*step
    if(!single&&!elite){
      // Keep both gauntlets on their grip points as the arms lift together.
      kit.rotation.set(action+ready*(kind==='foe'?.373:.183),-1.151*ready,0)
      socket.copy(grips[1].local).applyQuaternion(kit.quaternion)
      kit.position.set(-.093,-.053,-.326).sub(socket).multiplyScalar(ready)
        .add(to.set(0,.575,.083*recoil))
      for(const {arm,local,shoulder,length,from} of grips){
        arm.position.z=0
        to.copy(local).applyQuaternion(kit.quaternion).add(kit.position).sub(shoulder)
        to.y-=.575
        arm.scale.setScalar(T.MathUtils.clamp(to.length()/length,.85,1.19))
        arm.quaternion.setFromUnitVectors(from,to.normalize())
      }
    }
    for(const {s,thigh,shin,foot} of limbs){
      const lift=Math.max(0,s*swing)
      const dy=(hip.position.y-.161-.232*lift)/cos(stance)
      const dz=-spread*s*(1-stride)+.405*s*step
      const knee=-Math.acos(T.MathUtils.clamp((dy*dy+dz*dz-.555**2-.585**2)/(2*.555*.585),-1,1))
      const angle=Math.atan2(-dz,dy)-Math.atan2(.585*sin(knee),.555+.585*cos(knee))
      thigh.rotation.set(angle,0,s*stance,'ZXY')
      shin.rotation.x=knee
      heel.setFromEuler(angles.set(-.32*lift,-s*.107,0))
      foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(heel)
    }
  }
  animate(0)
  return {root,animate,muzzle,mesh}
}
