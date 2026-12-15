import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Vector3, Scene} from 'three'
import {makeMech, suits} from '../src/mechs.js'

import {createLegions} from '../src/legions.js'
import {ground} from '../src/terrain.js'
import {titanScale,isTitan} from '../src/titans.js'

const kinds = ['hero','ally','foe','elite','guard','boss','auric']
const joints = ['hip','body','head','left','right','thighL','shinL','footL','thighR','shinR','footR']

test('all seven armour designs are available', () => {
  assert.deepEqual(new Set(suits), new Set(kinds))
})

function update({root, mesh}) {
  root.updateMatrixWorld(true)
  mesh.skeleton.update()
}

for (const kind of kinds) {
  test(kind + ' has valid triangles, rigid skinning and coloured optics', () => {
    const {mesh} = makeMech(kind)
    const {attributes, index} = mesh.geometry
    const {position, skinIndex, skinWeight, color, luminous} = attributes
    const bones = mesh.skeleton.bones
    assert.ok(mesh.isSkinnedMesh && mesh.material.vertexColors)
    assert.ok(index.count > 0 && index.count%3 === 0)
    assert.ok(index.array.every(i => Number.isInteger(i) && i>=0 && i<position.count))
    for (const name of ['position','normal','color','finish','luminous','skinIndex','skinWeight']) {
      const attr = attributes[name]
      assert.equal(attr.count, position.count, name)
      assert.equal(attr.itemSize, name.startsWith('skin') ? 4 : 3, name)
      assert.ok(attr.array.every(Number.isFinite), name)
    }
    assert.ok(skinIndex.array.every(i => Number.isInteger(i) && i>=0 && i<bones.length))
    const active = new Set()
    const optics = new Vector3(), paint = new Box3(), v = new Vector3()
    for (let i=0; i<position.count; i++) {
      // Read through Three's accessor to account for normalized byte storage.
      let joint
      for (let k=0; k<4; k++) {
        const weight = skinWeight.getComponent(i,k)
        if (weight===0) continue
        assert.equal(weight, 1)
        assert.equal(joint, undefined, 'armour plates must move with a single joint')
        joint = bones[skinIndex.getComponent(i,k)].name
      }
      assert.ok(joint, 'unbound vertex')
      active.add(joint)
      if (joint==='head') optics.add(v.fromBufferAttribute(luminous,i))
      paint.expandByPoint(v.fromBufferAttribute(color,i))
    }
    // The elite has no separate equipment mesh.
    for (const name of joints) assert.ok(active.has(name), name)
    assert.ok(paint.min.toArray().every(x => x>=0))
    assert.ok(paint.getSize(v).toArray().every(x => x>0), 'paint has no colour variation')
    if (kind==='hero') assert.ok(Math.min(optics.y,optics.z)>optics.x, 'cyan visor')
    else assert.ok(optics.x>Math.max(optics.y,optics.z), 'red visor')
  })

  test(kind + ' stays grounded and inside the culling sphere while animated', () => {
    const model = makeMech(kind)
    const {mesh, animate} = model
    const point = new Vector3(), bounds = new Box3()
    const rest = new Map(), moved = new Set()
    for (const pose of [[0,0,0,0],[.05,1,0,0],[.1,1,1,-1.18],[.15,1,1,1.18]]) {
      animate(...pose)
      update(model)
      assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
      for (const bone of mesh.skeleton.bones) {
        if (!rest.has(bone.name)) rest.set(bone.name, bone.matrix.clone())
        if (!rest.get(bone.name).equals(bone.matrix)) moved.add(bone.name)
      }
      // CPU skinned positions include the pose. The static geometry box does not.
      bounds.makeEmpty()
      for (let i=0; i<mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i,point)
        assert.ok(mesh.boundingSphere.containsPoint(point))
        bounds.expandByPoint(point.applyMatrix4(mesh.matrixWorld))
      }
      const scale = isTitan(kind) ? titanScale : 1
      assert.ok(Math.abs(bounds.min.y)<.15*scale, 'ground contact')
      assert.ok(bounds.max.y>2*scale && bounds.max.y<4*scale, 'standing height')
    }
    for (const name of joints) assert.ok(moved.has(name), name + ' never moved')
  })

  test(kind + ' instances can pose independently', () => {
    const a = makeMech(kind), b = makeMech(kind)
    const first = a.mesh.skeleton, second = b.mesh.skeleton
    assert.notEqual(first, second)
    for (const bone of first.bones) assert.ok(!second.bones.includes(bone))
    update(a)
    update(b)
    const beforeA = first.boneMatrices.slice(), beforeB = second.boneMatrices.slice()
    a.animate(.05,1,1,.7)
    update(a)
    update(b)
    assert.notDeepEqual(first.boneMatrices,beforeA)
    assert.deepEqual(second.boneMatrices,beforeB)
  })
}

