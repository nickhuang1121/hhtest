import * as T from 'three'
import {ground} from './terrain.js'

// Tileable 3D turbulence shared by all the wrecks. The first three channels
// are decorrelated fields, the last is a shadow sample toward the sky.
function turbulence() {
  const n=64, plane=n*n, field=new Float32Array(n*plane)
  let seed=572419
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296-.5)
  for(let m=4,amp=.61;m<=n;m*=2,amp*=.56) {
    const grid=Float32Array.from({length:m*m*m},noise)
    const w=Float32Array.from({length:n},(_,i)=>{
      const x=(i*m/n)%1
      return x*x*(3-2*x)
    })
    let index=0
    for(let k=0;k<n;k++){
      const z=Math.floor(k*m/n), z0=z*m*m, z1=(z+1)%m*m*m, c=w[k]
      for(let j=0;j<n;j++){
        const y=Math.floor(j*m/n), y0=y*m, y1=(y+1)%m*m, b=w[j]
        for(let i=0;i<n;i++){
          const x=Math.floor(i*m/n), x1=(x+1)%m, a=w[i]
          field[index++]+=amp*(
            (1-c)*((1-b)*((1-a)*grid[z0+y0+x]+a*grid[z0+y0+x1])+b*((1-a)*grid[z0+y1+x]+a*grid[z0+y1+x1]))
               +c*((1-b)*((1-a)*grid[z1+y0+x]+a*grid[z1+y0+x1])+b*((1-a)*grid[z1+y1+x]+a*grid[z1+y1+x1])))
        }
      }
    }
  }
  const data=new Uint8ClampedArray(field.length*4)
  for(let i=0;i<field.length;i++) {
    const x=i&63,y=(i>>6)&63,z=i>>12
    data[i*4]=128+field[i]*252
    data[i*4+1]=128+field[(i+135572)%field.length]*252
    data[i*4+2]=128+field[(i+72051)%field.length]*252
    data[i*4+3]=128+field[((z+1)&63)*plane+((y+3)&63)*n+((x+62)&63)]*252
  }
  const tex=new T.Data3DTexture(new Uint8Array(data.buffer),n,n,n)
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

const common=`
  uniform float uTime;
  float flicker(float phase){
    float t=uTime*8.8+phase;
    return 1.+.098*sin(t)+.083*cos(t*2.13)+.054*sin(t*3.68);
  }
`
const vertex=common+`
  attribute vec4 site;
  attribute vec4 seed;
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Integrate the emitting gas through a bounded ellipsoid. All samples are
// in local 3D coordinates so tongues stay anchored when the camera orbits.
const flameData=`
  varying vec3 vLocal;
  varying vec3 vEye;
  varying vec4 vPhase;
  const vec3 axes=vec3(.73,.95,.73);
  const vec3 origin=vec3(0.,.46,0.);
`
const flameVertex=vertex+flameData+`
  void main(){
    vLocal=origin+position*axes*1.026;
    vEye=(cameraPosition-site.xyz)/site.w;
    vPhase=vec4(seed.x, uTime*(.84+.3*seed.z), flicker(seed.x),site.w);
    gl_Position=projectionMatrix * viewMatrix * vec4(site.xyz+site.w*vLocal,1.);
  }
