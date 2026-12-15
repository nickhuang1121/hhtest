import {Vector3 as V, MathUtils} from 'three'
import {ground, limits, beaconPos, obstacles} from './terrain.js'

const {sin,cos,atan2,hypot,min,max,random} = Math
const {clamp,damp} = MathUtils
const distance = (a,b)=>hypot(a.x-b.x,a.z-b.z)
export const RELOAD = {boost:2.6, wave:7, orbital:100}
export const HOLD = 24, RADIUS = 10, FIRST_WAVE=12
export const eye = u=>u.p.clone().add(new V(0,u.kind==='boss'?9.45:1.7,0))
const dir = yaw=>new V(sin(yaw),0,-cos(yaw))
const unit = (kind,x,z,hp)=>({
  kind,p:new V(x,ground(x,z),z),hp,max:hp,cd:1+random()*2.8,
  yaw:0,pitch:0,speed:0,recoil:0,linger:0,flash:0,drift:random()*6.28,stun:0
})

// Planar occlusion is shared by aim assist, the AI and incoming energy bolts.
export function blocked(a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz
  if(len<.001)return false
  for(const [x,z,r] of obstacles) {
    const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/len,0,1)
    if((a.x+dx*u-x)**2+(a.z+dz*u-z)**2 < (r*.88)**2 && a.y+(b.y-a.y)*u < ground(x,z)+r*1.17)return true
  }
  return false
}
function move(u,delta,margin=.8) {
  const p=u.p.add(delta)
  for(const [x,z,r] of obstacles){
    const d=hypot(p.x-x,p.z-z)
    if(d<r+margin) {
      const a=atan2(p.x-x,p.z-z)
      p.x=x+sin(a)*(r+margin)
      p.z=z+cos(a)*(r+margin)
    }
  }
  p.x=clamp(p.x,limits.left,limits.right)
  p.z=clamp(p.z,limits.front,limits.back)
  p.y=ground(p.x,p.z)
}

