import type { GeneratedMetadata, SurahFile } from '../types/quran.ts'

const cache = new Map<string, Promise<unknown>>()

/**
 * Loads a generated data file once. The cache is only in memory: it is lost when the page is closed
 * or reloaded, and does not make the reader work offline. A failed request is not remembered, so it can be retried.
 */
function load<T>(path: string): Promise<T> {
  const cached = cache.get(path)
  if (cached) return cached as Promise<T>

  const request = fetch(`${import.meta.env.BASE_URL}data/quran/${path}`).then((response) => {
    if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`)
    return response.json() as Promise<T>
  })
  cache.set(path, request)
  request.catch(() => cache.delete(path))
  return request
}

export const loadMetadata = () => load<GeneratedMetadata>('metadata.json')

export const loadSurah = (number: number) => load<SurahFile>(`surahs/${String(number).padStart(3, '0')}.json`)
