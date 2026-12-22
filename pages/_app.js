import '@fontsource/alfa-slab-one/latin-400.css'
import '@fontsource/barlow-semi-condensed/latin-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/barlow-semi-condensed/latin-800.css'
import '../styles/globals.css'
import Head from 'next/head'
import { useEffect } from 'react'
import { Analytics } from '@vercel/analytics/react'

function MyApp({ Component, pageProps }) {
  // Service worker: la app abre sin internet
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        <meta name="description" content="Anotador de truco: malas y buenas, guerrilla, historial de manos, campeonato y división de gastos. Funciona sin internet." />
      </Head>
      <Component {...pageProps} />
      <Analytics />
    </>
  )
}

export default MyApp
