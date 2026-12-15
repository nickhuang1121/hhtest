import {director,pilot} from './director.js'
import {Battle} from './battle.js'
import {makeHUD} from './hud.js'
import {Sound} from './sound.js'

const $=s=>document.querySelector(s)
const on=(s,f)=>$(s).addEventListener('click',f)
const show=(id,yes=true)=>$(id).hidden=!yes
const viewport=$('#view')
const sound=new Sound()
const hud=makeHUD()
const touch=matchMedia('(pointer:coarse)').matches
let movie=null,view,game,mode='home',panel=null,finish=0,prev=0,hadLock=false,stats=false
const keys=new Set()
const input={x:0,y:0,yaw:0,pitch:-.044,fire:false,focus:false}
const opts={level:1,quality:touch?0:1,shake:true,sound:true,sense:90}
function read(){
  try{
    const o=JSON.parse(localStorage.getItem('ashfall.1'))
    for(const k in opts)if(typeof opts[k]===typeof o?.[k])opts[k]=o[k]
    if(o?.record)opts.record=o.record
  }catch{}
}
function save(){
  try{localStorage.setItem('ashfall.1',JSON.stringify(opts))}catch{}
}
read()
sound.enabled=opts.sound
function status(){
  $('#sound').checked=opts.sound
  $('#audio use').setAttribute('href',opts.sound?'#vol':'#mute')
  $('#audio').setAttribute('aria-pressed',String(opts.sound))
  $('#record').textContent=opts.record?'最佳戰績　'+opts.record.toLocaleString():''
}
status()
function toggle(){
  opts.sound=sound.toggle()
  save();status()
}
for(const k of ['level','quality','sense','shake','sound']){
  const el=$('#'+k)
  if(el.type==='checkbox')el.checked=opts[k]
  else el.value=opts[k]
  el.addEventListener('input',()=>{
    if(k==='sound'){toggle();return}
    opts[k]=el.type==='checkbox'?el.checked:Number(el.value)
    save()
  })
}
function fullscreen(){
  if(document.fullscreenElement||document.webkitFullscreenElement){
    const exit=document.exitFullscreen||document.webkitExitFullscreen
    exit?.call(document)
  }else{
    const enter=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen
    enter?.call(document.documentElement)?.catch(()=>{})
  }
}
if(!document.documentElement.requestFullscreen&&!document.documentElement.webkitRequestFullscreen)show('#full',false)
on('#full',fullscreen)
on('#audio',toggle)
function modal(id){
  panel=id
  show('#overlay',!!id)
  show('#tools',!id && mode==='home')
  for(const el of document.querySelectorAll('article'))el.hidden=el.id!==id
  $('#level').disabled=mode!=='home'
}
function close(){
  if(panel==='error')return
  if(panel==='pausePanel'){resume();return}
  if(panel==='endPanel'){home();return}
  modal(mode==='pause'?'pausePanel':null)
}
document.querySelectorAll('[data-show]').forEach(el=>el.onclick=()=>modal(el.dataset.show))
document.querySelectorAll('.close,.closeText').forEach(el=>el.onclick=close)
document.querySelectorAll('.quit').forEach(el=>el.onclick=home)
document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
  if(b.id!=='audio'){
    sound.setPaused(mode!=='battle')
    sound.start();sound.play('select')
  }
  b.blur()
},true))
on('#overlay',e=>{if(e.target===$('#overlay') && panel!=='pausePanel' && panel!=='endPanel')close()})
const particles=Array.from({length:105},()=>[Math.random(),Math.random(),.35+Math.random(),Math.random()*6])
function drawAsh(t) {
  const c=$('#dust'),ctx=c.getContext('2d')
  const w=innerWidth,h=innerHeight
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter'
  ctx.shadowColor='#ff5e1b';ctx.shadowBlur=5
  for(const [u,v,r,s] of particles){
    const x=(u*w+t*14*r+17*Math.sin(t+s)+22)%w,y=h-(v*h+t*r*22)%h
    ctx.fillStyle='rgba(255,117,38,'+(.32+.3*Math.sin(2*t+s))+')'
    ctx.fillRect(x,y,r*1.8,r)
  }
}
let drag=null,stick=null,lastX=0,lastY=0,stickX=0,stickY=0
function clearInput(){
  keys.clear()
  input.x=input.y=stickX=stickY=0
  input.boost=input.wave=input.orbital=input.fire=input.focus=false
  drag=stick=null
  $('#stick b').style.transform=''
}
const locked=()=>document.pointerLockElement===viewport
function capture(){
  if(!touch && !locked() && viewport.requestPointerLock){
    try{viewport.requestPointerLock()?.catch(()=>{})}catch{}
  }
}
function release(){
  hadLock=false
  if(locked())document.exitPointerLock()
  clearInput()
}
document.addEventListener('pointerlockchange',()=>{
  if(locked()){
    if(!movie && (mode==='battle'||mode==='loading'))hadLock=true
    else release()
  }else if(hadLock && mode==='battle'){
    hadLock=false;pause()
  }
})
function galleryIndex(){return ({'#gallery':0,'#titan':5,'#auric':6})[location.hash]}
function home(){
  show('#gallery',false)
  if(galleryIndex()!==undefined)history.replaceState(null,'',location.pathname+location.search)
  mode='home';movie=null;show('#film',false);release();modal(null);sound.setPaused(true)
  show('#home');show('#game',false);show('#loading',false)
  status()
}
function error(e){
  console.error(e)
  mode='error';release();show('#loading',false);sound.setPaused(true)
  $('#error p').textContent='請確認 Safari 能使用 WebGL 2，並重新載入。 '+String(e.message||e).slice(0,320)
  modal('error')
}
async function loadView(){
  if(!view){
    const {buildView}=await import('./view.js')
    view=buildView(viewport,sound,opts)
  }
  await view.ready
}
async function gallery(){
  if(mode!=='home')return
  mode='loading';modal(null);show('#loading')
  try{
    await loadView()
    view.resize()
    view.gallery.select(galleryIndex()??0)
    view.displayModel(0,0)
    show('#home',false);show('#loading',false);show('#gallery')
    mode='gallery'
  }catch(e){error(e)}
}
on('#catalog',gallery)
window.addEventListener('hashchange',()=>{
  if(galleryIndex()!==undefined){
    if(mode==='gallery')view.gallery.select(galleryIndex())
    else gallery()
  }
  else if(mode==='gallery')home()
})
async function start(spectate=false){
  if(mode==='loading')return
  movie=spectate?director():null
  mode='loading';modal(null);show('#game',false);show('#loading')
  clearInput();if(!movie)capture()
  input.yaw=0;input.pitch=-.044
  sound.start()
  try{
    await loadView()
    view.reset();hud.reset()
    game=new Battle(opts.level,(...args)=>{view.event(...args);hud.event(...args)})
    if(movie)movie(view.camera,game,0);else view.aim(game,input,0)
    view.render(game,0)
    prev=performance.now()
    show('#home',false);show('#loading',false);show('#game',!movie);show('#film',!!movie)
    finish=0;mode='battle'
    sound.setPaused(false);sound.play('stage')
  }catch(e){error(e)}
}
function pause(){
  if(mode!=='battle')return
  if(movie){home();return}
  mode='pause';release()
  sound.setPaused(true);modal('pausePanel')
}
function resume(){
  if(mode!=='pause')return
  mode='battle'
  prev=performance.now();modal(null);capture()
  sound.start();sound.setPaused(false)
}
function end(){
  if(movie){home();return}
  mode='end';release();sound.setPaused(true);sound.play(game.result)
  const win=game.result==='victory',n=game.points
  if(win && n>(opts.record||0)){opts.record=n;save()}
  $('#endPanel small').textContent=win?'SECTOR SECURED':'SIGNAL LOST'
  $('#endPanel h2').textContent=win?'戰役勝利':'戰役失敗'
  $('#endPanel p').textContent=win?'巨像倒下了。第七騎士團已奪回赫利昂城門。':'先鋒機體已離線。用疾衝避開攻擊，脫離交火數秒後裝甲就會開始修復。'
  const t=Math.floor(game.t)
  $('#stats').innerHTML='<span>擊破<b>'+game.kills+'</b></span><span>時間<b>'+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'</b></span><span>戰績<b>'+n.toLocaleString()+'</b></span>'
  modal('endPanel')
}
on('#observe',()=>start(true));on('#leave',home)
on('#startGame',()=>start());on('#restart',()=>start());on('#pauseButton',pause);on('#resume',resume)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('blur',pause)
window.addEventListener('resize',()=>{view?.resize();hud.resize()})
const abilities={ShiftLeft:'boost',ShiftRight:'boost',Space:'boost',KeyQ:'orbital',KeyE:'wave'}
window.addEventListener('keydown',e=>{
  if(e.repeat)return
  const k=e.code
  if(k==='Escape'||k==='KeyP'){
    if(mode==='gallery')home()
    else if(mode==='battle')pause()
    else if(panel)close()
    return
  }
  if(mode==='gallery'&&(k==='ArrowLeft'||k==='ArrowRight')){
    view.gallery.next(k==='ArrowLeft'?-1:1);e.preventDefault();return
  }
  if(k==='KeyM'){toggle();return}
  if(k==='KeyF'){fullscreen();return}
  if(k==='Backquote'){stats=!stats;return}
  if(mode!=='battle')return
  if(k==='KeyJ')input.fire=true
  if(abilities[k])input[abilities[k]]=true
  keys.add(k)
  if(k.startsWith('Arrow')||k==='Space')e.preventDefault()
})
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyJ')input.fire=false})
viewport.addEventListener('contextmenu',e=>e.preventDefault())
viewport.addEventListener('pointerdown',e=>{
  if(mode!=='battle')return
  if(e.pointerType==='mouse'){
    if(e.button===0)input.fire=true
    if(e.button===2)input.focus=true
  }
  if(!locked()){
    drag=e.pointerId;lastX=e.clientX;lastY=e.clientY
    viewport.setPointerCapture(e.pointerId)
  }
})
function look(x,y){
  const gain=opts.sense*.000028*(input.focus?.6:1)
  input.yaw+=x*gain
  input.pitch=Math.max(-.73,Math.min(.79,input.pitch-y*gain))
}
document.addEventListener('mousemove',e=>{
  if(mode==='battle'&&locked())look(e.movementX,e.movementY)
})
document.addEventListener('pointermove',e=>{
  if(mode!=='battle')return
  if(drag===e.pointerId && !locked()){
    const mult=e.pointerType==='touch'?2.15:1
    look((e.clientX-lastX)*mult,(e.clientY-lastY)*mult);lastX=e.clientX;lastY=e.clientY
  }
  if(stick===e.pointerId)moveStick(e)
})
function moveStick(e){
  const r=$('#stick').getBoundingClientRect(),x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5
  const d=Math.max(35,Math.hypot(x,y))
  stickX=x/d;stickY=-y/d
  $('#stick b').style.transform='translate('+stickX*33+'px,'+(-stickY*33)+'px)'
}
$('#stick').onpointerdown=e=>{stick=e.pointerId;$('#stick').setPointerCapture(stick);moveStick(e)}
$('#fire').onpointerdown=e=>{input.fire=true;$('#fire').setPointerCapture(e.pointerId)}
for(const id of Object.keys({wave:1,boost:1,orbital:1}))$('#'+id).onpointerdown=()=>input[id]=true
function lift(e){
  if(e.pointerId===drag)drag=null
  if(e.pointerId===stick){stick=null;stickX=stickY=0;$('#stick b').style.transform=''}
  if(e.target===$('#fire') || e.pointerType==='mouse' && !(e.buttons&1))input.fire=false
  if(e.pointerType==='mouse' && !(e.buttons&2))input.focus=false
}
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,lift)
const down=code=>Number(keys.has(code))
function frame(time){
  const dt=Math.min(.066,Math.max(0,(time-prev)*.001));prev=time
  if(mode==='home')drawAsh(time*.001)
  else if(mode==='gallery'){
    try{view.displayModel(time*.001,dt)}catch(e){error(e)}
  }
  else if(mode==='battle'){
    try{
      input.x=down('KeyD')-down('KeyA')+stickX
      input.y=down('KeyW')-down('KeyS')+stickY
      const rate=dt*(input.focus?300:630)
      look((down('ArrowRight')-down('ArrowLeft'))*rate,(down('ArrowDown')-down('ArrowUp'))*rate)
      const ray=movie?null:view.aim(game,input,dt)
      if(!game.result){
        const steps=Math.max(1,Math.ceil(dt*60))
        for(let i=0;i<steps;i++){
          if(movie)pilot(game,dt/steps)
          else game.advance(dt/steps,input,ray)
          input.boost=input.wave=input.orbital=false
        }
        sound.setIntensity(.3+game.stage*.23+Math.min(.25,game.foes.length*.032))
      }else{
        if(!finish)release()
        finish+=dt
        if(finish>(game.result==='victory'?1.66:.6))end()
      }
      if(movie){
        movie(view.camera,game,finish)
        const label=game.result?(game.result==='victory'?'城門已奪回':'軍團撤退'):['Ⅰ　灰燼防線','Ⅱ　信標爭奪戰','Ⅲ　焚星巨像'][game.stage]
        if($('#caption').textContent!==label)$('#caption').textContent=label
      }
      view.render(game,dt)
      if(!movie)hud.draw(game,view.camera,dt,locked(),stats?view.fps:0)
    }catch(e){error(e)}
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if(galleryIndex()!==undefined)gallery()
