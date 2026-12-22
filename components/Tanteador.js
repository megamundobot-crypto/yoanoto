import { useState, useEffect, useRef, useCallback } from 'react'
import Head from 'next/head'
import {
  nuevaMano, totales, zona, mitad, proxima, terminarMano, sumar, restar, corregir, saltearGuerrilla, tantosFalta, resumen, tocaGuerrilla,
} from '../lib/truco'
import { guardarPartida, borrarPartida, leerSerie, guardarSerie, borrarSerie } from '../lib/guardado'
import { sonar } from '../lib/sonido'
import Historial, { UltimaMano, Corregir } from './Historial'
import { Espada, Basto, Palitos, Papelitos, IcoVolver, IcoDeshacer, IcoLista, IcoOk, IcoLapiz, IcoCompartir } from './ui'

const ORDINAL = ['', '1ª', '2ª', '3ª']

function usePantallaPrendida() {
  useEffect(() => {
    let lock = null
    const pedir = async () => {
      try { if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen') } catch {}
    }
    pedir()
    document.addEventListener('visibilitychange', pedir)
    return () => {
      document.removeEventListener('visibilitychange', pedir)
      if (lock) lock.release().catch(() => {})
    }
  }, [])
}

// ==================== Columna de cada equipo ====================
// Tan grande como entre. Los dos equipos usan siempre el mismo tamaño:
// si alguno tiene dos cifras, el límite es el ancho de la columna.
const tamano = (dosCifras, alto) => `min(${alto}, ${dosCifras ? 32 : 46}vw, ${dosCifras ? 190 : 270}px)`
const faltan = (n) => `${n === 1 ? 'falta' : 'faltan'} ${n}`

function Equipo({ nombre, Palo, score, max, compacto, dosCifras, onTap }) {
  const z = zona(score, max)
  const buenas = z.zona === 'buenas'
  const m = mitad(max)
  return (
    <button onClick={onTap} aria-label={`${nombre}: ${z.n} ${z.zona || ''}. Tocar para sumar 1`}
      className={`relative flex-1 min-w-0 flex flex-col items-center rounded-2xl overflow-hidden border-2 transition-colors duration-500 active:brightness-125 ${
        buenas ? 'bg-buenas border-buenas-num text-white' : 'bg-malas border-white/25 text-white'}`}>
      <span className={`w-full flex items-center justify-center gap-1.5 px-2 ${compacto ? 'pt-1' : 'pt-2'}`}>
        <Palo size={20} className="opacity-80" />
        <span className={`truncate font-extrabold ${compacto ? 'text-xl' : 'text-2xl'}`}>{nombre}</span>
      </span>
      <span className="flex-1 min-h-0 flex flex-col items-center justify-center">
        <span key={score} className={`salto num font-cartel leading-none ${buenas ? 'text-buenas-num' : ''}`} style={{ fontSize: tamano(dosCifras, compacto ? '11vh' : '27vh') }}>{z.n}</span>
        {z.zona && (
          <span className={`font-cartel leading-none ${buenas ? 'text-buenas-num' : ''} ${compacto ? 'text-lg' : 'mt-1'}`} style={compacto ? undefined : { fontSize: 'clamp(24px,8.4vw,38px)' }}>{buenas ? 'BUENAS' : 'MALAS'}</span>
        )}
        {!compacto && (
          <span className="num mt-1 text-lg leading-tight whitespace-nowrap text-white/80 [@media(max-width:350px)]:text-base">
            {z.zona === 'malas' ? `${faltan(m - z.n)} para buenas` : `${faltan(max - score)} para ganar`}
          </span>
        )}
      </span>
      {!compacto && (
        <span className={`block w-full px-2 pb-2.5 pt-1 [@media(max-height:600px)]:hidden ${buenas ? 'text-buenas-num' : ''}`}>
          {m === null ? <span className="flex justify-center"><Palitos n={score} tope={max} /></span> : (
            <>
              <span className="flex justify-center pb-1.5"><Palitos n={Math.min(score, m)} tope={m} /></span>
              <span className="flex justify-center pt-1.5 border-t-2 border-dashed border-white/35"><Palitos n={Math.max(0, score - m)} tope={m} /></span>
            </>
          )}
        </span>
      )}
    </button>
  )
}

// Debajo de cada columna: sacar uno, lo que lleva en esta mano y la falta envido
function Ajustes({ nombre, lleva, falta, onRestar, onFalta }) {
  return (
    <div role="group" aria-label={`Ajustar a ${nombre}`} className="flex-1 min-w-0 flex items-center justify-between gap-1">
      <button aria-label={`Sacarle 1 a ${nombre}`} onClick={onRestar} disabled={!lleva} className="btn-pano num w-12 h-12 text-xl font-extrabold">−1</button>
      <span className={`num text-center leading-none ${lleva ? 'text-crema' : 'text-pano-500'}`}>
        <b className="block text-2xl font-extrabold leading-none">{lleva ? `+${lleva}` : 0}</b>
        <span className="text-sm whitespace-nowrap [@media(max-width:350px)]:hidden">esta mano</span>
      </span>
      <button onClick={onFalta} className="btn-pano num h-12 px-2.5 flex-col !gap-0 leading-none"><span className="text-sm">Falta</span><span className="text-lg font-extrabold leading-none">+{falta}</span></button>
    </div>
  )
}

// ==================== Tanteador de la guerrilla ====================
// La mano que se juega ocupa casi todo: se toca de un lado o del otro para sumar.
function TablaGuerrilla({ g, config, onEditar, onTap }) {
  return (
    <section aria-label="Tanteador de la guerrilla" className="flex-1 min-h-0 mx-2 mt-2 rounded-2xl border-2 border-copa overflow-hidden flex flex-col bg-pano-900">
      <div className="bg-copa text-white grid grid-cols-[1fr_auto_1fr] items-center px-3 py-1">
        <span className="truncate font-bold text-lg">{config.team1}</span>
        <span className="font-cartel text-lg px-2">GUERRILLA</span>
        <span className="truncate font-bold text-lg text-right">{config.team2}</span>
      </div>
      <div className="flex-1 min-h-0 flex flex-col">
        {[1, 2, 3].map((d) => {
          const m = g.manos.find((x) => x.d === d)
          if (m && m.enJuego) {
            return (
              <div key={d} className="relative flex-[5] min-h-[84px] grid grid-cols-2 bg-crema text-tinta">
                {[[1, config.team1, m.a], [2, config.team2, m.b]].map(([team, nombre, v]) => (
                  <button key={team} onClick={() => onTap(team)} aria-label={`${nombre} lleva ${v} en la ${ORDINAL[d]} mano. Tocar para sumar 1`}
                    className={`min-w-0 flex items-center justify-center pt-5 active:bg-crema-2 ${team === 1 ? 'border-r-2 border-dashed border-tinta/25' : ''}`}>
                    <span key={v} className={`salto num font-cartel leading-none ${v > 0 ? '' : 'opacity-30'}`} style={{ fontSize: tamano(m.a > 9 || m.b > 9, 'calc(22vh - 72px)') }}>{v}</span>
                  </button>
                ))}
                <span className="absolute top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-tinta text-crema font-bold text-lg leading-none px-3 py-1.5 pointer-events-none">{ORDINAL[d]} mano</span>
              </div>
            )
          }
          const fila = 'w-full flex-1 min-h-[26px] grid grid-cols-[1fr_auto_1fr] items-center px-3 border-b border-pano-700'
          if (!m) return <div key={d} className={`${fila} text-pano-500`}><span className="text-center">–</span><span className="font-bold px-3">{ORDINAL[d]} mano</span><span className="text-center">–</span></div>
          return (
            <button key={d} onClick={() => onEditar(m.i, `la ${ORDINAL[d]} de guerrilla`)} aria-label={`Corregir la ${ORDINAL[d]} mano`} className={`${fila} text-crema active:bg-pano-700`}>
              <span className={`num font-cartel text-2xl leading-none ${m.a ? '' : 'opacity-40'}`}>{m.a}</span>
              <span className="flex items-center gap-1.5 px-3 text-crema-apagada font-bold">{ORDINAL[d]} mano <IcoLapiz size={14} /></span>
              <span className={`num font-cartel text-2xl leading-none ${m.b ? '' : 'opacity-40'}`}>{m.b}</span>
            </button>
          )
        })}
        <div className="min-h-[26px] grid grid-cols-[1fr_auto_1fr] items-center text-center px-3 bg-pano-950 font-bold">
          <span className="num text-xl">{g.a}</span><span className="text-crema-apagada">Total guerrilla</span><span className="num text-xl">{g.b}</span>
        </div>
      </div>
    </section>
  )
}

// ==================== Avisos a pantalla completa ====================
function AvisoGuerrilla({ n, onEmpezar, onSaltear }) {
  return (
    <div className="fixed inset-0 z-40 bg-copa text-white flex flex-col items-center justify-center p-6 text-center" role="alertdialog" aria-label="Toca guerrilla">
      <div className="flex gap-3 mb-5" aria-hidden="true">
        {[1, 2, 3].map((d) => (
          <span key={d} className="entra flex items-center gap-0.5 bg-crema text-tinta rounded-xl px-2.5 py-3" style={{ animationDelay: `${d * 0.12}s` }}><Espada size={26} /><Basto size={26} /></span>
        ))}
      </div>
      <h2 className="font-cartel leading-none" style={{ fontSize: 'clamp(40px,13vw,64px)' }}>¡GUERRILLA!</h2>
      <p className="text-2xl font-bold mt-3">Pica pica: se juegan 3 manos, mano a mano.</p>
      <p className="text-lg mt-1 text-crema-2">{n > 1 ? `Es la guerrilla número ${n}.` : 'Anotá cada mano apenas termina.'}</p>
      <button onClick={onEmpezar} className="btn-crema w-full max-w-xs h-16 text-2xl mt-8">Empezar la 1ª mano</button>
      <button onClick={onSaltear} className="mt-3 h-12 px-4 text-lg font-bold underline underline-offset-4">No, jugamos redonda</button>
    </div>
  )
}

function AvisoCorto({ aviso, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, aviso.ms || 2600)
    return () => clearTimeout(t)
  }, [aviso, onClose])
  return (
    <button onClick={onClose} role="status" className={`entra fixed left-3 right-3 top-[calc(env(safe-area-inset-top,0px)+58px)] z-30 mx-auto max-w-md rounded-2xl px-4 py-3 text-center shadow-2xl ${aviso.buenas ? 'bg-buenas text-buenas-num ring-4 ring-buenas-num' : 'bg-crema text-tinta ring-4 ring-copa'}`}>
      <b className="block font-cartel font-normal text-xl leading-tight">{aviso.titulo}</b>
      {aviso.texto && <span className="block text-lg mt-0.5">{aviso.texto}</span>}
    </button>
  )
}

