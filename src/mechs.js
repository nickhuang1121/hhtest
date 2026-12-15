// Every rigid assembly shares one material, including its lamps. The last
// column of the texture atlas is reserved for illuminated faces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = THREE.Vector3, TAU = 2 * Math.PI, lamp = -1;
const cache = new Map(), materials = new Map();
const pigment = new Map();
const rubber = 0x12161b, iron = 0x272d32, gunmetal = 0x424952, steel = 0x79838a;
const brass=0xbf8348, gold=0xe7a94a, antique=0xa26729, paleGold=0xffdc8b;
let patina;
let unitId = 0;

function paint(hostile) {
  if (materials.has(hostile)) return materials.get(hostile);
  // A repeatable brushed and chipped finish. No image requests or canvas readback.
  if (!patina) {
    const n = 512, data = new Uint8Array(n * n * 4);
    let state = 2719;
    const rand = () => ((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296);
    const grid = Float32Array.from({length: 65536}, rand);
    function noise(x,y) {
      const i = (x|0) + (y|0) * 256, a = x%1, b = y%1;
      return (grid[i]*(1-a)+grid[i+1]*a)*(1-b)+(grid[i+256]*(1-a)+grid[i+257]*a)*b;
    }
    function pixel(x,y,v) {
      const i = (x + y * n)*4;
      data[i]=data[i+1]=data[i+2]=Math.min(255,Math.max(20,v));
      data[i+3]=255;
    }
    for(let y=0;y<n;y++) {
      const brush = rand()*8;
      for(let x=0;x<n;x++) {
        const distance = Math.min(x,y,447-x,511-y);
        const cloud = noise(x/90,y/90), dirt = noise(x/18,y/18);
        const wear = .42*noise(x/4,y/4) + .3*rand() + .28*dirt;
        let v = 168 + 46*cloud + 29*dirt + brush + 37*(rand()-.5);
        if (distance < 10 + dirt*20) v *= .79 + wear*.28;
        if (wear > .54 + Math.max(distance,0)*.016 || wear > .89) v = rand()>.39 ? 255 : 67;
        pixel(x,y,x<448?v:255);
      }
    }
    for (let i=0;i<400;i++) {
      const x=rand()*448, y=rand()*n, angle=rand()*Math.PI;
      const l=5+rand()**3*90;
      for(let j=0;j<l;j++) {
        const u=x+Math.sin(angle)*j|0,v=y+Math.cos(angle)*j|0;
        if (u>=0 && u<448 && v>0 && v<n && rand()>.23) {
          pixel(u,v-1,108+rand()*88);
          pixel(u,v,255);
        }
      }
    }
    patina = new THREE.DataTexture(data,n,n);
    patina.magFilter = THREE.LinearFilter;
    patina.minFilter = THREE.LinearMipmapLinearFilter;
    patina.generateMipmaps = true;
    patina.needsUpdate = true;
  }
  const glow = new Uint8Array(16*4);
  glow.fill(255,14*4);
  const mask = new THREE.DataTexture(glow,16,1);
  mask.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({
    vertexColors:true, metalness:.4, roughness:.74, map:patina, roughnessMap:patina,
    emissiveMap:mask, emissive:hostile?0xff260b:0x00a8f2, emissiveIntensity:1.82
  });
  materials.set(hostile,m);
  return m;
}

// Build chamfered armor plates in the bind pose, grouped by joint.
// Each plate can taper towards its base. Machined bevels catch the key light.
function assembly(x0,y0,z0) {
  const position=[], normal=[], color=[], uv=[], index=[];
  const occluders=[];
  const u=new V(), v=new V(), axis=new V(), rot=new THREE.Euler();
  const origin = new V(x0,y0,z0);
  const tex=[[0,0],[1,0],[1,1],[0,1]];
  let seed=0;
  function face(tint,a,b,c,d) {
    const count = position.length/3;
    u.subVectors(b,a); v.subVectors(c,a);
    axis.crossVectors(u,v).normalize();
    if (!pigment.has(tint)) pigment.set(tint,new THREE.Color(tint===lamp?0x252525:tint));
    const paint = pigment.get(tint), turn = (++seed)%4;
    const poly = d ? [a,b,c,d] : [a,b,c];
    for (let i=0;i<poly.length;i++) {
      const p=poly[i];
      position.push(p.x,p.y,p.z);
      normal.push(axis.x,axis.y,axis.z);
      color.push(paint.r,paint.g,paint.b);
      const [s,t] = tex[(i+turn)%4];
      if(tint===lamp) uv.push(.94,.5);
      else uv.push(.004+s*.865,.004+t*.992);
    }
    index.push(count,count+1,count+2);
    if (d) index.push(count,count+2,count+3);
  }
  function box(tint,x,y,z,w,h,d, bevel=0,rx=0,ry=0,rz=0,taper=1,bands) {
    const b=Math.min(bevel,w*.48,h*.48,d*.48), half=[w*.5,h*.5,d*.5];
    if (Math.max(w,h,d)>.12 && Math.min(w,h,d)>.035)
      occluders.push({x,y,z,r:Math.sqrt((w*h+h*d+w*d)/12)});
    const q = new THREE.Quaternion().setFromEuler(rot.set(rx,ry,rz));
    const mid = new V(x,y,z);
    // For each corner, cache the three points inset on adjacent faces.
    const corners = [];
    for(let i=0;i<8;i++) {
      const points=[];
      for(let k=0;k<(b?3:1);k++) {
        const p=new V();
        for(let j=0;j<3;j++) p.setComponent(j,((i>>j)&1?1:-1)*(half[j]-(j===k?0:b)));
        const slope = 1+(taper-1)*(.5-p.y/h);
        p.x*=slope; p.z*=slope;
        points.push(p.applyQuaternion(q).add(mid));
      }
      corners.push(points);
    }
    for(let k=0;k<3;k++) {
      const bit=1<<k, a=1<<((k+1)%3), c=1<<((k+2)%3);
      const point = i=>corners[i][b?k:0];
      face(tint,point(bit),point(bit|a),point(7),point(bit|c));
      face(tint,point(0),point(c),point(a|c),point(a));
      if (b) for(const i of [0,a,c,a|c]) {
        const L=corners[i],R=corners[i|bit],j=(k+1)%3,l=(k+2)%3;
        const same = !!(i&a) === !!(i&c);
        if (same) face(tint,L[j],L[l],R[l],R[j]);
        else face(tint,L[l],L[j],R[j],R[l]);
      }
    }
    if(b) for(let i=0;i<8;i++) {
      const [a,b,c]=corners[i];
      if([1,2,4,7].includes(i)) face(tint,a,b,c);
      else face(tint,a,c,b);
    }
    if (bands) {
      // Flush painted stripes follow the plate's bevels around the corners.
      const H=h*.5+.002, D=d*.5+.002;
      const rim=[[-H+b,-D],[H-b,-D],[H,-D+b],[H,D-b],[H-b,D],[-H+b,D]];
      for(const [ink,offset,width] of bands) {
        let left,right;
        for(const [dy,dz] of rim) {
          const z=dz*(1+(taper-1)*(.5-dy/h));
          const l=new V(offset-width*.5,dy,z).applyQuaternion(q).add(mid);
          const r=new V(offset+width*.5,dy,z).applyQuaternion(q).add(mid);
          if (left) face(ink,left,l,r,right);
          left=l;right=r;
        }
      }
    }
  }
  function tube(tint,start,end,radius,r2=radius,sides=8) {
    const a=new V(...start), b=new V(...end), dir=b.clone().sub(a).normalize();
    if(radius>.055 && a.distanceTo(b)>.05) {
      const {x,y,z}=a.clone().lerp(b,.5);
      occluders.push({x,y,z,r:(radius+r2)*.5});
    }
    const right=new V(0,1,0);
    if(Math.abs(dir.y)>.95) right.set(0,0,1);
    right.cross(dir).normalize();
    const up=dir.clone().cross(right);
    let last,prev;
    for(let j=0;j<=sides;j++) {
      const theta=TAU*(j+.5)/sides;
      const vec=right.clone().multiplyScalar(Math.cos(theta)).addScaledVector(up,Math.sin(theta));
      const p=a.clone().addScaledVector(vec,radius), q=b.clone().addScaledVector(vec,r2);
      if(j) {
        face(tint,last,p,q,prev);
        face(tint,a,p,last);
        face(tint,b,prev,q);
      }
      last=p;prev=q;
    }
  }
  function disk(tint,x,y,z,r,length=.02,sides=10) {
    tube(tint,[x,y,z-length/2],[x,y,z+length/2],r,r,sides);
  }
  function finish() {
    const g=new THREE.BufferGeometry();
    g.setIndex(index);
    for(const [key,data] of Object.entries({position,normal,color,uv})) {
      g.setAttribute(key,new THREE.Float32BufferAttribute(data,key==='uv'?2:3));
    }
    return {origin,geometry:g,occluders};
  }
  return {box,tube,disk,face,finish};
}

// Approximate the ambient light blocked by nearby plates in the neutral pose.
// Bake it once into vertex colors so recesses stay dark without a screen pass.
function shadeRecesses(parts) {
  const volumes=Object.values(parts).flatMap(p=>p.occluders);
  for(const part of Object.values(parts)) {
    const attr=part.geometry.attributes;
    const p=attr.position.array,n=attr.normal.array,c=attr.color.array;
    for(let i=0;i<p.length;i+=3) {
      const x=p[i], y=p[i+1], z=p[i+2];
      let blockage=0;
      for(const v of volumes) {
        const dx=v.x-x, dy=v.y-y, dz=v.z-z;
        const dist2=dx*dx+dy*dy+dz*dz;
        if (dist2>.49) continue;
        const cosine=dx*n[i]+dy*n[i+1]+dz*n[i+2]+.29*v.r;
        if (cosine<=0) continue;
        const size=v.r*v.r, dist=Math.sqrt(dist2);
        blockage+=cosine/(dist+.29*v.r)*size/(dist2+size)*(1-dist/.7);
      }
      const ao=Math.max(.36,1/(1+1.06*blockage));
      c[i]*=ao;c[i+1]*=ao;c[i+2]*=ao;
    }
    delete part.occluders;
  }
}

// Revolved armor plate with raised rolled edges and shallow radial fluting.
// A shallow droop on the outer edge lets the pauldrons overlap the vambraces.
function plate(part,x,z,profile,lean=0,sides=20) {
  let prev;
  for(const [y,w,d,paint,flute=0] of profile) {
    const loop=Array.from({length:sides},(_,i)=>{
      const angle=i*TAU/sides, rib=i%2?1:1+flute;
      const dx=w*Math.sin(angle)*rib;
      return new V(x+dx,y-lean*dx,z+d*Math.cos(angle)*rib);
    });
    if(prev) for(let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      part.face(paint,prev[i],prev[j],loop[j],loop[i]);
    }
    prev=loop;
  }
}

// Faceted relief, with a split solar disc above a pendant diamond. The same
// heraldry is repeated in the cape embroidery, visor and waist plates.
function sun(part,x,y,z,side,size,metal,inverted=false) {
  const point=(u,v,lift)=>{
    const dx=u*size,dy=v*size*(inverted?-1:1);
    return new V(x+dx,y+dy,z+side*(size*lift-1.16*dx*dx-.46*dy*dy));
  };
  const tri=(paint,a,b,c)=>{
    const cross=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
    if (cross*side>0) part.face(paint,a,b,c);
    else part.face(paint,a,c,b);
  };
  for(let i=-4;i<=4;i++) {
    const angle=i*.357, a=Math.sin(angle), b=Math.cos(angle);
    const left=point(a*.45-b*.066,b*.45-a*.066,.043);
    const right=point(a*.45+b*.066,b*.45+a*.066,.043);
    const peak=point(a*.56,b*.56,.113);
    const reach=i===0?1.15:i%2?.82:1;
    const tip=point(a*reach,b*reach,.034);
    tri(metal,left,peak,tip);
    tri(paleGold,peak,right,tip);
    tri(metal,left,right,peak);
  }
  for(const s of [-1,1]) {
    const a=point(s*.045,.385,.096), b=point(s*.414,0,.052);
    const c=point(s*.045,-.947,.05), d=point(s*.13,-.091,.199);
    tri(paleGold,a,b,d);tri(metal,d,c,b);tri(antique,a,d,c);
    const p=point(s*.36,-.29,.053);
    tri(metal,p,point(s*.58,-.21,.074),point(s*.28,-.68,.06));
  }
}

function pauldron(part,s,{armor,enamel,metal,hostile,boss,ornate}) {
  const x=(boss? .926 : .853)*s, z=-.029;
  const span=boss?1.13:1;
  const layers=[
    [1.87,.208,.241,iron], [1.914,.406,.444,armor],
    [1.944,.448,.492,antique],[1.981,.464,.532,metal],
    [2.003,.454,.523,paleGold],[2.018,.443,.528,rubber],
    [2.158,.453,.546,enamel],[2.254,.438,.535,enamel],
    [2.358,.407,.496,enamel],[2.373,.42,.507,antique],
    [2.395,.424,.506,metal],[2.407,.404,.482,paleGold],
    [2.50,.313,.373,armor,.049],[2.554,.18,.231,armor,.088],
    [2.571,.102,.137,metal],[2.575,.002,.002,antique]
  ];
  for(const row of layers) row[1]*=span;
  plate(part,x,z,layers,s*.28,ornate?24:14);
  for(const face of [-1,1]) {
    sun(part,x,2.162,z+face*.551,face,.175,metal,hostile);
  }
  if(ornate) {
    for(let i=0;i<12;i++) {
      const a=TAU*i/12;
      const dx=Math.sin(a)*span, dz=Math.cos(a);
      const rim=(w,h,d)=>[x+w*dx,h-s*.28*w*dx,z+dz*d];
      part.tube(antique,rim(.451,2.044,.526),rim(.477,2.044,.557),.022,.015,6);
      part.tube(metal,rim(.425,2.39,.506),rim(.331,2.507,.397),.016,.023,6);
      part.tube(metal,rim(.331,2.507,.397),rim(.179,2.574,.222),.023,.008,6);
    }
    for(const face of [-1,1]) {
      for(let i=0;i<3;i++) {
        const offset=.244+i*.045;
        const tx=x+s*offset*span,tz=z+face*(.47-.052*i);
        part.tube(metal,[tx,1.975-.016*i,tz],[tx+s*.058,2.239-.017*i,tz-face*.061],.018,.007,6);
      }
    }
    // Pointed overlapping lames cover the outside of the arm.
    for(let i=0;i<3;i++) {
      const ox=x+s*(.33*span-.015*i),oy=1.936-.119*i;
      part.box(armor,ox,oy,-.006,.143,.19,.478,.043,.02,0,s*.2,.905);
      part.box(metal,ox+s*.014,oy-.059,-.011,.151,.035,.46,.008,.02,0,s*.2,.913);
    }
  }
}

function helmet({armor,enamel,metal,hostile,boss,ornate}) {
  const h=assembly(0,2.394,-.088);
  const z=-.089;
  plate(h,0,z,[
    [2.343,.177,.196,iron],[2.396,.223,.236,metal],
    [2.497,.23,.242,armor],[2.569,.252,.271,armor],
    [2.58,.259,.278,metal],[2.613,.247,.264,rubber],
    [2.63,.269,.298,metal],[2.655,.271,.302,metal],
    [2.669,.261,.291,antique],[2.749,.226,.247,armor,.044],
    [2.803,.154,.184,armor,.061],[2.829,.015,.025,metal]
  ],0,ornate?24:12);
  for (const s of [-1,1]) {
    // Sharply raked visor, with a narrow illuminated eye slit and vent cuts.
    h.box(iron,s*.114,2.585,-.349,.231,.116,.081,.018,0,-s*.364,s*.095);
    h.box(lamp,s*.116,2.594,-.394,.228,.034,.019,0,0,-s*.364,s*.129);
    h.box(metal,s*.111,2.652,-.387,.258,.039,.062,.013,0,-s*.364,s*.143);
    h.box(armor,s*.092,2.474,-.35,.219,.201,.151,.027,-.21,-s*.473,s*.084,.733);
    h.box(metal,s*.094,2.552,-.421,.231,.023,.033,.005,-.113,-s*.46,s*.031);
    for(let i=0;i<4;i++) {
      h.box(iron,s*(.047+i*.034),2.48+i*.006,-.444+i*.017,.014,.104-i*.009,.027,0,-.16,-s*.46,-s*.043);
    }
    h.tube(antique,[s*.184,2.565,z],[s*.264,2.565,z],.127,.126,12);
    h.tube(metal,[s*.258,2.565,z],[s*.277,2.565,z],.11,.09,12);
    h.tube(armor,[s*.269,2.565,z],[s*.287,2.565,z],.067,.059,8);
    if(ornate) {
      for(let i=0;i<3;i++) {
        h.tube(metal,[s*(.174-.052*i),2.674,.121+.038*i],
          [s*(.103-.031*i),2.791,.038+.016*i],.018,.01,6);
      }
    }
  }
  h.box(metal,0,2.525,-.438,.039,.287,.052,.014,-.168,0,0,.49);
  h.box(lamp,0,2.596,.181,.243,.018,.014);
  h.box(metal,0,2.521,.168,.047,.142,.031,.009,-.213,0,0,.21);
  // Gilded sagittal comb. The commander wears a high fan of metal vanes.
  const spine=[[.172,2.635],[.161,2.736],[.071,2.811],[-.072,2.852],[-.228,2.826],[-.333,2.752],[-.385,2.644]];
  for(let i=1;i<spine.length;i++) {
    const [a,b]=spine[i-1], [c,d]=spine[i];
    h.tube(metal,[0,b,a],[0,d,c],.039,.039,8);
    if(boss) {
      h.box(enamel,0,d+.102,c,.086,.294,.176,.028,-.1+(i-2)*.28);
      h.tube(paleGold,[0,d,c],[0,d+.268,c+(3-i)*.063],.038,.013,6);
    }
  }
  if(boss) for(const s of [-1,1]) {
    for(let i=0;i<4;i++) {
      h.tube(metal,[s*.241,2.549,-.075+i*.027],[s*(.353+i*.045),3.082-i*.074,-.028+i*.081],.064,.006,6);
    }
  }
  return h.finish();
}

// A pleated half-mantle. Physical edges and stitches are part of the skin so
// that they deform with the same motion as the cloth, including the torn hem.
function mantle() {
  const cape=assembly(-.863,2.323,.498);
  function cloth(u,v) {
    const tear=Math.max(0,Math.sin(u*38+1.6)+.69*Math.sin(u*79))*Math.pow(v,8);
    const width=.475+v*.697;
    const x=-1.075-.107*v+width*u-.053*Math.sin(v*4);
    const y=2.31+.027*Math.cos(u*4.7)-1.608*v+.135*tear;
    const folds=Math.cos(5.5*Math.PI*u+.67*v)+.394*Math.sin(11*Math.PI*u-2*v);
    const z=.489+.231*v+.092*Math.sin(v*3)+.066*folds+.142*u;
    return new V(x,y,z);
  }
  const seg=24, rows=16;
  const grid=Array.from({length:seg+1},(_,i)=>Array.from({length:rows+1},(_,j)=>cloth(i/seg,j/rows)));
  for(let i=0;i<seg;i++) for(let j=0;j<rows;j++) {
    const a=grid[i][j],b=grid[i][j+1],c=grid[i+1][j+1],d=grid[i+1][j];
    const red=[0x8f1026,0xa8152a,0x981426,0x840f20][Math.floor(i/3)%4];
    cape.face(red,a,b,c,d);
    cape.face(0x560e1e,d,c,b,a);
  }
  // Embroidery follows the triangles of the folded fabric, even at the hem.
  function thread(u,v) {
    const i=Math.min(seg-1,Math.floor(u*seg)),j=Math.min(rows-1,Math.floor(v*rows));
    const x=u*seg-i,y=v*rows-j;
    return new V(0,0,.011).addScaledVector(grid[i][j],1-Math.max(x,y))
      .addScaledVector(grid[i+1][j+1],Math.min(x,y))
      .addScaledVector(x>y?grid[i+1][j]:grid[i][j+1],Math.abs(x-y));
  }
  function stitch(u,v,w,h,x,y,p,q) {
    cape.face(gold,thread(u,v),thread(w,h),thread(x,y),thread(p,q));
  }
  for(let i=0;i<rows;i++) {
    const a=i/rows, b=(i+1)/rows;
    for(const j of [1,22]) stitch(j/seg,a,j/seg,b,(j+.46)/seg,b,(j+.46)/seg,a);
  }
  for(let i=1;i<23;i++) {
    const a=i/seg, b=(i+1)/seg;
    stitch(a,.871,a,.886,b,.886,b,.871);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<6;i++) {
      const a=.5+s*i/24,b=.5+s*(i+1)/24;
      for(const sign of [-1,1]) {
        const l=.457+sign*.13*(1-i/6), r=l-sign*.13/6;
        if(s>0) stitch(a,l,a,l+.019,b,r+.019,b,r);
        else stitch(b,r,b,r+.019,a,l+.019,a,l);
      }
    }
  }
  for(let i=0;i<6;i++) {
    const t=i/16+.27, b=t+1/16;
    stitch(.49,t,.49,b,.51,b,.51,t);
  }
  return cape.finish();
}

