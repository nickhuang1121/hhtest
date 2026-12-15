import * as T from 'three'
import {titanLegs} from './titan-legs.js'
import {titanHead} from './titan-head.js'
import {titanBody} from './titan-body.js'
import {titanArms} from './titan-arms.js'

const {sin,cos,atan2,hypot,sqrt,min,max}=Math
const clamp=T.MathUtils.clamp
const upper=hypot(.583,.065),lower=hypot(.598,.065)
const a0=atan2(.065,.583),k0=-atan2(.065,.598)-a0
export const titanScale=5.48
export const isTitan=kind=>kind==='boss'||kind==='auric'

export function titanParts(style){
  const paint={...style,onyx:style.kind==='boss',blue:0x164374,ivory:0xefe8cf,steel:0x656165}
  return {...titanLegs(paint),body:titanBody(paint),head:titanHead(paint),...titanArms(paint)}
}

// Rigid skin in a normalized 3.12-unit bind space. The battlefield and
// exhibition share the same skeleton and all individual moving joints.
export function rigTitan(kind,root,mesh,joints){
  const bones={}
  function joint(id,parent,x,y,z){
    const b=new T.Bone()
    b.name=id;b.position.set(x,y,z)
    bones[id]=b;parent.add(b)
    return b
  }
  const hip=joint('hip',mesh,0,1.365,0)
  const body=joint('body',hip,0,.206,0)
  const head=joint('head',body,0,.434,-.547)
  const banner=joint('banner',hip,0,-.343,-.345)
  const limbs=['L','R'].map((id,i)=>{
    const s=i?1:-1
    const arm=joint(i?'right':'left',body,.86*s,.469,0)
    const crown=joint('crown'+id,body,.576*s,1.074,.085)
    const thigh=joint('thigh'+id,hip,.348*s,0,0)
    const shin=joint('shin'+id,thigh,0,-.583,-.065)
    const foot=joint('foot'+id,shin,0,-.598,.065)
    return {s,arm,crown,thigh,shin,foot}
  })
  const muzzle=new T.Object3D()
  muzzle.position.set(-.24,-.94,-1.218)
  bones.left.add(muzzle)
  mesh.bind(new T.Skeleton(joints.map(name=>bones[name])))
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.52,0),2.51)
  mesh.scale.setScalar(titanScale)
  root.addEventListener('removed',()=>mesh.skeleton.dispose())
  const heel=new T.Quaternion(),angles=new T.Euler()
  const steps=limbs.map(()=>({}))
  let phase=0,prev
  function animate(t,speed=0,fire=0,pitch=0,ready=0,gait=null,floor=null){
    const dt=prev===undefined?0:clamp(t-prev,0,.08)
    prev=t
    const stride=clamp(speed,0,1)
    phase=gait?gait.phase:(phase+dt*(1.24+stride*1.91))%(Math.PI*2)
    const rock=sin(phase)*stride,raise=clamp(pitch,-.44,.32)
    const tilt=.016*sin(t*1.08)
    hip.position.x=-.047*rock
    let height=1.32+.003*sin(t*1.46)-.014*stride*(1+cos(phase*2))
    for(let i=0;i<2;i++){
      const {s}=limbs[i],p=steps[i],u=gait?.feet[i]
      const lift=u?.lift??max(0,s*rock)**2
      p.dx=(u?.x??s*(.542-.053*stride))-s*.348-hip.position.x
      p.y=.184+(u?.y??(.145*lift))
      p.z=u?.z??(s*(.242*cos(phase)*stride-.135*(1-stride)))
      // The fight crosses craters and slopes. Resolve the two soles separately.
      if(floor)p.y+=floor(i,p.dx+s*.348+hip.position.x,p.z,lift)
      p.lift=lift
      height=min(height,p.y+sqrt(max(.23,(upper+lower-.003)**2-p.dx*p.dx-p.z*p.z)))
    }
    hip.position.y=height
    body.rotation.set(-.026*stride+.12*raise+.005*sin(t*.73),tilt+.047*rock+(gait?.sweep||0),-.024*rock)
    head.rotation.set(.57*raise+.017*sin(t*.88),.075*sin(t*.52)-.025*rock,.008*sin(t*1.32))
    banner.rotation.set(.086*sin(t*1.72)+.19*stride+.041*cos(phase),.086*sin(t*.94),.038*rock)
    for(let i=0;i<2;i++){
      const {s,thigh,shin,foot,arm,crown}=limbs[i]
      const {dx,y,z,lift}=steps[i],dy=height-y,h=hypot(dy,dx)
      // Solve at the pivots of the bent bind pose, then level each sole.
      const knee=-Math.acos(clamp((h*h+z*z-upper*upper-lower*lower)/(2*upper*lower),-1,1))
      const swing=atan2(-z,h)-atan2(lower*sin(knee),upper+lower*cos(knee))
      thigh.rotation.set(swing-a0,0,atan2(dx,dy),'ZXY')
      shin.rotation.x=knee-k0
      heel.setFromEuler(angles.set(-.16*lift,-s*.126,0))
      foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(heel)
      const free=kind==='boss'&&s===1
      arm.rotation.set((free?.111*rock:(.24+raise*.8)*ready+.044*fire)+.028*sin(t*.89+s),.024*rock,.016*cos(t+s))
      crown.rotation.set(.018*sin(t*1.05+s)+.09*fire+.19*raise,.036*sin(.82*t+s),0)
      crown.position.z=.085+.055*fire
    }
  }
  animate(0)
  return {root,mesh,animate,muzzle}
}
