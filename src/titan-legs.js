import * as T from 'three'

const {PI,sin,cos,abs,sqrt,max,min}=Math
const mix=(a,b,f)=>a+(b-a)*f
const clamp=v=>max(0,min(1,v))
const V=T.Vector3
const up=new V(0,1,0)

// All parts share one bind space. The inner hardware remains exposed in the
// cut-outs so the knee, ankle and toes can pivot independently of the casing.
export function titanLegs({armor,trim,metal,dark,blue,ivory,steel,onyx}){
  const shell=onyx?armor:0x343245
  const gold=trim, bronze=onyx?0x80502e:0x895338, recess=0x121215
  const parts={},materials=new Map()
  const group=id=>parts[id]=new T.Group()
  let g=group('hip')
  const mesh=(c,geo,p)=>{
    if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c}))
    const m=new T.Mesh(geo,materials.get(c))
    if(p)m.position.set(...p)
    g.add(m)
    return m
  }
  const rod=(c,a,b,r,n=10,top=r)=>{
    const p=new V(...a),q=new V(...b),d=q.clone().sub(p)
    const m=mesh(c,new T.CylinderGeometry(top,r,d.length(),n))
    m.position.lerpVectors(p,q,.5)
    m.quaternion.setFromUnitVectors(up,d.normalize())
    return m
  }
  const pin=(p,r=.008,c=gold)=>mesh(c,new T.IcosahedronGeometry(r,0),p)
  const box=(c,p,x,y,z,ry=0)=>{
    const b=mesh(c,new T.BoxGeometry(x,y,z),p)
    b.rotation.y=ry
    return b
  }
  const patch=(c,n,h,fun,flip=false)=>{
    const xyz=[],idx=[]
    for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
      const k=xyz.length/3
      xyz.push(...fun(i/n,j/h))
      if(i<n && j<h)idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(flip?idx.reverse():idx)
    geo.computeVertexNormals()
    mesh(c,geo)
  }
  // Chamfered borders follow each plate, including the curved re-entrant notches.
  function rim(F,n,m,inset=.038){
    for(const s of [0,1]){
      patch(gold,n,1,(u,t)=>F(u,mix(s,s?1-inset:inset,t),.009-t*.007),!!s)
      patch(bronze,n,1,(u,t)=>F(u,s,mix(-.021,.009,t)),!s)
      patch(gold,1,m,(t,v)=>F(mix(s,s?.961:.039,t),v,.009-t*.007),!!s)
      patch(bronze,1,m,(t,v)=>F(s,v,mix(-.021,.009,t)),!!s)
      for(const v of [.055,.29,.7,.95])pin(F(s?.986:.014,v,.007),.0075)
    }
    patch(dark,n,2,(u,v)=>F(u,v,-.02),true)
  }
  function cross(F,u,v,w,h){
    for(const s of [-1,1]){
      patch(gold,2,1,(i,j)=>F(u+(i-.5)*w*(1-.955*j),v+s*h*j,.006+.012*(1-abs(i*2-1))*(1-j)),s<0)
      patch(gold,1,2,(i,j)=>F(u+s*w*1.6*i,v+(j-.5)*.117*(1-.975*i),.007+.01*(1-abs(j*2-1))*(1-i)),s<0)
    }
    pin(F(u,v,.018),.012,bronze)
  }
  // Torque box, socket and tapering double fauld.
  rod(dark,[0,1.257,0],[0,1.568,0],.154,20,.211)
  for(const [y,r,m] of [[1.492,.202,steel],[1.455,.194,metal],[1.246,.156,bronze]])
    rod(m,[0,y,0],[0,y+.03,0],r,20)
  rod(steel,[-.365,1.365,0],[.365,1.365,0],.123,20)
  for(const sign of [-1,1]){
    for(const z of [-.123,.123])for(const y of [1.237,1.38]){
      rod(metal,[0,y,z],[sign*.329,y+.015,z],.019)
      rod(bronze,[sign*.167,y,z],[sign*.214,y,z],.028)
    }
    for(let i=0;i<6;i++){
      const x=sign*(.134+i*.024)
      rod(i%2?dark:metal,[x,1.365,0],[x+.019*sign,1.365,0],i%2?.135:.142,16)
    }
    const hose=new T.CubicBezierCurve3(new V(.123*sign,1.275,0),new V(.113*sign,1.036,0),
      new V(.265*sign,1.043,0),new V(.278*sign,1.229,0))
    mesh(steel,new T.TubeGeometry(hose,14,.011,6,false))
  }
  for(let layer=0;layer<2;layer++){
    const F=(u,v,d=0)=>{
      const a=2*u-1,t=abs(a)
      const w=layer?.074+.018*v:.093+.055*v
      const y=layer?1.075+.036*t*t+.171*v:1.195+.029*t**6+.275*v-.062*(1-sqrt(max(0,1-t*t)))*v
      return [w*a,y,(layer?-.184:-.226)-.033*v+.05*t*t-d]
    }
    patch(layer?shell:armor,14,6,F)
    rim(F,14,6)
    if(!layer){
      cross(F,.5,.22,.1,.188)
      for(const s of [-1,1])for(let j=0;j<8;j++){
        rod(gold,F(.5+s*.02*j,.79+.009*j,.005),F(.5+s*.027*j,.87+.014*j,.007),.009,6)
      }
    }
  }
  for(const s of [-1,1]){
    const id=s===1?'R':'L',x=s*.348
    g=group('thigh'+id)
    const axle=(c,a,b,r,y,z)=>rod(c,[x+s*a,y,z],[x+s*b,y,z],r,16)
    axle(dark,-.117,.12,.159,1.365,0)
    axle(metal,.04,.11,.167,1.365,0)
    axle(steel,.113,.13,.128,1.365,0)
    axle(bronze,.129,.14,.085,1.365,0)
    axle(dark,.14,.156,.062,1.365,0)
    axle(gold,.156,.176,.039,1.365,0)
    for(let j=0;j<21;j++){
      const a=j*2*PI/21
      box(steel,[x+s*.015,1.365+.162*cos(a),.162*sin(a)],.036,.015,.03).rotation.x=a
    }
    rod(dark,[x,.8,-.065],[x,1.35,0],.087,14,.125)
    for(const d of [-1,1]){
      rod(metal,[x+d*.079,.815,-.046],[x+d*.079,1.334,.014],.048)
      rod(steel,[x+d*.076,.824,-.006],[x+d*.076,1.13,.109],.027)
      rod(dark,[x+d*.076,1.019,.069],[x+d*.076,1.285,.132],.043)
      rod(bronze,[x+d*.076,1.011,.06],[x+d*.076,1.042,.073],.048)
    }
    const thigh=(u,v,d=0)=>{
      const a=(u-.5)*2.77+.15*s
      const y=.897+.454*v-.137*clamp((abs(u-.5)-.287)*4.7)**.44*v**3
      const r=.147+.046*v+d
      return [x+r*sin(a),y,-.053+.044*v-r*cos(a)]
    }
    patch(shell,20,7,thigh)
    rim(thigh,20,7)
    patch(gold,4,7,(u,v)=>thigh(.5+(u-.5)*.052,.27+.7*v,.006+.004*sin(PI*u)))
    for(let row=0;row<2;row++){
      const w=row?.124:.196
      patch(gold,12,2,(u,v)=>thigh(.5+(2*u-1)*w,.872-.08*row+v*.033-.015*abs(u*2-1),.008+.004*sin(v*PI)))
      pin(thigh(.5,.892-row*.08,.017),.012,bronze)
    }
    patch(gold,2,2,(u,v)=>thigh(.5+(2*u-1)*(.003+.043*sin(v*PI)),.135+v*.214,.01+.007*sin(u*PI)))
    // Fine white runes down the outside of the black thigh.
    if(onyx){
      const glyphs=[[[0,1],[1,1],[.5,0],[0,1]],[[.5,0],[.5,1],[1,.83],[0,.68],[.82,.32]],[[0,.28],[.72,0],[1,.53],[.52,1],[.32,.15]]]
      glyphs.forEach((line,i)=>{
        const p=([a,b])=>thigh(.5+s*(.158+a*.116),.714-.195*i-b*.132,.003)
        for(let j=1;j<line.length;j++)rod(0xc9eff3,p(line[j-1]),p(line[j]),.0026,5)
      })
    }

    g=group('shin'+id)
    axle(steel,-.131,.131,.112,.782,-.065)
    for(const d of [-1,1]){
      axle(dark,d*.113,d*.137,.099,.782,-.065)
      axle(bronze,d*.138,d*.155,.069,.782,-.065)
      axle(metal,d*.155,d*.17,.047,.782,-.065)
    }
    rod(dark,[x,.171,0],[x,.763,-.059],.109,16,.089)
    // Scalloped knee buckler. The painted checkers share its domed surface.
    const knee=(u,v,d=0)=>{
      const a=u*2-1,b=v*2-1,t=abs(a)
      const w=.087+.063*sin(PI*v)**.55
      return [x+w*a,.779+.126*b-.03*t**4*b,-.249+.067*t*t+.023*b*b-d]
    }
    rod(dark,[x,.784,-.116],[x,.784,-.207],.092,14)
    if(!onyx&&s<0){
      for(let i=0;i<5;i++)for(let j=0;j<5;j++)
        patch((i+j)%2?ivory:0x166381,3,3,(u,v)=>knee((u+i)/5,(v+j)/5))
    }else patch(onyx?shell:armor,14,14,knee)
    rim(knee,14,14)
    patch(gold,4,14,(u,v)=>knee(.5+(u-.5)*.097,v,.006+.007*sin(PI*u)))
    for(const v of [.083,.34,.66,.924]){
      pin(knee(.5,v,.01),.021)
      pin(knee(.5,v,.026),.009,bronze)
    }

    // Four panels wrap the lower leg. Each opening frames a separate ram.
    for(let i=0;i<4;i++){
      const a=i*PI/2
      const polar=(r,y,z=0)=>[x+r*sin(a),y,z-r*cos(a)]
      rod(steel,polar(.18,.149),polar(.089,.645,-.045),.031)
      rod(shell,polar(.163,.228),polar(.116,.493,-.031),.067,12,.057)
      for(const h of [.208,.233,.444])rod(h===.233?bronze:gold,polar(.208-.19*h,h,-.04*h),polar(.205-.19*h,h+.014,-.04*h),.069,14)
      rod(gold,polar(.234,.244),polar(.179,.416,-.024),.01,6)
      const point=(t,y,d=0)=>{
        const r=.334-y*.188+d
        return [x+r*sin(t),y,.014-.088*y-r*cos(t)]
      }
      const panel=(u,v,d=0)=>{
        const t=u*PI/2+a
        const l=abs(2*u-1)
        const low=.116+.027*(1-l)**4+.284*clamp((l-.493)*1.98)**.285
        const high=.739-.154*clamp((cos(t)-.81)/.19)**.39-.023*(1-l)**4
        return point(t,mix(low,high,v),d)
      }
      patch(shell,24,5,panel)
      rim(panel,24,6,.026)
      if(!onyx){
        for(const h of [.289,.538]){
          const A=24
          for(let j=0;j<A;j++){
            // Clip diagonal heraldry to the actual arch edge.
            const band=(u,v)=>{
              const w=(j+u)/A,t=w*PI/2+a
              const y=h+.068*v+.128*sin(t+.44)
              const lo=panel(w,0)[1]+.019,hi=panel(w,1)[1]-.017
              return point(t,max(lo,min(hi,y))+.00001*v,.003)
            }
            if([0,.5,1].some(u=>band(u,1)[1]-band(u,0)[1]>.002))
              patch(ivory,1,1,band)
          }
        }
      }
      cross(panel,.5,.148,.081,.127)
      patch(gold,2,2,(u,v)=>panel(.5+(.002+.039*(1-v))*(2*u-1),.16+.232*v,.006+.008*sin(u*PI)))
      for(const v of [.022,.078,.915,.974])pin(panel(.5,v,.005))
      if((s>0&&i!==0)||(s<0&&i!==3))continue
      if(onyx){
        // Inlaid compass and two vertically arranged glyphs.
        const rune=(u,v)=>point(s*(.572+u*.115),.524+v*.027,.004)
        const lines=[
          Array.from({length:13},(_,j)=>[cos(j*PI/6),sin(j*PI/6)]),
          [[-1.25,0],[1.25,0]],[[0,1.25],[0,-1.25]],
          [[-.77,-2.05],[.67,-1.81],[.73,-2.55],[0,-2.82],[0,-3.9]],
          [[-.57,-3.52],[.59,-3.25]],
          [[-.82,-4.68],[.14,-6.3],[.81,-4.32]],[[-.69,-5.58],[.89,-5.26]]
        ]
        for(const line of lines)for(let k=1;k<line.length;k++)
          rod(0xc0dee6,rune(...line[k-1]),rune(...line[k]),.0024,6)
      }
      const vent=(u,v,d=0)=>point(a+(i===0?.84:.73)+(u-.5)*.56,.565+v*.127,d)
      patch(gold,8,2,(u,v)=>vent(u,v,.007))
      for(let j=0;j<5;j++)patch(recess,7,1,(u,v)=>vent(.115+.77*u,.136+.161*j+.087*v,.01))
    }
    for(const a of [0,PI]){
      const p=(r,y)=>[x,y,.014-.088*y-r*cos(a)]
      rod(gold,p(.213,.531),p(.24,.531),.047,8)
      rod(bronze,p(.241,.531),p(.246,.531),.027,10)
      pin(p(.247,.531),.017)
    }
    g=group('foot'+id)
    rod(dark,[x,.014,0],[x,.196,0],.159,16,.115)
    rod(metal,[x,.06,0],[x,.124,0],.169,16,.146)
    for(let i=0;i<4;i++){
      const a=PI*i/2
      const toe=(w,h,r)=>[x+w*cos(a)+r*sin(a),h,w*sin(a)-r*cos(a)]
      const L=i%2?.339:.366
      const sole=[[-.08,.104],[-.106,.182],[-.093,L-.025],[-.072,L],[.072,L],[.093,L-.025],[.106,.182],[.08,.104],[-.08,.104]]
      patch(recess,1,3,(u,v)=>{
        const [w,r]=sole[v*3]
        return toe((u*2-1)*abs(w)*.94,0,r-.0048)
      })
      const levels=[[0,.94,0],[.014,1,0],[.033,1,0],[.042,.955,0],[.068,.925,.044],[.092,.77,.077]]
      for(let k=0;k<5;k++){
        patch([recess,bronze,gold,steel,metal][k],8,1,(u,v)=>{
          const [h,f,l]=levels[k+v], [w,r]=sole[Math.round(u*8)]
          return toe(w*f,h+l*(1-(r-.104)/(L-.104)),r-((1-f)*.08))
        })
      }
      patch(dark,1,3,(u,v)=>{
        const [w,r]=sole[v*3]
        return toe((u*2-1)*abs(w)*.77,.092+.077*(1-(r-.104)/(L-.104)),r-.0184)
      },true)
      for(let j=-2;j<=2;j++){
        const w=j*.029
        const b=box(j===0?steel:metal,toe(w,.111,(L+.133)/2),.023,.023,L-.124,-a)
        b.rotateX(-.313)
        box(bronze,toe(w,.049,L-.009),.022,.068,.019,-a)
      }
    }
  }
  g=group('banner')
  if(!onyx){
    const red=0x823033
    for(const s of [-1,1]){
      rod(gold,[s*.082,1.23,-.19],[s*.182,1.022,-.345],.005,6)
      pin([s*.233,1.022,-.345],.013)
    }
    rod(bronze,[-.233,1.022,-.345],[.233,1.022,-.345],.007,8)
    const cloth=(u,v,d=0)=>{
      const a=u*2-1
      return [.147*a+.018*sin(5*v),.3+.722*v+.096*abs(a)*(1-v),-.345-.013*sin(a*6+v*6)-d]
    }
    patch(blue,20,12,cloth,true)
    patch(blue,20,12,cloth)
    for(let j=0;j<9;j++)for(let i=0;i<12;i++){
      const c=(i+j)%2?ivory:i+j>9?0xb78b34:blue
      patch(c,1,1,(u,v)=>cloth((i+u)/12,.117+(j+v)*.037,.004))
    }
    for(const [c,y,h] of [[ivory,.45,.186],[red,.531,.048],[red,.741,.014],[red,.798,.014],[red,.853,.014],[red,0,.104]])
      patch(c,20,2,(u,v)=>cloth(u,y+h*v,c===red?.007:.003))
    cross(cloth,.5,.808,.17,.114)
    for(const s of [-1,1]){
      const tail=(u,v,d=0)=>[s*.205+.019*(u*2-1),.609+.407*v+.056*abs(2*u-1)*(1-v),-.345+.009*sin(6*v)-d]
      for(const rev of [true,false])patch(blue,2,8,tail,rev)
      for(let j=0;j<9;j++)patch(ivory,2,1,(u,v)=>tail(.11+.78*u,.138+j*.09+.023*v+.022*abs(u*2-1),.003))
    }
  }
  return parts
}
