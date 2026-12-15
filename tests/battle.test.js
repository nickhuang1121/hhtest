import test from 'node:test'
import assert from 'node:assert/strict'
import {Ray, Vector3} from 'three'
import {beaconPos, ground, obstacles} from '../src/terrain.js'
import {FIRST_WAVE, HOLD, RADIUS, RELOAD, blocked} from '../src/battle.js'

const {atan2, sin, cos, hypot} = Math
const dt = 1/60
const idle = {x:0, y:0, yaw:0, pitch:0}
const eye = u => u.p.clone().add(new Vector3(0, u.kind === 'boss' ? 5.4 : 1.7, 0))
const distance = (a,b) => hypot(a.x-b.x, a.z-b.z)
const sight = (hero,p) => new Ray(eye(hero), p.clone().sub(eye(hero)).normalize())

// The battle module captures Math.random when imported. Give each encounter
// its own stream, restoring the global function before advancing any frames.
async function encounter(t, seed, level=1, emit) {
  const rng = t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 2**32
  })
  try {
    const key = encodeURIComponent(t.name) + '-' + seed
    const {Battle} = await import('../src/battle.js?trial=' + key)
    return new Battle(level, emit)
  } finally {
    rng.mock.restore()
  }
}

// Drive the actual input API. Turn toward the closest visible foe at up to
// three radians per second and circle the beacon once we reach its perimeter.
function pilot(b, step) {
  const h = b.hero
  const nearest = b.foes.filter(e => e.hp>0 && !blocked(eye(h),eye(e)))
    .sort((a,c) => distance(a.p,h.p) - distance(c.p,h.p))[0]
  const aim = (nearest ? eye(nearest) : beaconPos.clone()).sub(eye(h))
  const delta = atan2(aim.x,-aim.z) - h.yaw
  const turn = atan2(sin(delta),cos(delta))
  const yaw = h.yaw + Math.max(-3*step,Math.min(3*step,turn))
  const pitch = atan2(aim.y,hypot(aim.x,aim.z))
  const ray = new Ray(eye(h), new Vector3(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)))
  const locked = !!b.target(ray)
  const dest = beaconPos.clone()
  if (b.inside) {
    dest.x += 6*sin(b.t*.99)
    dest.z += 6*cos(b.t*.99)
  }
  const d = dest.sub(h.p).setY(0).normalize()
  b.advance(step, {
    yaw, pitch, x:d.x*cos(yaw)+d.z*sin(yaw), y:d.x*sin(yaw)-d.z*cos(yaw),
    fire:locked,
    boost:b.marks.some(m => !m.friend && m.age>.5 && distance(m.p,h.p)<m.r),
    wave:nearest && distance(nearest.p,h.p)<14,
    orbital:locked && b.orbital>=RELOAD.orbital,
  }, ray)
}

function checkFrozen(b) {
  const snapshot = () => [b.result,b.t,b.points,b.kills,b.hero.hp,b.hero.p.toArray()]
  const before = snapshot()
  b.advance(dt, {...idle, y:1, fire:true, wave:true}, sight(b.hero,beaconPos))
  assert.deepEqual(snapshot(), before)
}

for (const [level,name] of ['recruit','standard','elite'].entries()) {
  test(name + ' can be won with movement, aiming and abilities alone', async t => {
    const stages = []
    const b = await encounter(t, 1000+level, level, (event,value) => {
      if (event==='stage') stages.push(value)
    })
    for (let i=0; i<120*60 && !b.result; i++) pilot(b,dt)
    assert.deepEqual(stages, [1,2])
    assert.equal(b.result, 'victory')
    assert.ok(b.kills>FIRST_WAVE && b.hold>=HOLD)
    assert.ok(b.hero.hp>0 && b.points>0)
    assert.equal(b.boss.hp, 0)
    assert.equal(b.meter, 1)
    checkFrozen(b)
    t.diagnostic('Simulated time ' + b.t.toFixed(2) + ' s')
  })
}

test('an idle pilot loses and a finished battle cannot advance', async t => {
  const b = await encounter(t, 31)
  const ray = sight(b.hero,beaconPos)
  for (let i=0; i<60*60 && !b.result; i++) b.advance(dt,idle,ray)
  assert.equal(b.result, 'defeat')
  assert.equal(b.hero.hp, 0)
  checkFrozen(b)
})

test('held abilities respect cooldowns and only an active dash prevents damage', async t => {
  const times = {boost:[],wave:[]}
  const b = await encounter(t, 32, 1, event => times[event]?.push(b.t))
  b.allies = []
  b.foes = []
  b.spawned = FIRST_WAVE
  const ray = sight(b.hero,beaconPos)
  const keys = {...idle,boost:true,wave:true}
  b.advance(dt,keys,ray)
  b.hurt(10,beaconPos)
  assert.equal(b.hero.hp, 100)
  while (b.dash>0 && b.t<1) b.advance(dt,keys,ray)
  b.hurt(10,beaconPos)
  assert.equal(b.hero.hp, 90)
  while (b.t<3) b.advance(dt,keys,ray)
  assert.equal(b.hero.hp, 90)
  while (b.t<RELOAD.wave+.2) b.advance(dt,keys,ray)
  assert.equal(b.hero.hp, 100)
  for (const [ability,uses] of Object.entries(times)) {
    assert.ok(uses.length>=2)
    for (let i=1; i<uses.length; i++) {
      const elapsed = uses[i]-uses[i-1]
      assert.ok(elapsed>=RELOAD[ability]-1e-8 && elapsed<=RELOAD[ability]+dt+1e-8)
    }
  }
})

