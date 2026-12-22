// YoAnoto: modo sin internet.
// Al instalarse baja la página y TODO lo que la página necesita (JS, CSS, letras).
// Con señal siempre se busca la versión nueva; sin señal (o con señal muy lenta) se usa lo guardado.
const CACHE = 'yoanoto-v3'
const FIJOS = ['/manifest.json', '/icon-192.png', '/icon-512.png', '/favicon.ico', '/apple-touch-icon.png']
const ESPERA = 3500

async function guardarTodo(html) {
  const cache = await caches.open(CACHE)
  const urls = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])]
  await Promise.all(urls.map(async (u) => {
    let res = await cache.match(u)
    if (!res) {
      res = await fetch(u)
      if (!res.ok) throw new Error(u)
      await cache.put(u, res.clone())
    }
    if (u.split('?')[0].endsWith('.css')) {
      const letras = [...new Set((await res.text()).match(/\/_next\/static\/media\/[^"')\s]+\.woff2[^"')\s]*/g) || [])]
      await Promise.all(letras.map(async (l) => { if (!(await cache.match(l))) await cache.add(l) }))
    }
  }))
}

async function bajarPagina() {
  const res = await fetch('/', { cache: 'no-store' })
  if (!res.ok) throw new Error('sin página')
  await guardarTodo(await res.clone().text())
  // La página se guarda recién cuando ya está todo lo que necesita
  await (await caches.open(CACHE)).put('/', res)
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await bajarPagina()
    const cache = await caches.open(CACHE)
    await Promise.all(FIJOS.map((f) => cache.add(f).catch(() => {})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin || url.pathname.startsWith('/_vercel')) return

  if (request.mode === 'navigate') {
    if (url.pathname !== '/') return
    const red = fetch(request).then((res) => {
      if (res.ok) {
        const copia = res.clone()
        e.waitUntil(copia.clone().text().then(guardarTodo).then(() => caches.open(CACHE)).then((c) => c.put('/', copia)).catch(() => {}))
      }
      return res
    })
    const tope = new Promise((_, no) => setTimeout(no, ESPERA))
    e.respondWith(Promise.race([red, tope]).catch(async () => (await caches.match('/')) || red))
    return
  }

  e.respondWith(caches.match(request).then((c) => c || fetch(request).then((res) => {
    if (res.ok && (url.pathname.startsWith('/_next/static/') || FIJOS.includes(url.pathname))) {
      const copia = res.clone()
      caches.open(CACHE).then((k) => k.put(request, copia))
    }
    return res
  })))
})
