// Un solo AudioContext compartido (los navegadores limitan cuántos puede haber)
let ctx = null
function getCtx() {
  if (typeof window === 'undefined') return null
  try {
    if (!ctx || ctx.state === 'closed') ctx = new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  } catch { return null }
}

function nota(freq, cuando, dur, vol, tipo = 'sine', hasta) {
  const c = getCtx()
  if (!c) return
  try {
    const t = c.currentTime + cuando
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = tipo
    o.connect(g)
    g.connect(c.destination)
    o.frequency.setValueAtTime(freq, t)
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.start(t)
    o.stop(t + dur)
  } catch {}
}

const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p) } catch {} }

export function sonar(tipo) {
  if (tipo === 'tanto') { nota(800, 0, 0.06, 0.1, 'sine', 300); vibrar(25) }
  if (tipo === 'mano') { nota(420, 0, 0.09, 0.1, 'triangle'); vibrar(35) }
  if (tipo === 'buenas') { [523, 784].forEach((f, i) => nota(f, i * 0.12, 0.2, 0.12)); vibrar([40, 40, 40]) }
  if (tipo === 'guerrilla') { [196, 196, 294].forEach((f, i) => nota(f, i * 0.16, 0.2, 0.14, 'sawtooth')); vibrar([80, 60, 80, 60, 160]) }
  if (tipo === 'gano') { [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.13, 0.25, 0.13)); vibrar([60, 40, 60, 40, 200]) }
}
