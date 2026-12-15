// Articulated plate armour in the shared bind space. The lofted plates keep
// their own rolled edges and recesses when the joints fold during a stride.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {PI, cos, sin, abs, max, sqrt} = Math
const TAU=PI*2
const oxide=0x161518, iron=0x383638, brass=0xb88742, edge=0xcfad6e
const brown=0x553622, leather=0x321e16

export function legs(style) {
  const {kind,armor,metal,dark}=style
  const lead=kind==='hero', gold=lead||kind==='ally', green=kind==='foe'
  const black=kind==='elite', heavy=kind==='guard', classic=heavy||black
  const fine=lead||heavy
  const N=fine?28:20
  const parts={}, inks=new Map()
  for (const id of ['hip','thighL','thighR','shinL','shinR','footL','footR']) {
    parts[id]=new T.Group()
    parts[id].name=id
  }
  const {hip}=parts

  function add(group,geometry,color,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if(!inks.has(color)) inks.set(color,new T.MeshStandardMaterial({color}))
    const obj=new T.Mesh(geometry,inks.get(color))
    obj.position.set(x,y,z)
    obj.rotation.set(rx,ry,rz,'YXZ')
    group.add(obj)
    return obj
  }

  // A grid can be closed across u with a welded seam. Points on a contour are
  // ordered from the front toward +X, then up toward the next ring.
  function grid(group,color,n,m,point,closed=true,reverse=false) {
    const p=[],uv=[],tri=[],w=closed?n:n+1
    for(let j=0;j<=m;j++) {
      for(let i=0;i<w;i++) {
        p.push(...point(i/n,j))
        uv.push(i/n,j/m)
      }
    }
    for (let j=0;j<m;j++) for (let i=0;i<n;i++) {
      const a=j*w+i,b=j*w+(i+1)%w
      if (reverse) tri.push(a,b,a+w,b,b+w,a+w)
      else tri.push(a,a+w,b,b,a+w,b+w)
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setIndex(tri)
    geom.computeVertexNormals()
    return add(group,geom,color)
  }

  // Each station holds height, horizontal radius, depth radius, depth offset.
  function shell(group,color,x,rows,n=N) {
    return grid(group,color,n,rows.length-1,(u,j)=>{
      const [y,rx,rz=rx,z=0]=rows[j]
      return [x+rx*sin(u*TAU),y,z-rz*cos(u*TAU)]
    })
  }
  function block(group,color,x,y,z,w,h,d,rx,ry,rz) {
    return add(group,new T.BoxGeometry(w,h,d),color,x,y,z,rx,ry,rz)
  }
  function round(group,color,x,y,z,w,h,d,b,ry=0) {
    const g=new RoundedBoxGeometry(w,h,d,1,b)
    // Three's RoundedBoxGeometry returns an expanded triangle list.
    g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    return add(group,g,color,x,y,z,0,ry)
  }
  function oval(group,color,x,y,z,w,h,d,n=10) {
    const obj=add(group,new T.SphereGeometry(1,n,6),color,x,y,z)
    obj.scale.set(w,h,d)
    return obj
  }
  function disc(group,color,x,y,z,r,depth,n=16) {
    return add(group,new T.CylinderGeometry(r,r,depth,n),color,x,y,z,PI/2)
  }
  // Cast shallow skull badges for the heavy commander's waist and knee.
  function reliquary(group,x,y,z,s) {
    oval(group,brass,x,y,z,s*.77,s*.83,s*.43,12)
    oval(group,edge,x,y+.23*s,z-.17*s,.69*s,.61*s,.37*s)
    block(group,brass,x,y-.48*s,z-.17*s,s*.97,s*.91,s*.55)
    for(const k of [-1,1]) {
      const eye=oval(group,oxide,x+k*.286*s,y+.005*s,z-.483*s,.226*s,.168*s,.079*s,8)
      eye.rotation.z=-k*.315
      oval(group,brass,x+k*.49*s,y-.265*s,z-.32*s,.244*s,.16*s,.163*s,7)
      block(group,oxide,x+k*.068*s,y-.341*s,z-.46*s,s*.104,s*.252,s*.035,0,0,k*.34)
    }
    for(let i=-2;i<=2;i++) block(group,edge,x+i*.175*s,y-s*.766,z-s*.463,.123*s,.304*s,.108*s)
  }

  // Flexible waist, cinched belt and codpiece, the latter shaped between the
  // hip balls. Different suits share the same walk cycle and hip clearance.
  shell(hip,oxide,0,[
    [1.092,.12,.124],[1.144,.253,.17],[1.235,.338,.208],
    [1.355,.329,.221],[1.477,.307,.208]
  ])
  shell(hip,armor,0,[
    [1.051,.051,.063,-.095],[1.065,.105,.115,-.092],[1.101,.14,.159,-.088],
    [1.181,.168,.195,-.065],[1.28,.222,.23,-.014],[1.321,.264,.228],
    [1.34,.277,.222]
  ])
  shell(hip,dark,0,[
    [1.29,.28,.206],[1.305,.359,.246],[1.45,.357,.247],[1.478,.315,.224]
  ])
  const belt=classic?iron:armor
  shell(hip,belt,0,[
    [1.308,.35,.236],[1.321,.373,.258],[1.424,.367,.258],[1.443,.35,.237]
  ])
  for (const s of [-1,1]) {
    round(hip,classic?metal:armor,s*.237,1.373,-.197,.149,.119,.058,.014,-s*.52)
    block(hip,dark,s*.239,1.375,-.227,.089,.064,.015,0,-s*.52)
    block(hip,belt,s*.24,1.375,-.234,.074,.05,.016,0,-s*.52)
    round(hip,metal,s*.197,1.375,.218,.069,.112,.039,.01,s*.46)
  }
  if(heavy) {
    disc(hip,oxide,0,1.363,-.249,.144,.047)
    disc(hip,brass,0,1.363,-.273,.129,.029)
    disc(hip,dark,0,1.363,-.289,.114,.022)
    block(hip,brass,0,1.392,-.318,.076,.08,.023,0,0,.785)
    block(hip,brass,0,1.199,-.293,.282,.376,.076,.057)
    block(hip,armor,0,1.202,-.315,.266,.356,.064,.057)
    for (const s of [-1,1]) {
      block(hip,edge,s*.034,1.155,-.352,.011,.126,.012,.057)
      block(hip,brass,s*.017,1.155+s*.05,-.354,.049,.013,.013,.057)
    }
  } else if(black) {
    block(hip,iron,0,1.339,-.224,.322,.182,.115,.14)
    block(hip,armor,0,1.354,-.256,.299,.16,.096,.14)
    // Studded dark leather pteruges from the belt, splayed away from the legs.
    for (let i=-2;i<=2;i++) {
      const x=i*.085
      const fall=.546-.016*abs(i)
      block(hip,leather,x,1.29-fall*.5,-.317,.082,fall,.032,.171,0,.036*i)
      block(hip,i%2?brown:0x583c27,x,1.29-fall*.5,-.334,.07,fall,.019,.171,0,.036*i)
      disc(hip,edge,x*1.095,1.332-fall,-.39,.012,.013,8)
    }
    block(hip,brass,0,1.335,-.319,.104,.013,.021)
  } else {
    round(hip,armor,0,1.378,-.236,.292,.185,.079,.016)
    disc(hip,metal,0,1.38,-.266,.096,.04,20)
    disc(hip,oxide,0,1.38,-.286,.084,.02,20)
    disc(hip,armor,0,1.38,-.299,.071,.018,20)
    block(hip,iron,0,1.38,-.307,.132,.017,.013)
    block(hip,dark,0,1.377,.262,.172,.089,.04)
    block(hip,metal,0,1.377,.287,.139,.035,.016)
  }

  // Belt cases sit to the rear, keeping the hand and the front of the hip free.
  for (const s of [-1,1]) {
    if(s===1 && !green && !heavy) continue
    const col=green||classic?brown:dark
    round(hip,col,.354*s,1.292,.144,.152,.227,.211,.016,.27*s)
    round(hip,green?leather:iron,.363*s,1.355,.142,.165,.111,.228,.014,.27*s)
    round(hip,col,.418*s,1.327,.123,.066,.126,.063,.011,.27*s)
    block(hip,metal,.436*s,1.286,.119,.039,.058,.067,0,.27*s)
    const stud=disc(hip,brass,.455*s,1.286,.108,.014,.018,8)
    stud.rotation.set(0,PI/2-.24*s,0)
  }

  // Engraved characters follow the curvature of the greave. A small relief
  // leaves no floating corners when seen at a grazing angle.
  function stencil(part,base,s,roman,ink) {
    const stroke=(a,b,c,d,width)=>{
      grid(part,ink,1,4,(u,j)=>{
        const v=j/4
        return base(s*.29-a-(c-a)*v+(u-.5)*width,b+(d-b)*v)
      },false)
    }
    const bar=(angle,bottom=.58,top=.694)=>{
      stroke(angle,bottom,angle,top,.072)
      stroke(angle,bottom,angle,bottom+.006,.16)
      stroke(angle,top-.006,angle,top,.16)
    }
    if(roman==='VII') {
      stroke(-.263,.58,-.444,.694,.072)
      stroke(-.262,.58,-.082,.694,.062)
      stroke(-.444,.688,-.444,.694,.152)
      stroke(-.082,.688,-.082,.694,.122)
      bar(.064)
      bar(.289)
    } else {
      for(let i=-1;i<=1;i++)bar(i*.211,.581,.688)
    }
  }

  for (const s of [-1,1]) {
    const side=s<0?'L':'R',x=s*.235
    const thigh=parts['thigh'+side],shin=parts['shin'+side],foot=parts['foot'+side]
    const r=heavy?.203:classic?.173:.187
    shell(thigh,dark,x,[
      [1.073,.146,.141],[1.111,.166,.168],[1.215,.194,.196],
      [1.26,.185,.186],[1.317,.121,.129],[1.333,.051,.056]
    ],14)
    shell(thigh,armor,x,[
      [.788,r*.843,.129],[.793,r*.905,.142],[.813,r*.936,.163],
      [1.089,r*1.123,.206],[1.184,r*1.142,.212],[1.208,r*1.127,.206],
      [1.219,r*.964,.18]
    ])
    // A recessed inspection slot on the outside of each upper leg.
    const inset=(ink,angle,y,halfAngle,halfHeight,offset)=>{
      grid(thigh,ink,4,1,(u,j)=>{
        const a=angle+(u-.5)*2*halfAngle
        const h=y+(2*j-1)*halfHeight
        const k=(h-.813)/.276
        return [x+(r*(.936+.187*k)+offset)*sin(a),h,-(.163+.043*k+offset)*cos(a)]
      },false)
    }
    inset(dark,s*1.27,1.013,.261,.069,.002)
    inset(armor,s*1.27,1.013,.217,.058,.003)
    for(let i=-1;i<=1;i++)inset(iron,s*1.27,1.012+i*.032,.128,.008,.005)
    if(fine || black) {
      inset(armor,s*1.27,.904,.11,.027,.002)
      inset(metal,s*1.27,.904,.058,.013,.006)
    }

    // Corrugated knee seal: in a deep stride the rear of this joint opens up.
    oval(shin,oxide,x,.752,0,.158,.151,.169,14)
    shell(thigh,iron,x,[
      [.704,.125,.132],[.734,.155,.157],[.748,.147,.151],[.754,.16,.163],
      [.769,.151,.161],[.778,.162,.164],[.79,.145,.157],[.805,.161,.162],[.828,.151,.148]
    ],12)
    const flare=heavy?.263:black?.26:.251
    const mouth=classic?.177:.192
    // In the Mk VI plate the knee and shin are a single curved casting. Its
    // bottom lip describes a vaulted opening above the separate sabaton.
    const hem=a=>.052+.171*sqrt(max(0,1-(sin(a)/.799)**2))*(cos(a)>0?1:0)
    const top=a=>classic?.716+.008*cos(a):.76+.077*cos(a)+.029*cos(2*a)
    const taper=(a,y,pad=0)=>{
      const f=(.766-y)/.7
      const front=mouth+.026+(.088*f)
      return [x+(mouth+(flare-mouth)*f+pad)*sin(a),y,.008-.009*f-(front+pad)*cos(a)]
    }
    const rim=[
      [a=>hem(a)+.04,-.024],[a=>hem(a),-.022],[a=>hem(a)-.003,-.008],
      [a=>hem(a)+.001,.001],[a=>hem(a)+.017,.006],[a=>hem(a)+.032,.002],
      [a=>hem(a)+.036,-.001],[a=>hem(a)+.047,0],
      [()=>.34,0],[()=>.532,0],[a=>top(a)-.045,0],
      [a=>top(a)-.019,.003],[a=>top(a)-.008,.003],[top,-.004],
      [top,-.019],[a=>top(a)-.034,-.027]
    ]
    grid(shin,armor,N, rim.length-1,(u,j)=>taper(u*TAU,rim[j][0](u*TAU),rim[j][1]))
    grid(shin,iron,N,1,(u,j)=>taper(u*TAU,hem(u*TAU)+.033+j*.004,.002))
    if(gold && s===(lead?1:-1))stencil(shin,(a,y)=>taper(a,y,.003),s,'VII',0x352a21)

    // A louvred panel on the rear faces the chase camera. The lower slot is
    // shorter, following the narrowing crown of the heel.
    function vent(center,y,halfWidth,height) {
      for(const [pad,dh,da,col] of [[.002,.013,.036,armor],[.004,.003,.004,metal],[.006,0,0,oxide]]) {
        grid(shin,col,7,1,(u,j)=>{
          const a=center+(u*2-1)*(halfWidth+da)
          return taper(a,y+(j-.5)*(height+dh)*(1-.41*(u*2-1)**6),pad)
        },false)
      }
    }
    vent(PI,.274,.385,.031)
    vent(PI,.213,.305,.022)
    if(green || !classic && fine)vent(0,.345,.293,.021)
    if(green)vent(0,.305,.178,.014)
    // Fine overlapping seam and catches on the outer back of the greave.
    if(!black) for(const k of [-1,1]) {
      const a=PI+.675*k
      grid(shin,armor,3,1,(u,j)=>taper(a+(u-.5)*.098,.132+j*.514,u>0&&u<1?.006:0),false)
      for(const y of [.162,.592]) {
        const [cx,cy,cz]=taper(a,y,.003)
        oval(shin,metal,cx,cy,cz,.014,.014,.014,6)
      }
    }

    if(classic) {
      // Earlier-style separate domed kneecap, with a heavy outer rim.
      const cover=black&&s>0?0xc5974c:armor
      const knee=(a,y,pad=0)=>{
        const k=(y-.68)/.157
        const depth=(.218-.062*k*k+pad)
        return [x+(.189-.027*k*k+pad)*sin(a),y,-.041-depth*cos(a)]
      }
      for(const [pad,t,limit,col] of [[0,.16,1.19,heavy?brass:iron],[.008,.14,1.085,cover]]) {
        grid(shin,col,16,8,(u,j)=>{
          const a=limit*(2*u-1)
          return knee(a,.68+(j/4-1)*t*(1-.36*a*a),pad)
        },false)
      }
      if(black&&s>0)stencil(shin,(a,y)=>knee(a,y+.034,.014),s,'III',iron)
      if(heavy&&s<0){
        block(shin,brass,x,.679,-.268,.157,.157,.01,0,0,.785)
        block(shin,iron,x,.679,-.277,.136,.136,.01,0,0,.785)
        reliquary(shin,x,.678,-.285,.058)
      }
      if(black&&s<0){
        // Pale stencil on the outside of the black greave.
        for(const k of [-1,1]) for(let i=0;i<5;i++) {
          grid(shin,0x918982,5,1,(u,j)=>taper(-.306+k*(.054+(.488-.055*i)*u),.45-.025*i+.052*u+.019*j,.006),false,k<0)
        }
      }
    }

    // The heel sits below the pivot. The rounded toe is built in vertical
    // sections so the ribs and edge of its plated cap follow the same arch.
    shell(foot,dark,x,[
      [.001,.164,.286,-.118],[.015,.172,.298,-.116],
      [.054,.176,.299,-.118],[.074,.17,.291,-.117]
    ])
    shell(foot,armor,x,[
      [.041,.17,.296,-.119],[.049,.178,.303,-.118],
      [.063,.179,.305,-.118],[.075,.172,.297,-.118],
      [.121,.156,.266,-.096],[.174,.136,.214,-.04],
      [.205,.117,.184,-.031],[.221,.102,.121,-.011]
    ])
    shell(foot,iron,x,[[.102,.122,.141],[.166,.137,.146],[.237,.126,.135],[.288,.114,.13]],12)
    const nose=[
      [-.422,.022,.016],[-.418,.058,.046],[-.397,.1,.083],
      [-.361,.142,.115],[-.307,.163,.132],[-.235,.17,.151],[-.19,.168,.15]
    ]
    function toe(a,j,pad=0) {
      const [z,w,h]=nose[j]
      return [x+(w+pad)*sin(a),.067+(h+pad)*cos(a),z-pad*.63]
    }
    grid(foot,armor,N/2,nose.length-1,(u,j)=>toe((u-.5)*PI,j),false)
    if(!black)for(let i=-2;i<=2;i++) {
      grid(foot,dark,1,4,(u,j)=>toe(i*.457+(u-.5)*.053,j+1,.0025),false)
      grid(foot,armor,1,4,(u,j)=>toe(i*.457+.071+(u-.5)*.082,j+1,.006),false)
    }
    // Grip bars are inset so none protrude below the ground at rest.
    // The contrasting rolled edge runs around the sole of each boot.
    shell(foot,black?metal:armor,x,[[.028,.171,.297,-.116],[.033,.18,.309,-.117],[.049,.18,.309,-.117],[.055,.174,.304,-.117]])
    const sole=add(foot,new T.CircleGeometry(1,N),dark,x,.002,-.118,PI/2)
    sole.scale.set(.164,.286,1)
    for(let i=0;i<5;i++)block(foot,oxide,x,.015,.072-i*.09,.279-.024*abs(2-i),.03,.048)
  }
  return parts
}