function Final({ ganador, t, config, serie, camp, onRevancha, onNueva, onCompartir, onReiniciar, onSeguirCamp, onDeshacer, onHistorial }) {
  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <Papelitos />
      <div role="dialog" aria-modal="true" aria-label={`Ganó ${ganador}`} className="entra w-full max-w-sm rounded-3xl bg-oro text-tinta p-5 text-center my-auto">
        <p className="text-xl font-bold">Ganó</p>
        <h2 className="font-cartel leading-none break-words" style={{ fontSize: 'clamp(34px,11vw,52px)' }}>{ganador}</h2>
        <p className="num font-cartel text-3xl mt-3">{t.a} a {t.b}</p>
        <p className="text-tinta-2">{config.team1} contra {config.team2}, a {config.maxPoints}</p>

        <div className="bg-tinta text-crema rounded-2xl px-3 py-2.5 my-4">
          {camp ? <p className="text-lg font-bold">Campeonato: {camp}</p> : (
            <>
              <p className="text-crema-apagada">Partidas ganadas</p>
              <p className="num text-xl font-extrabold truncate">{config.team1} {serie.wins1} – {serie.wins2} {config.team2}</p>
              <button onClick={onReiniciar} className="h-9 px-3 underline underline-offset-4 text-crema-apagada">Volver a 0 a 0</button>
            </>
          )}
        </div>

        <div className="space-y-2">
          {camp
            ? <button onClick={onSeguirCamp} className="btn-crema w-full h-14 text-xl">Seguir el campeonato</button>
            : <button onClick={onRevancha} className="btn-crema w-full h-14 text-xl">Revancha</button>}
          <button onClick={onCompartir} className="btn-wpp w-full h-14 text-xl"><IcoCompartir size={22} /> Compartir por WhatsApp</button>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onHistorial} className="btn h-12 text-lg bg-black/10">Ver las manos</button>
            <button onClick={onDeshacer} className="btn h-12 text-lg bg-black/10">Deshacer</button>
          </div>
          {!camp && <button onClick={onNueva} className="h-11 w-full text-lg font-bold underline underline-offset-4">Cambiar equipos o puntos</button>}
        </div>
      </div>
    </div>
  )
}

