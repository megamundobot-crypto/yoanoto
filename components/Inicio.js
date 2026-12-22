import { useEffect, useState } from 'react'
import { totales, zona, mitad, GUERRILLA_DEFAULT, MIN_PUNTOS_GUERRILLA } from '../lib/truco'
import { leerConfig, guardarConfig, leerSerie, borrarSerie } from '../lib/guardado'
import { Encabezado, Espada, Basto, Oro, Copa, IcoCopaTrofeo, IcoPlata, IcoLibro, IcoSeguir, Paso } from './ui'

const PUNTOS = [6, 9, 12, 18, 24, 30]

// ==================== Menú ====================
function Naipe({ Palo, giro, x, color }) {
  return (
    <span className="absolute left-1/2 top-0 w-[74px] h-[112px] -ml-[37px] rounded-lg bg-crema flex items-center justify-center shadow-xl"
      style={{ transform: `translateX(${x}px) rotate(${giro}deg)`, transformOrigin: '50% 120%', color, outline: '2px solid rgba(29,20,5,.16)', outlineOffset: '-7px' }}>
      <Palo size={42} />
    </span>
  )
}

function Marcador({ g }) {
  const { config, slots } = g
  const t = totales(slots, config.maxPoints)
  return (
    <span className="flex gap-2 w-full">
      {[[config.team1, t.a], [config.team2, t.b]].map(([n, s], k) => {
        const z = zona(s, config.maxPoints)
        return (
          <span key={k} className={`flex-1 min-w-0 rounded-xl px-3 py-2 text-left ${z.zona === 'buenas' ? 'bg-buenas text-buenas-num' : 'bg-malas text-white'}`}>
            <span className="block truncate font-bold">{n}</span>
            <span className="num font-cartel text-2xl">{z.n}</span> <span className="font-bold">{z.zona}</span>
          </span>
        )
      })}
    </span>
  )
}

export function Menu({ partida, onJugar, onContinuar, onCampeonato, onGastos }) {
  const fila = 'w-full h-16 px-4 flex items-center gap-3 text-xl font-bold active:bg-pano-700'
  return (
    <div className="pantalla overflow-y-auto bg-pano-900">
      <div className="min-h-full max-w-sm mx-auto px-4 arriba-seguro abajo-seguro flex flex-col justify-center">
        <div className="relative h-[126px] mt-6" aria-hidden="true">
          <Naipe Palo={Oro} giro={-21} x={-54} color="#A86A00" />
          <Naipe Palo={Copa} giro={-7} x={-18} color="#B52A15" />
          <Naipe Palo={Basto} giro={7} x={18} color="#1F6B43" />
          <Naipe Palo={Espada} giro={21} x={54} color="#1F5C8F" />
        </div>
        <h1 className="relative font-cartel text-center text-crema leading-none" style={{ fontSize: 'clamp(48px,16vw,66px)' }}>YoAnoto</h1>
        <p className="text-center text-crema-apagada text-lg mt-2 mb-7">Anotador de truco quitilipiense</p>

        {partida && (
          <button onClick={onContinuar} className="entra panel w-full p-3 mb-3 active:bg-pano-700">
            <span className="flex items-center justify-between text-lg font-bold mb-2">Seguir la partida <IcoSeguir size={20} /></span>
            <Marcador g={partida} />
          </button>
        )}
        <button onClick={onJugar} className="btn-oro w-full h-[72px] text-2xl">{partida ? 'Partida nueva' : 'Jugar al truco'}</button>
        <div className="panel mt-3 overflow-hidden divide-y divide-pano-700">
          <button onClick={onCampeonato} className={fila}><IcoCopaTrofeo className="text-oro" /> Campeonato <IcoSeguir size={20} className="ml-auto text-pano-500" /></button>
          <button onClick={onGastos} className={fila}><IcoPlata className="text-oro" /> Dividir gastos <IcoSeguir size={20} className="ml-auto text-pano-500" /></button>
          <a href="https://drive.google.com/file/d/168wgaIPHUZet9ljRpRlQXOFo-qWju52W/view" target="_blank" rel="noopener noreferrer" className={fila}><IcoLibro className="text-oro" /> Reglamento <IcoSeguir size={20} className="ml-auto text-pano-500" /></a>
        </div>
        <p className="text-center text-pano-500 text-sm mt-6 mb-2">Hecho por GaLiSe</p>
      </div>
    </div>
  )
}

