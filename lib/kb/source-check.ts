import {
  KNOWLEDGE_SOURCES,
  compareSource,
  type KnowledgeSource,
  type SourceCheck,
  type SourceResult,
} from '@/lib/kb/sources'

/**
 * Asks each publisher for the headers of each document and compares them with
 * the record of the copy this tool holds.
 *
 * Headers only. The request is a HEAD request, so no document is downloaded and
 * nothing about a researcher or an application is sent: the request carries the
 * document's address and nothing else.
 *
 * The answer is kept for six hours in the running server's memory. A researcher
 * opening the last screen several times does not send Dalhousie fifteen requests
 * each time, and a publisher that is briefly unreachable does not stay recorded
 * as unreachable for long.
 */

const TIMEOUT_MS = 6_000
const KEEP_MS = 6 * 60 * 60 * 1000

type Fetcher = (url: string, init: RequestInit) => Promise<Response>

async function headOf(source: KnowledgeSource, fetcher: Fetcher): Promise<SourceResult> {
  try {
    const response = await fetcher(source.url, {
      method: 'HEAD',
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; document-version-check)' },
    })
    const length = response.headers.get('content-length')
    const bytes = length !== null && /^\d+$/.test(length) ? Number(length) : null
    return compareSource(source, {
      ok: response.ok,
      bytes,
      lastModified: response.headers.get('last-modified'),
    })
  } catch {
    return compareSource(source, { ok: false, bytes: null, lastModified: null })
  }
}

/** Runs the comparison now. Used by the command-line check and by tests. */
export async function runSourceCheck(
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
  sources: KnowledgeSource[] = KNOWLEDGE_SOURCES,
): Promise<SourceCheck> {
  const results = await Promise.all(sources.map((source) => headOf(source, fetcher)))
  return { checkedAt: now.toISOString(), results }
}

let kept: { at: number; check: SourceCheck } | null = null

/**
 * The comparison for the app's screens and the Word download.
 *
 * Never throws. A failure to check is a result ("could not be reached"), and a
 * download must not fail because Dalhousie's website was slow.
 */
export async function currentSourceCheck(): Promise<SourceCheck | null> {
  if (process.env.REB_SKIP_SOURCE_CHECK === '1') return null
  const now = Date.now()
  if (kept && now - kept.at < KEEP_MS) return kept.check
  try {
    const check = await runSourceCheck()
    // A run where nothing answered is not kept, so the next visit tries again.
    if (check.results.some((result) => result.status !== 'unreachable')) {
      kept = { at: now, check }
    }
    return check
  } catch {
    return null
  }
}