function Salir({ onSeguir, onGuardar, onBorrar, camp }) {
  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4" onClick={onSeguir}>
      <div role="dialog" aria-modal="true" aria-label="Salir de la partida" className="entra panel w-full max-w-xs p-4 space-y-2" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-cartel text-xl pb-1">¿Salís de la partida?</h2>
        <button onClick={onSeguir} className="btn-oro w-full h-14 text-lg">Seguir jugando</button>
        <button onClick={onGuardar} className="btn-pano w-full h-14 text-lg">Salir y seguirla después</button>
        <button onClick={onBorrar} className="h-12 w-full text-lg font-bold text-copa-claro">{camp ? 'Borrar lo anotado' : 'Borrar la partida'}</button>
      </div>
    </div>
  )
}

// ==================== Pantalla de juego ====================
export default function Tanteador({ config, inicial, torneo, onMenu, onNueva }) {
  const [{ slots, past }, setPartida] = useState(() => (inicial ? { slots: inicial.slots, past: inicial.past || [] } : { slots: [nuevaMano()], past: [] }))
  const [verHistorial, setVerHistorial] = useState(false)
  const [salir, setSalir] = useState(false)
  const [editar, setEditar] = useState(null)
  const [avisoG, setAvisoG] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [serie, setSerie] = useState({ wins1: 0, wins2: 0 })
  const contado = useRef(null)
  const ultimoToque = useRef(0)
  usePantallaPrendida()

  const max = config.maxPoints
  const t = totales(slots, max)
  const ganadorN = t.a >= max ? 1 : t.b >= max ? 2 : null
  const ganador = ganadorN ? config[`team${ganadorN}`] : null
  const actual = slots[slots.length - 1]
  const enGuerrilla = actual.k === 'pp'
  const grupos = resumen(slots, max)
  const grupo = grupos[grupos.length - 1]
  const vacia = actual.a === 0 && actual.b === 0
  const sigue = proxima(slots, config)
  const vieneGuerrilla = !enGuerrilla && sigue.k === 'pp'
  const camp = !!torneo

  const cambiar = useCallback((nuevos) => {
    setPartida((p) => (nuevos === p.slots ? p : { slots: nuevos, past: [...p.past, p.slots].slice(-40) }))
  }, [])

  useEffect(() => {
    if (ganadorN || (slots.length === 1 && vacia)) borrarPartida(camp)
    else guardarPartida({ config, slots, past: past.slice(-10), torneo: torneo ? torneo.partido : null, savedAt: Date.now() }, camp)
  }, [slots, past, ganadorN, config, camp, torneo, vacia])

  // Serie: suma al ganar y descuenta si se deshace
  useEffect(() => {
    if (camp) return
    let s = leerSerie(config)
    const mover = (n, d) => { s = { ...s, [`wins${n}`]: Math.max(0, s[`wins${n}`] + d) }; guardarSerie(config, s) }
    if (ganadorN && contado.current === null) { mover(ganadorN, 1); contado.current = ganadorN }
    else if (!ganadorN && contado.current !== null) { mover(contado.current, -1); contado.current = null }
    setSerie(s)
  }, [ganadorN, config, camp])

  useEffect(() => { if (ganadorN) { sonar('gano'); setAviso(null) } }, [ganadorN])

  const anotar = (team, pts) => {
    if (ganadorN || pts <= 0) return
    const nuevos = sumar(slots, team, pts, max)
    if (nuevos === slots) return
    const n = totales(nuevos, max)
    const antes = team === 1 ? t.a : t.b
    const ahora = team === 1 ? n.a : n.b
    const m = mitad(max)
    if (m !== null && antes < m && ahora >= m && ahora < max) {
      sonar('buenas')
      setAviso({ buenas: true, titulo: `¡${config[`team${team}`]} entró en buenas!` })
    } else sonar('tanto')
    cambiar(nuevos)
  }

  const tocarColumna = (team) => {
    const ahora = Date.now()
    if (ahora - ultimoToque.current < 80) return // toque doble del teléfono
    ultimoToque.current = ahora
    anotar(team, 1)
  }

  const sacar = (team) => {
    if (ganadorN) return
    sonar('tanto')
    cambiar(restar(slots, team))
  }

  const terminar = () => {
    if (vacia || ganadorN) return
    const nuevos = terminarMano(slots, config)
    const nueva = nuevos[nuevos.length - 1]
    cambiar(nuevos)
    if (nueva.k === 'pp' && nueva.d === 1) {
      sonar('guerrilla')
      setAviso(null)
      setAvisoG(true)
    } else {
      sonar('mano')
      if (enGuerrilla && actual.d === 3) {
        const terminoTodo = !tocaGuerrilla(config, t.a, t.b)
        setAviso({
          ms: 4200,
          titulo: `Guerrilla: ${config.team1} ${grupo.a}, ${config.team2} ${grupo.b}`,
          texto: terminoTodo ? 'No hay más guerrilla. Se sigue con redondas.' : 'Ahora va una mano redonda.',
        })
      }
    }
  }

  const deshacer = () => {
    setAviso(null)
    setAvisoG(false)
    setPartida((p) => (p.past.length ? { slots: p.past[p.past.length - 1], past: p.past.slice(0, -1) } : p))
  }

  const revancha = () => {
    contado.current = null
    setPartida({ slots: [nuevaMano()], past: [] })
  }

  const compartir = () => {
    let x = `🏆 *¡GANÓ ${ganador.toUpperCase()}!*\n\n🃏 Truco a ${max}\n*${config.team1}* ${t.a} - ${t.b} *${config.team2}*\n`
    if (torneo) x += `\nCampeonato: ${torneo.label}\n`
    else if (serie.wins1 + serie.wins2 > 1) x += `\n⭐ Partidas ganadas: ${config.team1} ${serie.wins1} - ${serie.wins2} ${config.team2}\n`
    x += '\n_Anotado con YoAnoto_\n👉 https://yoanoto.vercel.app'
    window.open(`https://wa.me/?text=${encodeURIComponent(x)}`, '_blank')
  }

  const dosCifras = [t.a, t.b].some((x) => zona(x, max).n > 9)
  const falta = tantosFalta(config, t.a, t.b)
  const manoN = grupo.n
  const textoTerminar = enGuerrilla
    ? (actual.d < 3 ? `Terminó la ${ORDINAL[actual.d]}, va la ${ORDINAL[actual.d + 1]}` : 'Terminó la guerrilla')
    : vieneGuerrilla ? 'Terminó la mano, va guerrilla' : `Terminó la mano ${manoN}`

  return (
    <div className="pantalla flex flex-col bg-pano-950 overflow-hidden max-w-xl mx-auto">
      <Head><title>{`${t.a} a ${t.b} | YoAnoto`}</title></Head>

      <header className="arriba-seguro px-2 pb-1.5 flex items-center gap-1">
        <button aria-label="Salir" onClick={() => (slots.length === 1 && vacia ? onMenu() : setSalir(true))} className="w-11 h-11 flex items-center justify-center text-crema-apagada active:text-crema"><IcoVolver /></button>
        <div className="flex-1 min-w-0 leading-tight">
          <div className="num font-bold text-lg truncate">{enGuerrilla ? 'Guerrilla' : 'Mano'} {manoN}</div>
          <div className="num text-sm text-crema-apagada truncate">A {max}{camp ? `, ${torneo.label}` : serie.wins1 + serie.wins2 > 0 ? `, van ${serie.wins1} a ${serie.wins2}` : ''}</div>
        </div>
        <button onClick={deshacer} disabled={!past.length} className="h-11 px-3 rounded-xl flex items-center gap-1.5 font-bold bg-pano-800 active:bg-pano-700 disabled:opacity-35"><IcoDeshacer size={20} className="[@media(max-width:350px)]:hidden" /> Deshacer</button>
        <button onClick={() => setVerHistorial(true)} className="h-11 px-3 rounded-xl flex items-center gap-1.5 font-bold bg-pano-800 active:bg-pano-700"><IcoLista size={20} className="[@media(max-width:350px)]:hidden" /> Manos</button>
      </header>

      <UltimaMano slots={slots} config={config} onOpen={() => setVerHistorial(true)} />

      <div className={`flex gap-2 px-2 pt-2 ${enGuerrilla ? 'h-[23vh] min-h-[118px] max-h-[200px]' : 'flex-1 min-h-0'}`}>
        <Equipo nombre={config.team1} Palo={Espada} score={t.a} max={max} dosCifras={dosCifras} compacto={enGuerrilla} onTap={() => tocarColumna(1)} />
        <Equipo nombre={config.team2} Palo={Basto} score={t.b} max={max} dosCifras={dosCifras} compacto={enGuerrilla} onTap={() => tocarColumna(2)} />
      </div>

      {enGuerrilla && <TablaGuerrilla g={grupo} config={config} onTap={tocarColumna} onEditar={(i, titulo) => setEditar({ i, titulo })} />}

      <div className="px-2 pt-2 abajo-seguro">
        <div className="flex gap-3">
          <Ajustes nombre={config.team1} lleva={actual.a} falta={falta} onRestar={() => sacar(1)} onFalta={() => anotar(1, falta)} />
          <Ajustes nombre={config.team2} lleva={actual.b} falta={falta} onRestar={() => sacar(2)} onFalta={() => anotar(2, falta)} />
        </div>
        {vieneGuerrilla && !ganadorN && (
          <p role="status" className="text-center font-bold text-lg text-copa-claro mt-2 leading-tight">La próxima mano es guerrilla</p>
        )}
        <button onClick={terminar} disabled={vacia} className={`${vieneGuerrilla ? 'btn-copa late' : enGuerrilla ? 'btn-copa' : 'btn-oro'} w-full h-14 text-xl mt-2`}>
          <IcoOk size={24} /> {vacia ? (enGuerrilla ? 'Tocá un lado para sumar' : 'Tocá una columna para sumar') : textoTerminar}
        </button>
      </div>

      {aviso && !ganadorN && <AvisoCorto aviso={aviso} onClose={() => setAviso(null)} />}
      {avisoG && !ganadorN && (
        <AvisoGuerrilla n={grupo.n} onEmpezar={() => setAvisoG(false)} onSaltear={() => { cambiar(saltearGuerrilla(slots)); setAvisoG(false) }} />
      )}
      {ganadorN && (
        <Final ganador={ganador} t={t} config={config} serie={serie} camp={torneo ? torneo.label : null}
          onRevancha={revancha} onNueva={onNueva} onCompartir={compartir} onDeshacer={deshacer} onHistorial={() => setVerHistorial(true)}
          onReiniciar={() => { borrarSerie(config); setSerie({ wins1: 0, wins2: 0 }) }}
          onSeguirCamp={() => torneo.onFin(ganador)} />
      )}
      {verHistorial && <Historial slots={slots} config={config} onCorregir={(i, a, b) => cambiar(corregir(slots, i, a, b, config))} onClose={() => setVerHistorial(false)} />}
      {editar && <Corregir slots={slots} i={editar.i} titulo={editar.titulo} config={config} onSave={(i, a, b) => cambiar(corregir(slots, i, a, b, config))} onClose={() => setEditar(null)} />}
      {salir && <Salir camp={camp} onSeguir={() => setSalir(false)} onGuardar={onMenu} onBorrar={() => { borrarPartida(camp); onMenu() }} />}
    </div>
  )
}
