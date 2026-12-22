// Todo se guarda en el teléfono (localStorage), sin registro.
import { migrar } from './truco'

const PARTIDA = 'yoanoto_partida'
const PARTIDA_CAMP = 'yoanoto_partida_camp'
const SERIE = 'yoanoto_serie'
const CONFIG = 'yoanoto_config'

function leer(key) {
  if (typeof window === 'undefined') return null
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function escribir(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)) } catch {}
}
function borrar(key) {
  try { localStorage.removeItem(key) } catch {}
}

const clave = (camp) => (camp ? PARTIDA_CAMP : PARTIDA)
export const guardarPartida = (data, camp) => escribir(clave(camp), data)
export const leerPartida = (camp) => migrar(leer(clave(camp)))
export const borrarPartida = (camp) => borrar(clave(camp))

export const guardarConfig = (c) => escribir(CONFIG, c)
export const leerConfig = () => leer(CONFIG)

const idSerie = (c) => `${c.team1.trim().toLowerCase()}|${c.team2.trim().toLowerCase()}`
export const leerSerie = (c) => (leer(SERIE) || {})[idSerie(c)] || { wins1: 0, wins2: 0 }
export function guardarSerie(c, serie) {
  escribir(SERIE, { ...(leer(SERIE) || {}), [idSerie(c)]: serie })
}
export function borrarSerie(c) {
  const all = leer(SERIE) || {}
  delete all[idSerie(c)]
  escribir(SERIE, all)
}