// ==================== Reglas de la partida (también las usa el campeonato) ====================
export function Reglas({ reglas, onChange }) {
  const { maxPoints, faltaEnvido, guerrilla } = reglas
  const set = (x) => onChange({ ...reglas, ...x })
  const setG = (x) => set({ guerrilla: { ...guerrilla, ...x } })
  const puede = maxPoints >= MIN_PUNTOS_GUERRILLA
  const activa = puede && guerrilla.on
  const m = mitad(maxPoints)
  return (
    <>
      <section>
        <h2 className="text-lg font-bold mb-2">¿A cuántos tantos?</h2>
        <div className="grid grid-cols-6 gap-1.5">
          {PUNTOS.map((p) => <button key={p} aria-pressed={maxPoints === p} onClick={() => set({ maxPoints: p })} className={`${maxPoints === p ? 'opcion-on' : 'opcion'} num h-14 text-xl`}>{p}</button>)}
        </div>
        <p className="text-crema-apagada mt-1.5">{m ? `${m} malas y ${m} buenas.` : 'A 9 no hay malas ni buenas.'}</p>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-2">Falta envido</h2>
        <div className="grid grid-cols-2 gap-2">
          {[[1, 'A una falta'], [2, 'A dos faltas']].map(([n, l]) => <button key={n} aria-pressed={faltaEnvido === n} onClick={() => set({ faltaEnvido: n })} className={`${faltaEnvido === n ? 'opcion-on' : 'opcion'} h-12 text-lg`}>{l}</button>)}
        </div>
        <p className="text-crema-apagada mt-1.5">{faltaEnvido === 1 ? 'Vale lo que le falta al que va ganando para terminar.' : 'En malas vale lo que falta para las buenas. En buenas, lo que falta para terminar.'}</p>
      </section>

      <section className={`rounded-2xl border-2 p-3 ${activa ? 'border-copa bg-pano-800' : 'border-pano-700 bg-pano-800'}`}>
        <button role="switch" aria-checked={activa} disabled={!puede} onClick={() => setG({ on: !guerrilla.on })} className="w-full flex items-center justify-between text-left disabled:opacity-60">
          <span>
            <span className="block text-lg font-bold">Guerrilla (pica pica)</span>
            <span className="block text-crema-apagada">{puede ? 'Para jugar 3 contra 3. La app avisa cuándo toca.' : 'Solo para partidas a 18 o más.'}</span>
          </span>
          <span className={`shrink-0 ml-3 w-14 h-8 rounded-full p-1 transition-colors ${activa ? 'bg-copa' : 'bg-pano-600'}`}><span className={`block w-6 h-6 rounded-full bg-crema transition-transform ${activa ? 'translate-x-6' : ''}`} /></span>
        </button>
        {activa && (
          <div className="mt-3 pt-2 border-t border-pano-700">
            <div className="flex items-center justify-between gap-2 py-1"><span className="text-lg">Empieza cuando uno llega a</span><Paso label="tantos para empezar la guerrilla" value={guerrilla.desde} min={1} max={Math.floor(maxPoints / 2)} onChange={(v) => setG({ desde: v })} /></div>
            <div className="flex items-center justify-between gap-2 py-1"><span className="text-lg">Termina cuando a uno le faltan</span><Paso label="tantos para terminar la guerrilla" value={guerrilla.faltan} min={0} max={Math.floor(maxPoints / 2) - 1} onChange={(v) => setG({ faltan: v })} /></div>
            <p className="text-crema-apagada mt-1">Va una guerrilla de 3 manos y una mano redonda, intercaladas.</p>
          </div>
        )}
      </section>
    </>
  )
}

