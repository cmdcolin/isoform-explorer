import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { ALPHAFOLD_ABSENT, getJson } from './cache.ts'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

vi.mock('node:timers/promises', () => ({
  setTimeout: async (ms: number) => {
    vi.setSystemTime(Date.now() + ms)
  },
}))

function serve(...responses: (Response | Error)[]) {
  const fetch = vi.fn(async () => {
    const next = responses.shift() ?? new Response('', { status: 500 })
    if (next instanceof Error) {
      throw next
    }
    return next
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const status = (code: number) => new Response('', { status: code })
const URL = 'https://example.invalid/a'
const cachePath = () => join(mkdtempSync(join(tmpdir(), 'cache-')), 'a.json')

test('a 404 is cached as absent', async () => {
  const fetch = serve(status(404))
  const path = cachePath()
  expect(await getJson(URL, path)).toBe(null)
  expect(readFileSync(path, 'utf8')).toBe('null')
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('a 400 throws at once and caches nothing', async () => {
  const fetch = serve(status(400))
  const path = cachePath()
  await expect(getJson(URL, path)).rejects.toThrow('HTTP 400')
  expect(existsSync(path)).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('a 400 means no model to an AlphaFold DB lookup', async () => {
  serve(status(400))
  expect(
    await getJson(URL, cachePath(), {}, { absent: ALPHAFOLD_ABSENT }),
  ).toBe(null)
})

test('a caller that expects results can refuse a 404 too', async () => {
  serve(status(404))
  const path = cachePath()
  await expect(getJson(URL, path, {}, { absent: [] })).rejects.toThrow(
    'HTTP 404',
  )
  expect(existsSync(path)).toBe(false)
})

test.each([403, 408, 429, 503])('a %i is retried', async code => {
  const fetch = serve(status(code), new Response('{"ok":true}'))
  expect(await getJson(URL, cachePath())).toEqual({ ok: true })
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('a body cut off halfway is retried', async () => {
  const cutOff = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"ok":'))
        controller.error(new Error('socket hang up'))
      },
    }),
  )
  const fetch = serve(cutOff, new Response('{"ok":true}'))
  expect(await getJson(URL, cachePath())).toEqual({ ok: true })
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('attempts limits the retries', async () => {
  const fetch = serve(new Error('refused'), new Error('refused'))
  await expect(getJson(URL, cachePath(), {}, { attempts: 2 })).rejects.toThrow(
    'no response',
  )
  expect(fetch).toHaveBeenCalledTimes(2)
})
