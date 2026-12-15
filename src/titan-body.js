// The vaulted carapace is a single parametric skin on each side. Its inlays,
// panel seams, raised sunburst, screws and gilded returns follow the same loft.
import * as T from 'three'
import {tools} from './plates.js'

const {PI,abs,pow,sin,cos}=Math
const soot=0x121318, iron=0x35343a, bronze=0x926038, gold=0xe8b66d
const sides=[-1,1]
export function titanBody(style){
  const {onyx,armor,trim,blue,ivory,steel,metal,dark}=style
  const hull=onyx?armor:blue
  const g=new T.Group(),{mesh,box,tube,cable,shell,seal,sphere,ring}=tools(g)
  function skin(c,nu,nv,map,flip=false){
    const vertices=[],index=[],cols=nu+1
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      vertices.push(...map(i/nu,j/nv))
      if(i===nu||j===nv)continue
      const a=cols*j+i,b=a+cols
      if(flip)index.push(a,a+1,b,b,a+1,b+1)
      else index.push(a,b,a+1,b,b+1,a+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    mesh(c,geo)
  }
  // Faceted plates with a bevelled rim, viewed from the front.
  function shield(points,c,z,rim=trim,bulge=.025,edge=.87){
    const mid=[0,0]
    for(const p of points){mid[0]+=p[0]/points.length;mid[1]+=p[1]/points.length}
    const at=(p,k,d)=>[mid[0]+(p[0]-mid[0])*k,mid[1]+(p[1]-mid[1])*k,z+(p[2]||0)*k-d]
    function face(a,b,d,c){
      const v=new T.Vector3(...b).sub(new T.Vector3(...a)),w=new T.Vector3(...d).sub(new T.Vector3(...a))
      const q=new T.BufferGeometry()
      q.setAttribute('position',new T.Float32BufferAttribute(v.cross(w).z>0?[...a,...d,...b]:[...a,...b,...d],3))
      q.computeVertexNormals();mesh(c,q)
    }
    for(const [i,a] of points.entries()){
      const b=points[(i+1)%points.length]
      face(at(a,edge,.005),at(b,edge,.005),at(a,0,bulge),c)
      for(const [r1,d1,r2,d2,col] of [[1,0,.97,.012,rim],[.97,.012,edge,.01,rim],[edge,.01,edge,.004,bronze]]){
        face(at(a,r1,d1),at(b,r1,d1),at(b,r2,d2),col)
        face(at(a,r1,d1),at(b,r2,d2),at(a,r2,d2),col)
      }
      sphere(gold,...at(a,.94,.013),.007,.007,.007,5)
    }
  }
  function roof(s){
    // v=0 is the low lip over the arm and v=.5 the flat mounting deck.
    function plate(u,v,d=0){
      const z=2*v-1,a=abs(z)
      const scallop=.013*cos(4*PI*u)*pow(a,6)
      const edge=pow(u,3.8),p=pow(a,2.36)
      return [
        s*(.263+.931*u+.076*edge-.066*p*u+.011*cos(PI*v)*sin(2*PI*u)+d*edge),
        2.615-.054*u-.54*p-.393*edge*(1-.74*p)+.046*pow(a,13)+scallop+d*(1-.39*p),
        .032+z*(.651-.108*edge+.046*sin(PI*u)+d)
      ]
    }
    skin(armor,24,32,(u,v)=>plate(u,v),s<0)
    skin(iron,14,20,(u,v)=>plate(u,v,-.07),s>0)
    for(const a of [0,1]){
      skin(bronze,24,1,(u,v)=>plate(u,a,-v*.07),s<0?!!a:!a)
      skin(bronze,1,32,(u,v)=>plate(a,v,-u*.07),s<0?!!a:!a)
    }
    // Arched cuts, raised borders and sheets of dark painted steel.
    function strip(c,u,v,w,h,d=.009,n=12){
      skin(c,Math.abs(w)>Math.abs(h)?n:1,Math.abs(h)>=Math.abs(w)?n:1,(i,j)=>plate(u+i*w,v+j*h,d),s<0)
    }
    strip(onyx?0x26252b:0x282831,.79,0,.175,1,.006,32)
    for(const u of [0,.769,.965])strip(trim,u,0,.034,1,.012,32)
    for(const u of [.258,.558])strip(onyx?0x514949:0x855421,u,0,.0035,1,.005,32)
    for(const v of [0,.979])strip(trim,0,v,1,.021,.014,32)
    strip(bronze,0,.022,1,.005,.009,24)
    strip(trim,0,.416,1,.024,.011,24)
    for(const v of [.01,.987,.429])for(let i=0;i<17;i++){
      const p=plate((i+.5)/17,v,.018)
      sphere(i%4===0?gold:bronze,...p,.007,.007,.007,5)
    }
    for(const u of [.014,.786,.981])for(let i=0;i<13;i++)
      sphere(gold,...plate(u,.043+.077*i,.015),.007,.007,.007,5)
    // Small tapered inlay set into the curved plate.
    function line(c,u1,v1,u2,v2,w,d=.022,tip=1){
      const dx=u2-u1,dz=v2-v1,n=Math.hypot(dx,dz)
      skin(c,1,7,(a,b)=>{
        const k=(a-.5)*w*(1+b*(tip-1))/n
        return plate(u1+dx*b+dz*k,v1+dz*b-dx*k,d)
      },s<0)
    }
    const u=.633,v=.17
    for(let j=0;j<9;j++){
      const a=(j-4)*.66,r=[.149,.216,.308,.222,.135,.141,.157,.162,.197][j]
      const dx=-cos(a)*r,dv=sin(a)*r*.676
      line(trim,u,v,u+dx*.75,v+dv*.75,.022,.026,.92)
      line(trim,u+dx*.70,v+dv*.70,u+dx,v+dv,.054,.027,.02)
    }
    const pin=plate(u,v,.027)
    sphere(trim,...pin,.056,.032,.049,12)
    sphere(bronze,...plate(u,v,.054),.022,.021,.021,9)
    if(onyx){
      // Gold quarter arch around the lower inside of each shoulder.
      let p=[.04,.128]
      for(let j=0;j<=10;j++){
        const q=[.172+.207*sin(j*PI/20),.009+.118*cos(j*PI/20)]
        line(trim,...p,...q,.019,.017)
        p=q
      }
      line(trim,.161,.009,.161,.128,.019)
      sphere(bronze,...plate(.161,.123,.026),.049,.049,.038,12)
      sphere(gold,...plate(.161,.121,.046),.032,.033,.032,9)
      for(let j=0;j<3;j++){
        const v=.164+j*.047,ink=s>0?0xc1c9cd:0x54cde5
        line(ink,.157,v-.015,.157,v+.017,.004,.017)
        line(ink,.13,v+.009,.176,v-.007,.005,.018)
        line(ink,.135,v-.01,.176,v+.011,.004,.019)
      }
    }else{
      // Heraldic heater shields suspended above the cheek guards.
      const x=s*.527, y=2.009
      box(iron,x,y+.023,-.578,.142,.211,.167,.02)
      box(trim,x,y+.118,-.645,.188,.033,.095,.007)
      const pts=[[-.11,.145],[-.049,.14],[0,.159],[.049,.14],[.11,.145],[.096,.084],[.11,.042],[.086,-.073],[0,-.153],[-.086,-.073],[-.11,.042],[-.096,.084]]
      shield(pts.map(([a,b])=>[a+x,b+y,abs(a)*.188]),s>0?ivory:blue,-.675,trim,.026,.855)
      const crest=s>0?blue:gold
      for(let j=0;j<4;j++){
        const a=j*PI/2
        box(crest,x+sin(a)*.043,y+.018+cos(a)*.043,-.704,.016,.07,.008,0,0,0,-a)
        sphere(crest,x+sin(a)*.069,y+.018+cos(a)*.069,-.706,.014,.014,.008,6)
      }
      seal(bronze,x,y+.018,-.715,.021,.021,8)
    }
    for(let i=0;i<7;i++){
      const z=-.19+i*.061
      box(iron,s*1.198,2.139,z,.034,.135,.04,0,.21,0,-s*.41)
    }
  }
  // Heavy rotary waist, separate segmented chest, central recessed cavity.
  for(const [y,r,h,c] of [[1.5,.309,.092,iron],[1.535,.337,.039,steel],[1.557,.357,.03,soot],[1.58,.369,.036,metal],[1.638,.366,.103,iron]]){
    tube(c,[0,y-h/2,0],[0,y+h/2,0],r,r,36)
  }
  for(let j=0;j<26;j++){
    const a=2*PI*j/26
    box(steel,.37*sin(a),1.576,.37*cos(a),.024,.046,.022,0,0,a)
  }
  shell(iron,[[1.603,.333,.29],[1.647,.499,.33],[1.837,.632,.416],[2.187,.75,.434],[2.387,.668,.45],[2.534,.499,.432],[2.583,.47,.43],[2.591,.01,.01]],32)
  box(dark,0,2.263,.059,1.683,.404,.824,.108)
  box(dark,0,2.467,.071,.96,.235,.772,.073)
  seal(soot,0,2.007,-.437,.314,.093,40)
  ring(bronze,0,2.007,-.491,.272,.028,40)
  // Concentric half-barrel vault with a recessed strip on the crown.
  function arch(c,r0,r1,z0,z1,lo=-1.49,hi=1.49,n=36){
    skin(c,n,1,(u,v)=>{
      const a=lo+(hi-lo)*u,r=r0+v*(r1-r0)
      return [sin(a)*r,2.018+cos(a)*r,z0+(z1-z0)*v]
    })
  }
  arch(soot,.281,.281,-.436,-.661)
  arch(trim,.281,.324,-.661,-.672)
  arch(gold,.324,.35,-.672,-.652)
  arch(hull,.35,.469,-.652,-.154)
  arch(trim,.355,.365,-.649,-.617)
  arch(trim,.421,.43,-.379,-.346)
  arch(trim,.356,.467,-.651,-.184,-.186,.186,9)
  for(let j=-10;j<=10;j++)sphere(gold,sin(j*.139)*.31,2.018+cos(j*.139)*.31,-.674,.008,.008,.008,5)
  // Paired grille stacks, with iron hoops and separate horizontal blades.
  for(const s of sides){
    roof(s)
    const x=.237*s
    box(iron,x,2.611,-.166,.226,.409,.574,.042,-.219)
    box(hull,x,2.61,-.424,.235,.366,.069,.023,.266)
    for(const a of [-1,1])box(trim,x+a*.106,2.619,-.459,.019,.351,.023,0,.28)
    for(const y of [2.543,2.707]){
      const z=-.49+(y-2.54)*.299
      seal(trim,x,y,z,.091,.053,12)
      seal(soot,x,y,z-.03,.076,.025,18)
      ring(gold,x,y,z-.043,.073,.008,18)
      for(let j=-2;j<=2;j++)box(metal,x,y+j*.022,z-.044,.122-.009*j*j,.009,.012)
    }
    for(let j=0;j<7;j++)box(steel,x,2.79,.047-j*.057,.196,.051,.027)
    tube(iron,[.545*s,2.04,0],[.899*s,2.04,0],.204,.182,18)
    seal(iron,s*.381,1.604,-.14,.136,.376)
    seal(steel,s*.381,1.604,-.359,.112,.078,12)
    seal(soot,s*.381,1.604,-.408,.088,.029,16)
    seal(metal,s*.381,1.604,-.436,.061,.051,8)
    for(let i=0;i<10;i++){
      const a=i*PI/5
      box(iron,s*.381+.107*sin(a),1.604+.107*cos(a),-.399,.032,.04,.038,0,0,0,-a)
    }
    shield([[.234,1.84,.014],[.342,2.083,.046],[.531,2.132,.102],[.612,1.956,.118],[.511,1.746,.071],[.364,1.682,.024],[.285,1.718,.016]].map(([x,y,z])=>[s*x,y,z]),hull,-.493,trim,.018,.934)
    for(const j of [0,1]){
      cable(soot,[[s*(.378+j*.087),1.904,-.213],[s*(.578+j*.065),1.836,-.181],[s*(.667+j*.045),1.993,-.15],[s*.69,2.202,-.153]],.031,10,j?bronze:metal)
    }
    // Matching housings on the back, exposed pipes and tall cooling vanes.
    box(steel,.448*s,2.049,.446,.346,.646,.324,.04)
    box(hull,.448*s,2.09,.554,.329,.526,.176,.039)
    box(soot,.448*s,2.075,.652,.27,.37,.039)
    for(let j=0;j<9;j++)box(j===0||j===8?trim:iron,.448*s,1.896+j*.045,.687,.289,.025,.075,0,-.2)
    for(const j of [0,1]){
      const x=s*(.144+j*.113)
      tube(iron,[x,1.712,.458],[x,2.539,.458],.051,.05,12)
      for(const y of [1.748,1.972,2.372,2.487])tube(bronze,[x,y,.458],[x,y+.047,.458],.065,.065,12)
    }
    tube(steel,[.37*s,1.667,.287],[.633*s,2.187,.349],.068,.049)
  }
  box(iron,0,2.683,-.109,.266,.189,.633,.031)
  for(let i=-3;i<=3;i++)box(i%2?bronze:steel,i*.033,2.689,-.43,.016,.143,.032,0,-.154)
  shield([[-.171,1.752],[0,1.705],[.171,1.752],[.255,1.681],[0,1.558],[-.255,1.681]],hull,-.431,trim,.034,.885)
  return g
}
