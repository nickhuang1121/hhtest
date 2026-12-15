// The spectator plays the same encounter through normal movement and skill inputs.
// A separate camera watches it, leaving the pilot's view ray independent of cuts.
import {Ray,Vector3 as V,MathUtils} from 'three'
import {blocked,eye} from './battle.js'
import {beaconPos,ground} from './terrain.js'
const {sin,cos,atan2,hypot,min,max}=Math
export function pilot(game,dt){
  const h=game.hero
  let target,near=Infinity
  const start=eye(h)
  for(const e of game.foes){
    const d=h.p.distanceTo(e.p)
    if(d<near && !blocked(start,eye(e))){target=e;near=d}
  }
  const aim=(target?eye(target):beaconPos.clone()).sub(start)
  const delta=atan2(aim.x,-aim.z)-h.yaw
  const yaw=h.yaw+MathUtils.clamp(atan2(sin(delta),cos(delta)),-dt*3,dt*3)
  const pitch=atan2(aim.y,hypot(aim.x,aim.z))
  const ray=new Ray(start,new V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)))
  const fire=!!game.target(ray)
  const dest=beaconPos.clone()
  if(game.inside){dest.x+=6*sin(game.t*.99);dest.z+=6*cos(game.t*.99)}
  const d=dest.sub(h.p).setY(0).normalize()
  game.advance(dt,{
    yaw,pitch,fire,x:d.x*cos(yaw)+d.z*sin(yaw),y:d.x*sin(yaw)-d.z*cos(yaw),
    boost:game.marks.some(m=>!m.friend&&m.age>.5&&m.p.distanceTo(h.p)<m.r),
    wave:near<14,orbital:fire&&game.orbital>=100
  },ray)
}

export function director(){
  let chapter=-1,when=0
  return (camera,game,finish)=>{
    const h=game.hero.p,t=game.t
    if(chapter!==game.stage){chapter=game.stage;when=t}
    const v=t-when
    let fov=52
    const from=new V(),to=new V()
    const relative=(x,y,z)=>from.copy(h).add(new V(x,y,z))
    if(chapter===0 && v<2.8){
      relative(-3.8+v*.95,1.35+v*.38,4.9)
      to.copy(h).add(new V(.55,2.72,-4.2))
      fov=64
    }else if(chapter===0){
      const a=Math.min(7,v-2.8)
      from.set(-17-1.72*a,8.4+a*1.38,-8-.46*a)
      to.set(-33,17.8,-57)
      fov=59
    }else if(chapter===1){
      const s=v%24
      if(s<4.2){
        relative(-4-.43*s,1.6, -5.1+s*.62)
        to.copy(h).add(new V(.25,1.75,0))
        fov=44
      }else if(s<8.5){
        from.set(19+(s-4.2)*2.4,13+s*.48,-6-s*.48)
        to.set(34,16.1,-56)
        fov=58
      }else if(s<13.2){
        from.set(4+(s-8.5)*2.7,22-(s-8.5),16)
        to.set(0,.6,-10)
      }else if(s<17.2){
        from.set(53+(s-13.2)*1.86,6.9,20-(s-13.2)*3.2)
        to.set(55,4.7,-17)
        fov=60
      }else if(s<21.2){
        const a=(s-17.2)*.44
        relative(6*cos(a),1.75,6*sin(a))
        to.copy(h);to.y+=1.66
        fov=46
      }else{
        from.set(-7+(s-21.2)*2,4.8,12)
        to.set(0,6,-21)
        fov=56
      }
    }else{
      const b=game.boss.p
      if(v<2.15 && !game.result){
        from.copy(b).add(new V(12-v*3,2.1,24))
        to.copy(b);to.y+=8.8
        fov=51
      }else{
        from.set(10+4*sin(v*.55),6.5+finish*2,h.z+8)
        to.copy(b).lerp(h,.33)
        to.y+=6.8
        fov=55
      }
    }
    from.y=max(from.y,ground(from.x,from.z)+.75)
    camera.position.copy(from)
    camera.lookAt(to)
    camera.fov=min(84,fov*max(1,1.12/camera.aspect))
    camera.updateProjectionMatrix()
  }
}
