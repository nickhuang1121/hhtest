// Render the transients once. The live mixer only starts pitched copies of
// these buffers, even in a busy fight. Frequencies are in Hz, times in seconds.
const RATE = 24000
const TAU = 2 * Math.PI
const sin = Math.sin
const decay = (t, d) => Math.exp(-t / d)
const env = (t, attack, d) => t < 0 ? 0 : Math.min(1, t / attack) * decay(t, d)
const pitch = steps => 2 ** (steps / 12)
const clamp = n => Math.max(0, Math.min(1, n))
const rnd = () => Math.random() * 2 - 1

function sweep(t, base, range, fall, phase = 0) {
  return sin(TAU * (base * t + range * fall * (1 - decay(t, fall))) + phase)
}

function sample(ctx, duration, fn) {
  const b = ctx.createBuffer(1, Math.ceil(RATE * duration), RATE)
  const data = b.getChannelData(0)
  let low = 0, mid = 0
  for (let i = 0; i < data.length; i++) {
    const white = rnd()
    low += .024 * (white - low)
    mid += .17 * (white - mid)
    const x = fn(i / RATE, 9 * low, 4 * (mid - low), white - mid)
    const fade = Math.min(1, i / 5, (data.length - 1 - i) / 180)
    data[i] = fade * x / (1 + .45 * Math.abs(x))
  }
  return b
}

function palette(c) {
  const samples = {}
  samples.shot = sample(c, .44, (t, l, m, h) =>
    .96 * sweep(t, 84, 210, .016) * env(t, .002, .062)
    + .57 * sweep(t, 294, 1160, .029, 2 * decay(t, .042) * sin(2580*t)) * env(t, .001, .066)
    + (.88*h + .94*m) * decay(t, .014) + .52*l * env(t, .014, .071))
  samples.incoming = sample(c, .49, (t, l, m, h) =>
    (.73 * sweep(t, 259, 710, .106, .84 * sin(921*t) + .35*m) + .32*m) * env(t, .053, .109)
    + (.88*l + .68*h) * env(t-.042, .019, .049))
  samples.hit = sample(c, .24, (t, l, m, h) =>
    (.8 * sin(6690*t) + .63 * sin(10311*t) + .36 * sin(16140*t)) * decay(t, .033)
    + (1.26*h + .85*m + 1.2*l) * decay(t, .018))
  samples.hurt = sample(c, .78, (t, l, m, h) =>
    (1.2 * sweep(t, 52, 97, .107, 2.2 * sin(428*t)) + l + .73*m) * env(t, .003, .143)
    + (h + sin(2819*t)) * decay(t, .032)
    + .68 * sin(2981*t) * (env(t-.06, .012, .067) + env(t-.21, .012, .067)))
  samples.blast = sample(c, 2.45, (t, l, m, h) =>
    (h + 1.6*m) * env(t, .002, .061) + 1.5 * sweep(t, 37, 92, .068, .37*l) * env(t, .008, .19)
    + (1.53*l + .53*m) * (env(t, .028, .34) + .56*env(t-.19, .032, .37) + .33*env(t-.61, .09, .39)))
  samples.dash = sample(c, .72, (t, l, m, h) =>
    (l + 1.3*m + .62*h) * env(t, .085, .129)
    + 1.15 * sweep(t, 587, -512, .136, .28*m) * env(t, .067, .109)
    + .58 * sweep(t, 71, 164, .035) * env(t-.075, .014, .083))
  samples.pulse = sample(c, 2.6, (t, l, m, h) => {
    if (t < .115) return .55 * sin(TAU*t*(62 + 3020*t)) * sin(Math.PI*t/.115)
    const u = t - .115
    return (1.8*l + 1.25*m + .68*h) * env(u, .002, .179)
      + 1.65 * sweep(u, 42, 174, .08) * env(u, .012, .294)
      + (.84 * sweep(u, 146.83, 196, .104, 1.8 * sin(460*u)) + .44*l) * env(u, .11, .481)
      + .38 * sweep(u, 293.66, 112, .161) * env(u, .41, .68)
  })
  samples.step = sample(c, .44, (t, l, m, h) =>
    (1.34 * sweep(t, 64, 68, .035) + .79*l + .29*m) * env(t, .004, .072)
    + (sin(2341*t) + .51*h + .92*m + .39*sin(6310*t)) * (.41*decay(t, .017) + .77 * env(t-.079, .002, .024)))
  samples.select = sample(c, .23, (t, l, m, h) =>
    (.61 * sin(4612*t) + .54 * sin(6918*t)) * env(t, .003, .041) + h * decay(t, .012))
  samples.drum = sample(c, 1.25, (t, l, m) =>
    (1.26 * sweep(t, 53, 80, .039) + .52 * sweep(t, 88, 68, .022)) * env(t, .005, .221)
    + (l + .57*m) * env(t, .003, .058))
  samples.wind = sample(c, 6.8, (t, l, m) =>
    (l + .071*m) * (.52 - .19*sin(3.7*t) + .11*sin(1.47*t)) * Math.min(1, t/.3, (6.8-t)/.3))
  return samples
}

