import { useState, useEffect } from 'react'
import { leerPartida, borrarPartida } from '../lib/guardado'
import { Reglas, REGLAS_DEFAULT } from './Inicio'
import { Encabezado, IcoCerrar, IcoCompartir, IcoDado, IcoMas, IcoTacho, Papelitos } from './ui'

// ==================== Estado del campeonato (localStorage, sin registro) ====================
const CAMP_KEY = 'yoanoto_campeonato'

export function loadCampeonato() {
  if (typeof window === 'undefined') return null
  try {
    const data = JSON.parse(localStorage.getItem(CAMP_KEY))
    return data && Array.isArray(data.teams) ? data : null
  } catch { return null }
}

function saveCampeonato(state) {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(CAMP_KEY, JSON.stringify(state)) } catch {}
}

export function clearCampeonato() {
  if (typeof window === 'undefined') return
  try { localStorage.removeItem(CAMP_KEY) } catch {}
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Arma los partidos de una lista de equipos; si son impares, uno pasa de ronda (bye)
function pairUp(list, bracket, roundN, startId) {
  const teams = [...list]
  let bye = null
  if (teams.length % 2 === 1) {
    bye = teams.splice(Math.floor(Math.random() * teams.length), 1)[0]
  }
  const matches = []
  for (let i = 0; i < teams.length; i += 2) {
    matches.push({
      id: `r${roundN}-${bracket}-${startId + matches.length}`,
      bracket,
      team1: teams[i],
      team2: teams[i + 1],
      winner: null,
    })
  }
  return { matches, bye }
}

// Genera la siguiente ronda a partir de vivos/colgados
function buildRound(state) {
  const roundN = state.rounds.length + 1

  // ¿Final de doble eliminación? (queda 1 invicto y 1 con una derrota)
  if (state.mode === 'doble' && state.vivos.length === 1 && state.colgados.length === 1) {
    return {
      n: roundN,
      esFinal: true,
      matches: [{
        id: `r${roundN}-final-0`,
        bracket: 'final',
        team1: state.vivos[0],
        team2: state.colgados[0],
        winner: null,
      }],
      byes: [],
    }
  }

  const pv = pairUp(state.vivos, 'vivos', roundN, 0)
  const pc = state.mode === 'doble' ? pairUp(state.colgados, 'colgados', roundN, pv.matches.length) : { matches: [], bye: null }
  const byes = []
  if (pv.bye) byes.push({ team: pv.bye, bracket: 'vivos' })
  if (pc.bye) byes.push({ team: pc.bye, bracket: 'colgados' })

  const esFinal = state.mode === 'simple' && state.vivos.length === 2

  return { n: roundN, esFinal, matches: [...pv.matches, ...pc.matches], byes }
}

// Aplica los resultados de la ronda terminada y avanza
function advanceRound(state) {
  const round = state.rounds[state.rounds.length - 1]
  const vivosWinners = []
  const vivosLosers = []
  const colgadosWinners = []
  const colgadosLosers = []

  for (const m of round.matches) {
    const loser = m.winner === m.team1 ? m.team2 : m.team1
    if (m.bracket === 'final') {
      // Doble eliminación: si el invicto pierde la final es su primera derrota,
      // así que quedan uno a uno y se juega la definitiva.
      if (state.mode === 'doble' && !round.definitiva && loser === state.vivos[0]) {
        state.rounds.push({
          n: round.n + 1, esFinal: true, definitiva: true, byes: [],
          matches: [{ id: `r${round.n + 1}-final-0`, bracket: 'final', team1: m.winner, team2: loser, winner: null }],
        })
        return state
      }
      state.champion = m.winner
      state.subcampeon = loser
      return state
    }
    if (m.bracket === 'vivos') { vivosWinners.push(m.winner); vivosLosers.push(loser) }
    else { colgadosWinners.push(m.winner); colgadosLosers.push(loser) }
  }
  for (const b of round.byes) {
    if (b.bracket === 'vivos') vivosWinners.push(b.team)
    else colgadosWinners.push(b.team)
  }

  if (state.mode === 'simple') {
    state.eliminados = [...state.eliminados, ...vivosLosers]
    state.vivos = vivosWinners
    if (state.vivos.length === 1) {
      state.champion = state.vivos[0]
      state.subcampeon = vivosLosers[vivosLosers.length - 1] || null
      return state
    }
  } else {
    state.eliminados = [...state.eliminados, ...colgadosLosers]
    state.vivos = vivosWinners
    state.colgados = [...colgadosWinners, ...vivosLosers]
    if (state.vivos.length === 1 && state.colgados.length === 0) {
      state.champion = state.vivos[0]
      return state
    }
  }

  state.rounds.push(buildRound(state))
  return state
}

// Registrar el resultado de un partido (la usa Home cuando termina un partido de campeonato)
export function recordTournamentResult(matchId, winnerName) {
  const state = loadCampeonato()
  if (!state) return
  const round = state.rounds[state.rounds.length - 1]
  const match = round.matches.find((m) => m.id === matchId)
  if (!match || match.winner) return
  match.winner = winnerName
  if (round.matches.every((m) => m.winner)) {
    advanceRound(state)
  }
  saveCampeonato(state)
}

// ==================== UI ====================
const nombreRonda = (r) => (r.definitiva ? 'Final definitiva' : r.esFinal ? 'Final' : `Ronda ${r.n}`)

export default function Campeonato({ onBack, onPlayMatch }) {
  const [state, setState] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [enCurso, setEnCurso] = useState(null)
  const [teams, setTeams] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [reglas, setReglas] = useState(REGLAS_DEFAULT)
  const [mode, setMode] = useState('simple')
  const [confirmEnd, setConfirmEnd] = useState(false)

  useEffect(() => {
    setState(loadCampeonato())
    const g = leerPartida(true)
    setEnCurso(g && g.torneo ? g.torneo : null)
    setLoaded(true)
  }, [])

  const nombre = inputValue.trim()
  const repetido = teams.some((x) => x.toLowerCase() === nombre.toLowerCase())
  const addTeam = () => {
    if (!nombre || repetido) return
    setTeams([...teams, nombre])
    setInputValue('')
  }

  const sortear = () => {
    const newState = {
      teams, ...reglas, mode, vivos: shuffle(teams), colgados: [], eliminados: [], rounds: [],
      champion: null, subcampeon: null, createdAt: Date.now(),
    }
    newState.rounds.push(buildRound(newState))
    borrarPartida(true)
    setEnCurso(null)
    saveCampeonato(newState)
    setState(newState)
  }

  const terminar = () => {
    clearCampeonato()
    borrarPartida(true)
    setState(null)
    setConfirmEnd(false)
    setTeams([])
  }

  const shareCampeonato = () => {
    let text = '🏆 *CAMPEONATO DE TRUCO - YoAnoto* 🏆\n\n'
    text += `${state.mode === 'doble' ? '♻️ Doble eliminación' : '⚔️ Eliminación simple'} · a ${state.maxPoints}\n`
    text += `👥 ${state.teams.length} equipos\n\n`
    state.rounds.forEach((r) => {
      text += `*${nombreRonda(r)}*\n`
      r.matches.forEach((m) => {
        if (m.winner) {
          const loser = m.winner === m.team1 ? m.team2 : m.team1
          text += `  ✅ *${m.winner}* le ganó a ${loser}\n`
        } else {
          text += `  ⏳ ${m.team1} vs ${m.team2}\n`
        }
      })
      r.byes?.forEach((b) => { text += `  😴 ${b.team} pasa de ronda\n` })
      text += '\n'
    })
    if (state.champion) {
      text += `👑 *CAMPEÓN: ${state.champion.toUpperCase()}* 👑\n\n`
    }
    text += '_Organizado con YoAnoto_ 🃏\n👉 https://yoanoto.vercel.app'
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  if (!loaded) return <div className="pantalla bg-pano-900" />

  const formato = state && (state.mode === 'doble' ? 'Doble eliminación' : 'Eliminación simple')

  return (
    <div className="pantalla flex flex-col bg-pano-900">
      <Encabezado titulo="Campeonato" onBack={onBack} derecha={state && (
        <button aria-label="Borrar campeonato" onClick={() => setConfirmEnd(true)} className="w-11 h-11 flex items-center justify-center text-crema-apagada active:text-crema"><IcoTacho size={22} /></button>
      )} />

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-sm mx-auto px-4 py-4 space-y-6">
          {!state && (
            <>
              <section>
                <h2 className="text-lg font-bold mb-2">Equipos{teams.length > 0 && <span className="num text-crema-apagada"> ({teams.length})</span>}</h2>
                <div className="flex gap-2">
                  <input aria-label="Nombre del equipo" value={inputValue} onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTeam() } }}
                    className="campo flex-1 min-w-0 h-14 px-4 text-xl" placeholder="Nombre del equipo" maxLength={14} />
                  <button aria-label="Agregar equipo" onClick={addTeam} disabled={!nombre || repetido} className="btn-crema w-14 h-14"><IcoMas /></button>
                </div>
                {repetido && nombre && <p className="text-copa-claro font-bold mt-2">Ese equipo ya está.</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  {teams.map((t) => (
                    <span key={t} className="entra flex items-center gap-1 bg-crema text-tinta rounded-xl pl-3 text-lg font-bold">{t}
                      <button aria-label={`Sacar a ${t}`} onClick={() => setTeams(teams.filter((x) => x !== t))} className="w-10 h-11 flex items-center justify-center text-tinta-2"><IcoCerrar size={18} /></button>
                    </span>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-lg font-bold mb-2">Formato</h2>
                <div className="grid grid-cols-2 gap-2">
                  {[['simple', 'Eliminación simple'], ['doble', 'Doble eliminación']].map(([k, l]) => (
                    <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)} className={`${mode === k ? 'opcion-on' : 'opcion'} h-14 text-lg leading-tight`}>{l}</button>
                  ))}
                </div>
                <p className="text-crema-apagada mt-1.5">{mode === 'simple' ? 'El que pierde un partido queda afuera.' : 'Con una derrota se sigue por el repechaje. Con la segunda, afuera.'}</p>
              </section>

              <Reglas reglas={reglas} onChange={setReglas} />
            </>
          )}

          {state && state.champion && (
            <section className="entra bg-oro text-tinta rounded-3xl p-5 text-center">
              <p className="text-xl font-bold">Campeón</p>
              <h2 className="font-cartel text-4xl leading-tight break-words">{state.champion}</h2>
              {state.subcampeon && <p className="text-lg mt-1">Subcampeón: {state.subcampeon}</p>}
            </section>
          )}

          {state && (
            <>
              <p className="num text-center text-crema-apagada text-lg">{formato}, a {state.maxPoints}, {state.teams.length} equipos</p>
              {state.rounds.map((round, ri) => {
                const actual = ri === state.rounds.length - 1 && !state.champion
                return (
                  <section key={round.n} className="panel overflow-hidden">
                    <h3 className={`px-4 py-2 text-lg font-bold ${round.esFinal ? 'bg-oro text-tinta' : 'bg-pano-700'}`}>{nombreRonda(round)}</h3>
                    {round.definitiva && <p className="px-4 pt-2 text-crema-apagada">Quedaron con una derrota cada uno. El que gana es campeón.</p>}
                    <div className="divide-y divide-pano-700">
                      {round.matches.map((m) => {
                        const seguir = actual && enCurso && enCurso.id === m.id && enCurso.team1 === m.team1
                        const linea = (t) => (
                          <span className={`block truncate text-xl font-bold ${m.winner ? (m.winner === t ? 'text-oro' : 'text-pano-500 line-through') : ''}`}>{t}</span>
                        )
                        return (
                          <div key={m.id} className="px-4 py-2.5 flex items-center gap-3">
                            <div className="flex-1 min-w-0">
                              {m.bracket === 'colgados' && <span className="block text-sm font-bold text-copa-claro">Repechaje</span>}
                              {linea(m.team1)}{linea(m.team2)}
                            </div>
                            {!m.winner && actual && (
                              <button onClick={() => onPlayMatch({
                                id: m.id, team1: m.team1, team2: m.team2, maxPoints: state.maxPoints, faltaEnvido: state.faltaEnvido, guerrilla: state.guerrilla,
                                label: `${nombreRonda(round)}${m.bracket === 'colgados' ? ', repechaje' : ''}`,
                              })} className={`${seguir ? 'btn-crema' : 'btn-oro'} h-12 px-5 text-lg shrink-0`}>{seguir ? 'Seguir' : 'Jugar'}</button>
                            )}
                          </div>
                        )
                      })}
                      {round.byes && round.byes.map((b) => <p key={b.team} className="px-4 py-2.5 text-crema-apagada"><b className="text-crema">{b.team}</b> pasa sin jugar</p>)}
                    </div>
                  </section>
                )
              })}
              {state.mode === 'doble' && !state.champion && state.colgados.length > 0 && <p className="text-crema-apagada">Con una derrota: <b className="text-crema">{state.colgados.join(', ')}</b></p>}
              {state.eliminados.length > 0 && <p className="text-crema-apagada">Eliminados: {state.eliminados.join(', ')}</p>}
              <button onClick={shareCampeonato} className="btn-wpp w-full h-14 text-xl"><IcoCompartir size={22} /> Compartir por WhatsApp</button>
              {state.champion && <button onClick={terminar} className="btn-pano w-full h-14 text-lg">Armar otro campeonato</button>}
            </>
          )}
        </div>
      </div>

      {!state && (
        <div className="abajo-seguro pt-3 px-4 bg-pano-950">
          <div className="max-w-sm mx-auto">
            <button onClick={sortear} disabled={teams.length < 2} className="btn-oro w-full h-16 text-2xl"><IcoDado size={26} /> {teams.length < 2 ? 'Agregá 2 equipos o más' : 'Sortear los partidos'}</button>
          </div>
        </div>
      )}

      {state && state.champion && <Papelitos />}

      {confirmEnd && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4" onClick={() => setConfirmEnd(false)}>
          <div role="dialog" aria-modal="true" aria-label="Borrar campeonato" className="entra panel w-full max-w-xs p-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-cartel text-xl">¿Borrar el campeonato?</h2>
            <p className="text-crema-apagada text-lg my-3">Se pierden los partidos y los resultados.</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmEnd(false)} className="btn-pano flex-1 h-12 text-lg">Cancelar</button>
              <button onClick={terminar} className="btn-copa flex-1 h-12 text-lg">Borrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
