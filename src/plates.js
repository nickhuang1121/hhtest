// Profiled plate, flexible steered cables and relief details in the bind pose.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI}=Math
const V=T.Vector3,Z=new V(0,0,1),Y=new V(0,1,0)
export const black=0x171918, silver=0xb6b4a7, iron=0x414341, brass=0xbc8541
export function tools(group) {
  const finish=new Map()
  function mesh(color,geo,x=0,y=0,z=0) {
    if(!finish.has(color))finish.set(color,new T.MeshStandardMaterial({color}))
    const m=new T.Mesh(geo,finish.get(color))
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  function box(c,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    const m=mesh(c,g,x,y,z);m.rotation.set(rx,ry,rz);return m
  }
  function sphere(c,x,y,z,w,h=w,d=w,segments=12){
    return mesh(c,new T.SphereGeometry(1,segments,Math.ceil(segments*.67)).scale(w,h,d),x,y,z)
  }
  function tube(c,from,to,r,r2=r,n=12) {
    const a=new V(...from),b=new V(...to),v=b.clone().sub(a)
    const m=mesh(c,new T.CylinderGeometry(r2,r,v.length(),n), ...a.lerp(b,.5).toArray())
    m.quaternion.setFromUnitVectors(Y,v.normalize())
    return m
  }
  function seal(c,x,y,z,r,d,n=16) {
    return tube(c,[x,y,z-d/2],[x,y,z+d/2],r,r,n)
  }
  // Rings ascend in y, with independent vertical/circumferential curvature.
  function shell(c,rings,sides=24){
    const pos=[],uv=[],idx=[]
    for(let j=0;j<rings.length;j++){
      const [y,w,d,z=0,x=0,tilt=0]=rings[j]
      for(let i=0;i<sides;i++){
        const a=i*2*PI/sides,dx=sin(a)*w
        pos.push(x+dx,y+tilt*dx,z+cos(a)*d)
        uv.push(i/sides,j/(rings.length-1))
        const s=sides*j+i,t=sides*j+(i+1)%sides
        if(j)idx.push(s-sides,t-sides,t,s-sides,t,s)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    return mesh(c,g)
  }
  function cable(color,points,radius,count=0,braid=iron) {
    const path=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
    mesh(color,new T.TubeGeometry(path,Math.max(10,points.length*3),radius,8))
    if(count)for(let i=0;i<count;i++){
      const v=(i+.5)/count,d=.409/count
      tube(braid,path.getPointAt(v-d).toArray(),path.getPointAt(v+d).toArray(),radius*1.13,radius*1.13,8)
    }
  }
  function ring(c,x,y,z,r,width,n=24){
    return mesh(c,new T.TorusGeometry(r,width,6,n),x,y,z)
  }
  return {box,sphere,seal,tube,cable,shell,mesh,ring}
}

export function shoulder(g,s,style){
  const {armor,trim,kind,metal,dark}=style
  const {sphere,mesh,cable,box}=tools(g)
  const big=kind==='guard', elite=kind==='elite',friendly=kind==='hero'||kind==='ally'
  const paint=elite?trim:kind==='foe'&&s<0?0x282326:armor
  const x=s*(big?.635:.604), z=.008
  const radius=big?1.1:1
  const base=new T.Group()
  base.position.set(x,2.116,z);base.rotation.z=-s*(big?.32:.235)
  base.scale.set(radius,radius,radius)
  g.add(base)
  const t=tools(base)
  t.shell(paint,[
    [-.27,.342,.408],[-.255,.36,.423],[-.218,.356,.42],[-.072,.342,.403],
    [.074,.31,.369],[.171,.271,.333],[.24,.221,.281],[.299,.148,.211],[.329,.087,.13],[.34,.005,.005]
  ],32)
  t.shell(iron,[[-.275,.003,.003],[-.273,.35,.412]],28)
  const lip=elite?0xaeb1ac:big?0x292827:kind==='foe'?0x605548:trim
  t.shell(lip,[[-.281,.344,.412],[-.276,.362,.428],[-.26,.364,.431],[-.241,.359,.426],[-.238,.355,.419]],32)
  if(s<0&&!big&&!elite){
    for(const [v,w,d,angles] of [
      [.209,.25,.31,[.46,1.51,2.62]],
      [.072,.311,.367,[.1,.84,1.57,2.30,3]],
      [-.113,.344,.408,[.04,.69,1.32,1.95,2.59,3.16]]
    ])for(const a of angles){
      const px=sin(a)*w*s,pz=cos(a)*d
      t.sphere(0x262729,px,v,pz,.056,.056,.056,8)
      t.sphere(metal,px*1.035,v+.009,pz*1.035,.047,.05,.047,10)
    }
  }else if(!big && kind!=='foe'){
    // White ivory shoulder badge, raised black gauntlet and small enamel insets.
    const coin=new T.Group()
    base.add(coin)
    const side=s*.89,front=-.46
    coin.position.set(side*.334,.015,front*.389)
    coin.quaternion.setFromUnitVectors(Z,new V(side,.18,front).normalize())
    const a=tools(coin)
    a.seal(0x211c18,0,0,-.022,.17,.036,36)
    a.seal(0xe3dece,0,0,-.003,.156,.009,36)
    const ink=elite?0x191916:black
    if(friendly) {
      a.box(ink,0,-.006,.004,.14,.082,.008)
      a.box(ink,0,-.065,.005,.13,.028,.008)
      a.box(ink,0,-.096,.006,.065,.036,.008)
      for(let j=0;j<4;j++)a.box(ink,(j-1.5)*.038,.065,.006,.031,.049+(j===0?-.016:0),.009,0,0,0,-.09)
      a.box(ink,.061,.014,.012,.088,.034,.012,0,0,0,.49)
    }else{
      a.seal(ink,0,0,.004,.084,.008)
      a.seal(lip,0,0,.009,.035,.006)
      for(let j=0;j<12;j++){
        const p=j*PI/6
        a.box(ink,.11*Math.sin(p),.11*Math.cos(p),.005,j%2?.024:.037,.061,.009,0,0,0,-p)
      }
    }
    if(elite)for(let j=0;j<4;j++)t.box(iron,.034*s,-.147,-.413,.012,.113,.008,0,0,0,j*PI/4)
    if(friendly)t.box(trim,.039,-.217,-.423,.151,.07,.034,.008)
  }else{
    if(!big)return
    t.shell(dark,[[-.268,.38,.46],[-.24,.381,.466],[.108,.342,.416],[.225,.27,.335],[.294,.21,.275],[.35,.083,.117],[.354,.005,.005]],28)
    if(s<0)for(let j=-1;j<2;j++){
      const a=j*.52
      const x=s*.22,z=.289*sin(a),y=.29-.037*Math.abs(j)
      t.sphere(iron,x,y,z,.086)
      t.tube(0x373837,[x,y,z],[x+s*.125,y+.151,z*1.53],.081,.003)
    }
    for(let j=0;j<9;j++){
      const a=j*PI/8
      t.sphere(brass,s*.366*sin(a),-.177,.452*cos(a),.021)
    }
  }
}

export function breastplate(g,style){
  const {kind,armor,trim,metal,dark}=style
  const {box,sphere,shell,tube,cable,seal,ring}=tools(g)
  const boss=kind==='guard',elite=kind==='elite',foe=kind==='foe'
  shell(black,[[1.334,.281,.222],[1.71,.32,.24]])
  for(let i=0;i<5;i++){
    const y=1.434+.063*i
    shell(i%2?iron:metal,[[y,.29,.232],[y+.014,.31,.251],[y+.048,.31,.251],[y+.058,.289,.23]],16)
  }
  const k=boss?1.14:1
  shell(armor,[
    [1.53,.26,.24,-.017],[1.568,.323,.27,-.017],[1.691,.365,.294,-.018],
    [1.841,.438*k,.34,-.019],[2.016,.479*k,.367,-.013],
    [2.187,.467*k,.349],[2.263,.413,.292],[2.29,.29,.245],[2.31,.025,.035]
  ],32)
  shell(dark,[[2.24,.296,.31,-.089],[2.321,.31,.334,-.089],[2.336,.237,.25,-.089]])
  shell(boss?iron:armor,[[2.249,.307,.313,-.093],[2.262,.323,.338,-.093],[2.304,.332,.342,-.093],[2.32,.326,.342,-.093]])
  if(boss){
    shell(armor,[[1.739,.396,.339,-.019],[1.793,.504,.354,-.03],[1.931,.564,.398,-.026],[2.145,.563,.402,-.019],[2.261,.514,.385],[2.324,.417,.299],[2.34,.323,.252]])
    shell(iron,[[2.25,.377,.414,-.089],[2.358,.378,.41,-.09],[2.391,.358,.393,-.09],[2.394,.345,.371,-.09]])
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const p=s*(.26+i*.285)
      sphere(0x766044,Math.sin(p)*.382,2.33,-.093-Math.cos(p)*.412,.017,.017,.017,8)
    }
    const bone=0xab7d43
    seal(black,0,1.562,-.328,.151,.116)
    sphere(bone,0,1.602,-.393,.106,.109,.074)
    box(bone,0,1.521,-.416,.124,.1,.068,.02)
    for(const s of [-1,1]){
      sphere(black,s*.044,1.591,-.46,.036,.028,.018,8)
      sphere(bone,s*.069,1.56,-.441,.033,.024,.016,8)
    }
    for(let i=-2;i<=2;i++)box(black,i*.02,1.499,-.451,.006,.039,.008)
    sphere(black,0,1.548,-.465,.013,.027,.007,8)
    return
  }
  for(const s of [-1,1]){
    const pts=[[.053*s,2.003,-.407],[.217*s,2.075,-.375],[.359*s,2.181,-.268],[.407*s,2.268,-.123],[.407*s,2.279,.052]]
    cable(black,pts,.058,10,elite?iron:0x77746a)
    cable(dark,[[.075*s,1.957,-.38],[.304*s,1.827,-.301],[.389*s,1.696,-.174]],.052,7,elite?iron:0x4f4b42)
    if(!elite){
      const arch=[[.024*s,1.745,-.341],[.125*s,1.73,-.321],[.216*s,1.692,-.26],[.341*s,1.643,-.131]]
      cable(trim,arch,.019)
    }
  }
  seal(black,0,2.001,-.413,.118,.107,24)
  seal(elite?brass:metal,0,2.001,-.464,.104,.038,24)
  ring(elite?brass:silver,0,2.001,-.492,.086,.012)
  seal(elite?0x77221f:iron,0,2.001,-.493,.072,.018,20)
  if(elite){
    box(0xe0d4b5,.008,2.013,-.511,.06,.077,.018,.008,0,0,.2)
    box(0xe0d4b5,-.008,1.973,-.511,.09,.02,.018,.004)
  }else{
    seal(metal,0,2.001,-.512,.052,.019,8)
    seal(0x302e29,0,2.001,-.526,.027,.011,12)
  }
}

function grip(g,pos,color,metal,roll=0){
  const a=new T.Group()
  g.add(a);a.position.set(...pos);a.rotation.z=roll
  const {box,sphere}=tools(a)
  box(black,0,0,0,.19,.212,.179,.036)
  box(color,0,.006,.045,.205,.19,.125,.03)
  for(let i=0;i<4;i++){
    box(color,.007,(i-1.5)*.056,-.072,.16,.051,.092,.012)
    box(color,.066,(i-1.5)*.056,-.018,.064,.054,.101,.011)
  }
  box(color,-.087,.04,-.046,.071,.135,.117,.021,-.5,0,-.36)
}

export function sleeves(left,right,kit,style){
  const {armor,metal,trim,dark,kind}=style
  const hero=kind==='hero',boss=kind==='guard',single=hero||boss
  const elite=kind==='elite'
  const hands=single?[[-.775,1.81,-.744],[.693,1.27,-.33]]:elite?[[-.725,1.22,-.249],[.725,1.22,-.249]]:[[-.343,1.72,-.866],[.258,1.851,-.615]]
  for(let i=0;i<2;i++){
    const s=i?1:-1
    const g=i?right:left
    const {tube,sphere,box}=tools(g)
    const shoulder=[s*.565,2.075,.044],elbow=[s*(i?.705:.726),i?1.755:1.695,single||elite?-.022:-.201]
    const hand=hands[i]
    const between=(a,b,f)=>a.map((v,j)=>v+(b[j]-v)*f)
    sphere(black,...shoulder,.235,.21,.207)
    tube(armor,shoulder,elbow,.183,.144,18)
    tube(iron,between(shoulder,elbow,.85),elbow,.164,.155,16)
    sphere(dark,...elbow,.166,.157,.159)
    const a=between(elbow,hand,.105),b=between(elbow,hand,.742)
    tube(black,elbow,hand,.132,.093,14)
    tube(armor,a,b,.167,.115,20)
    tube(trim,a,between(elbow,hand,.208),.175,.17,20)
    tube(armor,b,between(elbow,hand,.838),.131,.129,20)
    tube(dark,between(elbow,hand,.84),between(elbow,hand,.91),.112,.106,14)
    const pad=between(elbow,hand,.425)
    box(armor,pad[0]+s*.067,pad[1]+.046,pad[2],.127,.118,.182,.026,.09,0,.2*s)
    if(!elite){
      for(let k=0;k<3;k++){
        const v=between(elbow,hand,.37+k*.084)
        tube(dark,v,between(elbow,hand,.382+k*.084),.155-k*.007,.155-k*.007,16)
      }
    }
    if(hero&&i===1){
      tube(black,a,hand,.191,.162,18)
      tube(armor,between(elbow,hand,.25),between(elbow,hand,.766),.207,.186,18)
      tube(trim,between(elbow,hand,.741),between(elbow,hand,.821),.204,.204,18)
      const [x,y,z]=hand
      box(armor,x,y+.024,z,.345,.305,.309,.068,.37)
      box(trim,x+.011,y+.077,z-.14,.308,.15,.08,.03,.37)
      for(let j=0;j<3;j++)box(iron,x+.015,y+.048+j*.043,z-.186,.21,.015,.02,.003,.37)
      for(let k=0;k<4;k++){
        const px=x+.13-k*.086
        box(metal,px,y-.112,z-.072,.075,.163,.117,.024,.37)
        tube(silver,[px,y-.103,z-.104],[px-.033,y-.277,z-.204],.045,.033,8)
        tube(silver,[px-.033,y-.277,z-.204],[px-.128,y-.391,z-.218],.033,.003,8)
      }
    }else grip(g,hand,armor,metal,i?-.3:.36)
  }
  if(elite)return [-.725,1.2,-.397]
  if(single)return sidearm(kit,style,right)
  return carried(kit,style)
}

// Sculpted silhouettes of the miniature accessories. No separate moving parts.
function sidearm(g,style,right){
  const a=tools(g),{armor,metal,trim,kind}=style
  a.box(black,-.768,1.901,-.811,.182,.193,.508,.025)
  a.box(iron,-.768,1.963,-.873,.175,.123,.481,.017)
  a.box(0x7d492f,-.768,1.996,-.909,.193,.082,.307,.013)
  for(let i=0;i<6;i++)a.box(0x452e21,-.768,2.001,-.787-i*.048,.2,.089,.012)
  a.seal(black,-.768,1.932,-1.144,.099,.19)
  a.seal(metal,-.768,1.932,-1.22,.103,.069)
  a.seal(0x090a0b,-.768,1.932,-1.258,.065,.013)
  if(kind==='guard'){
    const b=tools(right)
    b.tube(black,[.682,.623,-.333],[.716,2.157,-.333],.055,.06)
    for(const h of [.657,.821,1.584,1.872,2.142])b.tube(brass,[.691,h,-.333],[.691,h+.058,-.333],.071,.071)
    b.box(iron,.731,1.979,-.333,.21,.314,.163,.033)
    b.box(iron,.895,1.947,-.333,.265,.43,.103,.015,0,0,-.16)
    b.box(silver,1.029,1.927,-.333,.054,.528,.061,.013,0,0,-.109)
  }
  return [-.768,1.932,-1.265]
}

function carried(group,style){
  const teal=style.kind==='foe'
  const g=new T.Group()
  group.add(g)
  g.position.set(.243,1.89,-.62)
  g.rotation.set(teal?-.373:-.183,1.151,0,'YXZ')
  const {box,sphere,cable,seal,tube}=tools(g)
  box(black,0,0,-.279,.19,.243,.915,.027)
  box(iron,0,.085,-.371,.194,.091,.766,.016)
  box(0x26292b,0,-.073,-.681,.205,.17,.339,.018)
  box(0x535352,0,.129,-.249,.1,.03,.392,.007)
  for(const s of [-1,1]){
    box(iron,s*.103,-.017,-.123,.024,.103,.165,.008)
    box(0x171816,s*.117,-.017,-.122,.009,.054,.115)
    for(const j of [.11,-.318,-.516,-.751])sphere(0xa59f94,s*.099,.058,j,.022,.028,.028,8)
  }
  seal(iron,0,.008,-.868,.087,.242)
  seal(silver,0,.008,-.984,.092,.037)
  seal(black,0,.008,-1.007,.061,.011)
  for(let j=0;j<5;j++){
    const c=j%2?0x56544e:0xa09b8e
    box(c,0,-.196,-.141-j*.037,.125,.165,.038,.006,.21)
    box(c,0,-.337,-.094-j*.037,.125,.158,.038,.006,.405)
  }
  for(const s of [-1,1]){
    box(0x515354,s*.105,.014,-.455,.022,.141,.353,.009)
    box(0x12151a,s*.117,.028,-.462,.01,.084,.302)
    for(let j=0;j<3;j++)box(0x727170,s*.118,.046-j*.034,-.232,.021,.017,.089,.003)
    for(let j=0;j<5;j++)box(iron,s*.11,-.078,-.378-j*.048,.014,.036,.018)
  }
  if(teal){
    cable(0x723f27,[[.03,-.098,.06],[.081,-.547,.03],[.09,-.625,-.349],[.1,-.164,-.536]],.023)
    box(silver,0,-.159,-1.006,.071,.106,.625,.016)
    box(iron,0,-.103,-.824,.084,.113,.321,.017)
    tube(silver,[0,-.157,-1.31],[0,-.173,-1.466],.056,.002,5)
  }else{
    box(iron,0,-.147,-1.02,.134,.159,.548,.044)
    for(let j=0;j<7;j++)box(metalTone(j),0,-.228,-.816-j*.064,.063,.049,.046,0,.58)
  }
  return g.localToWorld(new V(0,.008,-1.017)).toArray()
}
function metalTone(j){return j%2?0x857c70:0x514a42}
