import { useState } from 'react'
import { resumen, zona, totales } from '../lib/truco'
import { Hoja, IcoCerrar, IcoLapiz, IcoOk, IcoSeguir, Paso } from './ui'

const hora = (ts) => {
  if (!ts) return ''
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const ORDINAL = ['', '1ª', '2ª', '3ª']

function Quedo({ score, max }) {
  const z = zona(score, max)
  return (
    <span className={`num inline-flex items-baseline justify-center gap-1 rounded-lg px-2 py-0.5 min-w-[6.2rem] ${z.zona === 'buenas' ? 'bg-buenas text-buenas-num' : 'bg-malas text-white'}`}>
      <b className="text-xl leading-none font-extrabold">{z.n}</b>
      {z.zona && <span className="text-sm font-bold">{z.zona}</span>}
    </span>
  )
}

function Hizo({ n }) {
  return <span className={`num text-2xl font-extrabold ${n > 0 ? 'text-crema' : 'text-pano-500'}`}>{n > 0 ? `+${n}` : '0'}</span>
}

function Filas({ r, config }) {
  return [['team1', r.a, r.qa], ['team2', r.b, r.qb]].map(([t, hizo, q]) => (
    <div key={t} className="grid grid-cols-[1fr_3.2rem_auto] items-center gap-2 h-10">
      <span className={`truncate text-lg font-bold ${hizo > 0 ? 'text-crema' : 'text-crema-apagada'}`}>{config[t]}</span>
      <span className="text-right"><Hizo n={hizo} /></span>
      <Quedo score={q} max={config.maxPoints} />
    </div>
  ))
}

export function Corregir({ slots, i, config, onSave, onClose, titulo }) {
  const [a, setA] = useState(slots[i].a)
  const [b, setB] = useState(slots[i].b)
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Corregir ${titulo}`} className="entra panel w-full max-w-xs p-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-cartel text-xl mb-1">Corregir {titulo}</h3>
        <p className="text-crema-apagada mb-3">¿Cuánto hizo cada uno en esta mano?</p>
        {[[config.team1, a, setA], [config.team2, b, setB]].map(([t, v, set], k) => (
          <div key={k} className="flex items-center justify-between gap-2 py-1.5">
            <span className="truncate text-lg font-bold">{t}</span>
            <Paso value={v} onChange={set} max={config.maxPoints} label={t} />
          </div>
        ))}
        <div className="flex gap-2 mt-4">
          <button onClick={onClose} className="btn-pano flex-1 h-12 text-lg">Cancelar</button>
          <button onClick={() => { onSave(i, a, b); onClose() }} className="btn-oro flex-1 h-12 text-lg"><IcoOk size={20} /> Guardar</button>
        </div>
      </div>
    </div>
  )
}

// Una línea siempre a la vista con cómo salió la última mano terminada
export function UltimaMano({ slots, config, onOpen }) {
  const cerradas = resumen(slots, config.maxPoints).filter((r) => (r.tipo === 'mano' ? !r.enJuego : r.manos.some((m) => !m.enJuego)))
  const r = cerradas[cerradas.length - 1]
  if (!r) return null
  let nombre = `Mano ${r.n}`, a = r.a, b = r.b
  if (r.tipo === 'guerrilla') {
    if (r.enJuego) {
      const m = r.manos.filter((x) => !x.enJuego).pop()
      nombre = `${ORDINAL[m.d]} de guerrilla`; a = m.a; b = m.b
    } else nombre = `Guerrilla ${r.n}`
  }
  return (
    <button onClick={onOpen} className="w-full h-9 px-3 flex items-center gap-2 bg-pano-900 text-crema-apagada text-[15px] active:bg-pano-800">
      <span className="shrink-0">{nombre}:</span>
      <span className="num truncate text-crema font-bold">
        {config.team1} {a > 0 ? `+${a}` : 0} <span className="text-pano-500">·</span> {config.team2} {b > 0 ? `+${b}` : 0}
      </span>
      <span className="ml-auto shrink-0 flex items-center">Ver todas <IcoSeguir size={16} /></span>
    </button>
  )
}

export default function Historial({ slots, config, onCorregir, onClose }) {
  const [edit, setEdit] = useState(null)
  const t = totales(slots, config.maxPoints)
  const rows = resumen(slots, config.maxPoints)
    .filter((r) => !(r.tipo === 'mano' && r.enJuego && r.a === 0 && r.b === 0))
    .reverse()

  return (
    <>
      <Hoja onClose={onClose} label="Historial de manos">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="font-cartel text-2xl">Cómo salieron</h2>
          <button aria-label="Cerrar historial" onClick={onClose} className="btn-pano w-11 h-11"><IcoCerrar size={22} /></button>
        </div>
        <div className="mx-4 mb-3 grid grid-cols-2 gap-2">
          {[[config.team1, t.a], [config.team2, t.b]].map(([n, s], k) => (
            <div key={k} className="flex items-center justify-between gap-2"><span className="truncate font-bold">{n}</span><Quedo score={s} max={config.maxPoints} /></div>
          ))}
        </div>
        <div className="px-4 pb-1 grid grid-cols-[1fr_3.2rem_6.2rem] gap-2 text-sm text-crema-apagada">
          <span>De la última a la primera</span><span className="text-right">Hizo</span><span className="text-center">Quedó en</span>
        </div>
        <div className="overflow-y-auto px-3 pb-3 space-y-2 min-h-[30vh]">
          {rows.length === 0 && <p className="text-center text-crema-apagada text-lg py-10">Todavía no se anotó ninguna mano.</p>}
          {rows.map((r) => r.tipo === 'mano' ? (
            <section key={`m${r.n}`} className="panel px-3 pt-2 pb-1.5">
              <div className="flex items-center gap-2 text-crema-apagada">
                <b className="text-crema text-lg">Mano {r.n}</b>
                {r.enJuego ? <span className="text-oro font-bold">se está jugando</span> : <span className="num">{hora(r.ts)}</span>}
                <button onClick={() => setEdit({ i: r.i, titulo: `mano ${r.n}` })} className="ml-auto flex items-center gap-1 h-10 px-2 -mr-2 active:text-crema"><IcoLapiz size={16} /> Corregir</button>
              </div>
              <Filas r={r} config={config} />
            </section>
          ) : (
            <section key={`g${r.n}`} className="rounded-2xl border-2 border-copa bg-pano-800 overflow-hidden">
              <div className="bg-copa text-white px-3 py-1.5 flex items-baseline gap-2">
                <b className="text-lg">Guerrilla {r.n}</b>
                <span className="font-bold">{r.enJuego ? 'se está jugando' : <span className="num">{hora(r.ts)}</span>}</span>
              </div>
              <div className="px-3 py-1 border-b border-pano-700">
                {r.manos.map((m) => (
                  <button key={m.d} onClick={() => setEdit({ i: m.i, titulo: `la ${ORDINAL[m.d]} de guerrilla` })}
                    className="w-full h-11 grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2 text-left active:bg-pano-700">
                    <b>{ORDINAL[m.d]}</b>
                    {[[config.team1, m.a], [config.team2, m.b]].map(([n, v], k) => (
                      <span key={k} className={`num truncate ${v > 0 ? 'text-crema font-bold' : 'text-pano-500'}`}>{n} {v > 0 ? `+${v}` : 0}</span>
                    ))}
                    <IcoLapiz size={16} className="text-crema-apagada" />
                  </button>
                ))}
              </div>
              <div className="px-3 py-1.5"><Filas r={r} config={config} /></div>
            </section>
          ))}
        </div>
      </Hoja>
      {edit && <Corregir key={edit.i} slots={slots} i={edit.i} titulo={edit.titulo} config={config} onSave={onCorregir} onClose={() => setEdit(null)} />}
    </>
  )
}