`
const flameFragment=flameData+`
  uniform highp sampler3D field;
  void main(){
    vec3 ray=normalize((vLocal-vEye)/axes);
    vec3 eye=(vEye-origin)/axes;
    vec3 closest=eye-ray*dot(eye,ray);
    float halfSpan=sqrt(max(0.,1.-dot(closest,closest)));
    float dist=length(vEye);
    float phase=vPhase.x;
    float clock=vPhase.y;
    vec3 drift=vec3(phase*.47,phase-clock*.35,phase*.71+clock*.026);
    float lod=clamp(log2(max(.01,dist*.027)),0.,1.8);
    int steps=dist<8.?12:(dist<19.?9:6);
    float stride=2.*halfSpan/float(steps);
    vec3 delta=ray*axes*stride;
    vec3 p=origin+axes*(closest-ray*halfSpan)+delta*.5;
    float opacity=0.;
    vec3 light=vec3(0.);
    for(int i=0;i<12;++i) {
      if(i>=steps || opacity>.988) break;
      float h=max(0.,p.y);
      vec3 uv=p*vec3(.57,.38,.57)+drift;
      vec3 eddy=textureLod(field,uv,lod).rgb-.5;
      vec3 small=textureLod(field,uv*vec3(2.31,1.68,2.31)+eddy*.179+clock*.035,lod).rgb-.5;
      vec2 lean=vec2(.115,.028)*h + (.18+h*.46)*eddy.gb + small.rg*.081;
      float r=length(p.xz-lean);
      float edge=.283 - h*(.401-.05*vPhase.z) - r + eddy.r*.93 + small.b*.43;
      float density=smoothstep(-.064,.138,edge)*smoothstep(-.159,-.023,p.y)
                   *(1.-smoothstep(.82,1.25,h))*(1.-smoothstep(.4,.61,length(p.xz)));
      float heat=clamp(.136+edge*1.39 + (.58-h)*.42 + small.r*.74 + eddy.g*.32,0.,1.);
      vec3 emission=mix(vec3(.72,.012,.001),vec3(3.2,.28,.006),smoothstep(.07,.56,heat));
      emission+=vec3(3.2,1.7,.19)*smoothstep(.53,.94,heat);
      emission+=vec3(1.6,2.3,1.28)*smoothstep(.87,1.,heat);
      float weight=(1.-opacity)*(1.-exp(-density*stride*6.1));
      light+=weight*emission;
      opacity+=weight;
      p+=delta;
    }
    if(opacity<.003) discard;
    float fade=smoothstep(.55,1.16,dist)*(1.-.62*smoothstep(50.,148.,dist*vPhase.w));
    gl_FragColor=vec4(light*vPhase.z/opacity,opacity*fade);
`+finish

const smokeData=`
  varying vec2 vDisk;
  varying vec3 vFlow;
  varying vec3 vShade;
`
const smokeVertex=vertex+smokeData+`
  void main() {
    float phase=seed.x;
    float age=fract(seed.y+uTime*(.086+.053*seed.w));
    float travel=pow(age,1.09);
    float a=seed.z*6.283185+age*2.;
    float lift=travel*(4.1+seed.w*2.2);
    float radius=(.48+travel*(1.1+.73*seed.z))*site.w;
    vec3 center=site.xyz+site.w*vec3(
      travel*(.42+travel*2.6)+sin(a+travel*5.)*(.093+.39*travel),
      .31+lift,
      cos(a+travel*4.)*(.13+.41*travel)-travel*.27);
    vec4 view=viewMatrix*vec4(center,1.);
    float angle=phase+seed.z*12.+age*(seed.z-.5)*6.1;
    float s=sin(angle),c=cos(angle);
    vDisk=position.xy;
    view.xy+=mat2(c,s,-s,c)*vDisk*radius;
    vFlow=vec3(phase+seed.z*.51,seed.z*9.-age*.39,age*.69+phase*.4);
    float fade=smoothstep(.005,.094,age)*(1.-smoothstep(.51,1.,age));
    fade*=smoothstep(.44*radius,1.67*radius,-view.z)*(1.-.76*smoothstep(39.,126.,-view.z));
    vShade=vec3(fade,exp(-lift*1.51)*flicker(phase),smoothstep(11.,95.,-view.z));
    gl_Position=projectionMatrix*view;
  }
`
const smokeFragment=smokeData+`
  uniform highp sampler3D field;
  void main(){
    float r2=dot(vDisk,vDisk);
    if(r2>1.) discard;
    vec3 p=vFlow+vec3(vDisk*.254,.104*sqrt(1.-r2));
    vec4 flow=texture(field,p);
    vec4 detail=texture(field,p*2.35+flow.gbr*.083);
    float n=flow.r+.49*(detail.g-.5);
    float shape=.58-r2+(n-.5)*1.51;
    float opacity=smoothstep(-.08,.55,shape)*(1.-smoothstep(.51,1.,r2));
    float lit=clamp(.45+(flow.r-flow.a)*1.48+(detail.r-detail.a)*.31-.76*(n-.5),0.,1.);
    vec3 shade=mix(vec3(.006,.006,.008),vec3(.087,.076,.069),lit*lit);
    shade+=vec3(.096,.081,.066)*vShade.z;
    shade+=vec3(.63,.082,.008)*vShade.y*(1.1-n);
    gl_FragColor=vec4(shade,.83*vShade.x*opacity);
`+finish

// Small incandescent fragments riding the updraft. Each path has a
// different lift, phase and drift. One soft scattering halo per site
// shares the ember pass.
const emberData=`
  varying vec2 vDisk;
  varying vec2 vHeat;
`
const emberVertex=vertex+emberData+`
  vec3 path(float age) {
    float angle=seed.z*43.+age*5.;
    float r=.094+seed.w*.29+.15*age;
    float swirl=sin(seed.z*61.+age*13.7)*.047;
    return site.xyz + site.w*vec3(
       r*cos(angle)+age*age*.53+swirl,
       .041+age*(1.28+1.69*seed.w)+swirl,
       r*sin(angle)+age*.11+swirl);
  }
  void main(){
    vDisk=position.xy;
    if(seed.y<0.) {
      vec4 p=viewMatrix*vec4(site.xyz+vec3(0.,.32*site.w,0.),1.);
      vHeat=vec2(smoothstep(.04,site.w*.98,-p.z)*flicker(seed.x),-1.);
      p.xy+=vDisk*site.w*1.32;
      gl_Position=projectionMatrix*p;
    } else {
      float age=fract(seed.y+uTime*(.26+.44*seed.z));
      vec4 p=viewMatrix*vec4(path(age),1.);
      vec2 motion=(viewMatrix*vec4(path(age+.016),1.)).xy-p.xy;
      vec2 axis=normalize(motion+vec2(.00001));
      float span=max((.0023+.0034*seed.z)*site.w,-.00161*p.z);
      p.xy+=vec2(axis.y,-axis.x)*span*vDisk.x + axis*vDisk.y*(length(motion)*(.19+.33*seed.z)+span);
      float fade=smoothstep(.025,.22,age)*(1.-smoothstep(.46,1.,age));
      fade*=smoothstep(.28,1.5,-p.z)*(1.-.77*smoothstep(15.,65.,-p.z));
      vHeat=vec2(fade*(.68+.32*sin(uTime*19.+seed.z*53.)),age);
      gl_Position=projectionMatrix*p;
    }
  }
`
const emberFragment=emberData+`
  void main(){
    float r=dot(vDisk,vDisk);
    if(r>1.) discard;
    if(vHeat.y<0.) {
      gl_FragColor=vec4(1.67,.108,.005,.25*vHeat.x*exp(-r*5.8));
    } else {
      gl_FragColor=vec4(2.82,.51-.49*vHeat.y,.011,min(1.,1.46*(1.-r)*vHeat.x));
    }
`+finish

const groundVertex=common+`
  attribute vec3 scatter;
  varying vec3 vSpot;
  void main(){
    vSpot=vec3(scatter.xy,flicker(scatter.z));
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`
const groundFragment=`
  varying vec3 vSpot;
  uniform highp sampler3D field;
  void main(){
    float r=length(vSpot.xy);
    if(r>1.) discard;
    vec3 n=texture(field,vec3(vSpot.xy*1.31,vSpot.z*.12)).rgb;
    float falloff=(1.-smoothstep(.0,1.,r+n.g*.12)) / (1.+r*r*9.);
    gl_FragColor=vec4(1.82,.111,.011,.56*falloff*(.49+n.r)*vSpot.z);
`+finish

function lightPools(sites,phases) {
  const geo=new T.BufferGeometry()
  const points=[], indices=[], scatter=[]
  sites.forEach(([x,y,z,size],id)=>{
    const n=Math.ceil(6+size*3)
    for(let j=0; j<=n; j++) for(let i=0; i<=n; i++) {
      const u=i*2/n-1,v=j*2/n-1
      const px=x+u*size*1.55,pz=z+v*size*1.55
      const k=points.length/3
      points.push(px,ground(px,pz)+.073,pz)
      scatter.push(u,v,phases[id])
      if(i<n && j<n) indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
    }
  })
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('scatter',new T.Float32BufferAttribute(scatter,3))
  geo.setIndex(indices)
  return geo
}

export function createFires(scene,sites) {
  if(!sites.length) return ()=>{}
  const uniforms={uTime:{value:0},field:{value:turbulence()}}
  const phases=sites.map(()=>Math.random()*56)
  const quad=new T.PlaneGeometry(2,2)

  function instances(base, count, halo=false) {
    const geo=new T.InstancedBufferGeometry()
    geo.setIndex(base.index)
    geo.setAttribute('position',base.attributes.position)
    const origins=[],seeds=[]
    sites.forEach((site,id)=>{
      const tempo=Math.random()
      for(let i=halo?-1:0; i<count; i++) {
        origins.push(...site)
        seeds.push(phases[id],i<0?-1:(i+.55*Math.random())/count,Math.random(),tempo)
      }
    })
    geo.setAttribute('site',new T.InstancedBufferAttribute(new Float32Array(origins),4))
    geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
    geo.instanceCount=origins.length/4
    return geo
  }

  function layer(name,geo,vertexShader,fragmentShader,order,glow=false) {
    const mat=new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,
      blending:glow?T.AdditiveBlending:T.NormalBlending
    })
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name
    mesh.frustumCulled=false
    mesh.renderOrder=order
    scene.add(mesh)
  }

  layer('Reflected firelight',lightPools(sites,phases),groundVertex,groundFragment,5,true)
  layer('Black smoke',instances(quad,10),smokeVertex,smokeFragment,6)
  layer('Burning wrecks',instances(new T.SphereGeometry(1,16,12),1),flameVertex,flameFragment,7)
  layer('Rising embers',instances(quad,27,true),emberVertex,emberFragment,8,true)
  return function update(t,dt) {
    uniforms.uTime.value=t
  }
}
