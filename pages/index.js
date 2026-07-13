import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Head from 'next/head'
import dynamic from 'next/dynamic'

const ExpenseSplitter = dynamic(() => import('../components/ExpenseSplitter'), { ssr: false })
const Campeonato = dynamic(() => import('../components/Campeonato'), { ssr: false })

// Sound effects - un solo AudioContext compartido (los navegadores limitan a ~6 activos)
let sharedAudioCtx = null
const getAudioCtx = () => {
  if (typeof window === 'undefined') return null
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume()
    return sharedAudioCtx
  } catch (e) {
    return null
  }
}

const playSound = (type) => {
  try {
    const audioCtx = getAudioCtx()
    if (!audioCtx) return
    const oscillator = audioCtx.createOscillator()
    const gainNode = audioCtx.createGain()
    oscillator.connect(gainNode)
    gainNode.connect(audioCtx.destination)

    if (type === 'tap') {
      oscillator.frequency.setValueAtTime(800, audioCtx.currentTime)
      oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.05)
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05)
      oscillator.start()
      oscillator.stop(audioCtx.currentTime + 0.05)
    } else if (type === 'win') {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => {
          try {
            const o = audioCtx.createOscillator()
            const g = audioCtx.createGain()
            o.connect(g)
            g.connect(audioCtx.destination)
            o.frequency.value = freq
            g.gain.setValueAtTime(0.12, audioCtx.currentTime)
            g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15)
            o.start()
            o.stop(audioCtx.currentTime + 0.15)
          } catch(e) {}
        }, i * 120)
      })
    }
  } catch (e) {}
}

// ==================== Persistencia de partida (localStorage, sin registro) ====================
const GAME_KEY = 'yoanoto_partida'

function saveGame(data) {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(GAME_KEY, JSON.stringify(data)) } catch {}
}

function loadGame() {
  if (typeof window === 'undefined') return null
  try {
    const data = JSON.parse(localStorage.getItem(GAME_KEY))
    if (data && data.config && Array.isArray(data.history)) return data
    return null
  } catch { return null }
}

function clearGame() {
  if (typeof window === 'undefined') return
  try { localStorage.removeItem(GAME_KEY) } catch {}
}

// ==================== Serie de la noche (partidas ganadas por pareja de equipos) ====================
const SERIE_KEY = 'yoanoto_serie'

function serieId(config) {
  return `${config.team1.trim().toLowerCase()}|${config.team2.trim().toLowerCase()}`
}

function loadSerie(config) {
  if (typeof window === 'undefined') return { wins1: 0, wins2: 0 }
  try {
    const all = JSON.parse(localStorage.getItem(SERIE_KEY) || '{}')
    return all[serieId(config)] || { wins1: 0, wins2: 0 }
  } catch { return { wins1: 0, wins2: 0 } }
}

function saveSerie(config, serie) {
  if (typeof window === 'undefined') return
  try {
    const all = JSON.parse(localStorage.getItem(SERIE_KEY) || '{}')
    all[serieId(config)] = serie
    localStorage.setItem(SERIE_KEY, JSON.stringify(all))
  } catch {}
}

function clearSerie(config) {
  if (typeof window === 'undefined') return
  try {
    const all = JSON.parse(localStorage.getItem(SERIE_KEY) || '{}')
    delete all[serieId(config)]
    localStorage.setItem(SERIE_KEY, JSON.stringify(all))
  } catch {}
}

// Calcula el puntaje de un equipo a partir del historial (con tope en maxPoints)
function scoreFromHistory(history, team, maxPoints) {
  let s = 0
  for (const h of history) {
    if (h.team === team) s = Math.min(s + h.points, maxPoints)
  }
  return s
}

