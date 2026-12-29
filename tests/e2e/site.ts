import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'

const DIST = join(import.meta.dirname, '../../dist')

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}

/**
 * Serves the build as static hosting does, at the root of a domain ("/") or below a path. Unlike
 * `vite preview`, it answers 404 for every unknown address, so a wrong path cannot go unnoticed.
 *
 * `changed` replaces the content of files, by their path in the build. Null makes a file missing.
 * `held` makes files wait for a promise.
 */
export async function serveSite(base: string, port = 0, changed: ReadonlyMap<string, string | null> = new Map(), held: ReadonlyMap<string, Promise<void>> = new Map()) {
  /** The files requested so far. */
  const requested: string[] = []
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    const path = normalize(decodeURIComponent(pathname))
    const name = path.slice(base.length) + (path.endsWith('/') ? 'index.html' : '')
    requested.push(name)
    await held.get(name)
    const file = join(DIST, name)
    const missing = !existsSync(file) || !statSync(file).isFile() || changed.get(name) === null
    if (!path.startsWith(base) || missing) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain; charset=utf-8' })
    response.end(changed.get(name) ?? readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(port, 'localhost', resolve))
  return {
    requested,
    url: `http://localhost:${(server.address() as AddressInfo).port}${base}`,
    /** Refuses all connections from now on, like a lost network. */
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}

export const readBuild = (name: string) => readFileSync(join(DIST, name), 'utf8')

export const listBuild = (folder: string) => readdirSync(join(DIST, folder))