test('the campaign deploys all seven gallery models on the field or flanks', async () => {
  const {Battle} = await import('../src/battle.js')
  const game = new Battle()
  const lineup = [game.hero,...game.allies,...game.foes,game.enemy(0,-35,true)]
  const scene=new Scene()
  const advance=createLegions(scene,ground)
  advance(0,0)
  const giants=scene.children.filter(c=>c.name.startsWith('Flank titan '))
  assert.equal(giants.length,6)
  assert.equal(giants.filter(c=>c.name.endsWith('auric')).length,3)
  assert.equal(giants.filter(c=>c.name.endsWith('boss')).length,3)
  for(const rig of giants){
    const kind=rig.name.split(' ').at(-1)
    assert.equal(rig.children[0].geometry,makeMech(kind).mesh.geometry)
    lineup.push({kind})
  }
  for(let n=1;n<=320;n++){
    advance(n*.15,.15)
    for(const rig of giants){
      const mesh=rig.children[0]
      mesh.skeleton.update()
      assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
    }
  }
  assert.deepEqual(new Set(lineup.map(u=>u.kind)),new Set(suits))
})

test('the baked crevice shading matches all seven skins', async () => {
  const {readFileSync} = await import('node:fs')
  const bytes = readFileSync(new URL('../public/armour.bin',import.meta.url))
  let offset = 0
  for (const kind of suits) {
    const count = bytes.readUInt32LE(offset)
    assert.equal(count,makeMech(kind).mesh.geometry.attributes.position.count,kind + ' needs npm run bake')
    offset+=4
    const samples = bytes.subarray(offset,offset+count)
    assert.ok(samples.some(v=>v>221) && samples.some(v=>v<85))
    offset+=count
  }
  assert.equal(offset,bytes.length)
})

test('titans have a wider separate shell, independent shoulder pivots and ground contact',()=>{
  const infantry=makeMech('guard')
  const guardSize=new Box3().setFromObject(infantry.root,true).getSize(new Vector3())
  for (const kind of ['boss','auric']){
    const {root,mesh,animate}=makeMech(kind)
    root.scale.setScalar(1/titanScale)
    for(const name of ['crownL','crownR','left','right','head']){
      assert.ok(mesh.skeleton.getBoneByName(name))
    }
    const size=new Box3().setFromObject(root,true).getSize(new Vector3())
    assert.ok(size.x>guardSize.x+.22)
    assert.ok(size.y*titanScale>guardSize.y*5)
    assert.notEqual(mesh.geometry,infantry.mesh.geometry)
    const feet=[{x:-.51,y:0,z:.12,lift:0},{x:.51,y:.22,z:-.08,lift:.7}]
    animate(2,.9,.5,.2,.7,{feet,phase:2})
    root.updateMatrixWorld(true)
    for(const [i,name] of ['footL','footR'].entries()){
      const foot=mesh.skeleton.getBoneByName(name)
      const actual=foot.getWorldPosition(new Vector3())
      const {x,y,z}=feet[i]
      assert.ok(actual.distanceTo(new Vector3(x,y+.184,z))<.0001)
    }
  }
})

test('the boss plants each foot on a different terrain elevation',()=>{
  const {root,mesh,animate}=makeMech('boss')
  const elevations=[-.078,.095]
  animate(.2,0,0,0,0,null,i=>elevations[i])
  root.updateMatrixWorld(true)
  for(const [i,name] of ['footL','footR'].entries()){
    const pos=mesh.skeleton.getBoneByName(name).getWorldPosition(new Vector3())
    assert.ok(Math.abs(pos.y/titanScale-.184-elevations[i])<1e-5)
  }
})