function pattern(kind) {
  const hero=kind==='hero', boss=kind==='boss', ornate=hero||boss;
  const hostile=boss||kind==='foe';
  const armor = hostile?0x302c34:0x25364b;
  const enamel = hostile?0x951727:hero?0x314d6c:0x47637a;
  const trim = hostile?0x882431:0xe2d8bb;
  const metal=hostile?0xca8b44:gold;
  const parts={};
  const sides=[-1,1];
  const hip=assembly(0,1.22,0);
  hip.box(iron,0,1.28,0,.83,.32,.48,.07);
  hip.box(armor,0,1.26,-.21,.48,.32,.2,.05,-.18,0,0,.63);
  hip.box(gunmetal,0,1.31,.22,.62,.21,.21,.04);
  hip.box(metal,0,1.352,-.012,.982,.076,.597,.022);
  hip.box(metal,0,1.29,-.326,.168,.168,.064,.018,0,0,.785);
  hip.box(hostile?enamel:armor,0,1.29,-.362,.102,.102,.031,.01,0,0,.785);
  hip.box(0x790f27,0,1.022,-.327,.223,.498,.043,.01,.11,0,0,.69);
  hip.box(metal,0,.81,-.367,.164,.036,.021,.007,.11);
  hip.box(rubber,0,1.32,.325,.4,.09,.028);
  for (const s of sides) {
    hip.box(armor,.44*s,1.24,0,.2,.35,.46,.045,0,0,s*.2);
    if (ornate) {
      hip.box(steel,.45*s,1.34,.03,.212,.04,.45,.01,0,0,s*.2);
      for (let i=0;i<3;i++) hip.box(i===0?enamel:iron,s*(.04+i*.056),1.32,.342,.036,.069,.012,0,0,0,.32);
    }
  }
  parts.hip=hip.finish();

  const body=assembly(0,1.42,0);
  const {box,tube,disk}=body;
  // Rib cage, flexible lumbar plates, clavicles.
  box(rubber,0,1.69,0,.7,.63,.47,.088);
  for(let i=0;i<3;i++) {
    box(i===0?gunmetal:armor,0,1.47+i*.117,-.115,.56+i*.09,.106,.375,.023,-.18,0,0,.87);
  }
  box(iron,0,2,0,1.12,.68,.66,.12,0,0,0,.73);
  box(armor,0,2.1,-.048,1.23,.58,.68,.11,0,0,0,.79);
  box(gunmetal,0,2.346,-.045,.81,.15,.57,.049,.09);
  tube(rubber,[0,2.33,-.05],[0,2.47,-.05],.25,.25,10);
  for (const s of sides) {
    tube(iron,[.31*s,1.38,.02],[.45*s,1.91,.02],.088,.1);
    box(armor,.437*s,1.89,-.03,.24,.37,.515,.055,0,0,-s*.28);
    box(hostile?enamel:trim,.303*s,2.135,-.34,.53,.325,.19,.047,.06,-s*.24,s*.21,.83);
    box(iron,.277*s,1.974,-.4,.43,.076,.083,0,0,-s*.18,s*.21);
    box(lamp,.212*s,1.968,-.46,.21,.028,.025,0,0,-s*.18,s*.21);
    if (ornate) {
      for(let j=0;j<3;j++) box(gunmetal,s*(.345+.041*j),2.154+.01*j,-.438+.01*j,.022,.12,.018,0,0,-s*.24,-s*.24);
      tube(steel,[s*.35,1.4,.2],[s*.426,1.79,.28],.036);
      tube(brass,[s*.35,1.4,.2],[s*.384,1.58,.237],.056);
      for(let i=0;i<3;i++) box(iron,0,1.495+i*.079,.26,.45,.053,.1,.013);
    }
  }
  box(iron,0,2.115,-.414,.267,.42,.174,.042,0,0,0,.57);
  box(metal,0,2.125,-.503,.12,.236,.025,.008,0,0,0,.4);
  box(lamp,0,2.135,-.52,.059,.16,.014,0,0,0,.25);

  // Two shielded induction rotors flank a central service spine.
  box(iron,0,1.969,.34,.86,.86,.3,.065,.048);
  box(steel,0,2.06,.492,.271,.74,.206,.036,.05);
  box(armor,0,2.069,.529,.24,.69,.195,.03,.05);
  box(rubber,0,2.07,.627,.158,.435,.035,0,.05);
  for (let j=0;j<5;j++) {
    box(j===4?lamp:steel,0,1.917+j*.076,.646+j*.003,.13,.036,.034,0,.26);
  }
  box(metal,0,1.769,.602,.18,.1,.046,.012);
  for(const s of sides) {
    box(metal,.114*s,2.066,.622,.028,.663,.046,.009,.05);
    for(let i=0;i<3;i++) {
      box(metal,s*(.235+.071*i),2.148+.018*i,-.472+.018*i,.041,.258-.031*i,.031,.008,0,-s*.23,-s*.593,.41);
    }
    box(metal,s*.311,2.263,-.382,.542,.049,.134,.017,0,-s*.24,s*.212);
    box(metal,.223*s,1.979,-.449,.347,.03,.062,.008,0,-s*.19,s*.24);
  }
  if(ornate) sun(body,0,2.363,.66,1,.119,metal);
  for(const s of sides) {
    const x=s*.318;
    box(armor,x,2.019,.426,.416,.846,.428,.066,.058,0,-s*.044,.875);
    box(armor,x,2.355,.454,.441,.203,.471,.049,.14,0,-s*.044,1,[[metal,s*.112,.035],[metal,-s*.112,.035]]);
    box(metal,x,2.318,.662,.394,.038,.043,.011,.14,0,-s*.044);
    for(let i=-1;i<=1;i++) box(metal,x+.053*i,2.389,.687,.024,.133,.019,.005,0,0,-i*.21,.34);
    box(iron,x,1.792,.478,.336,.38,.38,.044,-.19);
    box(metal,x,1.617,.493,.293,.069,.305,.016,.07);
    for(let i=0;i<3;i++) box(i===1?lamp:gunmetal,x,1.709+i*.061,.68-i*.012,.217,.032,.046,0,.23);
    disk(antique,x,2.103,.653,.217,.103,12);
    disk(rubber,x,2.103,.712,.188,.032,12);
    disk(lamp,x,2.103,.731,.15,.017,16);
    disk(iron,x,2.103,.747,.116,.02,16);
    disk(metal,x,2.103,.765,.073,.029,8);
    disk(rubber,x,2.103,.789,.046,.027,8);
    if (ornate) {
      // Service catches, angled cooling fins, raised rim and access bolts.
      box(steel,x+s*.184,2.026,.525,.057,.456,.211,.018,0,0,-s*.07);
      for(let i=0;i<8;i++) {
        const angle=TAU*i/8 + Math.PI/8;
        const a=Math.sin(angle), b=Math.cos(angle);
        box(i%2?metal:antique,x+a*.183,2.103+b*.183,.725,.07,.047,.044,.007,0,0,-angle);
        box(metal,x+a*.096,2.103+b*.096,.77,.02,.057,.034,0,0,0,.51-angle);
        if (i%2) box(iron,x+a*.139,2.103+b*.139,.745,.017,.059,.016,0,0,0,-angle);
      }
      for (const m of sides) {
        disk(rubber,x+m*.137,2.349,.686,.019,.014,6);
        disk(steel,x+m*.137,2.349,.694,.011,.011,6);
      }
      tube(iron,[x+.16*s,1.84,.41],[x+.235*s,1.6,.245],.034);
      tube(iron,[x+.235*s,1.6,.245],[x+.13*s,1.39,.172],.034);
      box(iron,x,1.561,.492,.236,.078,.197,.016,.07);
    }
  }
  const style={armor,enamel,metal,hostile,boss,ornate};
  for(const s of sides) pauldron(body,s,style);
  if(hero) {
    // A broad round clasp pins the mantle high on the left pauldron.
    disk(antique,-.817,2.278,.612,.158,.124,16);
    disk(metal,-.817,2.278,.677,.137,.024,16);
    disk(armor,-.817,2.278,.696,.106,.027,16);
    sun(body,-.817,2.278,.712,1,.093,metal);
  }

  if (boss) {
    // High vanes and a raised mantle distinguish the command frame at range.
    disk(rubber,0,2.026,-.49,.272,.13,12);
    disk(brass,0,2.026,-.562,.228,.048,12);
    disk(iron,0,2.026,-.603,.202,.067,12);
    disk(lamp,0,2.026,-.645,.161,.031,12);
    disk(iron,0,2.026,-.663,.104,.027,10);
    disk(lamp,0,2.026,-.684,.065,.025,10);
    for(const s of sides) {
      for(let i=0;i<3;i++) {
        box(armor,s*(.247+.058*i),1.62+.122*i,-.315-.047*i,.252,.113,.156,.021,.029,-s*.36,s*.33);
        box(enamel,s*(.213+.058*i),1.625+.126*i,-.395-.047*i,.153,.062,.018,.006,0,-s*.36,s*.33);
      }
      box(iron,s*.48,2.307,-.232,.42,.226,.341,.039,0,-s*.422,s*.51,.9);
      box(brass,s*.449,2.336,-.383,.434,.074,.073,.021,0,-s*.422,s*.51);
      box(iron,s*.628,2.412,.32,.37,.85,.56,.08,.1,0,-s*.19,.91);
      box(enamel,s*.715,2.705,.33,.406,.27,.611,.04,.1,0,-s*.19);
      box(armor,s*.515,2.771,.016,.079,.62,.32,.027,.18,0,-s*.38,2.18);
      box(brass,s*.551,2.854,-.175,.075,.423,.055,.01,.18,0,-s*.38,1.83);
      for(let j=0;j<3;j++) {
        box(lamp,s*(.644+.015*j),2.521+.062*j,.024,.218,.025,.04,0,.1,0,-s*.19);
      }
      tube(iron,[s*.522,2.441,.208],[s*.236,2.198,-.291],.076);
      disk(iron,s*.713,2.713,-.004,.151,.071,10);
      disk(lamp,s*.713,2.713,-.047,.117,.032,10);
      disk(gunmetal,s*.713,2.713,-.071,.081,.035,10);
    }
  }
  parts.body=body.finish();

  parts.head=helmet(style);

  for (const s of sides) {
    const x=.75*s;
    const arm=assembly(x,2.111,-.015);
    arm.tube(gunmetal,[.47*s,2.098,-.018],[s*.812,2.098,-.018],.252,.219);
    arm.box(iron,x,1.934,-.037,.349,.64,.419,.068,-.083,0,s*.082,.78);
    arm.box(steel,x,1.982,-.045,.402,.31,.502,.057,0,0,-s*.085,.91);
    if (ornate) {
      for(const k of sides) arm.tube(metal,[x+.088*k,1.939,.174],[x+.088*k,1.657,.179],.029);
      arm.box(armor,x,1.782,.174,.319,.253,.067,.021,.02,0,0,.74);
      arm.box(metal,x,1.717,.2,.297,.044,.045,.01);
    }
    const elbowX=s*.814;
    arm.tube(gunmetal,[s*.639,1.695,.012],[s*.991,1.695,.012],.171);
    arm.tube(iron,[s*.968,1.695,.012],[s*1.009,1.695,.012],.132);
    arm.tube(metal,[s*1.001,1.695,.012],[s*1.027,1.695,.012],.077);

    if (s===1 || boss) {
      // Encapsulated energy emitter. The luminous endcap marks the effect origin.
      arm.box(iron,elbowX,1.719,-.542,.352,.338,1.317,.068);
      arm.box(armor,elbowX,1.744,-.466,.401,.409,.673,.067);
      arm.box(enamel,elbowX,1.77,-.597,.423,.409,.202,.048);
      arm.box(metal,elbowX,1.767,-.723,.409,.381,.038,.012);
      arm.box(gunmetal,elbowX,1.772,-1.065,.32,.31,.67,.042);
      arm.box(iron,elbowX,1.772,-1.348,.366,.359,.227,.044);
      arm.box(metal,elbowX,1.772,-1.405,.337,.349,.121,.017);
      arm.disk(rubber,elbowX,1.772,-1.47,.14,.042,8);
      arm.disk(lamp,elbowX,1.772,-1.497,.095,.027,8);
      for(const k of sides) {
        arm.box(rubber,elbowX+k*.161,1.779,-1.014,.04,.156,.414);
        arm.box(lamp,elbowX+k*.183,1.779,-1.014,.017,.045,.359);
      }
      if(ornate) {
        arm.box(iron,elbowX,1.938,-.834,.173,.107,.792,.036);
        arm.box(trim,elbowX,1.987,-.991,.081,.017,.359);
        arm.box(lamp,elbowX,1.955,-.435,.105,.039,.015);
        arm.box(brass,elbowX,1.936,-1.275,.166,.053,.029);
        arm.box(steel,elbowX,1.554,-.925,.234,.085,.616,.018);
        for (let i=0;i<5;i++) {
          arm.box(gunmetal,elbowX+s*.202,1.776,-.237-.05*i,.057,.221,.031,0,.18);
          for(const k of sides) arm.box(steel,elbowX+k*.188,1.774,-.857-.078*i,.035,.152,.031,0,-.27);
        }
      }
    } else {
      arm.box(iron,-.788,1.525,-.233,.344,.31,.713,.058,-.542);
      arm.box(armor,-.805,1.551,-.251,.436,.414,.486,.065,-.542);
      arm.box(metal,-.815,1.496,-.36,.443,.421,.161,.05,-.542);
      arm.box(metal,-.74,1.351,-.546,.343,.318,.178,.04,-.3);
      arm.box(iron,-.703,1.289,-.669,.284,.304,.307,.057,-.43);
      if(ornate) {
        for(let j=0;j<4;j++) arm.box(steel,-.682,1.182+j*.066,-.815,.201,.06,.116,.016,-.046);
        arm.box(armor,-.812,1.311,-.787,.132,.296,.19,.036,-.175);
        arm.box(steel,-.591,1.342,-.749,.128,.131,.21,.024,-.851);
        arm.box(rubber,-1.022,1.57,-.222,.042,.25,.209,.012,-.542);
        for(let j=0;j<3;j++) arm.box(lamp,-1.048,1.617-j*.044,-.251+j*.027,.014,.023,.142,0,-.542);
      }
    }
    parts['arm'+s]=arm.finish();

    const legX=(boss ? .319 : .268)*s;
    const thigh=assembly(legX,1.22,0);
    thigh.tube(iron,[legX,1.225,0],[legX,.69,0],.192,.157);
    thigh.box(armor,legX,.997,-.039,.397,.376,.355,.056,-.081,0,0,.844);
    thigh.box(gunmetal,legX,.983,.114,.217,.233,.139,.028);
    thigh.box(iron,legX+s*.164,.979,.03,.139,.286,.359,.026,0,0,-s*.08);
    thigh.box(enamel,legX+s*.201,1.03,.019,.105,.114,.364,.021);
    if(ornate) {
      for(const m of sides) {
        thigh.tube(steel,[legX+m*.103,.794,.107],[legX+m*.103,1.131,.139],.029);
        thigh.tube(iron,[legX+m*.103,.864,.125],[legX+m*.103,1.09,.15],.043);
      }
      for(let j=0;j<3;j++) thigh.box(iron,legX,.938+j*.056,.184,.123,.032,.018);
    }
    // Hinged, fluted tassets shield the hips and travel with each thigh.
    for (const f of sides) {
      const tx=legX+s*.049;
      thigh.box(metal,tx,1.076,.266*f,.421,.361,.087,.028,-.208*f,-.13*f*s,s*.078,.799);
      thigh.box(enamel,tx,1.078,.304*f,.361,.301,.056,.018,-.208*f,-.13*f*s,s*.078,.781);
      if(ornate) {
        for(const k of [-1,0,1]) thigh.box(k?antique:metal,tx+.081*k,1.081,f*(.335-.01*s*k),.034,.231,.022,.008,-.21*f,-.13*f*s,-.094*k,.2);
      }
    }
    thigh.box(armor,legX+s*.242,1.047,.023,.134,.393,.416,.042,0,0,s*.24,.8);
    thigh.box(metal,legX+s*.275,.957,.023,.144,.051,.416,.011,0,0,s*.24,.87);
    parts['thigh'+s]=thigh.finish();
    const shin=assembly(legX,.69,0);
    shin.tube(iron,[legX-.206,.69,0],[legX+.206,.69,0],.143);
    shin.tube(steel,[legX+s*.185,.69,0],[legX+s*.235,.69,0],.094);
    shin.tube(iron,[legX,.671,0],[legX,.155,0],.167,.141);
    shin.box(armor,legX,.445,-.02,.406,.452,.438,.044,-.055,0,0,.779);
    shin.box(gunmetal,legX,.498,.152,.265,.29,.205,.04,.088,0,0,.84);
    shin.box(enamel,legX,.649,-.169,.345,.315,.251,.046,.154,0,0,.676);
    shin.box(metal,legX,.717,-.291,.296,.041,.051,.009,.154);
    shin.box(metal,legX,.567,-.294,.061,.321,.048,.014,.154,0,0,.173);
    if (ornate) for(const side of sides) {
      shin.box(metal,legX+side*.124,.479,.212,.034,.249,.042,.011,.076,0,-side*.096,.237);
      shin.box(metal,legX+side*.073,.597,-.288,.031,.158,.045,.008,.144,0,-side*.123,.21);
    }
    shin.box(iron,legX,.518,.251,.181,.181,.04,.016);
    shin.box(lamp,legX,.549,.276,.128,.029,.012);
    shin.box(metal,legX,.292,-.011,.342,.065,.386,.019,-.04);
    if(ornate) {
      for(const k of sides) {
        shin.tube(steel,[legX+k*.084,.39,.174],[legX+k*.084,.188,.127],.024);
        shin.tube(iron,[legX+k*.084,.386,.174],[legX+k*.084,.308,.157],.04);
        shin.box(enamel,legX+k*.172,.414,.018,.061,.203,.223,.014,-.072,0,0,.799);
        shin.box(steel,legX,.473+k*.022,.279,.117,.017,.019);
      }
    }
    if (boss) {
      shin.box(armor,legX+s*.171,.459,.006,.241,.504,.445,.038,-.085,0,-s*.18,.841);
      shin.box(enamel,legX+s*.149,.523,-.132,.262,.328,.319,.04,.11,0,-s*.23,.614);
      shin.box(brass,legX+s*.112,.723,-.147,.374,.064,.277,.016,.097,0,-s*.15,.94);
    }
    parts['shin'+s]=shin.finish();
    const foot=assembly(legX,.14,0);
    foot.box(rubber,legX,.063,-.056,.407,.126,.657,.036);
    foot.box(armor,legX,.142,-.078,.406,.153,.611,.044,.032,0,0,1.035);
    foot.box(iron,legX,.191,-.014,.326,.142,.388,.033);
    if(ornate) {
      foot.box(gunmetal,legX,.16,-.261,.427,.154,.231,.038,-.17);
      foot.box(metal,legX,.155,.222,.268,.073,.049,.014);
      for(let j=0;j<5;j++) foot.box(iron,legX,.057,.192-j*.12,.425,.081,.058,.01);
    }
    parts['foot'+s]=foot.finish();
  }
  if(hero) parts.mantle=mantle();
  shadeRecesses(parts);
  // Rigid weights keep the plates crisp, while the mantle interpolates between
  // four links of a chain. The entire machine renders in a single draw call.
  const origins={};
  const geometries=Object.entries(parts).map(([id,{origin,geometry}],joint)=>{
    origins[id]=origin;
    const length=geometry.attributes.position.count*4;
    const indices=new Uint8Array(length),weights=new Uint8Array(length);
    for(let i=0;i<length;i+=4) {
      indices[i]=joint;
      weights[i]=255;
    }
    if(id==='mantle') {
      // The cloth is the last group, so its three additional bones are consecutive.
      for(let j=1;j<4;j++) origins['mantle'+j]=origin.clone().add(new V(0,-j*.49,j*.147));
      for(let i=0;i<length;i+=4) {
        const t=THREE.MathUtils.clamp((origin.y-geometry.attributes.position.getY(i/4))/.49,0,2.999);
        const j=Math.floor(t);
        indices[i]=joint+j;indices[i+1]=joint+j+1;
        weights[i+1]=Math.round((t-j)*255);
        weights[i]=255-weights[i+1];
      }
    }
    geometry.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
    return geometry;
  });
  const model={origins,geometry:mergeGeometries(geometries)};
  cache.set(kind,model);
  return model;
}