// Short early reflections give the close sounds a sense of scale. The tail
// is shared by the score and effects, with independent noise in each ear.
function space(c, mix) {
  const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.48), c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch)
    let previous = 0
    for (let i = 0; i < data.length; i++) {
      previous += .49 * (rnd() - previous)
      data[i] = .034 * previous * env(i / c.sampleRate - .024, .031, .301)
    }
    for (const [t, amplitude] of [[.031, .36], [.073, -.26], [.131, .16]]) {
      data[Math.floor((t + .013*ch) * c.sampleRate)] += amplitude
    }
  }
  const hall = c.createConvolver()
  hall.normalize = false
  hall.buffer = ir
  hall.connect(mix)
  return hall
}

const CUES = {
  stage: [0, 7, 12],
  victory: [0, 7, 12, 15, 19, 24],
  defeat: [3, 1, 0, -12]
}
const MIN_GAP = { blast: .087, hit: .043, incoming: .066, hurt: .126, step: .09, shot: .04 }
const LEVELS = { shot: .49, incoming: .39, hit: .36, hurt: .42, blast: .47, dash: .45, pulse: .54, step: .23, select: .27 }
const EIGHTH = 60 / 98 / 2
const ROOTS = [0, 0, -2, -5, 0, 3, 1, -2]

export class Sound {
  constructor() {
    this.enabled = true
    this.paused = false
    this.intensity = this.energy = 0
    this.last = {}
    this.beat = 0
  }