export const REGLAS_DEFAULT = { maxPoints: 30, faltaEnvido: 2, guerrilla: GUERRILLA_DEFAULT }

export function Configurar({ onStart, onBack, hayPartida }) {
  const [equipos, setEquipos] = useState({ team1: 'Nosotros', team2: 'Ellos' })
  const [reglas, setReglas] = useState(REGLAS_DEFAULT)
  const [serie, setSerie] = useState(null)
  const [deCero, setDeCero] = useState(false)

  // Arranca con lo último que se usó
  useEffect(() => {
    const c = leerConfig()
    if (!c) return
    setEquipos({ team1: c.team1 || 'Nosotros', team2: c.team2 || 'Ellos' })
    setReglas({ maxPoints: c.maxPoints || 30, faltaEnvido: c.faltaEnvido || 2, guerrilla: { ...GUERRILLA_DEFAULT, ...c.guerrilla } })
  }, [])

  const n1 = equipos.team1.trim() || 'Nosotros'
  const n2 = equipos.team2.trim() || 'Ellos'
  const repetidos = n1.toLowerCase() === n2.toLowerCase()

  useEffect(() => {
    const s = leerSerie({ team1: n1, team2: n2 })
    setSerie(s.wins1 + s.wins2 > 0 ? s : null)
    setDeCero(false)
  }, [n1, n2])

  const jugar = () => {
    const config = { team1: n1, team2: n2, ...reglas }
    if (serie && deCero) borrarSerie(config)
    guardarConfig(config)
    onStart(config)
  }

  return (
    <div className="pantalla flex flex-col bg-pano-900">
      <Encabezado titulo="Partida nueva" onBack={onBack} />
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-sm mx-auto px-4 py-4 space-y-6">
          <section>
            <h2 className="text-lg font-bold mb-2">Equipos</h2>
            <div className="space-y-2">
              {[['team1', Espada, 'Nosotros'], ['team2', Basto, 'Ellos']].map(([k, Palo, ph]) => (
                <label key={k} className="relative block">
                  <Palo size={22} className="absolute left-4 top-1/2 -translate-y-1/2 text-crema-apagada" />
                  <input aria-label={k === 'team1' ? 'Primer equipo' : 'Segundo equipo'} value={equipos[k]} maxLength={12} placeholder={ph}
                    onChange={(e) => setEquipos({ ...equipos, [k]: e.target.value })} onFocus={(e) => e.target.select()} className="campo w-full h-14 pl-12 pr-4 text-xl" />
                </label>
              ))}
            </div>
            {repetidos && <p className="text-copa-claro font-bold mt-2">Poneles nombres distintos para no confundirse.</p>}
          </section>

          {serie && (
            <section>
              <h2 className="num text-lg font-bold mb-2">Vienen {n1} {serie.wins1}, {n2} {serie.wins2}</h2>
              <div className="grid grid-cols-2 gap-2">
                <button aria-pressed={!deCero} onClick={() => setDeCero(false)} className={`${deCero ? 'opcion' : 'opcion-on'} h-12 text-lg`}>Es revancha</button>
                <button aria-pressed={deCero} onClick={() => setDeCero(true)} className={`${deCero ? 'opcion-on' : 'opcion'} h-12 text-lg`}>De cero</button>
              </div>
              <p className="text-crema-apagada mt-1.5">{deCero ? 'Las partidas ganadas vuelven a 0 a 0.' : 'Se sigue sumando a las partidas ganadas.'}</p>
            </section>
          )}

          <Reglas reglas={reglas} onChange={setReglas} />
        </div>
      </div>
      <div className="abajo-seguro pt-3 px-4 bg-pano-950">
        <div className="max-w-sm mx-auto">
          {hayPartida && <p className="text-center text-crema-apagada pb-2">Al empezar se borra la partida que quedó sin terminar.</p>}
          <button onClick={jugar} disabled={repetidos} className="btn-oro w-full h-16 text-2xl">Empezar</button>
        </div>
      </div>
    </div>
  )
}
