import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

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
export default function Campeonato({ onBack, onPlayMatch }) {
  const [state, setState] = useState(null)
  const [loaded, setLoaded] = useState(false)

  // Setup form
  const [teams, setTeams] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [maxPoints, setMaxPoints] = useState(30)
  const [faltaEnvido, setFaltaEnvido] = useState(2)
  const [mode, setMode] = useState('simple')
  const [confirmEnd, setConfirmEnd] = useState(false)

  useEffect(() => {
    setState(loadCampeonato())
    setLoaded(true)
  }, [])

  const addTeam = () => {
    const t = inputValue.trim()
    if (t && !teams.includes(t)) {
      setTeams([...teams, t])
      setInputValue('')
    }
  }

  const sortear = () => {
    const vivos = shuffle(teams)
    const newState = {
      teams,
      maxPoints,
      faltaEnvido,
      mode,
      vivos,
      colgados: [],
      eliminados: [],
      rounds: [],
      champion: null,
      subcampeon: null,
      createdAt: Date.now(),
    }
    newState.rounds.push(buildRound(newState))
    saveCampeonato(newState)
    setState(newState)
  }

  const terminar = () => {
    clearCampeonato()
    setState(null)
    setConfirmEnd(false)
    setTeams([])
  }

  const shareCampeonato = () => {
    let text = '🏆 *CAMPEONATO DE TRUCO - YoAnoto* 🏆\n\n'
    text += `${state.mode === 'doble' ? '♻️ Doble eliminación' : '⚔️ Eliminación simple'} · a ${state.maxPoints}\n`
    text += `👥 ${state.teams.length} equipos\n\n`
    state.rounds.forEach((r) => {
      text += `*${r.esFinal ? '🏁 FINAL' : `Ronda ${r.n}`}*\n`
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

  if (!loaded) return <div className="h-screen bg-gray-100" />

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      {/* Header */}
      <div
        className="bg-emerald-800 text-white px-3 py-2 flex items-center justify-between"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <button onClick={onBack} className="p-2 active:bg-emerald-700 rounded-lg font-bold text-lg">
          ← Menú
        </button>
        <span className="font-bold text-xl">🏆 Campeonato</span>
        <div className="w-16 text-right">
          {state && (
            <button onClick={() => setConfirmEnd(true)} className="p-2 text-emerald-300 active:text-white text-sm">
              🗑
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="w-full max-w-sm mx-auto space-y-4 pb-8">

          {/* ============ SETUP ============ */}
          {!state && (
            <>
              <div className="text-center">
                <div className="text-5xl mb-2">🎲</div>
                <h2 className="text-2xl font-black text-gray-800">Armar campeonato</h2>
                <p className="text-gray-500 text-base mt-1">Cargá los equipos y sorteamos el fixture</p>
              </div>

              {/* Equipos */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTeam() } }}
                  className="flex-1 p-4 bg-white border-2 border-gray-300 rounded-xl text-xl font-bold text-gray-800 focus:border-emerald-500 focus:outline-none"
                  placeholder="Nombre del equipo..."
                  maxLength={14}
                />
                <button
                  onClick={addTeam}
                  disabled={!inputValue.trim()}
                  className="px-6 py-4 bg-emerald-600 text-white rounded-xl font-black text-2xl shadow active:scale-95 disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <div className="space-y-2">
                <AnimatePresence>
                  {teams.map((t) => (
                    <motion.div
                      key={t}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex items-center justify-between bg-white p-3.5 rounded-xl shadow border border-gray-200"
                    >
                      <span className="font-bold text-gray-800 text-lg">🃏 {t}</span>
                      <button
                        onClick={() => setTeams(teams.filter((x) => x !== t))}
                        className="w-9 h-9 bg-red-100 text-red-600 rounded-full font-bold flex items-center justify-center active:bg-red-200"
                      >
                        ✕
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {/* Modo */}
              <div>
                <label className="text-xs text-gray-500 font-bold uppercase mb-2 block text-center">Formato</label>
                <div className="space-y-2">
                  <button
                    onClick={() => setMode('simple')}
                    className={`w-full p-3 rounded-xl text-left transition-all border-2 ${
                      mode === 'simple' ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg' : 'bg-white text-gray-600 border-gray-200'
                    }`}
                  >
                    <span className="font-black">⚔️ Eliminación simple</span>
                    <p className={`text-sm ${mode === 'simple' ? 'text-emerald-100' : 'text-gray-400'}`}>Perdés un partido y quedás afuera</p>
                  </button>
                  <button
                    onClick={() => setMode('doble')}
                    className={`w-full p-3 rounded-xl text-left transition-all border-2 ${
                      mode === 'doble' ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg' : 'bg-white text-gray-600 border-gray-200'
                    }`}
                  >
                    <span className="font-black">♻️ Doble eliminación</span>
                    <p className={`text-sm ${mode === 'doble' ? 'text-emerald-100' : 'text-gray-400'}`}>Podés perder un partido y seguís; a la segunda derrota quedás afuera</p>
                  </button>
                </div>
              </div>

              {/* Puntos */}
              <div>
                <label className="text-xs text-gray-500 font-bold uppercase mb-2 block text-center">🎯 Puntos por partido</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {[6, 9, 12, 18, 24, 30].map((pts) => (
                    <button
                      key={pts}
                      onClick={() => setMaxPoints(pts)}
                      className={`py-3 rounded-xl font-black text-lg transition-all ${
                        maxPoints === pts ? 'bg-emerald-600 text-white shadow-lg scale-105' : 'bg-gray-100 text-gray-500 active:bg-gray-200'
                      }`}
                    >
                      {pts}
                    </button>
                  ))}
                </div>
              </div>

              {/* Falta envido */}
              <div>
                <label className="text-xs text-gray-500 font-bold uppercase mb-2 block text-center">🃏 Falta Envido</label>
                <div className="flex gap-2">
                  {[1, 2].map((n) => (
                    <button
                      key={n}
                      onClick={() => setFaltaEnvido(n)}
                      className={`flex-1 py-3 rounded-xl font-bold text-lg transition-all ${
                        faltaEnvido === n ? 'bg-red-500 text-white shadow-lg' : 'bg-gray-100 text-gray-500 active:bg-gray-200'
                      }`}
                    >
                      {n} Falta{n > 1 ? 's' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={sortear}
                disabled={teams.length < 2}
                className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-black text-xl shadow-xl active:scale-98 transition-transform disabled:opacity-40"
              >
                🎲 ¡SORTEAR FIXTURE!
              </button>
              {teams.length < 2 && (
                <p className="text-center text-gray-400 text-sm">Agregá al menos 2 equipos (ideal 4 u 8)</p>
              )}
            </>
          )}

          {/* ============ CAMPEÓN ============ */}
          {state && state.champion && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-gradient-to-br from-yellow-400 via-yellow-500 to-orange-500 rounded-3xl p-6 text-center shadow-2xl border-4 border-yellow-300"
            >
              <div className="text-6xl mb-2">👑</div>
              <h2 className="text-lg font-bold text-yellow-900">¡CAMPEÓN!</h2>
              <h3 className="text-3xl font-black text-white drop-shadow-lg">{state.champion}</h3>
              {state.subcampeon && (
                <p className="text-yellow-100 font-bold mt-1">🥈 Subcampeón: {state.subcampeon}</p>
              )}
            </motion.div>
          )}

          {/* ============ FIXTURE ============ */}
          {state && (
            <>
              <div className="text-center text-sm font-bold text-gray-500">
                {state.mode === 'doble' ? '♻️ Doble eliminación' : '⚔️ Eliminación simple'} · a {state.maxPoints} · {state.teams.length} equipos
              </div>

              {state.rounds.map((round, ri) => {
                const esActual = ri === state.rounds.length - 1 && !state.champion
                return (
                  <div key={round.n} className="bg-white rounded-2xl shadow border border-gray-200 overflow-hidden">
                    <div className={`px-4 py-2.5 border-b font-black ${round.esFinal ? 'bg-yellow-50 border-yellow-200 text-yellow-700' : 'bg-emerald-50 border-emerald-100 text-emerald-700'}`}>
                      {round.esFinal ? '🏁 FINAL' : `Ronda ${round.n}`}
                      {esActual && !round.esFinal && <span className="ml-2 text-xs font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full">EN JUEGO</span>}
                    </div>
                    <div className="divide-y divide-gray-100">
                      {round.matches.map((m, mi) => (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: esActual ? mi * 0.15 : 0 }}
                          className="px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            {m.bracket === 'colgados' && (
                              <span className="text-[10px] font-bold text-orange-500 uppercase">♻️ Repechaje</span>
                            )}
                            <div className="font-bold text-gray-800 leading-tight">
                              <span className={m.winner === m.team1 ? 'text-emerald-600' : m.winner ? 'text-gray-400 line-through' : ''}>{m.team1}</span>
                              <span className="text-gray-400 mx-1.5 text-sm">vs</span>
                              <span className={m.winner === m.team2 ? 'text-emerald-600' : m.winner ? 'text-gray-400 line-through' : ''}>{m.team2}</span>
                            </div>
                          </div>
                          {m.winner ? (
                            <span className="text-emerald-600 font-black text-sm whitespace-nowrap">✅ {m.winner}</span>
                          ) : esActual ? (
                            <button
                              onClick={() => onPlayMatch({
                                id: m.id,
                                team1: m.team1,
                                team2: m.team2,
                                maxPoints: state.maxPoints,
                                faltaEnvido: state.faltaEnvido,
                                label: round.esFinal ? '🏁 FINAL' : `Ronda ${round.n}${m.bracket === 'colgados' ? ' · Repechaje' : ''}`,
                              })}
                              className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-black text-sm shadow active:scale-95 whitespace-nowrap"
                            >
                              ▶️ Jugar
                            </button>
                          ) : (
                            <span className="text-gray-300 text-sm">⏳</span>
                          )}
                        </motion.div>
                      ))}
                      {round.byes?.map((b) => (
                        <div key={b.team} className="px-4 py-2.5 text-sm text-gray-500">
                          😴 <span className="font-bold">{b.team}</span> pasa de ronda sin jugar
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}

              {/* Estado de equipos en doble eliminación */}
              {state.mode === 'doble' && !state.champion && state.colgados.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-2.5 text-sm">
                  <span className="font-bold text-orange-600">♻️ Con una derrota:</span>{' '}
                  <span className="text-orange-800">{state.colgados.join(', ')}</span>
                </div>
              )}
              {state.eliminados.length > 0 && (
                <div className="bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-sm">
                  <span className="font-bold text-gray-500">🪦 Eliminados:</span>{' '}
                  <span className="text-gray-500">{state.eliminados.join(', ')}</span>
                </div>
              )}

              <button
                onClick={shareCampeonato}
                className="w-full py-4 bg-green-500 text-white rounded-xl font-bold text-lg shadow-lg active:scale-95 flex items-center justify-center gap-2"
              >
                📱 Compartir fixture por WhatsApp
              </button>

              {state.champion && (
                <button
                  onClick={terminar}
                  className="w-full py-3 bg-gray-200 text-gray-700 rounded-xl font-bold text-lg active:scale-95"
                >
                  🎲 Armar otro campeonato
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Confirmar terminar campeonato */}
      <AnimatePresence>
        {confirmEnd && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
              className="bg-white rounded-2xl p-5 text-center w-full max-w-xs shadow-2xl"
            >
              <div className="text-5xl mb-3">⚠️</div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">¿Borrar el campeonato?</h2>
              <p className="text-gray-600 mb-4">Se pierde el fixture y los resultados.</p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmEnd(false)} className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold shadow active:scale-95">
                  Seguir
                </button>
                <button onClick={terminar} className="flex-1 py-3 bg-red-100 text-red-600 rounded-xl font-bold shadow active:scale-95">
                  Borrar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