  start() {
    if (!this.enabled) return
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context) { this.enabled = false; return }
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
      return
    }
    const c = this.ctx = new Context()
    c.resume().catch(() => {})
    this.samples = palette(c)
    this.master = this._gain(c.destination, 0)
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 9
    limiter.ratio.value = 6
    limiter.attack.value = .003
    limiter.release.value = .19
    limiter.connect(this.master)
    const mix = c.createBiquadFilter()
    mix.type = 'highpass'
    mix.frequency.value = 29
    mix.connect(limiter)
    const hall = space(c, mix)
    this.fx = this._gain(mix, 0)
    this.ui = this._gain(mix, 1)
    this.score = this._gain(mix, 0)
    this.air = this._gain(mix, 0)
    this.fx.connect(this._gain(hall, .25))
    this.score.connect(this._gain(hall, .51))
    this.ui.connect(this._gain(hall, .47))
    this.strings = c.createPeriodicWave(new Float32Array(19),
      Float32Array.of(0, 1, .63, .51, .24, .23, .16, .12, .22, .16, .08, .1, .09, .06, .053, .04, .029, .03, .019))
    this.next = c.currentTime + .05
    this._voice('wind', this.air, this.next, .154, -.78, .69, true)
    this._voice('wind', this.air, this.next, .151, .78, .82, true)
    this._mix()
    this._tick()
    // Scheduling against the audio clock keeps the rhythm independent of FPS.
    this.timer = setInterval(() => this._tick(), 90)
    globalThis.document?.addEventListener('visibilitychange', () => this._mix())
  }

  _gain(target, value) {
    const gain = this.ctx.createGain()
    gain.gain.value = value
    gain.connect(target)
    return gain
  }

  _mix() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.enabled && !globalThis.document?.hidden ? .54 : 0, t, .018)
    this.fx.gain.setTargetAtTime(this.paused ? 0 : 1, t, .027)
    this.score.gain.setTargetAtTime(this.paused ? .19 : 1, t, .19)
    this.air.gain.setTargetAtTime(this.paused ? .39 : 1, t, .21)
  }

  toggle() {
    this.enabled = !this.enabled
    this.start()
    this._mix()
    return this.enabled
  }

  setPaused(value) {
    if (value === this.paused) return
    this.paused = value
    this._mix()
  }

  setIntensity(value) { this.intensity = clamp(value) }

  _voice(name, bus, time, gain, pan, speed = 1, loop = false) {
    const c = this.ctx
    const source = c.createBufferSource()
    source.buffer = this.samples[name]
    source.playbackRate.value = speed
    source.loop = loop
    if (pan && c.createStereoPanner) {
      const node = c.createStereoPanner()
      node.pan.value = Math.max(-1, Math.min(1, pan))
      node.connect(bus)
      bus = node
    }
    source.connect(this._gain(bus, gain))
    source.start(time)
  }

  _note(bus, t, hz, level, attack, length, strings = true) {
    const osc = this.ctx.createOscillator()
    if (strings) osc.setPeriodicWave(this.strings)
    const env = this._gain(bus, 0)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(level, t + attack)
    env.gain.exponentialRampToValueAtTime(.0001, t + length)
    osc.frequency.value = hz
    osc.connect(env)
    osc.start(t)
    osc.stop(t + length + .018)
  }

  play(name, volume = 1, pan = 0) {
    if (!this.enabled || !this.ctx || volume <= 0 || globalThis.document?.hidden) return
    const t = this.ctx.currentTime
    const gain = Math.min(volume, 1.5)
    if (CUES[name]) {
      const pace = name === 'defeat' ? .33 : .144
      CUES[name].forEach((n, i) => {
        const hz = 146.83 * pitch(n)
        this._note(this.ui, t+i*pace, hz, .115*gain, .014, 2.7, false)
        this._note(this.ui, t+i*pace, hz/2, .18*gain, .045, 2.36)
        this._note(this.ui, t+i*pace, hz*2.005, .056*gain, .004, 1.55, false)
      })
      this._voice('drum', this.ui, t, .35*gain, 0, .91)
      return
    }
    if (!(name in LEVELS) || (this.paused && name !== 'select')) return
    if (t - (this.last[name] ?? -1) < (MIN_GAP[name] || .05)) return
    this.last[name] = t
    const variation = name === 'shot' ? .044 : name === 'select' ? 0 : .111
    this._voice(name, name === 'select' ? this.ui : this.fx, t, gain*LEVELS[name], pan, 1+rnd()*variation)
  }

  _tick() {
    if (!this.enabled || globalThis.document?.hidden) return
    const now = this.ctx.currentTime
    if (this.next < now) this.next = now + .01
    while (this.next < now + .21) {
      this.energy += ((this.paused ? 0 : this.intensity) - this.energy) * .28
      this._scoreBeat(this.next, this.beat++, this.energy)
      this.next += EIGHTH
    }
  }

  _scoreBeat(t, beat, e) {
    const i = beat % 16
    const bar = Math.floor(beat/16) % ROOTS.length
    const hz = 73.416 * pitch(ROOTS[bar])
    const bus = this.score
    if (!i) {
      // Sustained fifths move over a low pedal, with two slightly detuned bows.
      this._note(bus, t, 36.708, .22, .79, 8.8, false)
      this._note(bus, t, hz, .118+.06*e, .94, 7.9)
      this._note(bus, t, hz*1.009, .097, 1.28, 7.4)
      this._note(bus, t, hz*1.5, .076+.026*e, 1.65, 7.24)
      if (bar % 2) this._note(bus, t+.4, hz*3, .046, 1.88, 5.84)
    }
    if (!this.paused) {
      const accent = [0, 6, 10, 14].includes(i)
      if (accent || (e > .58 && [3, 9, 13, 15].includes(i))) {
        const level = i === 0 ? .24 + .23*e : accent ? .33*e : .18*e
        this._voice('drum', bus, t, level, rnd()*.37, (accent ? .94 : 1.61) + rnd()*.056)
      }
      if (e > .16 && (e > .48 || !(i % 2))) {
        const offset = [0, 0, 12, 7, 0, 0, 12, 7, 0, 0, 7, 0, 12, 7, 0, 7][i]
        this._note(bus, t, hz*pitch(offset), (.108 + (accent ? .078 : 0))*e, .028, .48)
      }
      if (e > .4 && !(i % 4)) {
        const phrase = [[7, 12, 15, 14], [12, 10, 7, 5], [7, 12, 14, 15], [14, 12, 7, 0]]
        const lead = 146.83 * pitch(phrase[bar % 4][i/4])
        this._note(bus, t, lead, .094*e, .21, 2.18)
        this._note(bus, t, lead*1.006, .061*e, .39, 2.4)
      }
      if (Math.random() < .072 + .028*e) {
        this._voice('blast', this.air, t+Math.random()*.22, .09+rnd()*.042, rnd(), .52+rnd()*.17)
      }
    }
  }
}