// Tally square SVG - 5 strokes form a square with diagonal - BIGGER
// Cada rayita se dibuja con una animación de trazo al aparecer
function TallyLine({ x1, y1, x2, y2, color }) {
  return (
    <motion.line
      x1={x1} y1={y1} x2={x2} y2={y2}
      stroke={color} strokeWidth="5" strokeLinecap="round"
      initial={{ pathLength: 0, opacity: 0 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    />
  )
}

function TallySquare({ count, color }) {
  return (
    <svg width="55" height="55" viewBox="0 0 55 55" className="inline-block">
      {count >= 1 && <TallyLine x1="5" y1="5" x2="5" y2="50" color={color} />}
      {count >= 2 && <TallyLine x1="5" y1="5" x2="50" y2="5" color={color} />}
      {count >= 3 && <TallyLine x1="50" y1="5" x2="50" y2="50" color={color} />}
      {count >= 4 && <TallyLine x1="5" y1="50" x2="50" y2="50" color={color} />}
      {count >= 5 && <TallyLine x1="5" y1="50" x2="50" y2="5" color={color} />}
    </svg>
  )
}

// Score tally display - VERTICAL layout (one below another)
function TallyDisplay({ score, color }) {
  const fullGroups = Math.floor(score / 5)
  const remainder = score % 5

  if (score === 0) return <div className="text-gray-300 text-2xl">—</div>

  return (
    <div className="flex flex-col items-center gap-0">
      {[...Array(fullGroups)].map((_, i) => (
        <TallySquare key={i} count={5} color={color} />
      ))}
      {remainder > 0 && <TallySquare count={remainder} color={color} />}
    </div>
  )
}

// Main Menu
function MainMenu({ onTruco, onGastos, onCampeonato, savedGame, onContinue }) {
  const savedScore1 = savedGame ? scoreFromHistory(savedGame.history, 1, savedGame.config.maxPoints) : 0
  const savedScore2 = savedGame ? scoreFromHistory(savedGame.history, 2, savedGame.config.maxPoints) : 0
  return (
    <div
      className="min-h-screen bg-gradient-to-b from-emerald-800 via-emerald-900 to-black flex flex-col"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <Head>
        <title>YoAnoto - Anotador de Truco</title>
      </Head>

      <div className="flex-1 flex flex-col justify-center p-4">
        <div className="w-full max-w-sm mx-auto">
          {/* Logo */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center mb-6"
          >
            <div className="w-24 h-24 mx-auto mb-3 rounded-2xl overflow-hidden shadow-2xl border-2 border-yellow-400">
              <img src="/icon-192.png" alt="YoAnoto" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-4xl font-black text-white tracking-tight drop-shadow-lg">
              YoAnoto
            </h1>
            <p className="text-emerald-300 text-sm">Anotador de Truco QUITILIPIENSE</p>
          </motion.div>

          {/* Main buttons */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="space-y-3"
          >
            {savedGame && (
              <motion.button
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                onClick={onContinue}
                className="w-full py-4 bg-gradient-to-r from-yellow-500 to-amber-500 text-white rounded-2xl font-black text-lg shadow-xl active:scale-98 transition-transform border-2 border-yellow-300"
              >
                ▶️ Continuar partida
                <div className="text-sm font-bold text-yellow-100 mt-0.5">
                  {savedGame.config.team1} {savedScore1} - {savedScore2} {savedGame.config.team2} · a {savedGame.config.maxPoints}
                </div>
              </motion.button>
            )}

            <button
              onClick={onTruco}
              className="w-full py-6 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-2xl font-black text-2xl shadow-xl active:scale-98 transition-transform border-2 border-emerald-400 flex items-center justify-center gap-3"
            >
              🃏 Anotar Truco
            </button>

            <button
              onClick={onCampeonato}
              className="w-full py-5 bg-gradient-to-r from-yellow-500 to-amber-600 text-white rounded-2xl font-black text-2xl shadow-xl active:scale-98 transition-transform border-2 border-yellow-400 flex items-center justify-center gap-3"
            >
              🏆 Campeonato
            </button>

            <button
              onClick={onGastos}
              className="w-full py-6 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-2xl font-black text-2xl shadow-xl active:scale-98 transition-transform border-2 border-amber-400 flex items-center justify-center gap-3"
            >
              💰 Dividir Gastos
            </button>

            <a
              href="https://drive.google.com/file/d/168wgaIPHUZet9ljRpRlQXOFo-qWju52W/view"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 bg-white/10 text-white rounded-xl font-bold text-base flex items-center justify-center gap-2 active:bg-white/20 transition-all"
            >
              📜 Ver Reglamento
            </a>
          </motion.div>

          {/* Credits */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-center mt-6"
          >
            <p className="text-emerald-400/60 text-xs font-mono">
              {'<'}<span className="text-yellow-400/80">dev</span>{'>'} <span className="text-white/70">GaLiSe</span> {'</'}<span className="text-yellow-400/80">dev</span>{'>'}
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

// Truco Config screen
function ConfigScreen({ onStart, onBack }) {
  const [team1, setTeam1] = useState('Nosotros')
  const [team2, setTeam2] = useState('Ellos')
  const [maxPoints, setMaxPoints] = useState(30)
  const [faltaEnvido, setFaltaEnvido] = useState(2)
  const [serieChoice, setSerieChoice] = useState('continuar') // 'continuar' | 'cero'
  const [existingSerie, setExistingSerie] = useState(null)

  // Si esta pareja de equipos ya tiene serie, mostrar la opción de continuarla o arrancar de cero
  useEffect(() => {
    const s = loadSerie({ team1, team2 })
    setExistingSerie(s.wins1 + s.wins2 > 0 ? s : null)
    setSerieChoice('continuar')
  }, [team1, team2])

  const handleStart = () => {
    const config = { team1, team2, maxPoints, faltaEnvido }
    if (existingSerie && serieChoice === 'cero') clearSerie(config)
    onStart(config)
  }

  const pointOptions = [6, 9, 12, 18, 24, 30]

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-emerald-800 via-emerald-900 to-black flex flex-col"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <Head>
        <title>YoAnoto - Configurar Partida</title>
      </Head>

      <div className="flex-1 flex flex-col justify-center p-4">
        <div className="w-full max-w-sm mx-auto">
          {/* Back + Title */}
          <div className="flex items-center mb-4">
            <button
              onClick={onBack}
              className="text-white font-bold text-lg active:text-emerald-300 p-2"
            >
              ← Menú
            </button>
          </div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white rounded-2xl shadow-2xl p-5 space-y-4 border-t-4 border-yellow-500"
          >
            {/* Teams - stacked for easier editing */}
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 font-bold uppercase mb-1 block">
                  🔵 Equipo 1
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={team1}
                    onChange={(e) => setTeam1(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    className="w-full p-4 pr-12 bg-blue-50 border-2 border-blue-300 rounded-xl text-center font-black text-xl text-blue-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    maxLength={12}
                    placeholder="Ej: Nosotros"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 text-xl pointer-events-none">✏️</span>
                </div>
              </div>

              <div className="flex justify-center">
                <div className="w-12 h-12 bg-yellow-400 rounded-full flex items-center justify-center shadow-lg">
                  <span className="text-xl font-black text-yellow-900">VS</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-500 font-bold uppercase mb-1 block">
                  🟠 Equipo 2
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={team2}
                    onChange={(e) => setTeam2(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    className="w-full p-4 pr-12 bg-orange-50 border-2 border-orange-300 rounded-xl text-center font-black text-xl text-orange-800 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                    maxLength={12}
                    placeholder="Ej: Ellos"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-orange-400 text-xl pointer-events-none">✏️</span>
                </div>
              </div>
            </div>

            {/* Points */}
            <div>
              <label className="text-xs text-gray-500 font-bold uppercase mb-2 block text-center">
                🎯 Puntos
              </label>
              <div className="grid grid-cols-6 gap-1.5">
                {pointOptions.map((pts) => (
                  <button
                    key={pts}
                    onClick={() => setMaxPoints(pts)}
                    className={`py-3 rounded-xl font-black text-lg transition-all ${
                      maxPoints === pts
                        ? 'bg-emerald-600 text-white shadow-lg scale-105'
                        : 'bg-gray-100 text-gray-500 active:bg-gray-200'
                    }`}
                  >
                    {pts}
                  </button>
                ))}
              </div>
            </div>

            {/* Falta Envido */}
            <div>
              <label className="text-xs text-gray-500 font-bold uppercase mb-2 block text-center">
                🃏 Falta Envido
              </label>
              <div className="flex gap-2">
                {[1, 2].map((n) => (
                  <button
                    key={n}
                    onClick={() => setFaltaEnvido(n)}
                    className={`flex-1 py-3 rounded-xl font-bold text-lg transition-all ${
                      faltaEnvido === n
                        ? 'bg-red-500 text-white shadow-lg'
                        : 'bg-gray-100 text-gray-500 active:bg-gray-200'
                    }`}
                  >
                    {n} Falta{n > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            {/* Serie existente: continuar o arrancar de cero */}
            {existingSerie && (
              <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-3">
                <p className="text-xs text-yellow-700 font-bold uppercase text-center mb-1">
                  ⭐ Serie en curso
                </p>
                <p className="text-center font-black text-gray-800 mb-2">
                  {team1} {existingSerie.wins1} - {existingSerie.wins2} {team2}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSerieChoice('continuar')}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all ${
                      serieChoice === 'continuar' ? 'bg-yellow-500 text-white shadow' : 'bg-white text-gray-500 border border-gray-200'
                    }`}
                  >
                    Continuar serie
                  </button>
                  <button
                    onClick={() => setSerieChoice('cero')}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all ${
                      serieChoice === 'cero' ? 'bg-red-500 text-white shadow' : 'bg-white text-gray-500 border border-gray-200'
                    }`}
                  >
                    🗑 Empezar de cero
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={handleStart}
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-xl font-black text-xl shadow-xl active:scale-98 transition-transform"
            >
              ¡JUGAR!
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

// Confetti - piezas de colores que caen al ganar
function Confetti() {
  const colors = ['#fbbf24', '#34d399', '#60a5fa', '#f87171', '#c084fc', '#f472b6']
  const pieces = [...Array(45)].map((_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 0.8,
    duration: 2.2 + Math.random() * 1.5,
    size: 7 + Math.random() * 7,
    color: colors[i % colors.length],
    rotate: Math.random() * 720 - 360,
    round: Math.random() > 0.5,
  }))

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ y: '-5vh', rotate: 0, opacity: 1 }}
          animate={{ y: '110vh', rotate: p.rotate, opacity: [1, 1, 0.8] }}
          transition={{ duration: p.duration, delay: p.delay, ease: 'linear' }}
          style={{
            position: 'absolute',
            top: 0,
            left: `${p.x}%`,
            width: p.size,
            height: p.size * (p.round ? 1 : 0.5),
            backgroundColor: p.color,
            borderRadius: p.round ? '50%' : '2px',
          }}
        />
      ))}
    </div>
  )
}

// Winner modal
function WinnerModal({ winner, score1, score2, config, serie, onRematch, onNewGame, onShare, onResetSerie, tournamentLabel, onContinueTournament }) {
  useEffect(() => {
    playSound('win')
  }, [])

  const hasSerie = serie && (serie.wins1 + serie.wins2) > 0

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
    >
      <Confetti />
      <motion.div
        initial={{ scale: 0.5, rotate: -5 }}
        animate={{ scale: 1, rotate: 0 }}
        className="bg-gradient-to-br from-yellow-400 via-yellow-500 to-orange-500 rounded-3xl p-6 text-center w-full max-w-xs shadow-2xl border-4 border-yellow-300"
      >
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 200 }}
          className="text-7xl mb-3"
        >
          🏆
        </motion.div>
        <h2 className="text-xl font-bold text-yellow-900">¡GANADOR!</h2>
        <h3 className="text-3xl font-black text-white mb-2 drop-shadow-lg">{winner}</h3>
        <p className="text-yellow-100 font-bold mb-2">{score1} - {score2} · a {config.maxPoints}</p>

        {tournamentLabel ? (
          <div className="bg-yellow-600/40 rounded-xl px-3 py-2 mb-4">
            <p className="text-xs font-bold text-yellow-100 uppercase">🏆 Campeonato</p>
            <p className="text-base font-black text-white">{tournamentLabel}</p>
          </div>
        ) : hasSerie && (
          <div className="bg-yellow-600/40 rounded-xl px-3 py-2 mb-4">
            <p className="text-xs font-bold text-yellow-100 uppercase">⭐ Serie de la noche</p>
            <p className="text-lg font-black text-white">
              {config.team1} {serie.wins1} - {serie.wins2} {config.team2}
            </p>
            <button
              onClick={onResetSerie}
              className="text-xs font-bold text-yellow-200 underline mt-1 active:text-white"
            >
              🗑 Reiniciar serie
            </button>
          </div>
        )}

        {tournamentLabel ? (
          <button
            onClick={onContinueTournament}
            className="w-full py-3 bg-white text-emerald-700 rounded-xl font-bold text-lg mb-2 shadow-lg active:scale-95 transition-all"
          >
            🏆 Seguir campeonato
          </button>
        ) : (
          <button
            onClick={onRematch}
            className="w-full py-3 bg-white text-emerald-700 rounded-xl font-bold text-lg mb-2 shadow-lg active:scale-95 transition-all"
          >
            🔄 Revancha
          </button>
        )}
        <button
          onClick={onShare}
          className="w-full py-3 bg-green-500 text-white rounded-xl font-bold text-lg mb-2 shadow-lg active:scale-95 transition-all"
        >
          📱 Compartir por WhatsApp
        </button>
        {!tournamentLabel && (
          <button
            onClick={onNewGame}
            className="w-full py-2 text-yellow-100 font-semibold active:text-white"
          >
            Nueva Partida
          </button>
        )}
      </motion.div>
    </motion.div>
  )
}

// Exit confirmation modal
function ExitConfirmModal({ score1, score2, team1, team2, onConfirm, onCancel }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        className="bg-white rounded-2xl p-5 text-center w-full max-w-xs shadow-2xl"
      >
        <div className="text-5xl mb-3">⚠️</div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">¿Salir del partido?</h2>
        <p className="text-gray-600 mb-4">
          Vas a perder el marcador actual:
        </p>
        <div className="bg-gray-100 rounded-xl p-3 mb-4">
          <div className="flex justify-center items-center gap-4 text-2xl font-black">
            <span className="text-blue-700">{team1}: {score1}</span>
            <span className="text-gray-400">-</span>
            <span className="text-orange-700">{team2}: {score2}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold text-lg shadow active:scale-95"
          >
            Seguir
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold text-lg shadow active:scale-95"
          >
            Salir
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// Historial de anotaciones - para resolver dudas de puntos anotados de más/de menos
function HistoryModal({ history, config, onDelete, onClose }) {
  // Recorre el historial calculando el marcador acumulado en cada anotación
  let s1 = 0, s2 = 0
  const rows = history.map((h, idx) => {
    if (h.team === 1) s1 = Math.min(s1 + h.points, config.maxPoints)
    else s2 = Math.min(s2 + h.points, config.maxPoints)
    return { ...h, idx, s1, s2 }
  }).reverse() // más reciente arriba

  const fmtTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-xs shadow-2xl flex flex-col max-h-[80vh]"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-lg font-black text-gray-800">📋 Historial</h2>
          <button
            onClick={onClose}
            className="w-9 h-9 bg-gray-100 text-gray-600 rounded-full font-bold flex items-center justify-center active:bg-gray-200"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {rows.length === 0 ? (
            <p className="text-center text-gray-400 py-8 px-4">Todavía no hay puntos anotados</p>
          ) : (
            rows.map((r) => (
              <div key={r.idx} className="flex items-center justify-between px-4 py-3 border-b border-gray-100 last:border-0">
                <div className="min-w-0">
                  <div className={`font-black text-lg leading-tight ${r.team === 1 ? 'text-blue-700' : 'text-orange-700'}`}>
                    {r.team === 1 ? config.team1 : config.team2}
                    <span className="ml-1.5 inline-block bg-gray-100 text-gray-800 rounded-md px-1.5 text-base" style={{ fontVariantNumeric: 'tabular-nums' }}>+{r.points}</span>
                  </div>
                  <span className="text-sm text-gray-400">{fmtTime(r.ts)} hs</span>
                </div>
                <div className="flex items-center gap-2.5 ml-2">
                  <span className="text-lg font-black text-gray-600 whitespace-nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {r.s1} - {r.s2}
                  </span>
                  <button
                    onClick={() => onDelete(r.idx)}
                    className="w-8 h-8 bg-red-100 text-red-600 rounded-full font-bold text-sm flex items-center justify-center active:bg-red-200"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {rows.length > 0 && (
          <p className="text-xs text-gray-400 text-center px-4 py-2.5 border-t border-gray-100">
            ¿Anotaron un punto de más? Tocá ✕ y el marcador se recalcula solo
          </p>
        )}
      </motion.div>
    </motion.div>
  )
}

// Game screen - FIXED LAYOUT with always visible buttons
function GameScreen({ config, initialHistory, onNewGame, tournament }) {
  const [history, setHistory] = useState(initialHistory || [])
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [serie, setSerie] = useState({ wins1: 0, wins2: 0 })
  const lastTapRef = useRef({ team1: 0, team2: 0 })
  const wakeLockRef = useRef(null)
  const serieCountedRef = useRef(null) // equipo (1|2) ya contado en la serie para esta partida

  // El marcador se deriva del historial: borrar una anotación recalcula todo
  const score1 = scoreFromHistory(history, 1, config.maxPoints)
  const score2 = scoreFromHistory(history, 2, config.maxPoints)
  const winner = score1 >= config.maxPoints ? config.team1 : score2 >= config.maxPoints ? config.team2 : null

  const halfPoints = config.maxPoints / 2
  const phase1 = score1 >= halfPoints ? 'buenas' : 'malas'
  const phase2 = score2 >= halfPoints ? 'buenas' : 'malas'

  // Wake Lock - mantener pantalla encendida durante el partido
  useEffect(() => {
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLockRef.current = await navigator.wakeLock.request('screen')
        }
      } catch (e) {}
    }
    requestWakeLock()

    // Re-activar si el usuario vuelve a la app
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      if (wakeLockRef.current) {
        wakeLockRef.current.release()
        wakeLockRef.current = null
      }
    }
  }, [])

  // Cargar la serie de la noche para esta pareja de equipos (no aplica en campeonato)
  useEffect(() => {
    if (!tournament) setSerie(loadSerie(config))
  }, [config, tournament])

  // Contar la partida en la serie cuando hay ganador (y descontar si se deshace)
  useEffect(() => {
    if (tournament) return
    if (winner && serieCountedRef.current === null) {
      const team = winner === config.team1 ? 1 : 2
      const updated = {
        wins1: serie.wins1 + (team === 1 ? 1 : 0),
        wins2: serie.wins2 + (team === 2 ? 1 : 0),
      }
      serieCountedRef.current = team
      saveSerie(config, updated)
      setSerie(updated)
    } else if (!winner && serieCountedRef.current !== null) {
      const team = serieCountedRef.current
      const updated = {
        wins1: Math.max(0, serie.wins1 - (team === 1 ? 1 : 0)),
        wins2: Math.max(0, serie.wins2 - (team === 2 ? 1 : 0)),
      }
      serieCountedRef.current = null
      saveSerie(config, updated)
      setSerie(updated)
    }
  }, [winner, config, serie])

  const shareResult = () => {
    let text = '🏆 *¡GANADOR: ' + winner.toUpperCase() + '!* 🏆\n\n'
    text += `🃏 Truco a ${config.maxPoints}\n`
    text += `📊 *${config.team1}* ${score1} - ${score2} *${config.team2}*\n`
    if (serie.wins1 + serie.wins2 > 1) {
      text += `\n⭐ *Serie de la noche:*\n`
      text += `${config.team1} ${serie.wins1} - ${serie.wins2} ${config.team2}\n`
    }
    text += '\n_Anotado con YoAnoto_ 🃏\n👉 https://yoanoto.vercel.app'
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  const resetSerie = () => {
    clearSerie(config)
    serieCountedRef.current = null
    setSerie({ wins1: 0, wins2: 0 })
  }

  // Guardar la partida en el teléfono en cada anotación (sin registro)
  // Las partidas de campeonato no se guardan acá: el campeonato tiene su propio estado
  useEffect(() => {
    if (tournament) return
    if (winner || history.length === 0) {
      clearGame()
    } else {
      saveGame({ config, history, savedAt: Date.now() })
    }
  }, [history, winner, config, tournament])

  const addPoints = useCallback((team, points) => {
    if (winner) return
    playSound('tap')
    if (navigator.vibrate) navigator.vibrate(25)
    setHistory((prev) => {
      const current = scoreFromHistory(prev, team, config.maxPoints)
      const pts = Math.min(points, config.maxPoints - current)
      if (pts <= 0) return prev
      return [...prev, { team, points: pts, ts: Date.now() }]
    })
  }, [winner, config.maxPoints])

  const handleTap = (team) => {
    const now = Date.now()
    const key = team === 1 ? 'team1' : 'team2'
    if (now - lastTapRef.current[key] < 200) return
    lastTapRef.current[key] = now
    addPoints(team, 1)
  }

  const getFaltaPoints = () => {
    if (config.faltaEnvido === 1) {
      return config.maxPoints - Math.max(score1, score2)
    } else {
      const leader = Math.max(score1, score2)
      return leader >= halfPoints ? config.maxPoints - leader : halfPoints - leader
    }
  }

  const undo = () => {
    if (history.length === 0) return
    setHistory((prev) => prev.slice(0, -1))
  }

  const deleteHistoryEntry = (idx) => {
    setHistory((prev) => prev.filter((_, i) => i !== idx))
  }

  const rematch = () => {
    // la partida ganada ya quedó contada en la serie; arrancamos la próxima sin descontarla
    serieCountedRef.current = null
    setHistory([])
  }

  const display1 = phase1 === 'buenas' ? score1 - halfPoints : score1
  const display2 = phase2 === 'buenas' ? score2 - halfPoints : score2

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      <Head>
        <title>{score1} - {score2} | YoAnoto</title>
      </Head>

      {/* Header - compact with safe area for iPhone notch */}
      <div
        className="flex items-center justify-between px-3 py-2 bg-emerald-800 text-white"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <button
          onClick={() => {
            if (score1 === 0 && score2 === 0) {
              onNewGame()
            } else {
              setShowExitConfirm(true)
            }
          }}
          className="p-2 active:bg-emerald-700 rounded-lg"
        >
          ⚙️
        </button>
        <div className="flex items-center gap-2">
          <img src="/icon-192.png" alt="" className="w-6 h-6 rounded" />
          <span className="font-bold">a {config.maxPoints}</span>
          {(serie.wins1 + serie.wins2) > 0 && (
            <span className="text-xs font-black bg-yellow-500/90 text-yellow-950 px-2 py-0.5 rounded-full">
              ⭐ {serie.wins1}-{serie.wins2}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowHistory(true)}
            disabled={history.length === 0}
            className="p-2 active:bg-emerald-700 rounded-lg disabled:opacity-30"
          >
            📋
          </button>
          <button
            onClick={undo}
            disabled={history.length === 0}
            className="p-2 active:bg-emerald-700 rounded-lg disabled:opacity-30"
          >
            ↩️
          </button>
        </div>
      </div>

      {/* Score panels - tappable */}
      <div className="flex-1 flex min-h-0">
        {/* Team 1 */}
        <div
          onClick={() => handleTap(1)}
          className={`flex-1 flex flex-col items-center justify-center p-3 cursor-pointer select-none active:opacity-80 transition-all ${
            phase1 === 'buenas' ? 'bg-gradient-to-b from-green-100 to-green-200' : 'bg-gradient-to-b from-red-50 to-red-100'
          }`}
          style={{ touchAction: 'manipulation' }}
        >
          <div className="text-blue-800 font-black text-3xl truncate max-w-full px-1">{config.team1}</div>
          <div className={`text-sm font-bold px-3 py-1 rounded-full mt-1 ${
            phase1 === 'buenas' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
          }`}>
            {phase1 === 'buenas' ? 'BUENAS' : 'MALAS'}
          </div>
          <div className="text-9xl font-black text-blue-800 leading-none my-2">{display1}</div>
          <TallyDisplay score={display1} color={phase1 === 'buenas' ? '#059669' : '#1e40af'} />
        </div>

        {/* Divider */}
        <div className="w-1 bg-gray-400" />

        {/* Team 2 */}
        <div
          onClick={() => handleTap(2)}
          className={`flex-1 flex flex-col items-center justify-center p-3 cursor-pointer select-none active:opacity-80 transition-all ${
            phase2 === 'buenas' ? 'bg-gradient-to-b from-green-100 to-green-200' : 'bg-gradient-to-b from-red-50 to-red-100'
          }`}
          style={{ touchAction: 'manipulation' }}
        >
          <div className="text-orange-800 font-black text-3xl truncate max-w-full px-1">{config.team2}</div>
          <div className={`text-sm font-bold px-3 py-1 rounded-full mt-1 ${
            phase2 === 'buenas' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
          }`}>
            {phase2 === 'buenas' ? 'BUENAS' : 'MALAS'}
          </div>
          <div className="text-9xl font-black text-orange-800 leading-none my-2">{display2}</div>
          <TallyDisplay score={display2} color={phase2 === 'buenas' ? '#059669' : '#c2410c'} />
        </div>
      </div>

      {/* Quick buttons - ALWAYS VISIBLE with safe area for iPhone home indicator */}
      <div
        className="bg-white border-t-2 border-gray-300 p-2 shadow-lg"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Row 1: +3 +4 +6 buttons */}
        <div className="flex gap-1.5 mb-1.5">
          {/* Team 1 buttons */}
          <div className="flex-1 flex gap-1">
            <button
              onClick={() => addPoints(1, 2)}
              className="flex-1 py-2.5 bg-blue-400 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +2
            </button>
            <button
              onClick={() => addPoints(1, 3)}
              className="flex-1 py-2.5 bg-blue-500 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +3
            </button>
            <button
              onClick={() => addPoints(1, 4)}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +4
            </button>
            <button
              onClick={() => addPoints(1, 6)}
              className="flex-1 py-2.5 bg-blue-700 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +6
            </button>
          </div>

          {/* Divider */}
          <div className="w-0.5 bg-gray-300" />

          {/* Team 2 buttons */}
          <div className="flex-1 flex gap-1">
            <button
              onClick={() => addPoints(2, 2)}
              className="flex-1 py-2.5 bg-orange-400 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +2
            </button>
            <button
              onClick={() => addPoints(2, 3)}
              className="flex-1 py-2.5 bg-orange-500 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +3
            </button>
            <button
              onClick={() => addPoints(2, 4)}
              className="flex-1 py-2.5 bg-orange-600 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +4
            </button>
            <button
              onClick={() => addPoints(2, 6)}
              className="flex-1 py-2.5 bg-orange-700 text-white rounded-lg font-black text-lg shadow active:scale-95"
            >
              +6
            </button>
          </div>
        </div>

        {/* Row 2: Falta buttons - wider */}
        <div className="flex gap-1.5">
          <button
            onClick={() => {
              const pts = getFaltaPoints()
              if (pts > 0) addPoints(1, pts)
            }}
            className="flex-1 py-3 bg-red-600 text-white rounded-lg font-bold text-base shadow active:scale-95"
          >
            FALTA +{getFaltaPoints()}
          </button>

          <div className="w-0.5 bg-gray-300" />

          <button
            onClick={() => {
              const pts = getFaltaPoints()
              if (pts > 0) addPoints(2, pts)
            }}
            className="flex-1 py-3 bg-red-600 text-white rounded-lg font-bold text-base shadow active:scale-95"
          >
            FALTA +{getFaltaPoints()}
          </button>
        </div>
      </div>

      {/* Winner modal */}
      <AnimatePresence>
        {winner && (
          <WinnerModal
            winner={winner}
            score1={score1}
            score2={score2}
            config={config}
            serie={serie}
            onRematch={rematch}
            onNewGame={onNewGame}
            onShare={shareResult}
            onResetSerie={resetSerie}
            tournamentLabel={tournament ? tournament.label : null}
            onContinueTournament={tournament ? () => tournament.onMatchEnd(winner) : null}
          />
        )}
      </AnimatePresence>

      {/* Exit confirmation modal */}
      <AnimatePresence>
        {showExitConfirm && (
          <ExitConfirmModal
            score1={score1}
            score2={score2}
            team1={config.team1}
            team2={config.team2}
            onConfirm={() => {
              clearGame()
              onNewGame()
            }}
            onCancel={() => setShowExitConfirm(false)}
          />
        )}
      </AnimatePresence>

      {/* History modal */}
      <AnimatePresence>
        {showHistory && (
          <HistoryModal
            history={history}
            config={config}
            onDelete={deleteHistoryEntry}
            onClose={() => setShowHistory(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Home() {
  // screen: 'menu' | 'truco-config' | 'truco-game' | 'gastos' | 'campeonato'
  const [screen, setScreen] = useState('menu')
  const [gameConfig, setGameConfig] = useState(null)
  const [initialHistory, setInitialHistory] = useState([])
  const [savedGame, setSavedGame] = useState(null)
  const [tournamentMatch, setTournamentMatch] = useState(null)

  // Jugar un partido del campeonato
  const playTournamentMatch = (m) => {
    setTournamentMatch(m)
    setGameConfig({ team1: m.team1, team2: m.team2, maxPoints: m.maxPoints, faltaEnvido: m.faltaEnvido })
    setInitialHistory([])
    setScreen('truco-game')
  }

  // Al terminar (o abandonar) un partido de campeonato, volver al fixture
  const endTournamentMatch = (winnerName) => {
    if (winnerName && tournamentMatch) {
      import('../components/Campeonato').then((mod) => {
        mod.recordTournamentResult(tournamentMatch.id, winnerName)
        setTournamentMatch(null)
        setGameConfig(null)
        setScreen('campeonato')
      })
    } else {
      setTournamentMatch(null)
      setGameConfig(null)
      setScreen('campeonato')
    }
  }

  // Buscar partida guardada al volver al menú (corre solo en el cliente)
  useEffect(() => {
    if (screen === 'menu') {
      const saved = loadGame()
      setSavedGame(saved && saved.history.length > 0 ? saved : null)
    }
  }, [screen])

  const startGame = (config) => {
    clearGame()
    setInitialHistory([])
    setGameConfig(config)
    setScreen('truco-game')
  }

  const continueGame = () => {
    const saved = loadGame()
    if (!saved) return
    setGameConfig(saved.config)
    setInitialHistory(saved.history)
    setScreen('truco-game')
  }

  return (
    <>
      <Head>
        <title>YoAnoto - Anotador de Truco</title>
        <meta name="description" content="Anotador de Truco QUITILIPIENSE - El mejor anotador para tus partidas" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        <meta name="theme-color" content="#065f46" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="manifest" href="/manifest.json" />
      </Head>
      <AnimatePresence mode="wait">
        {screen === 'menu' && (
          <MainMenu
            key="menu"
            onTruco={() => setScreen('truco-config')}
            onGastos={() => setScreen('gastos')}
            onCampeonato={() => setScreen('campeonato')}
            savedGame={savedGame}
            onContinue={continueGame}
          />
        )}
        {screen === 'truco-config' && (
          <ConfigScreen
            key="config"
            onStart={startGame}
            onBack={() => setScreen('menu')}
          />
        )}
        {screen === 'truco-game' && gameConfig && (
          <GameScreen
            key="game"
            config={gameConfig}
            initialHistory={initialHistory}
            tournament={tournamentMatch ? { label: tournamentMatch.label, onMatchEnd: endTournamentMatch } : null}
            onNewGame={() => {
              if (tournamentMatch) {
                endTournamentMatch(null)
              } else {
                setGameConfig(null)
                setInitialHistory([])
                setScreen('truco-config')
              }
            }}
          />
        )}
        {screen === 'campeonato' && (
          <Campeonato
            key="campeonato"
            onBack={() => setScreen('menu')}
            onPlayMatch={playTournamentMatch}
          />
        )}
        {screen === 'gastos' && (
          <ExpenseSplitter
            key="gastos"
            onBack={() => setScreen('menu')}
          />
        )}
      </AnimatePresence>
    </>
  )
}
