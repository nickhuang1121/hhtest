import {Vector3} from 'three'
import {RELOAD,FIRST_WAVE,HOLD} from './battle.js'
import {beaconPos} from './terrain.js'
const q=s=>document.querySelector(s)
const {min,max,abs,sin,cos,PI,round,ceil}=Math
export function makeHUD(){
  const canvas=q('#display'),c=canvas.getContext('2d')
  const ice='#88f1ff',orange='#ff8b5d',white='#fff4de'
  let w,h,hurt,hit,notice,toast,points=[],source
  const screen=new Vector3()
  const set=(selector,s)=>{let el=q(selector);if(el.textContent!==s)el.textContent=s}
  const meter=(selector,n)=>q(selector).style.width=min(100,max(0,n*100))+'%'
  function resize(){
    w=innerWidth;h=innerHeight
    const scale=min(2,devicePixelRatio)
    canvas.width=w*scale;canvas.height=h*scale
    c.setTransform(scale,0,0,scale,0,0)
  }
  function stage(n){
    notice=3.35
    set('#notice small',['I　/　BREACH','II　/　UPLINK','III　/　COLOSSUS'][n])
    set('#notice strong',['突破灰燼防線','守住艦隊信標','擊破焚星巨像'][n])
  }
  function reset(){
    resize()
    hit=hurt=toast=0;points=[]
    stage(0)
  }
  function event(type,a,b){
    if(type==='kill')points.push({p:a.p.clone(),t:1,value:b})
    if(type==='hurt'){hurt=.68;source=a}
    if(type==='hit')hit=.12
    if(type==='stage')stage(a)
    if(type==='warn'&&b)toast=1.5
  }
  function draw(game,cam,dt,locked,fps){
    notice=max(0,notice-dt);toast=max(0,toast-dt);hit=max(0,hit-dt);hurt=max(0,hurt-dt*1.7)
    const hero=game.hero,b=game.boss
    set('#hp',String(ceil(hero.hp)))
    meter('#armor .bar i',hero.hp/100)
    q('#armor .bar i').style.background=hero.hp>30?ice:'#ff5544'
    set('#phase','0'+(game.stage+1)+' / 03　'+['突破防線','守衛信標','終局決戰'][game.stage])
    set('#objective',game.stage===0?'擊破守軍　'+game.kills+' / '+FIRST_WAVE:game.stage===1?
      (game.inside?'維持連線　'+ceil(HOLD-game.hold)+' 秒':'進入光圈　'+round(hero.p.distanceTo(beaconPos))+' m'):'摧毀焚星巨像')
    q('#taskbar').hidden=game.stage===2
    meter('#taskbar i',game.meter)
    q('#boss').hidden=!b
    if(b)meter('#boss i',b.hp/b.max)
    q('#notice').style.opacity=min(1,notice*2.5)
    q('#game').style.setProperty('--damage',max(hurt,hero.hp<=25?.13+.045*sin(game.t*6):0))
    const warning=game.marks.some(m=>!m.friend&&m.p.distanceTo(hero.p)<m.r)
    set('#hint',warning?'紅色區域即將受擊　立刻疾衝！':toast?'艦隊光束已鎖定':game.stage===1&&!game.inside?'跟隨藍色信標，進入光圈':game.orbital>=100?'按 Q 呼叫艦隊支援':
      !locked?'拖曳轉向　·　按住左鍵射擊　·　方向鍵瞄準':game.t<12?'WASD 移動　·　左鍵連射　·　Shift 疾衝':'')
    q('#hint').style.color=warning?orange:white
    for(const id of Object.keys(RELOAD)){
      const n=game[id],fraction=id==='orbital'?n/100:1-n/RELOAD[id]
      meter('#'+id+' i',fraction)
      q('#'+id).classList.toggle('ready',fraction>=1)
      const label=id==='orbital'?(fraction>=1?'軌道支援':Math.floor(n)+'%'):n>0?n.toFixed(1)+' s':id==='boost'?'疾衝':'震波'
      set('#'+id+' span',label)
    }
    c.clearRect(0,0,w,h)
    c.shadowColor='#050609';c.shadowBlur=4;c.textAlign='center'
    c.font='600 15px "Barlow Condensed", sans-serif'
    function project(p,dy) {
      screen.copy(p);screen.y+=dy;screen.project(cam)
      if(screen.z>1||screen.z< -1||abs(screen.x)>.97||abs(screen.y)>.95)return false
      screen.x=(screen.x+1)*w*.5;screen.y=(1-screen.y)*h*.5
      return true
    }
    for(const f of [...game.foes,...game.allies]){
      if(f.hp<=0||f===b||!project(f.p,3.18))continue
      const x=screen.x,y=screen.y
      const friend=f.kind==='ally'
      c.fillStyle=friend?ice:orange
      c.beginPath();c.moveTo(x-5,y-6);c.lineTo(x+5,y-6);c.lineTo(x,y);c.closePath();c.fill()
      if(!friend && (game.aim===f||f.hp<f.max)){
        c.fillStyle='#1c1614';c.fillRect(x-16,y-13,32,4)
        c.fillStyle=orange;c.fillRect(x-16,y-13,32*f.hp/f.max,4)
      }
    }
    if(game.stage===1 && !game.inside && project(beaconPos,3.7)){
      c.save();c.translate(screen.x,screen.y);c.fillStyle=ice;c.strokeStyle=ice;c.lineWidth=2
      c.fillText(round(hero.p.distanceTo(beaconPos))+' m',0,-22)
      c.rotate(Math.PI/4);c.strokeRect(-9,-9,18,18);c.fillRect(-4,-4,8,8);c.restore()
    }
    points=points.filter(v=>(v.t-=dt)>0)
    for(const v of points){
      if(!project(v.p,2.8))continue
      c.globalAlpha=min(1,v.t*3);c.fillStyle=white;c.font='600 23px "Barlow Condensed"'
      c.fillText('+'+v.value,screen.x,screen.y-40*(1-v.t));c.globalAlpha=1
    }
    function bearing(p){return Math.atan2(p.x-hero.p.x,hero.p.z-p.z)-hero.yaw}
    if(game.goal && !project(game.goal,2)){
      c.save();c.translate(w/2,h/2);c.rotate(bearing(game.goal));c.translate(0,-min(h*.25,w*.35))
      c.fillStyle=game.stage===1?ice:orange
      c.beginPath();c.moveTo(0,-10);c.lineTo(9,6);c.lineTo(0,2);c.lineTo(-9,6);c.fill();c.restore()
    }
    // Heading-up radar, including attackers outside of the camera frustum.
    const radius=min(56,max(30,w*.04))
    c.save();c.translate(w-radius-.03*w,h*.045+55+radius)
    c.strokeStyle='#fff7';c.lineWidth=1;c.fillStyle='#050b12a1'
    c.beginPath();c.arc(0,0,radius,0,PI*2);c.fill();c.stroke()
    c.beginPath();c.arc(0,0,radius*.54,0,PI*2);c.strokeStyle='#fff3';c.stroke()
    c.beginPath();c.moveTo(-radius*.61,-radius*.78);c.lineTo(0,0);c.lineTo(radius*.61,-radius*.78);c.fillStyle='#a3d5eb25';c.fill()
    for(const f of [...game.foes,...game.allies,...(game.stage===1?[{p:beaconPos,kind:'ally',hp:1}]:[])]){
      if(f.hp<=0)continue
      const a=bearing(f.p),d=min(1,hero.p.distanceTo(f.p)/47)*(radius-4)
      c.beginPath();c.fillStyle=f.kind==='ally'?ice:orange
      c.arc(sin(a)*d,-cos(a)*d,f===b?4.6:2.45,0,PI*2);c.fill()
    }
    c.fillStyle=white;c.beginPath();c.moveTo(0,-5);c.lineTo(4,4);c.lineTo(-4,4);c.fill()
    c.restore()
    c.save();c.translate(w*.5,h*.5)
    if(hurt>0){
      const angle=bearing(source)-PI/2
      c.globalAlpha=min(1,3*hurt);c.strokeStyle='#ff4922';c.beginPath();c.lineWidth=5
      c.arc(0,0,h*.115,angle-.46,angle+.46);c.stroke();c.globalAlpha=1
    }
    c.lineWidth=1.7;c.fillStyle=c.strokeStyle=game.aim?orange:'#fff'
    c.beginPath();c.arc(0,0,2.1,0,PI*2);c.fill()
    const spread=9+hero.recoil*4
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(spread,0);c.lineTo(spread+6,0);c.stroke()
      if(hit){c.beginPath();c.moveTo(6,6);c.lineTo(11,11);c.stroke()}
      c.rotate(PI/2)
    }
    c.restore()
    if(fps){
      c.font='600 13px "Barlow Condensed"';c.fillStyle=white;c.fillText(fps+' FPS',w-42,h-8)
    }
  }
  return {reset,resize,draw,event}
}
