import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Vector3} from 'three'
import {makeMech, suits} from '../src/mechs.js'

const kinds = ['hero','ally','foe','elite','boss']
const joints = ['hip','body','head','left','right','thighL','shinL','footL','thighR','shinR','footR']

test('all five armour designs are available', () => {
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
      const scale = kind==='boss' ? 3 : 1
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

test('the campaign deploys the five gallery models', async () => {
  const {Battle} = await import('../src/battle.js')
  const game = new Battle()
  const lineup = [game.hero,...game.allies,...game.foes,game.enemy(0,-35,true)]
  assert.deepEqual(new Set(lineup.map(u=>u.kind)),new Set(suits))
})

test('the baked crevice shading matches the five skins', async () => {
  const {readFileSync} = await import('node:fs')
  const bytes = readFileSync(new URL('../public/occlusion.bin',import.meta.url))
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
