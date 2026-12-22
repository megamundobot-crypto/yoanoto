import { useMemo } from 'react'

// ==================== Íconos ====================
const Linea = ({ children, size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
    strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">{children}</svg>
)
const Lleno = ({ children, size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`} aria-hidden="true">{children}</svg>
)

export const IcoVolver = (p) => <Linea {...p}><path d="M15 5l-7 7 7 7" /></Linea>
export const IcoSeguir = (p) => <Linea {...p}><path d="M9 5l7 7-7 7" /></Linea>
export const IcoDeshacer = (p) => <Linea {...p}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></Linea>
export const IcoLista = (p) => <Linea {...p}><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></Linea>
export const IcoCerrar = (p) => <Linea {...p}><path d="M6 6l12 12M18 6L6 18" /></Linea>
export const IcoMas = (p) => <Linea {...p}><path d="M12 5v14M5 12h14" /></Linea>
export const IcoMenos = (p) => <Linea {...p}><path d="M5 12h14" /></Linea>
export const IcoOk = (p) => <Linea {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Linea>
export const IcoLapiz = (p) => <Linea {...p}><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z" /></Linea>
export const IcoTacho = (p) => <Linea {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Linea>
export const IcoCompartir = (p) => <Linea {...p}><path d="M12 15V4M8 7.5L12 4l4 3.5" /><path d="M5 12v8h14v-8" /></Linea>
export const IcoCopaTrofeo = (p) => <Linea {...p}><path d="M7 4h10v6a5 5 0 01-10 0z" /><path d="M7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 15v4M8 20h8" /></Linea>
export const IcoPlata = (p) => <Linea {...p}><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /></Linea>
export const IcoLibro = (p) => <Linea {...p}><path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" /><path d="M5 17a3 3 0 013-3h11" /></Linea>
export const IcoDado = (p) => <Linea {...p}><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h.01M15 15h.01M12 12h.01" /></Linea>

// Palos de la baraja
export const Espada = (p) => <Lleno {...p}><path d="M12 1l2.2 3.4V14H9.8V4.4z" /><path d="M6.5 14.6h11v2.2h-11z" /><path d="M10.8 16.8h2.4v3.4h-2.4z" /><circle cx="12" cy="21.4" r="1.6" /></Lleno>
export const Basto = (p) => <Lleno {...p}><path d="M10.4 22.5L8.6 10C7.6 5 9.4 1.5 12 1.5S16.4 5 15.4 10l-1.8 12.5z" /><path d="M8.6 9L5.4 6.6 7 5l2.6 2zM15.2 13.4l3-1.8 1 1.9-4.2 2.3z" /></Lleno>
export const Oro = (p) => <Linea {...p}><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="5.6" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /></Linea>
export const Copa = (p) => <Lleno {...p}><path d="M5 3h14v4.5a7 7 0 01-5.6 6.9V18H17v3.5H7V18h3.6v-3.6A7 7 0 015 7.5z" /></Lleno>

// ==================== Palitos ====================
const TRAZOS = [[7, 7, 7, 43], [7, 7, 43, 7], [43, 7, 43, 43], [7, 43, 43, 43], [7, 43, 43, 7]]

export function Palitos({ n, tope }) {
  const cuadros = Math.ceil(tope / 5)
  return (
    <div className="flex gap-1.5">
      {[...Array(cuadros)].map((_, c) => (
        <svg key={c} className="palitos" viewBox="0 0 50 50" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" aria-hidden="true">
          {TRAZOS.map(([x1, y1, x2, y2], t) => {
            const k = c * 5 + t + 1
            if (k > tope) return null
            return k <= n
              ? <line key={`on${t}`} x1={x1} y1={y1} x2={x2} y2={y2} pathLength="1" className="trazo" />
              : <line key={`off${t}`} x1={x1} y1={y1} x2={x2} y2={y2} opacity=".14" />
          })}
        </svg>
      ))}
    </div>
  )
}

// ==================== Piezas ====================
export function Encabezado({ titulo, onBack, volver = 'Menú', derecha }) {
  return (
    <header className="arriba-seguro bg-pano-950 px-2 pb-2 grid grid-cols-[1fr_auto_1fr] items-center">
      <button onClick={onBack} className="justify-self-start flex items-center gap-0.5 h-11 px-2 text-lg font-bold text-crema-apagada active:text-crema">
        <IcoVolver size={22} /> {volver}
      </button>
      <h1 className="font-cartel text-lg text-crema">{titulo}</h1>
      <div className="justify-self-end">{derecha}</div>
    </header>
  )
}

export function Hoja({ onClose, children, label }) {
  return (
    <div className="fixed inset-0 z-40 bg-black/70 flex items-end justify-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
        className="sube w-full max-w-md bg-pano-900 rounded-t-3xl border-t-2 border-pano-600 abajo-seguro max-h-[92%] flex flex-col">
        {children}
      </div>
    </div>
  )
}

export function Paso({ value, onChange, min = 0, max = 99, label }) {
  return (
    <div className="flex items-center gap-1">
      <button aria-label={`Menos, ${label}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} className="btn-pano w-12 h-12"><IcoMenos size={22} /></button>
      <span className="num font-cartel text-2xl w-12 text-center">{value}</span>
      <button aria-label={`Más, ${label}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} className="btn-pano w-12 h-12"><IcoMas size={22} /></button>
    </div>
  )
}

export function Papelitos() {
  const piezas = useMemo(() => [...Array(70)].map((_, i) => ({
    i,
    left: Math.random() * 100,
    dx: `${Math.random() * 30 - 15}vw`,
    giro: `${Math.random() * 1440 - 720}deg`,
    delay: Math.random() * 1.4,
    dur: 2.4 + Math.random() * 1.8,
    w: 7 + Math.random() * 7,
    alto: Math.random() > 0.5 ? 1 : 1.8,
    color: ['#FFD05A', '#F7EDD6', '#D63A22', '#6CB6E8', '#4FB477', '#ffffff'][i % 6],
  })), [])
  return (
    <div className="fixed inset-0 z-[60] overflow-hidden pointer-events-none" aria-hidden="true">
      {piezas.map((p) => (
        <span key={p.i} className="papelito" style={{
          left: `${p.left}%`, width: p.w, height: p.w * p.alto, background: p.color, borderRadius: 2,
          animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, animationFillMode: 'both',
          animationIterationCount: 2, '--dx': p.dx, '--giro': p.giro,
        }} />
      ))}
    </div>
  )
}
