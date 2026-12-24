import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
} from 'node:fs'
import { dirname } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { gunzipSync, gzipSync } from 'node:zlib'

import { parseJson, readJson, writeAtomically } from './json.ts'

const ATTEMPTS = 9
const TIMEOUT = 300_000
const DOWNLOAD_TIMEOUT = 3_600_000
const HEADERS = { 'user-agent': 'isoform-explorer' }
export const THROTTLED = [403, 429]
const THROTTLE_PAUSE = 60_000
const MAX_THROTTLE_PAUSE = 300_000

const pausedUntil = new Map<string, number>()

function pauseHost(host: string, attempt: number) {
  const pause = Math.min(THROTTLE_PAUSE * (attempt + 1), MAX_THROTTLE_PAUSE)
  pausedUntil.set(
    host,
    Math.max(pausedUntil.get(host) ?? 0, Date.now() + pause),
  )
}

export function fetchOnce(url: URL | string) {
  return fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(TIMEOUT),
  }).catch(() => undefined)
}

// AlphaFold DB answers a malformed accession with 400 rather than 404, so its
// API lookups accept both as "no model". Anywhere else a 400 means the query
// itself is wrong, and caching it would record "no results" for good.
export const ABSENT = [404]
export const ALPHAFOLD_ABSENT = [400, 404]

const RETRIED = [...THROTTLED, 408]

interface Outcome {
  status?: number
  body?: Uint8Array
}

// Reading the body is part of the attempt, so a connection dropped halfway is
// retried like one that never opened.
async function outcomeOf(response: Response | undefined): Promise<Outcome> {
  return response?.ok
    ? response.arrayBuffer().then(
        body => ({ status: response.status, body: new Uint8Array(body) }),
        () => ({}),
      )
    : { status: response?.status }
}

async function request(
  url: URL,
  absentStatuses: number[],
  attempts = ATTEMPTS,
  attempt = 0,
): Promise<Uint8Array | undefined> {
  await sleep(Math.max(0, (pausedUntil.get(url.host) ?? 0) - Date.now()))
  const { status = 0, body } = await outcomeOf(await fetchOnce(url))
  if (body || absentStatuses.includes(status)) {
    return body
  }
  const throttled = THROTTLED.includes(status)
  if (throttled) {
    pauseHost(url.host, attempt)
  }
  const permanent = status >= 400 && status < 500 && !RETRIED.includes(status)
  if (permanent || attempt + 1 >= attempts) {
    throw new Error(
      `${url.href}: ${status ? `HTTP ${status}` : 'no response, or its body was cut off'}`,
    )
  }
  await sleep(throttled ? 0 : 1000 * 2 ** attempt)
  return request(url, absentStatuses, attempts, attempt + 1)
}

function withParams(url: string, params: Record<string, string>) {
  const full = new URL(url)
  for (const [key, value] of Object.entries(params)) {
    full.searchParams.set(key, value)
  }
  return full
}

export interface JsonOptions {
  keep?: (data: unknown) => unknown
  attempts?: number
  absent?: number[]
}

export async function getJson(
  url: string,
  path: string,
  params: Record<string, string> = {},
  {
    keep = data => data,
    attempts = ATTEMPTS,
    absent = ABSENT,
  }: JsonOptions = {},
) {
  if (!existsSync(path)) {
    const body = await request(withParams(url, params), absent, attempts)
    const kept = body ? keep(parseJson(new TextDecoder().decode(body))) : null
    writeAtomically(path, JSON.stringify(kept))
  }
  return readJson(path)
}

export async function getText(url: string, path: string) {
  if (!existsSync(path)) {
    const body = await request(new URL(url), [])
    if (body) {
      writeAtomically(path, gzipSync(body))
    }
  }
  return gunzipSync(readFileSync(path)).toString('utf8')
}

export async function download(url: string, path: string) {
  if (!existsSync(path)) {
    const partial = `${path}.part`
    const response = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT),
    })
    if (!response.ok || !response.body) {
      throw new Error(`${url}: HTTP ${response.status}`)
    }
    mkdirSync(dirname(path), { recursive: true })
    await pipeline(Readable.fromWeb(response.body), createWriteStream(partial))
    renameSync(partial, path)
  }
}