export function makeMech(kind='hero') {
  const boss=kind==='boss', enemy=kind==='foe'||boss;
  const {origins,geometry}=cache.get(kind)||pattern(kind);
  const root=new THREE.Group(), material=paint(enemy);
  root.name=kind;
  const chassis=new THREE.SkinnedMesh(geometry,material);
  chassis.castShadow=chassis.receiveShadow=true;
  chassis.boundingSphere=new THREE.Sphere(new V(0,1.5,0),2.45);
  root.add(chassis);
  const joints={};
  function attach(id,parent=chassis) {
    const joint=new THREE.Bone();
    joint.position.copy(origins[id]);
    if (parent!==chassis) joint.position.sub(origins[parent.name]);
    joint.name=id;
    joints[id]=joint;
    parent.add(joint);
    return joint;
  }
  const hip=attach('hip'), body=attach('body',hip), head=attach('head',body);
  const limbs=[-1,1].map(s=>{
    const arm=attach('arm'+s,body), thigh=attach('thigh'+s,hip);
    const shin=attach('shin'+s,thigh), foot=attach('foot'+s,shin);
    return {s,arm,thigh,shin,foot};
  });
  const cloth=[];
  if(kind==='hero') {
    cloth.push(attach('mantle',body));
    for(let j=1;j<4;j++) cloth.push(attach('mantle'+j,cloth[j-1]));
  }
  chassis.bind(new THREE.Skeleton(Object.keys(origins).map(id=>joints[id])));
  if(boss) chassis.scale.set(3.43,2.91,3.06);
  root.addEventListener('removed',()=>chassis.skeleton.dispose());
  const muzzle=new THREE.Object3D();
  muzzle.position.set(.064,-.339,-1.505);
  limbs[1].arm.add(muzzle);
  let phase=(kind==='hero'||boss) ? 0 : (unitId++*2.4)%TAU, previous;
  function animate(t,speed=0,fire=0,aimPitch=0) {
    const dt=previous===undefined?0:Math.min(.08,Math.max(0,t-previous));
    previous=t;
    const stride=THREE.MathUtils.clamp(Math.abs(speed),0,1);
    const recoil=THREE.MathUtils.clamp(fire,0,1);
    const elevation=THREE.MathUtils.clamp(aimPitch,-1.18,1.18);
    phase=(phase+dt*(boss?5.2:16.4)*(.32+.68*stride))%TAU;
    const sway=Math.sin(phase)*stride, step=Math.cos(phase)*stride;
    const bounce=.03*Math.cos(2*phase)*stride;
    const breath=Math.sin(t*2.3)*.007*(1-stride);
    hip.position.y=1.212+.005*Math.sin(t*2.3)-.074*stride-bounce;
    hip.position.x=-.028*sway;
    body.rotation.x=-.085*stride+elevation*.26+.039*recoil+breath;
    body.rotation.y=-.059*step+.028*recoil;
    body.rotation.z=.024*sway;
    head.rotation.x=elevation*.45-body.rotation.x*.55;
    head.rotation.y=-body.rotation.y;
    for(let j=0;j<cloth.length;j++) {
      const wave=t*(3.15+stride*.79)-j*.87;
      const localSway=Math.sin(wave)*(.043+.063*stride);
      cloth[j].rotation.x=j===0?-.91*body.rotation.x-.296*stride+localSway:localSway-.043*stride;
      cloth[j].rotation.y=.053*Math.cos(wave)+.04*stride;
      cloth[j].rotation.z=.025+.051*Math.sin(.739*wave)+.019*sway;
    }
    for(const {s,arm,thigh,shin,foot} of limbs) {
      const casting=s===1||boss;
      if(casting) {
        arm.rotation.x=elevation-body.rotation.x+.061*recoil+.008*sway;
        arm.rotation.y=-body.rotation.y;
        arm.position.z=-.015+.131*recoil;
      } else {
        arm.rotation.x=-.082-.47*step+breath;
        arm.rotation.z=-.118-.078*stride;
      }
      // Two-link IK solves ankle height. The weight-bearing foot follows the
      // ground while the free one clears the surface, then settles heel-first.
      const lift=Math.max(0,s*sway);
      const dy=hip.position.y-.14-.231*lift;
      const dz=-.059*s*(1-stride)+.411*s*step;
      const knee=-Math.acos(THREE.MathUtils.clamp((dy*dy+dz*dz-.53**2-.55**2)/(2*.53*.55),-1,1));
      const hipAngle=Math.atan2(-dz,dy)-Math.atan2(.55*Math.sin(knee),.53+.55*Math.cos(knee));
      thigh.rotation.x=hipAngle;
      shin.rotation.x=knee;
      foot.rotation.x=-hipAngle-knee-.34*lift;
      foot.rotation.y=-s*.083;
    }
  }
  animate(0,0,0,0);
  return {root,animate,muzzle};
}

