import * as T from 'three'
import {makeMech,suits} from './mechs.js'
import {isTitan,titanScale} from './titans.js'

const profiles=[
  ['黃甲百夫長','先鋒','05',.18],
  ['黃甲軍團兵','友軍','04',.49],
  ['青綠突擊兵','敵軍','01',.265],
  ['黑金禁衛','敵軍','03',.04],
  ['深綠重甲衛士','敵軍','02',.21],
  ['焚星巨像','敵軍巨像','01',.425],
  ['曙光巨像','友軍巨像','05',-.325]
]
const pick=id=>document.getElementById(id)
const clamp=T.MathUtils.clamp

function stage(scene){
  const sky=document.createElement('canvas')
  sky.width=sky.height=512
  const c=sky.getContext('2d')
  const light=c.createRadialGradient(256,206,6,256,206,334)
  light.addColorStop(0,'#616c6d');light.addColorStop(.4,'#313c43')
  light.addColorStop(.76,'#141a20');light.addColorStop(1,'#070a0d')
  c.fillStyle=light;c.fillRect(0,0,512,512)
  scene.background=new T.CanvasTexture(sky)
  scene.background.colorSpace=T.SRGBColorSpace
  const key=new T.DirectionalLight(0xffedce,2.19)
  key.position.set(4,6,-4)
  key.target.position.y=1.42
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{near:1,far:13,top:2.18,bottom:-2.18,left:-2.18,right:2.18})
  key.shadow.bias=-.00016;key.shadow.normalBias=.004
  const rim=new T.DirectionalLight(0xfbddaa,3.25)
  rim.position.set(-3,4,3)
  const fill=new T.DirectionalLight(0xbedaff,.65)
  fill.position.set(-4,1,-3)
  scene.add(key,key.target,rim,fill,new T.HemisphereLight(0xe0eeff,0xad9a85,.58))

  const base=new T.Group()
  scene.add(base)
  const brass=new T.MeshStandardMaterial({color:0xc29862,metalness:.79,roughness:.31})
  const basalt=new T.MeshStandardMaterial({color:0x24292c,metalness:.55,roughness:.49})
  const top=new T.MeshStandardMaterial({color:0x373c3f,metalness:.27,roughness:.68})
  const disk=(r,q,h,y,m)=>{
    const part=new T.Mesh(new T.CylinderGeometry(r,q,h,160),m)
    part.position.y=y
    part.receiveShadow=true;base.add(part)
  }
  disk(1.3,1.35,.111,-.084,basalt)
  disk(1.312,1.316,.014,-.062,brass)
  disk(1.32,1.29,.034,-.149,basalt)
  disk(1.29,1.305,.018,-.027,brass)
  disk(1.232,1.274,.024,-.006,top)
  for(const r of [1.045,1.193]){
    const ring=new T.Mesh(new T.RingGeometry(r,r+.006,160),brass)
    ring.rotation.x=-Math.PI/2;ring.position.y=.007
    base.add(ring)
  }
  const ticks=new T.InstancedMesh(new T.BoxGeometry(.008,.002,.066),brass,120)
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60,major=i%5===0,d=major?1.13:1.157
    const m=new T.Matrix4().makeRotationY(a)
    m.scale(new T.Vector3(major?2:1,1,major?1.29:.5))
    m.setPosition(Math.sin(a)*d,.007,Math.cos(a)*d)
    ticks.setMatrixAt(i,m)
  }
  base.add(ticks)
  const shadow=document.createElement('canvas')
  shadow.width=shadow.height=128
  const ctx=shadow.getContext('2d'),fade=ctx.createRadialGradient(64,64,11,64,64,64)
  fade.addColorStop(0,'#000f');fade.addColorStop(.56,'#000a');fade.addColorStop(1,'#0000')
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false})
  for(const side of [-1,1]){
    const foot=new T.Mesh(new T.PlaneGeometry(.98,1.21),shade)
    foot.rotation.x=-Math.PI/2;foot.position.set(side*.413,.011,-.072*(1+side))
    base.add(foot)
  }
  return base
}