export class Battle {
  constructor(level=1,emit=()=>{}) {
    this.level=level
    this.emit=emit
    this.t=0
    this.hero=unit('hero',0,38,100)
    this.allies=[unit('ally',-5,34,75),unit('ally',6,32,75),unit('ally',-9,29,75)]
    this.foes=[];this.enlisted=0
    this.bolts=[]
    this.marks=[]
    this.stage=0
    this.kills=0
    this.points=0
    this.wave=0
    this.boost=0
    this.orbital=0
    this.dash=0
    this.repair=0
    this.hold=0
    this.shot=0
    this.step=0
    this.spawnTimer=0
    this.result=null
    this.goal=null
    this.aim=null
    this.chain=0
    this.chainTime=0
    for(const [x,z] of [[1.5,13],[-6,10],[9,6],[-17,2],[21,0],[-3,-9],[13,-12]])this.enemy(x,z)
    this.spawned=this.foes.length
  }
  enemy(x,z,boss=false) {
    const ranks=['foe','elite','foe','guard','foe','elite']
    const e=unit(boss?'boss':ranks[this.enlisted++%ranks.length],x,z,(boss?2050:80)*[.8,1,1.22][this.level])
    e.yaw=Math.PI
    e.volley=4
    move(e,new V(),boss?5.6:.8)
    this.foes.push(e)
    return e
  }
  spawn() {
    const p=this.hero.p
    for(let i=0;i<12;i++){
      const x=(random()-.5)*60,z=-39+random()*24
      if(hypot(p.x-x,p.z-z)>19 && !this.foes.some(e=>hypot(e.p.x-x,e.p.z-z)<4)){
        this.enemy(x,z)
        this.spawned++
        break
      }
    }
  }
  get meter() {
    return this.stage===0 ? this.kills/FIRST_WAVE : this.stage===1 ? this.hold/HOLD : 1-(this.boss?.hp||0)/this.boss.max
  }
  get inside(){return distance(this.hero.p,beaconPos)<=RADIUS}
  // A generous magnetism cone accommodates trackpads and touch at close range.
  target(ray,focused=false) {
    let best=Infinity, result=null
    for(const e of this.foes) {
      if(e.hp<=0) continue
      const p=eye(e), d=p.clone().sub(ray.origin), depth=d.dot(ray.direction)
      if(depth<.1)continue
      const deviation=Math.sqrt(max(0,d.lengthSq()-depth*depth))
      const radius=(e.kind==='boss'?6.67:1.22)+depth*(focused?.034:.065)
      const cost=deviation/radius+.0009*depth
      if(cost<1 && cost<best && !blocked(eye(this.hero),p)){best=cost;result=e}
    }
    return result
  }
  damage(e,n,source='hero') {
    if(e.hp<=0 || this.result==='defeat')return
    e.hp=max(0,e.hp-n)
    e.flash=.095
    if(source==='hero'){
      this.orbital=min(100,this.orbital+3.5)
      this.emit('hit',e)
    }
    if(e.hp>0)return
    this.kills++
    this.chain=this.chainTime>0?min(5,this.chain+1):1
    this.chainTime=3.2
    const pts=e.kind==='boss'?2500:100+25*(this.chain-1)
    this.points+=pts
    if(source!=='orbital')this.orbital=min(100,this.orbital+7)
    this.emit('kill',e,pts)
    if(e===this.boss)this.result='victory'
  }
  hurt(n,from) {
    if(this.dash>0 || this.result)return
    this.hero.hp=max(0,this.hero.hp-n*[.6,1,1.45][this.level])
    this.repair=3.4
    this.emit('hurt',from)
    if(this.hero.hp<=0)this.result='defeat'
  }
  fire(aim,ray) {
    this.hero.recoil=1
    this.shot=.12
    const p=aim?eye(aim):ray.at(70,new V())
    if(!aim){
      for(let i=1;i<=70;i++){
        ray.at(i,p)
        if(p.y<=ground(p.x,p.z) || blocked(eye(this.hero),p))break
      }
    }
    this.emit('shot',this.hero,p,aim)
    if(aim)this.damage(aim,20)
  }
  mark(p,r,friend=false) {
    this.marks.push({p:p.clone(),r,friend,time:friend?1.1:1.8,age:0})
    this.emit('warn',p,friend)
  }
  resolve(dt) {
    this.marks=this.marks.filter(m=>{
      m.age+=dt
      if(m.age<m.time)return true
      this.emit('strike',m)
      if(m.friend){
        for(const e of this.foes)if(distance(m.p,e.p)<m.r+(e===this.boss?3:.5))this.damage(e,620,'orbital')
      }else if(distance(m.p,this.hero.p)<m.r)this.hurt(26,m.p)
      return false
    })
    this.bolts=this.bolts.filter(b=>{
      b.life-=dt
      const old=b.p.clone()
      b.p.addScaledVector(b.v,dt)
      const target=eye(b.target)
      if(b.target.hp>0 && target.distanceToSquared(b.p)<1.25){
        if(b.target===this.hero)this.hurt(b.power,b.origin)
        else {
          b.target.hp-=b.power
          if(b.target.hp<=0){b.target.recover=9;this.emit('down',b.target)}
        }
      } else if(b.p.y>ground(b.p.x,b.p.z) && !blocked(old,b.p) && b.life>0)return true
      this.emit('impact',b.p)
      return false
    })
  }
  friends(dt) {
    const h=this.hero
    this.allies.forEach((a,i)=>{
      if(a.hp<=0) {
        if((a.recover-=dt)>0)return
        a.hp=a.max
        a.p.copy(h.p).add(new V(i*5-5,0,4))
      }
      const dest=h.p.clone().add(new V([-5,5,-9][i],0,[-3,-5,-8][i]))
      const d=dest.sub(a.p).setY(0)
      a.speed=clamp((d.length()-1)*.25,0,1)
      move(a,d.normalize().multiplyScalar(7.5*dt*a.speed))
      let e,near=42
      for(const f of this.foes){
        const dist=distance(f.p,a.p)
        if(f.hp>0 && dist<near && !blocked(eye(a),eye(f))){e=f;near=dist}
      }
      const v=e?eye(e).sub(eye(a)):dir(h.yaw)
      a.yaw=atan2(v.x,-v.z);a.pitch=atan2(v.y,hypot(v.x,v.z))
      if((a.cd-=dt)<=0 && e) {
        a.recoil=1;a.linger=.61
        a.cd=.8+random()*.8
        this.emit('shot',a,eye(e),e)
        this.damage(e,6,'ally')
      }
    })
  }
  hostiles(dt){
    const h=this.hero
    for(const e of this.foes) {
      const boss=e===this.boss
      if(e.hp<=0 || (e.stun-=dt)>0){e.speed=0;continue}
      const d=eye(h).sub(eye(e))
      const dist=hypot(d.x,d.z)
      const sight=!blocked(eye(e),eye(h))
      e.yaw=atan2(d.x,-d.z)
      e.pitch=atan2(d.y,dist)
      const gap=boss?24:10+e.drift*1.7
      const delta=dir(e.yaw).multiplyScalar(clamp((dist-gap)*.28,-.75,1))
      const side=sight?sin(this.t*.85+e.drift)*(boss?.22:.51):1.5
      delta.addScaledVector(dir(e.yaw+Math.PI/2),side)
      for(const other of this.foes) {
        if(other===e)continue
        const dx=e.p.x-other.p.x,dz=e.p.z-other.p.z,dd=hypot(dx,dz)
        const r=boss||other===this.boss?5:2.65
        if(dd<r && dd>.01) {delta.x+=dx/dd*(r-dd);delta.z+=dz/dd*(r-dd)}
      }
      e.speed=min(1,delta.length())
      move(e,delta.clampLength(0,1).multiplyScalar(dt*(boss?2.25:3.55)),boss?5.6:.8)
      if((e.cd-=dt)<=0 && dist<48 && sight) {
        const target=(!boss && random()<.35 && this.allies.find(a=>a.hp>0 && distance(e.p,a.p)<dist))||h
        e.cd=boss?(e.hp<e.max*.5?.7:1.1):1.85+random()*1.8
        e.recoil=1;e.linger=.61
        for(let i=boss?-1:0;i<=(boss?1:0);i++) {
          const start=eye(e).addScaledVector(dir(e.yaw),boss?5.9:1.4).addScaledVector(dir(e.yaw+Math.PI/2),boss?-5.64:e.kind==='elite'?-.73:-.1)
          const v=eye(target).sub(start)
          v.x+=(random()-.5)*1.35
          v.z+=(random()-.5)*1.35
          v.normalize().applyAxisAngle(new V(0,1,0),i*.17).multiplyScalar(boss?23:18)
          this.bolts.push({origin:e.p.clone(),p:start,v,power:boss?12:7,life:4,target})
        }
        this.emit('incoming',e)
      }
      if(boss && (e.volley-=dt)<=0){
        e.volley=e.hp<e.max*.5?3.8:5.7
        this.mark(h.p,5)
        for(let j=0;j<3;j++)this.mark(h.p.clone().addScaledVector(dir(j*2.09+this.t),8),4)
      }
    }
  }
  objectives(dt) {
    this.foes=this.foes.filter(e=>e.hp>0)
    this.spawnTimer-=dt
    if(this.stage===0){
      if(this.spawned<FIRST_WAVE && this.foes.length<6 && this.spawnTimer<=0){this.spawn();this.spawnTimer=1}
      if(this.kills>=FIRST_WAVE){
        this.stage=1
        this.hero.hp=100
        this.emit('stage',1)
      }
    }else if(this.stage===1){
      if(this.inside)this.hold+=dt
      if(this.hold>=HOLD){
        this.stage=2
        this.boss=this.enemy(0,-35,true)
        this.orbital=100
        this.hero.hp=100
        this.emit('stage',2)
      }else if(this.spawnTimer<=0 && this.foes.length<8) {
        this.spawn();this.spawn()
        this.spawnTimer=this.inside?3.2:6
      }
    }else if(this.stage===2 && this.spawnTimer<=0 && this.foes.length<5){
      this.spawn()
      this.spawnTimer=5
    }
    this.goal=this.stage===1?beaconPos:this.stage===2?this.boss.p:this.foes.reduce((a,e)=>!a || distance(e.p,this.hero.p)<distance(a,this.hero.p)?e.p:a,null)
  }
  advance(dt,keys,ray) {
    if(this.result)return
    this.t+=dt
    const h=this.hero
    for(const k of ['boost','wave','shot','repair','dash','step','chainTime'])this[k]=max(0,this[k]-dt)
    for(const u of [h,...this.allies,...this.foes]){
      u.recoil=max(0,u.recoil-7.8*dt)
      u.flash=max(0,u.flash-dt)
      u.linger=max(0,u.linger-dt)
    }
    h.yaw=keys.yaw
    h.pitch=keys.pitch
    const moveDir=dir(h.yaw).multiplyScalar(keys.y).addScaledVector(dir(h.yaw+Math.PI/2),keys.x).clampLength(0,1)
    if(keys.boost && !this.boost) {
      this.dash=.27;this.boost=RELOAD.boost
      this.dashDir=moveDir.lengthSq()>.01?moveDir.clone().normalize():dir(h.yaw)
      this.emit('boost',h)
    }
    h.speed=damp(h.speed,this.dash?1:moveDir.length(),14,dt)
    move(h,this.dash?this.dashDir.clone().multiplyScalar(dt*30):moveDir.multiplyScalar(dt*(keys.focus?4:8.2)))
    if(h.speed>.38 && !this.step){this.step=.28;this.emit('step',h)}
    if(this.repair<=0)h.hp=min(100,h.hp+dt*5)
    this.aim=this.target(ray,keys.focus)
    if(keys.wave && !this.wave) {
      this.wave=RELOAD.wave
      this.emit('wave',h)
      this.bolts=this.bolts.filter(b=>distance(b.p,h.p)>15)
      for(const e of this.foes)if(distance(e.p,h.p)<15){
        e.stun=e===this.boss?.36:1.5
        this.damage(e,90)
      }
    }
    if(keys.orbital && this.orbital>=100){
      const p=this.aim?.p||this.boss?.p||this.goal
      if(p){this.mark(p,10,true);this.orbital=0}
    }
    if(keys.fire && this.shot<=0)this.fire(this.aim,ray)
    this.friends(dt)
    this.hostiles(dt)
    this.resolve(dt)
    if(this.result!=="defeat")this.objectives(dt)
    if(this.result==='victory')this.points+=max(0,2400-Math.round(this.t*12))+Math.round(h.hp*5)
  }
}
