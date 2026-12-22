import { useState, useEffect, useMemo } from 'react'
import Head from 'next/head'
import { Menu, Configurar } from '../components/Inicio'
import Tanteador from '../components/Tanteador'
import Campeonato, { recordTournamentResult } from '../components/Campeonato'
import ExpenseSplitter from '../components/ExpenseSplitter'
import { leerPartida, borrarPartida } from '../lib/guardado'

export default function Home() {
  // menu | configurar | juego | campeonato | gastos
  const [pantalla, setPantalla] = useState('menu')
  const [juego, setJuego] = useState(null) // { id, config, inicial, partido }
  const [guardada, setGuardada] = useState(null)

  useEffect(() => {
    if (pantalla === 'menu' || pantalla === 'configurar') setGuardada(leerPartida(false))
  }, [pantalla])

  const abrir = (config, inicial = null, partido = null) => {
    setJuego({ id: Date.now(), config, inicial, partido })
    setPantalla('juego')
  }

  const jugarPartido = (m) => {
    const g = leerPartida(true)
    const mismo = g && g.torneo && g.torneo.id === m.id && g.torneo.team1 === m.team1 && g.torneo.team2 === m.team2
    if (mismo) return abrir(g.config, g, m)
    borrarPartida(true)
    abrir({ team1: m.team1, team2: m.team2, maxPoints: m.maxPoints, faltaEnvido: m.faltaEnvido, guerrilla: m.guerrilla }, null, m)
  }

  const partido = juego ? juego.partido : null
  const torneo = useMemo(() => (partido ? {
    label: partido.label,
    partido,
    onFin: (ganador) => {
      recordTournamentResult(partido.id, ganador)
      borrarPartida(true)
      setPantalla('campeonato')
    },
  } : null), [partido])

  return (
    <>
      <Head><title>YoAnoto - Anotador de truco</title></Head>
      {pantalla === 'menu' && (
        <Menu partida={guardada} onContinuar={() => abrir(guardada.config, guardada)} onJugar={() => setPantalla('configurar')}
          onCampeonato={() => setPantalla('campeonato')} onGastos={() => setPantalla('gastos')} />
      )}
      {pantalla === 'configurar' && (
        <Configurar hayPartida={!!guardada} onBack={() => setPantalla('menu')} onStart={(config) => { borrarPartida(false); abrir(config) }} />
      )}
      {pantalla === 'juego' && juego && (
        <Tanteador key={juego.id} config={juego.config} inicial={juego.inicial} torneo={torneo}
          onMenu={() => setPantalla(torneo ? 'campeonato' : 'menu')} onNueva={() => setPantalla('configurar')} />
      )}
      {pantalla === 'campeonato' && <Campeonato onBack={() => setPantalla('menu')} onPlayMatch={jugarPartido} />}
      {pantalla === 'gastos' && <ExpenseSplitter onBack={() => setPantalla('menu')} />}
    </>
  )
}