export function makeGallery(renderer,env){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(25,1,.04,45),models=[]
  scene.environment=env;scene.environmentIntensity=.47
  const base=stage(scene)
  let i=0,model,yaw,tilt,zoom,spin=false,drag=null,focus
  function reset(){
    yaw=profiles[i][3];tilt=isTitan(suits[i])?.145:.083;zoom=1;focus=0
    spin=false;pick('rotateModel').setAttribute('aria-pressed','false')
  }
  function select(n){
    i=(n+suits.length)%suits.length
    if(model)model.root.visible=false
    if(!models[i]){
      const m=makeMech(suits[i])
      if(isTitan(suits[i]))m.root.scale.setScalar(1/titanScale)
      scene.add(m.root);models[i]=m
    }
    model=models[i];model.root.visible=true
    const [name,role,num]=profiles[i]
    pick('suitName').textContent=name
    pick('suitRole').textContent=role
    pick('suitNo').textContent=num
    for(const [j,el] of [...pick('suitList').children].entries())el.setAttribute('aria-current',String(i===j))
    reset()
    const hash=suits[i]==='boss'?'#titan':suits[i]==='auric'?'#auric':'#gallery'
    if(location.hash!==hash)history.replaceState(null,'',hash)
  }
  const next=d=>select(i+d)
  function scale(d){zoom=clamp(zoom*Math.exp(d),.83,3.2)}
  const area=pick('gallery')
  area.onpointerdown=e=>{
    if(e.target.closest('button'))return
    area.setPointerCapture(e.pointerId)
    drag=[e.pointerId,e.clientX,e.clientY,e.shiftKey||e.button===2]
    spin=false;pick('rotateModel').setAttribute('aria-pressed','false')
  }
  area.onpointermove=e=>{
    if(e.pointerId!==drag?.[0])return
    yaw+=(e.clientX-drag[1])*.009
    const d=(e.clientY-drag[2])/innerHeight
    if(drag[3]||zoom>1.34)focus=clamp(focus+d*4/zoom,-1.75,1.65)
    else tilt=clamp(tilt+d*2,-.25,1.26)
    drag[1]=e.clientX;drag[2]=e.clientY
  }
  area.onlostpointercapture=()=>{drag=null}
  area.oncontextmenu=e=>e.preventDefault()
  area.onwheel=e=>{e.preventDefault();scale(-e.deltaY*.0019)}
  for(const [j,el] of [...pick('suitList').children].entries())el.onclick=()=>select(j)
  pick('prevModel').onclick=()=>next(-1);pick('nextModel').onclick=()=>next(1)
  pick('bigger').onclick=()=>scale(.23);pick('smaller').onclick=()=>scale(-.23)
  pick('restoreModel').onclick=reset
  pick('rotateModel').onclick=e=>{spin=!spin;e.currentTarget.setAttribute('aria-pressed',String(spin))}
  function render(time,dt){
    if(spin)yaw+=.53*dt
    model.animate(time)
    base.rotation.y=model.root.rotation.y=yaw
    cam.aspect=innerWidth/innerHeight
    const giant=isTitan(suits[i])
    const h=giant?3.13:i===0?3.1:i===4?2.98:2.786
    const portrait=cam.aspect<=.80
    const distance=Math.max((h+.22)/(portrait?.53:.682),(giant?3.36:2.98)/cam.aspect)/(2*Math.tan(cam.fov*Math.PI/360))/zoom
    const target=h*.5-(portrait?.13:.322)+.63*(zoom-1)/zoom+focus
    cam.position.set(0,target+distance*Math.sin(tilt),-distance*Math.cos(tilt))
    cam.lookAt(0,target,0)
    cam.updateProjectionMatrix()
    renderer.render(scene,cam)
  }
  return {select,next,render}
}