test('the boundary counts as inside and leaving pauses beacon progress', async t => {
  const b = await encounter(t, 33)
  b.stage = 1
  b.hero.p.copy(beaconPos)
  b.hero.p.x += RADIUS
  b.objectives(.25)
  assert.equal(b.hold,.25)
  b.hero.p.x += .01
  b.objectives(.5)
  assert.equal(b.hold,.25)
  b.hero.p.copy(beaconPos)
  b.objectives(.25)
  assert.equal(b.hold,.5)
})

test('cover, clear sight and looking away give distinct target locks', async t => {
  const b = await encounter(t, 34)
  const [x,z,r] = obstacles[0]
  const left = x-r-3, right = x+r+3
  b.hero.p.set(left,ground(left,z),z)
  b.foes = []
  const enemy = b.enemy(right,z)
  assert.equal(b.target(sight(b.hero,eye(enemy))), null)
  enemy.p.z += r*4
  enemy.p.y = ground(right,enemy.p.z)
  const ray = sight(b.hero,eye(enemy))
  assert.equal(b.target(ray), enemy)
  ray.direction.negate()
  assert.equal(b.target(ray), null)
})

test('a lethal strike at capture time prevents the boss transition and full repair', async t => {
  const b = await encounter(t, 35)
  b.stage = 1
  b.hold = HOLD-dt/2
  b.hero.p.copy(beaconPos)
  b.hero.hp = 1
  b.mark(b.hero.p,5)
  const mark = b.marks[0]
  mark.age = mark.time-dt/2
  b.advance(dt,idle,new Ray(eye(b.hero),new Vector3(0,0,-1)))
  assert.equal(b.result,'defeat')
  assert.equal(b.hero.hp,0)
  assert.equal(b.stage,1)
  assert.equal(b.boss,undefined)
})

test('a later orbital impact in the same frame cannot undo defeat', async t => {
  const b = await encounter(t, 36)
  b.stage = 2
  b.boss = b.enemy(0,-35,true)
  b.hero.hp = b.boss.hp = 1
  b.mark(b.hero.p,5)
  b.mark(b.boss.p,10,true)
  for (const mark of b.marks) mark.age = mark.time-dt/2
  b.advance(dt,idle,sight(b.hero,b.boss.p))
  assert.equal(b.result,'defeat')
  assert.equal(b.hero.hp,0)
  assert.equal(b.points,0)
})

test('a hit charges orbital support and a single delayed strike spends that charge', async t => {
  const b = await encounter(t, 37)
  b.foes = []
  b.allies = []
  b.spawned = FIRST_WAVE
  const enemy = b.enemy(0,13)
  enemy.stun = 3
  const ray = sight(b.hero,eye(enemy))
  b.orbital = RELOAD.orbital-1
  b.advance(dt,{...idle,orbital:true,fire:true},ray)
  assert.equal(b.marks.length,0)
  assert.equal(b.orbital,RELOAD.orbital)
  const remaining = enemy.hp
  b.advance(dt,{...idle,orbital:true,fire:true},ray)
  assert.equal(enemy.hp,remaining, 'repeating fire must respect the shot interval')
  assert.equal(b.orbital,0)
  assert.equal(b.marks.length,1)
  assert.ok(b.marks[0].friend)
  assert.deepEqual(b.marks[0].p,enemy.p)
  for (let i=0; i<120 && b.marks.length; i++) b.advance(dt,{...idle,orbital:true},ray)
  assert.equal(b.marks.length,0)
  assert.equal(enemy.hp,0)
  assert.equal(b.kills,1)
  assert.equal(b.orbital,0)
})

test('a pulse clears nearby incoming bolts but leaves distant bolts in flight', async t => {
  const b = await encounter(t, 38)
  const bolt = z => ({
    p:eye(b.hero).add(new Vector3(0,0,-z)), v:new Vector3(0,0,18),
    target:b.hero, power:7, origin:b.foes[0].p.clone(), life:4,
  })
  const far = bolt(20)
  b.bolts = [bolt(1),far]
  b.advance(dt,{...idle,wave:true},sight(b.hero,beaconPos))
  assert.equal(b.hero.hp,100)
  assert.deepEqual(b.bolts,[far])
})

test('spectator pilot can finish using the battle API and every camera pose is finite', async t=>{
  const {pilot:computer,director}=await import('../src/director.js')
  const {PerspectiveCamera}=await import('three')
  const camera=new PerspectiveCamera(62,16/9,.08,370)
  const film=director(),b=await encounter(t,1001)
  for(let i=0;i<90*60&&!b.result;i++){
    computer(b,dt)
    film(camera,b,0)
    assert.ok(camera.position.toArray().every(Number.isFinite))
    assert.ok(camera.quaternion.toArray().every(Number.isFinite))
  }
  assert.equal(b.result,'victory')
})
