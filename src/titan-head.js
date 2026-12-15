import * as T from 'three'

const {sin,cos,PI,abs,pow}=Math
const V=T.Vector3

// The face and all the fitted trim follow the same sections of the shell.
export function titanHead(style){
  const {onyx,trim,blue,ivory,steel}=style
  const group=new T.Group(), materials=new Map()
  const base=new V(0,2.005,-.547)
  const iron=0x393338, black=0x100f12, gold=0xe9b56a, brass=0xa67543
  const edge=onyx?0xba8958:trim
  function add(g,c,glow=0){
    const key=c+'-'+glow
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({
      color:c,emissive:glow,emissiveIntensity:glow?2.35:0,roughness:.41,metalness:.56
    }))
    const m=new T.Mesh(g,materials.get(key))
    m.position.copy(base)
    group.add(m)
    return m
  }
  function ball(c,p,r,n=6,h=3,glow=0){
    const m=add(new T.SphereGeometry(r,n,h),c,glow)
    m.position.add(new V(...p))
    return m
  }
  function rod(c,a,b,r,d=r,n=10){
    const start=new V(...a),end=new V(...b)
    const m=add(new T.CylinderGeometry(d,r,start.distanceTo(end),n),c)
    m.position.add(start.clone().lerp(end,.5))
    m.quaternion.setFromUnitVectors(new V(0,1,0),end.sub(start).normalize())
    return m
  }
  function patch(c,n,k,point,flip=false){
    const xyz=[],ix=[],uv=[]
    for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
      xyz.push(...point(i/n,j/k))
      uv.push(i/n,j/k)
      if(j===k||i===n)continue
      const a=j*(n+1)+i,b=a+n+1
      if(flip)ix.push(a,a+1,b,b,a+1,b+1)
      else ix.push(a,b,a+1,b,b+1,a+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix)
    g.computeVertexNormals()
    add(g,c)
  }
  // Layered neck joint. For the hooded face, coiled cables emerge above the shield.
  rod(iron,[0,0,.273],[0,0,.01],.118,.154,20)
  for(let i=0;i<4;i++)rod(i===2?brass:steel,[0,0,.174-.036*i],[0,0,.162-.036*i],.155,.155,16)
  ball(black,[0,.011,0],.183,20,11).scale.set(1,.96,1.05)
  function hose(points,r,rings){
    const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
    add(new T.TubeGeometry(path,16,r,8,false),black)
    for(let i=0;i<rings;i++){
      const u=(i+.5)/rings, d=.245/rings
      rod(i%5===0?brass:steel,path.getPointAt(u-d).toArray(),path.getPointAt(u+d).toArray(),r*1.12,r*1.12,6)
    }
  }
  for(const s of [-1,1]){
    hose([[.12*s,-.052,.185],[.125*s,-.154,.105],[.101*s,-.225,.011],
      [.077*s,-.222,-.09],[.095*s,-.149,-.135]],.023,11)
    if(onyx){
      // Only visible from the open sides above the sealed bronze shield.
      rod(black,[s*.112,.104,-.049],[s*.145,.129,-.082],.024,.021)
      rod(brass,[s*.144,.128,-.081],[s*.15,.134,-.087],.019,.017)
      ball(0x662017,[s*.15,.134,-.087],.011,8,5,0xff3909)
      hose([[.075*s,.083,.175],[.104*s,.193,.074],[.106*s,.18,-.034],[.082*s,.105,-.161]],.021,14)
      add(new T.TubeGeometry(new T.CatmullRomCurve3([
        new V(.13*s,.06,.154),new V(.15*s,.152,.061),new V(.149*s,.135,-.053),new V(.127*s,.07,-.16)
      ]),12,.014,7,false),0x993421)
    }
    const disk=(x,r,len,c)=>rod(c,[s*x,.005,-.007],[s*(x+len),.005,-.007],r,r*.95,14)
    disk(.146,.081,.049,iron)
    disk(.19,.066,.015,brass)
    disk(.204,.058,.012,black)
    disk(.216,.045,.009,steel)
    disk(.225,.036,.01,edge)
    disk(.235,.017,.004,iron)
  }

  // Two independently curved wings meet at a crisp, raised central keel.
  for(const s of [-1,1]){
    function face(u,v,offset=0){
      const a=u*1.393, w=sin(a)
      const bottom=onyx?-.268+.198*pow(w,1.38):
        -.224+.046*w+.102*pow(w,8)+.023*Math.exp(-((w-.764)**2)/.009)
      const top=onyx?.224-.169*pow(w,1.18):-.017+.065*pow(w,1.1)
      const width=onyx?.207+.008*sin(v*PI):.158+.05*v
      const tip=onyx?.221+.036*sin(v*PI):.215+.046*v
      return [s*w*(width+offset),bottom+(top-bottom)*v,
        -(tip+offset)*cos(a)-.025*w+.022*w*(1-w)]
    }
    const draw=(c,n,k,f)=>patch(c,n,k,f,s<0)
    draw(onyx?0x98704f:0x087faa,18,9,face)
    for(const lower of [true,false]){
      const y=(u,v)=>{
        const span=face(u,1)[1]-face(u,0)[1]
        const f=(.016*v)/span
        return lower?f:1-f
      }
      const rim=(u,v)=>face(u,y(u,v),.004+.003*sin(v*PI))
      draw(edge,20,3,(u,v)=>rim(u,lower?v:1-v))
      draw(gold,20,1,(u,v)=>face(u,y(u,.23+.16*(lower?v:1-v)),.007))
      patch(iron,20,1,(u,v)=>face(u,lower?0:1,.005-.063*v),lower?s>0:s<0)
      for(const t of [.17,.355,.54,.725,.91])ball(gold,face(t,y(t,.6),.006),.0047)
    }
    draw(edge,3,8,(u,v)=>face(.942+.059*u,v,.004+.003*sin(PI*u)))
    draw(edge,4,9,(u,v)=>face(.066*u,v,.008+.005*(1-u)))
    draw(onyx?gold:ivory,2,9,(u,v)=>face(.026*u,v,.014-.001*u))
    for(let i=0;i<7;i++)ball(gold,face(.036,.044+.152*i,.012),.0052)
    for(const v of [.27,.5,.73])ball(steel,face(.971,v,.008),.005)
    if(onyx)continue
    // Raised quatrefoil badge stamped on each cheek.
    const center=.355
    for(let k=0;k<4;k++){
      const a=k*PI/2
      draw(gold,4,6,(u,v)=>{
        const w=(2*u-1)*(.002+.015*sin(v*PI)**2)
        const l=.048*v, da=cos(a)*w-sin(a)*l, dv=sin(a)*w+cos(a)*l
        return face(center+da/.28,.5+dv/.222,.005+.005*sin(PI*u)*sin(PI*v))
      })
    }
    ball(brass,face(center,.5,.009),.011)
    ball(gold,face(center,.5,.016),.006)
  }
  if(onyx)return group

  // Recessed lens bay under the ivory crown.
  patch(black,32,1,(u,v)=>{
    const a=(u-.5)*2.95
    return [.186*sin(a),-.048+.132*v,-.206*cos(a)]
  })
  for(const s of [-1,1]){
    for(const a of [.12,.58,1.14]){
      const p=r=>[s*sin(a)*r,.018+.043*a,-cos(a)*(r+.02)]
      rod(iron,p(.165),p(.195),.024,.023,9)
      rod(brass,p(.195),p(.199),.02,.018,9)
      rod(black,p(.199),p(.201),.014,.014,9)
      ball(0x65140b,p(.204),.009,8,5,0xff3307)
    }
    for(const t of [.045,.346,.886]){
      const x=.199*s*sin(t),z=-.227*cos(t)
      rod(steel,[x,-.016+.055*t,z],[x,.08,z],.006,.006,7)
    }
  }
  function dome(a,v,d=0){
    const t=v*1.569
    return [(.192+d)*sin(a)*cos(t),.065+(.144+d)*sin(t),.014-(.245+d)*cos(t)*cos(a)]
  }
  patch(ivory,32,9,(u,v)=>dome(2*PI*u,v))
  patch(edge,32,3,(u,v)=>{
    const a=2*PI*u
    return [(.194+.005*sin(v*PI))*sin(a),.048+.031*v,.014-(.249+.005*sin(v*PI))*cos(a)]
  })
  for(let i=-5;i<=5;i++){
    const a=.273*i
    ball(gold,[.199*sin(a),.061,.014-.254*cos(a)],.005)
  }
  patch(edge,4,12,(u,v)=>dome((2*u-1)*.083/(1-.7*v),v,.004+.004*sin(PI*u)))
  patch(edge,16,4,(u,v)=>dome((2*u-1)*.334,.232+(v-.5)*.14*Math.max(.016,sin(u*PI)),.008))
  ball(gold,[0,.119,-.222],.013,10,6)
  // Overhanging scalloped peak with a rolled brass lip and a spear on its spine.
  function cap(u,v,d=0){
    const a=(2*u-1)*1.23
    const y=.048+.206*cos(a)-.046*(1-v)**3+.009*cos(15*a)*(1-v)**4
    return [(.255+d)*sin(a),y+d*cos(a),-.203+.341*v+.19*(1-cos(a))*(1-v)]
  }
  patch(blue,32,8,cap)
  patch(iron,32,5,(u,v)=>cap(u,v,-.012),true)
  patch(edge,32,3,(u,v)=>cap(u,0,-.013+.017*v))
  patch(edge,32,3,(u,v)=>cap(u,.065*v,.004+.004*sin(v*PI)))
  for(const s of [0,1])patch(edge,2,8,(u,v)=>cap(s*.975+u*.025,v,.004))
  patch(edge,4,8,(u,v)=>cap(.5+(u-.5)*Math.max(.001,Math.min(.103,v*.48)),.125+.74*v,.006+.002*sin(PI*u)))
  return group
}
