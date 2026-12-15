// Offline ambient accessibility in bind space. Trace the nearest triangle,
// including hidden contacts that a single depth layer cannot represent.
import {writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {makeMech, suits} from '../src/mechs.js'

const radius = .55, bias = .003
const samples = 192
const directions = Array.from({length:samples}, (_,i) => {
  const y = (i+.5)*2/samples-1
  const phi = (i+.5)*Math.PI*(3-Math.sqrt(5))
  const r = Math.sqrt(1-y*y)
  const x = Math.cos(phi)*r, z = Math.sin(phi)*r
  return {x,y,z,ix:1/x,iy:1/y,iz:1/z}
})

// A median split along the longest axis keeps each ray query local.
function buildTree(position, indices) {
  const triangles = []
  for (let i=0; i<indices.length; i+=3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3
    const x = position[a], y = position[a+1], z = position[a+2]
    const ux = position[b]-x, uy = position[b+1]-y, uz = position[b+2]-z
    const vx = position[c]-x, vy = position[c+1]-y, vz = position[c+2]-z
    triangles.push({x,y,z,ux,uy,uz,vx,vy,vz,cx:x+(ux+vx)/3,cy:y+(uy+vy)/3,cz:z+(uz+vz)/3})
  }
  function build(faces) {
    let x0=Infinity, y0=Infinity, z0=Infinity, x1=-Infinity, y1=-Infinity, z1=-Infinity
    for (const t of faces) {
      x0 = Math.min(x0,t.x,t.x+t.ux,t.x+t.vx)
      y0 = Math.min(y0,t.y,t.y+t.uy,t.y+t.vy)
      z0 = Math.min(z0,t.z,t.z+t.uz,t.z+t.vz)
      x1 = Math.max(x1,t.x,t.x+t.ux,t.x+t.vx)
      y1 = Math.max(y1,t.y,t.y+t.uy,t.y+t.vy)
      z1 = Math.max(z1,t.z,t.z+t.uz,t.z+t.vz)
    }
    const node = {x0,y0,z0,x1,y1,z1,axis:0,lo:null,hi:null,faces:null}
    if (faces.length<=8) {
      node.faces = faces
    } else {
      const w=x1-x0, h=y1-y0, d=z1-z0
      node.axis = w>=h && w>=d ? 0 : h>=d ? 1 : 2
      const key = ['cx','cy','cz'][node.axis]
      faces.sort((a,b) => a[key]-b[key])
      const mid = faces.length>>1
      node.lo = build(faces.slice(0,mid))
      node.hi = build(faces.slice(mid))
    }
    return node
  }
  return build(triangles)
}

function trace(node,x,y,z,dir,limit) {
  const ax=(node.x0-x)*dir.ix, bx=(node.x1-x)*dir.ix
  const ay=(node.y0-y)*dir.iy, by=(node.y1-y)*dir.iy
  const az=(node.z0-z)*dir.iz, bz=(node.z1-z)*dir.iz
  const near=Math.max(0,Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz))
  const far=Math.min(limit,Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz))
  if (near>far) return limit
  if (!node.faces) {
    const forward = (node.axis===0 ? dir.x : node.axis===1 ? dir.y : dir.z)>0
    const hit = trace(forward?node.lo:node.hi,x,y,z,dir,limit)
    return trace(forward?node.hi:node.lo,x,y,z,dir,hit)
  }
  // Double-sided Möller–Trumbore for both plates and open trim.
  for (const t of node.faces) {
    const px=dir.y*t.vz-dir.z*t.vy, py=dir.z*t.vx-dir.x*t.vz, pz=dir.x*t.vy-dir.y*t.vx
    const det=t.ux*px+t.uy*py+t.uz*pz
    if (Math.abs(det)<1e-12) continue
    const sx=x-t.x, sy=y-t.y, sz=z-t.z
    const u=(sx*px+sy*py+sz*pz)/det
    if (u<0 || u>1) continue
    const qx=sy*t.uz-sz*t.uy, qy=sz*t.ux-sx*t.uz, qz=sx*t.uy-sy*t.ux
    const v=(dir.x*qx+dir.y*qy+dir.z*qz)/det
    if (v<0 || u+v>1) continue
    const distance=(t.vx*qx+t.vy*qy+t.vz*qz)/det
    if (distance>.001 && distance<limit) limit=distance
  }
  return limit
}

function bake(geometry) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array
  const tree = buildTree(p,geometry.index.array)
  const out = Buffer.alloc(4+p.length/3)
  out.writeUInt32LE(p.length/3)
  for (let i=0; i<p.length; i+=3) {
    const nx=n[i], ny=n[i+1], nz=n[i+2]
    const x=p[i]+bias*nx, y=p[i+1]+bias*ny, z=p[i+2]+bias*nz
    let weight=0, shade=0
    for (const dir of directions) {
      const cos=nx*dir.x+ny*dir.y+nz*dir.z
      if (cos<=0) continue
      weight+=cos
      const d=trace(tree,x,y,z,dir,radius)
      if (d===radius) continue
      // Fade to zero at the radius. Tight seams stay dark without leaving
      // large shadows baked onto surfaces that move past one another.
      const f=d/radius
      shade+=cos*(1-f*f)**2/(1+8*f*f)
    }
    out[4+i/3]=weight ? Math.round(255*(1-shade/weight)) : 255
  }
  return out
}

if(!isMainThread){
  const kind=workerData
  console.time(kind)
  const bytes=bake(makeMech(kind).mesh.geometry)
  console.timeEnd(kind)
  parentPort.postMessage(bytes)
}else{
  const packed=[]
  // The order of entries is also the on-disk format, independent of which
  // worker finishes first. Limit concurrent BVHs on smaller machines.
  let next=0
  async function worker(){
    while(next<suits.length){
      const index=next++
      packed[index]=await new Promise((resolve,reject)=>{
        const child=new Worker(new URL(import.meta.url),{workerData:suits[index]})
        child.once('message',resolve)
        child.once('error',reject)
        child.once('exit',code=>{if(code!==0)reject(new Error(suits[index]+' worker stopped'))})
      })
    }
  }
  await Promise.all(Array.from({length:3},worker))
  writeFileSync(new URL('../public/armour.bin',import.meta.url),Buffer.concat(packed))
}
