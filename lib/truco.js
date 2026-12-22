// Motor del tanteador: todo se anota por MANO.
// slot = { k: 'mano' | 'pp', a, b, ts, d? }   a/b = tantos de cada equipo en esa mano
//   'mano' = mano redonda (todos juntos)
//   'pp'   = un mano a mano de la guerrilla (pica pica); d = 1, 2 o 3
// El último slot es siempre la mano que se está jugando.

export const GUERRILLA_DEFAULT = { on: true, desde: 6, faltan: 5 }
export const MIN_PUNTOS_GUERRILLA = 18

export const nuevaMano = (ts = Date.now()) => ({ k: 'mano', a: 0, b: 0, ts })

// Malas y buenas existen solo si el partido se parte en dos mitades iguales (a 9 no)
export const mitad = (max) => (max % 2 === 0 ? max / 2 : null)

export function zona(score, max) {
  const m = mitad(max)
  if (m === null) return { zona: null, n: score }
  return score >= m ? { zona: 'buenas', n: score - m } : { zona: 'malas', n: score }
}

export function totales(slots, max) {
  let a = 0, b = 0
  for (const s of slots) { a += s.a; b += s.b }
  return { a: Math.min(a, max), b: Math.min(b, max) }
}

export function usaGuerrilla(config) {
  return !!(config.guerrilla && config.guerrilla.on && config.maxPoints >= MIN_PUNTOS_GUERRILLA)
}

// ¿Con este tanteador corresponde guerrilla? Desde que alguno llega a `desde`
// y hasta que a alguno le faltan `faltan` tantos o menos.
export function tocaGuerrilla(config, a, b) {
  if (!usaGuerrilla(config)) return false
  const puntero = Math.max(a, b)
  return puntero >= config.guerrilla.desde && config.maxPoints - puntero > config.guerrilla.faltan
}

// Qué se juega después de la mano actual (una guerrilla y una redonda, intercaladas)
export function proxima(slots, config) {
  const last = slots[slots.length - 1]
  if (last.k === 'pp' && last.d < 3) return { k: 'pp', d: last.d + 1 }
  if (last.k === 'pp') return { k: 'mano' }
  const t = totales(slots, config.maxPoints)
  return tocaGuerrilla(config, t.a, t.b) ? { k: 'pp', d: 1 } : { k: 'mano' }
}

export function terminarMano(slots, config, ts = Date.now()) {
  return [...slots, { ...proxima(slots, config), a: 0, b: 0, ts }]
}

export function sumar(slots, team, pts, max) {
  const t = totales(slots, max)
  const libre = max - (team === 1 ? t.a : t.b)
  const p = Math.min(pts, libre)
  if (p <= 0) return slots
  const last = slots[slots.length - 1]
  const upd = team === 1 ? { ...last, a: last.a + p } : { ...last, b: last.b + p }
  return [...slots.slice(0, -1), upd]
}

// Saca un tanto de la mano que se está jugando
export function restar(slots, team) {
  const last = slots[slots.length - 1]
  const k = team === 1 ? 'a' : 'b'
  if (last[k] <= 0) return slots
  return [...slots.slice(0, -1), { ...last, [k]: last[k] - 1 }]
}

// Corrige los tantos de una mano. Si la mano en juego todavía está en 0,
// se recalcula si le toca guerrilla o redonda con el tanteador corregido.
export function corregir(slots, i, a, b, config) {
  const out = slots.map((s, j) => (j === i ? { ...s, a: Math.max(0, a), b: Math.max(0, b) } : s))
  const n = out.length - 1
  const open = out[n]
  if (i !== n && n > 0 && open.a === 0 && open.b === 0) {
    const p = proxima(out.slice(0, -1), config)
    out[n] = { ...p, a: 0, b: 0, ts: open.ts }
  }
  return out
}

export function saltearGuerrilla(slots) {
  const last = slots[slots.length - 1]
  if (last.k !== 'pp' || last.d !== 1) return slots
  return [...slots.slice(0, -1), { k: 'mano', a: last.a, b: last.b, ts: last.ts }]
}

export function tantosFalta(config, a, b) {
  const puntero = Math.max(a, b)
  const m = mitad(config.maxPoints)
  if (config.faltaEnvido === 1 || m === null || puntero >= m) return config.maxPoints - puntero
  return m - puntero
}

// Agrupa para mostrar: cada mano redonda, y cada guerrilla con sus 3 manos,
// con el tanteador tal como quedó después.
export function resumen(slots, max) {
  const out = []
  let a = 0, b = 0, nm = 0, ng = 0
  slots.forEach((s, i) => {
    a = Math.min(a + s.a, max)
    b = Math.min(b + s.b, max)
    const enJuego = i === slots.length - 1
    if (s.k === 'mano') {
      out.push({ tipo: 'mano', n: ++nm, i, a: s.a, b: s.b, ts: s.ts, qa: a, qb: b, enJuego })
      return
    }
    if (s.d === 1) out.push({ tipo: 'guerrilla', n: ++ng, manos: [], a: 0, b: 0, ts: s.ts })
    const g = out[out.length - 1]
    g.manos.push({ i, d: s.d, a: s.a, b: s.b, enJuego })
    g.a += s.a
    g.b += s.b
    g.qa = a
    g.qb = b
    g.enJuego = enJuego
  })
  return out
}

// Partidas guardadas con la versión anterior (lista de anotaciones sueltas)
export function migrar(data) {
  if (!data || !data.config) return null
  if (Array.isArray(data.slots) && data.slots.length) return data
  if (!Array.isArray(data.history) || !data.history.length) return null
  const slots = data.history.map((h) => ({
    k: 'mano', a: h.team === 1 ? h.points : 0, b: h.team === 2 ? h.points : 0, ts: h.ts,
  }))
  const config = { ...data.config, guerrilla: data.config.guerrilla || { ...GUERRILLA_DEFAULT, on: false } }
  return { config, slots: [...slots, nuevaMano()], past: [] }
}
