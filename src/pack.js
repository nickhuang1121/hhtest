import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=T.Vector3, Y=new V(0,1,0)
const {cos,sin,PI}=Math
const iron=0x373a3c, carbon=0x141619, seal=0x090b0e
const nickel=0xada99b, brass=0xab8244

// Coordinates are in the bind pose. The smooth shells, recessed vents and
// individually rolled seams are merged into the torso when the rig is baked.
export function backpack(style){
  const {kind,armor,trim,metal,dark,light}=style
  const hero=kind==='hero', boss=kind==='guard', elite=kind==='elite'
  const detailed=hero||boss
  const shell=elite?dark:armor, casing=kind==='ally'?0x303536:shell
  const collar=elite?trim:boss?brass:nickel
  const group=new T.Group(), materials=new Map()
  group.name='Dorsal assembly'
  const around=detailed?24:16
  function part(geometry,c,x,y,z,emission=0){
    const key=c+':'+emission
    if(!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({
      color:c,emissive:emission,emissiveIntensity:1.6,
      metalness:c===shell?.32:.66,roughness:c===shell?.62:.44
    }))
    const mesh=new T.Mesh(geometry,materials.get(key))
    mesh.position.set(x,y,z)
    group.add(mesh)
    return mesh
  }
  function block(c,x,y,z,w,h,d,b=0){
    return part(b?new RoundedBoxGeometry(w,h,d,1,b):new T.BoxGeometry(w,h,d),c,x,y,z)
  }
  function turned(c,at,axis,path,n=around){
    const geometry=new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),n)
    const g=part(geometry,c,...at)
    g.quaternion.setFromUnitVectors(Y,new V(...axis).normalize())
    return g
  }
  function stud(c,xyz,axis,r,h=.012,n=6,emission=0){
    const m=part(new T.CylinderGeometry(r,r,h,n),c,...xyz,emission)
    m.quaternion.setFromUnitVectors(Y,new V(...axis).normalize())
    return m
  }
  const up=[0,1,0],right=[1,0,0],back=[0,0,1]
  const barrel=[0,2.521,.449]
  // Five raised ribs over the dark central cylinder, visible above the helmet.
  stud(carbon,barrel,right,.199,.612,around)
  if(elite){
    block(shell,0,2.51,.434,.742,.433,.459,.057)
    block(iron,0,2.702,.438,.528,.062,.468,.018)
    for(let i=-2;i<=2;i++){
      block(carbon,i*.095,2.635,.663,.067,.136,.031)
      block(metal,i*.095,2.68,.674,.039,.055,.016)
    }
  }else{
    for(let i=-2;i<=2;i++){
      const at=[i*.086,barrel[1],barrel[2]]
      turned(metal,at,right,[
        [.195,-.036],[.218,-.034],[.232,-.025],[.238,-.012],
        [.238,.012],[.232,.025],[.218,.034],[.195,.036]
      ])
    }
  }
  for(const s of [-1,1]){
    const axis=[s,0,0]
    const hub=[s*.446,2.502,.469]
    turned(casing,barrel,axis,[
      [.194,.207],[.216,.216],[.228,.228],[.228,.252],
      [.214,.269],[.206,.292],[.199,.363],[.193,.389],[.137,.393]
    ])
    turned(iron,barrel,axis,[[.173,.381],[.202,.384],[.201,.402],[.169,.412]])
    turned(carbon,barrel,axis,[[.217,.26],[.218,.267],[.212,.273]])
    for(let i=0;i<8;i++){
      const t=i*PI/4+.12
      stud(i%2?nickel:metal,[s*.336,2.521+cos(t)*.203,.449+sin(t)*.203],[0,cos(t),sin(t)],.013,.014)
    }
    // Ball joint and the outward inclining open exhaust. The mouth is hollow,
    // with an inset black cup and a second subtler ring at the bottom.
    part(new T.SphereGeometry(.163,around,detailed?13:9),
      hero||boss?armor:metal,...hub)
    const tilt=[s*.705,-.643,.254]
    turned(iron,hub,tilt,[[.138,.088],[.148,.096],[.148,.11],[.128,.124]])
    turned(metal,hub,tilt,[
      [.12,.107],[.12,.125],[.105,.143],[.106,.158],
      [.117,.186],[.149,.228],[.148,.242],[.12,.243],[.114,.221]
    ])
    turned(collar,hub,tilt,[[.144,.217],[.155,.224],[.155,.237],[.149,.244],[.122,.244]])
    turned(carbon,hub,tilt,[[.123,.244],[.104,.218],[.083,.187],[.08,.174],[0,.174]],16)
    if(detailed) turned(iron,hub,tilt,[[.092,.205],[.081,.205],[.073,.197]],16)
  }

  // Enclosed rear casing. Wide rounded shoulders narrow into a short skirt
  // between the pair of lower auxiliary chambers.
  block(iron,0,2.06,.337,.726,.864,.246,.082)
  block(carbon,0,2.435,.335,.668,.345,.204,.051)
  block(iron,0,2.435,.595,.509,.064,.14,.022)
  const casingMesh=block(shell,0,2.064,.454,.71,.901,.388,.078)
  const p=casingMesh.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const t=T.MathUtils.clamp((.08-p.getY(i))/.53,0,1)
    p.setX(i,p.getX(i)*(1-.242*t))
    p.setZ(i,p.getZ(i)-.052*t)
  }
  // Bevelled hatch and the horizontal cooling fins inside it.
  block(iron,0,1.916,.623,.381,.363,.078,.034)
  block(seal,0,1.913,.663,.324,.28,.029,.014)
  if(detailed){
    for(const s of [-1,1]){
      block(collar,s*.176,1.915,.66,.012,.278,.008)
      for(const d of [-1,1]) stud(carbon,[s*.154,1.915+d*.151,.662],back,.01,.008)
    }
  }
  for(let i=0;i<5;i++){
    const y=1.811+i*.052
    block(i===0?iron:metal,0,y,.68,.292,.023,.049).rotation.x=.48
    block(carbon,0,y-.012,.678,.295,.018,.034).rotation.x=.48
  }
  block(iron,0,1.69,.606,.366,.071,.034,.009)
  block(carbon,0,1.69,.626,.21,.044,.019)
  for(let i=0;i<3;i++) stud(0x222423,[(i-1)*.051,1.691,.64],back,.012,.015,8,i===1?light:0)
  // Round raised access cap below the upper radiator.
  const cap=[0,2.266,.625]
  turned(iron,cap,back,[[.164,0],[.164,.034],[.148,.056],[.127,.056]],20)
  turned(collar,cap,back,[[.145,.05],[.141,.064],[.119,.066],[.113,.048]],20)
  stud(carbon,[0,2.266,.684],back,.118,.02,20)
  stud(shell,[0,2.266,.693],back,.098,.023,18)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    stud(iron,[.13*cos(a),2.266+.13*sin(a),.692],back,.009,.007)
  }
  // A sunken insignia, sized for the third-person view.
  if(hero||kind==='ally'){
    const ink=0x39332c
    for(const s of [-1,1]) block(ink,-.039+s*.014,2.268,.708,.011,.079,.008).rotation.z=s*-.36
    for(const x of [.011,.041]) block(ink,x,2.266,.708,.012,.078,.008)
    for(const s of [-1,1]) block(ink,.026,2.266+s*.038,.708,.057,.008,.008)
  }else{
    stud(collar,[0,2.266,.708],back,.065,.015,8)
    stud(iron,[0,2.266,.717],back,.041,.015,8)
    stud(carbon,[0,2.266,.725],back,.022,.012,10,light)
  }
  for(const s of [-1,1]){
    block(casing,s*.247,2.245,.62,.123,.329,.101,.034)
    for(const d of [-1,1]) stud(nickel,[s*.246,2.245+.122*d,.673],back,.013,.013)
    for(let i=0;i<3;i++){
      block(iron,s*.247,2.188+.052*i,.67,.079,.018,.012).rotation.z=-s*.22
    }
    const tank=[s*.299,1.888,.467]
    turned(casing,tank,up,[
      [.078,-.26],[.105,-.25],[.117,-.22],[.121,-.093],[.118,.127],
      [.113,.186],[.091,.214],[.045,.229],[.001,.229]
    ],16)
    for(const h of [-.191,.106]){
      turned(iron,tank,up,[[.113,h-.022],[.129,h-.015],[.129,h+.015],[.114,h+.022]],14)
    }
    // Side fittings, feed pipes and data panel.
    block(metal,s*.299,1.847,.581,.108,.139,.031,.009)
    block(carbon,s*.299,1.848,.598,.072,.107,.014)
    for(let j=0;j<3;j++) block(j===2?collar:iron,s*.299,1.82+.028*j,.61,.054,.015,.01)
    turned(metal,tank,up,[[.066,-.316],[.084,-.309],[.087,-.294],[.073,-.278],[.074,-.239]],14)
    stud(seal,[s*.299,1.581,.467],up,.063,.019,14)
    for(const x of [.056,.163]){
      stud(metal,[s*x,1.608,.452],up,.048,.11,10)
      stud(carbon,[s*x,1.552,.452],up,.045,.028,10)
    }
    if(detailed){
      const pts=[[.341,2.073,.433],[.373,2.137,.37],[.375,2.194,.368],[.354,2.3,.385]]
      const line=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new V(x*s,y,z)))
      part(new T.TubeGeometry(line,10,.033,8,false),iron,0,0,0)
      for(let i=1;i<7;i++){
        const k=i/7
        stud(i%2?carbon:metal,line.getPoint(k).toArray(),line.getTangent(k).toArray(),.041,.018,8)
      }
      for(let k=0;k<3;k++) stud(iron,[s*.408,1.811+.051*k,.462],[s,0,0],.017,.035)
    }
  }
  return group
}
