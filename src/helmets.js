// Helmet centre is the head joint. In the bind pose the visor faces -Z.
// Polar masks share a surface with their inserts and recessed cooling slots.
import * as T from 'three'

const { sin,cos,PI,abs,pow,max,min }=Math
const TAU=2*PI, V=T.Vector3
const sides=[-1,1]
const satin=0x85817a, rubber=0x131317, nickel=0xbfb6a3, iron=0x373739, coal=0x0a090b, gilt=0xb2813c
const cache=new Map()

function build(style){
  const {kind,armor}=style
  const hero=kind==='hero', elite=kind==='elite', boss=kind==='guard', ally=kind==='ally'
  const shell=elite?0xc39038:armor
  const h=new T.Group(), mats=new Map()
  h.name='Helm'
  const lens=hero?0x06cfff:0xff380b
  const detail=hero||boss, steps=detail?40:32

  function mesh(g,color,shine=0){
    const key=color+'-'+shine
    if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({
      color,roughness:color===shell?.45:.58,metalness:color===rubber?.18:.58,
      emissive:shine,emissiveIntensity:shine?1.9:0
    }))
    const m=new T.Mesh(g,mats.get(key))
    h.add(m)
    return m
  }
  function ell(c,x,y,z,a,b,d,ns=10,nt=6,light=0){
    const m=mesh(new T.SphereGeometry(1,ns,nt),c,light)
    m.scale.set(a,b,d)
    m.position.set(x,y,z)
    return m
  }
  function stem(c,a,b,r0,r1=r0,n=10){
    const p=new V(...a),q=new V(...b)
    const m=mesh(new T.CylinderGeometry(r1,r0,p.distanceTo(q),n),c)
    m.position.copy(p).lerp(q,.5)
    m.quaternion.setFromUnitVectors(new V(0,1,0),q.sub(p).normalize())
    return m
  }
  // Shared indexed vertices keep specular highlights continuous over the
  // curved enamel. Periodic surfaces share the seam's normals as well.
  function surface(c,n,k,point,periodic=false,flip=false,shine=0){
    const pos=[],uv=[],idx=[]
    const w=n+(periodic?0:1)
    for(let j=0;j<=k;j++)for(let i=0;i<w;i++){
      pos.push(...point(i/n,j/k,i,j))
      uv.push(i/n,j/k)
      if(j===k||i===n)continue
      const a=j*w+i, b=j*w+(i+1)%w, t=a+w, d=b+w
      if(flip)idx.push(a,b,t,t,b,d)
      else idx.push(a,t,b,t,d,b)
    }
    const g=new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals()
    return mesh(g,c,shine)
  }
  // A height field for the arched brow, wrapping the face from temple to temple.
  const peak=a=>cos(a)>0?max(0,1-1.2*abs(sin(a))):0
  const crown=boss?[
    [.084,.214,.232,0,0],[.091,.218,.235,0,0],[.105,.215,.233,0,0],[.111,.199,.215,0,0],
    [.142,.19,.207,0,0],[.184,.153,.172,0,0],[.214,.108,.128,0,0],[.23,.062,.074,0,0],[.235,.003,.003,0,0]
  ]:[
    [.062,.19,.222,.008,.046],[.067,.198,.227,.008,.046],[.077,.2,.228,.008,.044],
    [.104,.193,.222,.01,.033],[.136,.18,.21,.013,.016],[.174,.155,.183,.016,.006],
    [.203,.126,.15,.018,0],[.227,.087,.107,.019,0],[.242,.046,.057,.019,0],[.247,.0005,.0005,.019,0]
  ]
  function dome(a,j,extra=0){
    const [y,r,d,z,h]=crown[j]
    return [(r+extra)*sin(a),y-h*peak(a)+extra,z-(d+extra)*cos(a)]
  }
  surface(shell,steps,crown.length-1,(u,v,i,j)=>dome(u*TAU,j),true)
  // Eye sockets sit behind the brow. Their top and bottom lips dip towards
  // the bridge to form the characteristic slanted, separate eye openings.
  function socket(t,v,extra=0){
    const b=peak(t)
    return [(extra+.18)*sin(t),-.071+v*(.167-.043*b),.012-(.207+extra)*cos(t)]
  }
  if(!boss){
    surface(shell,steps,2,(u,v)=>socket(u*TAU,v),true)
  } else {
    surface(rubber,steps,1,(u,v)=>[.204*sin(u*TAU),v*.09+.015,-.228*cos(u*TAU)],true)
  }
  const cone=elite?.55:1
  function mask(a,v,extra=0) {
    const c=max(0,cos(a)),s=sin(a)
    const wedge=pow(c,3.45)*(.48+.52*pow(1-abs(s),2))
    const r=.155+.028*v+.009*sin(PI*v)
    const bottom=-.153-.084*pow(c,2.25)
    const top=-.044+.034*pow(c,9)+.033*pow(abs(s),3)
    const projection=cone*(.188-.138*v)
    return [(r+extra)*s, bottom+(top-bottom)*v,
      .018-(.183+.024*v+extra)*cos(a)-projection*wedge]
  }
  if(!boss){
    surface(shell,steps,6,(u,v)=>mask(u*TAU,v),true)
    // Rolled under-rim seals the base of the face plate.
    surface(shell,steps,3,(u,v,i,j)=>{
      const p=mask(u*TAU,0),s=[.003,.91,.986,1][j]
      return [p[0]*s,j===0?-.17:p[1]+[0,-.007,-.004,0][j],p[2]*s]
    },true)
    surface(shell,steps,1,(u,v)=>{
      const a=u*TAU,p=mask(a,1)
      return [p[0]*(1-.12*v),p[1]+v*.004,p[2]*(1-.19*v)]
    },true)
    // Dome edge and the gasket underneath the flared brow.
    surface(shell,steps,1,(u,v)=>{
      const p=dome(u*TAU,0)
      return [p[0]*(.87+.13*v),p[1]-.003*(1-v),p[2]*(.84+.16*v)]
    },true)
    for(const side of sides){
      function eye(u,v,offset=0){
        const theta=side*(.093+u*.879)
        const cap=pow(max(0,sin(PI*u)),.5)
        const x=.197*sin(theta)
        const z=.009-.224*cos(theta)-.014*pow(cos(theta),9)
        const y=.002+.043*u-.007*cap+(.0015+.036*cap)*(v-.65)
        return [x+side*offset*sin(abs(theta)),y,z-offset*cos(theta)]
      }
      surface(0x422e21,14,3,(u,v)=>eye(u,v*1.64-.32),false,side<0)
      surface(coal,14,3,(u,v)=>eye(u,v*1.43-.215,.002),false,side<0)
      surface(0x191419,14,4,(u,v)=>eye(.098+u*.75,.03+v*.9,.004+.004*sin(PI*u)*sin(PI*v)),false,side<0,lens)
      // Small fillet along the bottom edge of each eye.
      surface(shell,14,2,(u,v)=>eye(u,v*.195-.32,.004*sin(v*PI)),false,side<0)
    }
    // Vents are inset on the same polar shell as the cheeks.
    function slot(a,v,halfAngle,halfHeight,tilt,c=0x1a1817){
      for(const side of sides){
        const ribbon=(u,w,pad,off)=>{
          const edge=.6+.4*pow(max(0,sin(PI*u)),.28)
          const y=v+(u-.5)*tilt+edge*(w*2-1)*halfHeight*pad
          return mask(side*(a+(u*2-1)*halfAngle*pad),y,off)
        }
        surface(elite?satin:shell,6,1,(u,w)=>ribbon(u,w,1.29,.003),false,side<0)
        surface(c,6,1,(u,w)=>ribbon(u,w,1,.0051),false,side<0)
      }
    }
    if(elite){
      for(const a of [0,PI]){
        surface(0x282423,12,crown.length-1,(u,v,i,j)=>{
          const angle=Math.asin(min(.999,.052/crown[j][1]))
          return dome(a+(u*2-1)*angle,j,.0023)
        })
      }
      surface(iron,6,5,(u,v)=>mask((u-.5)*.39,v,.002))
      for(let i=0;i<3;i++)slot(.384,.73-i*.243,.256,.074,-.146,coal)
      for(const s of sides){
        ell(shell,.119*s,-.161,-.154,.084,.066,.074,12,8)
        stem(iron,[.125*s,-.175,-.178],[.125*s,-.169,-.222],.045,.039)
        stem(shell,[.125*s,-.169,-.219],[.125*s,-.168,-.23],.039,.035)
        stem(gilt,[.125*s,-.168,-.23],[.125*s,-.168,-.232],.023,.022)
      }
    } else if (ally) {
      for(let j=0;j<3;j++)slot(.818,.77-j*.213,.24-j*.017,.048,-.054,0x683f15)
    } else {
      for(let j=0;j<4;j++)slot(.478+j*.166,.41+j*.053,.048,.254-j*.014,-.057,0x232329)
    }
  }else{
    // Siege helmet, a single broad slit over a projecting reinforced gorget.
    const ring=(a,r,d,y,z=0)=>[r*sin(a),y,z-d*cos(a)]
    const rows=[
      [-.236,.126,.157,-.036],[-.217,.183,.22,-.028],[-.204,.194,.235,-.024],
      [.024,.192,.239,-.019],[.032,.187,.238,-.019],[.033,.162,.22,-.018]
    ]
    surface(shell,steps,rows.length-1,(u,v,i,j)=>{
      const [y,r,d,z]=rows[j]
      return ring(u*TAU,r,d,y,z)
    },true)
    surface(iron,steps,1,(u,v)=>ring(u*TAU,.0005+.1255*v,.0005+.1565*v,-.236,-.036),true)
    for(const s of sides){
      surface(0x100a08,15,1,(u,v)=>ring(s*(.011+1.09*u),.204,.228,.034+.049*v,-.008),false,s<0)
      surface(0x35120a,12,1,(u,v)=>ring(s*(.076+.528*u),.206,.233,.048+.017*v,-.009),false,s<0,lens)
      for(const y of [-.154,-.051, .01])ell(gilt,.158*s,y,-.167,.014,.014,.014,8,5)
      for(let j=0;j<3;j++){
        surface(iron,5,1,(u,v)=>ring(s*(.74+.322*u),.201,.244,-.141+.039*j+v*.013,-.024),false,s<0)
      }
      const strip=(c,a,w,r)=>surface(c,5,1,(u,v)=>ring(s*(a+u*w),r,r+.045,-.207+.238*v,-.024+.004*v),false,s<0)
      strip(iron,.571,.106,.196)
      strip(shell,.593,.066,.199)
    }
    for(const [y,r,depth,c] of [[.224,.085,.017,iron],[.245,.078,.028,gilt],[.273,.056,.031,iron],[.297,.06,.014,nickel]]){
      stem(c,[0,y-depth/2,0],[0,y+depth/2,0],r,r*.92,20)
    }
    stem(iron,[0,.302,0],[0,.458,0],.048,.001,16)
  }

  // Side receiver caps: layered cast housing, fine rings and recessed screws.
  for(const s of sides){
    const receiver=(c,x,r,len,dr=1,y=-.038,z=.013)=>{
      stem(c,[s*x,y,z],[s*(x+len),y,z],r,r*dr,detail?20:12)
    }
    receiver(iron,.149,.103,.034)
    receiver(shell,.177,.102,.03,.93)
    receiver(kind==='foe'?satin:gilt,.207,.081,.008)
    receiver(iron,.215,.069,.009,.96)
    receiver(elite?nickel:shell,.224,.057,.008,.89)
    receiver(elite?rubber:iron,.232,.026,.003)
    for(const k of [-1,1]) receiver(satin,.215,.009,.01,.89,-.038+.074*k)
    const rim=(c,x,r)=>stem(c,[s*x,-.127,-.078],[s*x,.035,-.078],r,r*.97,8)
    rim(iron,.166,.029)
    rim(shell,.172,.025)
    ell(gilt,.17*s,.107,.106,.009,.009,.009,7,4)
    if(hero||elite){
      const points=[
        [s*.12,-.106,.09],[s*.119,-.142,.155],[s*.087,-.138,.19],[s*.051,-.105,.186]
      ]
      for(let i=1;i<points.length;i++)stem(iron,points[i-1],points[i],.022,.021,8)
    }
  }
  // Flush service hatch at the nape.
  const hatch=mesh(new T.BoxGeometry(.133,.154,.069),shell)
  hatch.position.set(0,-.047,.1855)
  hatch.rotation.x=.074
  for(const side of sides) {
    const seam=(u,v)=>[side*(.051+.014*u),-.122+.15*v,.229-.011*(1-v)-.003*u]
    surface(iron,1,1,seam,false,side>0)
    for(const y of [.014,-.098])ell(satin,.058*side,y,.229+.092*y,.009,.009,.009,7,4)
  }
  for(const [j,z] of [[0,.229],[1,.227],[2,.222]]){
    const y=-.014-.036*j
    if(boss)continue
    surface(j===1?rubber:iron,5,1,(u,v)=>[.093*(u-.5),y+.019*v,z-.004*(2*u-1)**2],false,true)
  }
  if(!boss&&!elite){
    // Recessed communications stud in the crown.
    stem(iron,[0,.213,.063],[0,.251,.063],.037,.03)
    stem(satin,[0,.251,.063],[0,.26,.063],.025,.023)
    ell(lens,.002,.259,.061,.015,.005,.015,8,4)
  }
  if(hero){
    // Forehead optics and metal relief, clear of the brow and crest.
    ell(satin,0,.097,-.215,.034,.033,.017,12,8)
    ell(satin,0,.077,-.227,.024,.014,.009,10,6)
    stem(iron,[0,.079,-.231],[0,.087,-.236],.005,.002,5)
    for(let k=-2;k<=2;k++)stem(nickel,[.007*k,.076,-.231],[.007*k,.06,-.232],.0035,.0031,6)
    for(const s of sides){
      ell(iron,.014*s,.091,-.23,.009,.008,.004,8,5).rotation.z=s*.38
      for(let i=0;i<3;i++){
        const y=.079+i*.009
        stem(nickel,[.021*s,y,-.223],[(.041+i*.012)*s,y+.024,-.207],.006,.001,5)
      }
    }
    stem(gilt,[-.115,.16,-.058],[-.17,.174,-.136],.068,.06,14)
    stem(iron,[-.17,.174,-.135],[-.17,.174,-.173],.049,.048,14)
    stem(nickel,[-.17,.174,-.173],[-.17,.174,-.179],.043,.042,14)
    ell(0x142232,-.17,.174,-.182,.029,.029,.012,12,6,lens)
    stem(iron,[0,.21,.005],[0,.267,.005],.088,.085,18)
    stem(gilt,[0,.247,.005],[0,.27,.005],.091,.09,18)
    // Transverse fan. The layered retaining shoe is riveted from both sides.
    const arc=(a,r,z=0)=>[r*sin(a),r*cos(a)-.048,z]
    function band(c,r0,r1,z0,z1,angle=.898,n=30){
      const f=(u,v,k,j)=>arc((u*2-1)*angle,j?r1:r0,j?z1:z0)
      surface(c,n,1,f,false,r1>r0?z1>0:r1<r0?z1<0:z0<z1)
    }
    const rails=[
      [.293,.054,iron],[.301,.072,satin],[.318,.072,nickel],[.322,.064,iron],
      [.35,.064,iron],[.357,.072,satin],[.367,.074,nickel],[.373,.062,iron],[.384,.057,gilt]
    ]
    for(const s of sides){
      for(let j=1;j<rails.length;j++){
        const [r0,z0]=rails[j-1], [r1,z1,c]=rails[j]
        band(c,r0,r1,z0*s,z1*s,.898,26)
      }
      for(let i=-4;i<=4;i++){
        const a=i*.193,p=arc(a,.337,s*.065)
        ell(nickel,...p,.009,.009,.009,7,4)
      }
    }
    band(iron,.293,.293,-.054,.054)
    band(gilt,.384,.384,.057,-.057)
    for(const s of sides){
      stem(iron,arc(s*.896,.297,0),arc(s*.896,.383,0),.07,.067,10)
    }
    const red=[0x9c2014,0xbf2918,0x8f140d,0xb42315,0xa81c13,0xe1492b,0x93170e]
    // Tapered individual bundles make the horsehair readable in silhouette
    // while a darker inner fan keeps light from leaking through the roots.
    for(const s of sides)band(0x68100c,.363,.543,s*.018,s*.021,.96)
    for(let j=0;j<43;j++){
      const off=(j-21)/21
      const a=off*.899, b=off*1.031
      const len=.61+.008*sin(j*5.32)+.007*cos(j*8.34)
      const c=red[(j*4)%red.length]
      const tuft=(u,v)=>{
        const alpha=u*TAU, r=.363+(len-.363)*v
        const angle=(a*(1-v)+b*v)+(.025+.004*v)*sin(alpha)
        return arc(angle,r,(.041+.022*v)*cos(alpha)+.006*sin(13*j+v))
      }
      surface(c,8,2,tuft,true,true)
      surface(c,8,1,(u,v)=>v?arc(b+.0008*sin(TAU*u),len+.006,.006*sin(13*j+1)+.001*cos(TAU*u)):tuft(u,1),true,true)
    }
  }
  return h
}

export function helmet(style){
  const key=style.kind+'-'+style.armor
  if(!cache.has(key))cache.set(key,build(style))
  return cache.get(key).clone()
}
