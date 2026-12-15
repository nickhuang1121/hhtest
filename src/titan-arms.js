import * as T from 'three'

const V=T.Vector3,up=new V(0,1,0), sides=[-1,1]
const {sin,cos,PI}=Math
const shadow=0x0b0c11,iron=0x343439,brass=0x9c6737,rust=0x692d1e

export function titanArms(style){
  const {armor,trim,metal,dark,light,blue,steel,onyx}=style
  const enamel=onyx?armor:blue
  const materials=new Map()
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group()
    g.position.set(x,y,z)
    if(parent)parent.add(g)
    return g
  }
  function part(g,c,geo,x=0,y=0,z=0,emission=0){
    const id=c+'/'+emission
    if(!materials.has(id))materials.set(id,new T.MeshStandardMaterial({
      color:c,metalness:c===enamel?.45:.73,roughness:.39,emissive:emission,emissiveIntensity:1.6
    }))
    const m=new T.Mesh(geo,materials.get(id))
    m.position.set(x,y,z)
    g.add(m)
    return m
  }
  function box(g,c,x,y,z,w,h,d,tilt=0){
    const m=part(g,c,new T.BoxGeometry(w,h,d),x,y,z)
    m.rotation.x=tilt
    return m
  }
  function pin(g,c,x,y,z,r=.011){
    return part(g,c,new T.IcosahedronGeometry(r),x,y,z)
  }
  function bar(g,c,a,b,r,r2=r,n=10){
    const p=new V(...a),q=new V(...b),axis=q.clone().sub(p)
    const m=part(g,c,new T.CylinderGeometry(r2,r,axis.length(),n))
    m.position.lerpVectors(p,q,.5)
    m.quaternion.setFromUnitVectors(up,axis.normalize())
    return m
  }
  function cable(g,c,p,r=.014,n=9){
    const path=new T.CatmullRomCurve3(p.map(v=>new V(...v)))
    part(g,c,new T.TubeGeometry(path,n,r,6,false))
    return path
  }
  // Profiles follow the local -Z axis, with t increasing toward the front.
  function turning(g,c,x,y,profile,n=14){
    const geo=new T.LatheGeometry(profile.map(([t,r])=>new T.Vector2(r,t)),n)
    geo.normalizeNormals()
    return part(g,c,geo,x,y).rotateX(-PI/2)
  }
  function ring(g,c,x,y,t,r,h,n=12){
    return turning(g,c,x,y,[[t-h*.5,r*.84],[t-h*.35,r],[t+h*.35,r],[t+h*.5,r*.84]],n)
  }
  function inlay(g,x,y,t,r,lit=false){
    const m=part(g,lit?dark:shadow,new T.CircleGeometry(r,12),x,y,-t,lit?light:0)
    m.rotation.y=PI
  }
  // Fluted half-shells have a separate edge return and a raised metal lip.
  function shell(g,c,rows,span=1.64,n=14){
    function strip(tint,profile){
      const pos=[],idx=[]
      for(const [k,[t,w,h,y=0,cut=0]] of profile.entries()){
        for(let i=0;i<=n;i++){
          const a=(2*i/n-1)*span
          pos.push(w*sin(a),y+h*cos(a),-t+cut*sin(a)**2)
          if(i&&k){
            const j=k*(n+1)+i
            idx.push(j-n-2,j-n-1,j-1,j-1,j-n-1,j)
          }
        }
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      part(g,tint,geo)
    }
    strip(c,rows)
    const offset=([t,w,h,y,cut],dt,dr)=>[t+dt,w+dr,h+dr,y,cut]
    for(const s of sides){
      const row=rows[s<0?0:rows.length-1]
      const border=[offset(row,-s*.017,.003),offset(row,0,.007),offset(row,s*.009,.002),offset(row,s*.006,-.023)]
      strip(trim,s===1?border:border.reverse())
      const rail=rows.map(([t,w,h,y=0,cut=0])=>[s*w*sin(span),y+h*cos(span),-t+cut*sin(span)**2])
      cable(g,trim,rail,.011,rows.length*2)
      for(const p of rail.slice(1))pin(g,brass,...p,.014)
    }
  }
  function crown(s){
    const g=group(),a=group(g,s*.576,2.645,.085)
    bar(a,iron,[0,-.096,0],[0,.105,0],.155,.144,16)
    for(const y of [-.04,.04])bar(a,metal,[0,y,0],[0,y+.026,0],.159,.159,16)
    for(const side of sides){
      const x=side*.127
      bar(a,iron,[x,.023,.048],[x,.189,-.044],.085,.066)
      bar(a,steel,[x,.064,-.031],[x,.128,-.23],.032,.029)
      pin(a,trim,x,.128,-.231,.041)
    }
    const p=group(a,0,.241,0)
    box(p,iron,0,0,.093,.385,.207,.486)
    for(let j=0;j<6;j++)box(p,steel,0,-.037,.226+j*.026,.361,.168,.012)
    for(const x of [-.19,.19]){
      bar(p,metal,[x*.8,-.077,-.017],[x,-.096,.256],.034,.042)
      bar(p,trim,[x,-.096,.257],[x,-.157,.169],.026)
      cable(p,rust,[[x,-.119,.21],[x,-.177,.046],[x,-.159,-.083],[x,-.079,-.14]],.019)
    }
    shell(p,enamel,[[-.321,.197,.114,.018],[-.19,.234,.175,.011],[.006,.245,.216],[.133,.24,.213],[.41,.227,.181,0,.123]],1.76)
    box(p,brass,0,.211,-.067,.105,.023,.243)
    for(let j=0;j<7;j++)bar(p,trim,[-.044,.227,.024-.032*j],[.044,.227,.024-.032*j],.012,.012,6)
    for(const k of sides){
      const x=k*.235
      box(p,trim,x,.079,-.192,.021,.087,.139)
      for(let j=0;j<5;j++)box(p,shadow,x*1.05,.08,-.145-j*.025,.01,.068,.012,-.22)
      for(let j=0;j<6;j++)pin(p,trim,x,.026,.153-j*.058,.008)
    }
    for(const [x,y] of [[0,.078],[-.093,-.077],[.093,-.077]]){
      bar(p,iron,[x,y,-.066],[x,y,-.487],.087,.079,12)
      for(let j=0;j<6;j++)turning(p,j%2?steel:metal,x,y,[[.199+j*.031,.091],[.212+j*.031,.091]],10)
      ring(p,steel,x,y,.439,.097,.067)
      turning(p,metal,x,y,[[.456,.073],[.53,.064],[.874,.061],[.961,.059]],12)
      ring(p,iron,x,y,.543,.075,.035)
      ring(p,brass,x,y,.906,.073,.048)
      turning(p,steel,x,y,[[.923,.055],[.939,.067],[.96,.067],[.978,.052],[1.019,.05],[1.031,.059],[1.053,.057],[1.065,.044],[1.05,.035]],12)
      inlay(p,x,y,1.048,.038)
      inlay(p,x,y,1.049,.011,true)
    }
    for(const k of sides)bar(p,brass,[0,.069,-.905],[k*.093,-.079,-.905],.029,.028,6)
    return g
  }

  function hub(g,x,y,z,r){
    bar(g,iron,[x-r*.99,y,z],[x+r*.99,y,z],r,r,16)
    for(const k of sides){
      const at=t=>[x+r*k*t,y,z]
      bar(g,metal,at(.73),at(1.01),r*1.038,r*.96,16)
      bar(g,dark,at(1.01),at(1.075),r*.77,r*.77,12)
      bar(g,steel,at(1.075),at(1.104),r*.539,r*.498,8)
      bar(g,brass,at(1.104),at(1.17),r*.255,r*.244,6)
      for(let i=0;i<6;i++)pin(g,trim,x+r*k*1.078,y+r*.617*cos(i*PI/3),z+r*.617*sin(i*PI/3),r*.079)
    }
  }
  function arm(s){
    const g=group()
    hub(g,s*.864,2.012,-.004,.171)
    bar(g,iron,[s*.861,2.042,.01],[s*.983,1.589,-.068],.128,.097,12)
    for(const k of sides){
      bar(g,steel,[s*.91,1.988,k*.116],[s*.957,1.789,k*.111-.031],.048,.038)
      bar(g,metal,[s*.957,1.791,k*.111-.031],[s*.976,1.656,k*.108-.052],.026)
      cable(g,iron,[[s*.813,1.974,k*.107],[s*.767,1.868,k*.088],[s*.824,1.669,k*.076],[s*.963,1.639,-.065]],.029)
    }
    const cuff=group(g,s*.93,1.875,-.029)
    cuff.rotation.set(-1.395,0,s*.271,'ZXY')
    shell(cuff,enamel,[[-.163,.182,.19],[-.089,.179,.191],[.082,.138,.146],[.135,.121,.143,0,.039]],1.94)
    box(cuff,trim,0,.174,.013,.023,.011,.191,.223)
    pin(cuff,trim,0,.161,-.045,.019)
    hub(g,s*.985,1.62,-.07,.114)
    const limb=group(g,s*.985,1.62,-.07)
    if(onyx&&s===1)gauntlet(limb)
    else longPlate(limb,s)
    return g
  }
  function gauntlet(g){
    g.rotation.set(-1.407,-.104,.012,'ZXY')
    bar(g,iron,[0,0,-.027],[0,0,-.552],.104,.159,14)
    turning(g,brass,0,0,[[.12,.102],[.32,.148],[.45,.162],[.533,.157],[.539,.134]])
    for(const t of [.248,.373,.526])ring(g,trim,0,0,t,.114+t*.126,.036)
    shell(g,trim,[[.062,.106,.105,0,-.083],[.265,.154,.163],[.431,.171,.178],[.584,.152,.151,0,.072]],1.98)
    for(const k of sides){
      const x=k*.14
      bar(g,metal,[x*.677,.061,-.113],[x,.087,-.392],.021,.028)
      bar(g,brass,[x,.087,-.306],[x,.087,-.444],.034)
      pin(g,steel,x,.096,-.424,.036)
      for(let i=0;i<5;i++)pin(g,brass,x*.76,.117,-.249-i*.056)
    }
    box(g,brass,.159,-.05,-.294,.099,.177,.325,-.14)
    box(g,trim,.214,-.036,-.304,.02,.142,.243,-.14)
    for(let i=0;i<5;i++)box(g,iron,.227,-.022,-.261-i*.026,.012,.095,.011,-.26)
    for(let i=-1;i<=1;i++){
      const y=i*.089,t=.741-.038*i*i
      const a=[.094,y,-.5],b=[.134,y,-.621],c=[.068,y,-t],d=[-.062,y*.88,-t-.062],e=[-.235,y*.58,-t-.116]
      bar(g,steel,a,b,.046,.049,8)
      bar(g,trim,b,c,.061,.053,7)
      bar(g,brass,c,d,.051,.031,7)
      bar(g,metal,d,e,.032,.002,7)
      for(const [x,v,z] of [b,c]){
        bar(g,iron,[x,v-.048,z],[x,v+.048,z],.036,.036,8)
        bar(g,steel,[x,v-.051,z],[x,v+.051,z],.024,.024,8)
      }
    }
    bar(g,steel,[-.11,0,-.42],[-.195,.046,-.552],.067,.061,8)
    bar(g,metal,[-.195,.046,-.552],[-.13,.035,-.672],.062,.011,7)
    bar(g,iron,[-.195,-.017,-.552],[-.195,.112,-.552],.035,.035,8)
  }
  function longPlate(g,s){
    const short=!onyx&&s<0
    g.rotation.set(short?-.257:-.325,-s*.127,0,'YXZ')
    const p=group(g,0,-.148,0)
    bar(p,iron,[0,0,.276],[0,0,-.59],.19,.126,16)
    ring(p,steel,0,0,-.228,.203,.073)
    ring(p,brass,0,0,.188,.178,.044)
    for(const k of sides){
      const x=k*.122
      cable(p,onyx?rust:iron,[[x,-.039,.147],[x,-.177,.083],[x,-.217,-.297],[x,-.167,-.432],[x,-.089,-.472]],.023)
      for(let i=0;i<6;i++)bar(p,brass,[x,-.199,-.132-i*.033],[x,-.218,-.143-i*.033],.028,.028,7)
      bar(p,metal,[x,-.062,-.229],[x*.74,-.083,-.677],.039,.032)
      for(const t of [.312,.481,.658])ring(p,steel,x*(1.09-.534*t),-.077,t,.048,.034,8)
      pin(p,trim,x,-.085,-.461,.048)
    }
    shell(p,enamel,[[-.192,.211,.165],[-.054,.216,.173],[.139,.199,.194],[.284,.17,.176],[.598,.134,.137,0,.145]],1.914)
    for(const k of sides){
      for(let i=0;i<6;i++)box(p,metal,k*.214,.001,.131-i*.031,.011,.106,.014,.173)
    }
    if(short){
      const q=group(p,-.104,0,-.04)
      q.rotation.z=1.298
      shell(q,armor,[[-.222,.225,.134],[-.067,.226,.146],[.102,.198,.143],[.289,.164,.113,0,.099]],1.114)
      for(let i=0;i<4;i++)pin(q,trim,.086,.127,-.111+i*.072)
    }
    const end=short?.848:1.258
    turning(p,steel,0,0,[[.374,.109],[.481,.123],[.57,.106],[end-.152,.084],[end-.082,.094],[end-.021,.088],[end,.073],[end-.03,.056]],16)
    inlay(p,0,0,end-.036,.06)
    inlay(p,0,0,end-.034,.02,true)
    for(let i=0;i<(short?2:6);i++)ring(p,i%3?metal:brass,0,0,.627+.081*i,.122-.005*i,.029)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      bar(p,iron,[.113*cos(a),.113*sin(a),-.554],[.086*cos(a),.086*sin(a),-end+.114],.014,.011,6)
    }
    ring(p,onyx?trim:steel,0,0,end-.088,.109,.048)
    bar(p,iron,[0,.144,-.109],[0,.209,-.29],.037,.047)
    ring(p,brass,0,.199,.331,.052,.053)
    inlay(p,0,.199,.349,.034,true)
    if(!short){
      shell(p,enamel,[[.192,.063,.052,.143],[.321,.061,.056,.145],[.519,.058,.044,.134],[1.132,.051,.03,.088]],1.279,6)
      for(const k of sides){
        const x=k*.063
        cable(p,trim,[[x,-.105,-.644],[x,-.112,-.827],[x,-.157,-.929],[x,-.15,-1.024],[x,-.051,-1.139]],.022)
      }
      bar(p,steel,[-.074,-.117,-.812],[.074,-.117,-.812],.026)
    }
  }
  return {left:arm(-1),right:arm(1),crownL:crown(-1),crownR:crown(1)}
}
