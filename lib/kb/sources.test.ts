import { describe, expect, it } from 'vitest'

import manifest from '@/knowledge-base/manifest.json'
import { sourceCheckReminder, submissionReminders } from '@/lib/reminders/submission'

import { runSourceCheck } from './source-check'
import { KNOWLEDGE_SOURCES, UNCHECKABLE, compareSource, type KnowledgeSource } from './sources'

/**
 * The comparison of the knowledge base with what its publishers have up now.
 * No test here touches the network: the publisher is a function passed in.
 */

const source: KnowledgeSource = {
  filename: 'guide.pdf',
  label: 'A guide',
  url: 'https://example.test/guide.pdf',
  bytes: 1000,
  lastModified: 'Tue, 03 Jun 2025 13:30:22 GMT',
}

function head(headers: Record<string, string>, status = 200) {
  return async () => new Response(null, { status, headers })
}

describe('the list of sources', () => {
  it('covers every document in the knowledge base except test material and the form', () => {
    const listed = new Set([
      ...KNOWLEDGE_SOURCES.map((item) => item.filename),
      ...UNCHECKABLE.map((item) => item.filename),
    ])
    const held = manifest.documents
      .filter((document) => document.docType !== 'test_material')
      .map((document) => document.filename)
    expect(held.filter((filename) => !listed.has(filename))).toEqual([])
    expect([...listed].filter((filename) => !held.includes(filename))).toEqual([])
  })

  it('uses secure addresses only', () => {
    for (const item of KNOWLEDGE_SOURCES) expect(item.url.startsWith('https://')).toBe(true)
  })
})

describe('comparing one document', () => {
  it('matches on the same size and date', () => {
    const result = compareSource(source, { ok: true, bytes: 1000, lastModified: source.lastModified })
    expect(result.status).toBe('same')
  })

  it('differs on a different size', () => {
    expect(
      compareSource(source, { ok: true, bytes: 1001, lastModified: source.lastModified }).status,
    ).toBe('differs')
  })

  it('differs on a different date at the same size', () => {
    expect(
      compareSource(source, { ok: true, bytes: 1000, lastModified: 'Wed, 04 Jun 2025 13:30:22 GMT' })
        .status,
    ).toBe('differs')
  })

  it('does not call a missing header a difference', () => {
    expect(compareSource(source, { ok: true, bytes: null, lastModified: source.lastModified }).status).toBe('same')
    expect(compareSource(source, { ok: true, bytes: 1000, lastModified: null }).status).toBe('same')
  })

  it('is unreachable when the publisher refuses or says nothing to compare', () => {
    expect(compareSource(source, { ok: false, bytes: 1000, lastModified: null }).status).toBe('unreachable')
    expect(compareSource(source, { ok: true, bytes: null, lastModified: null }).status).toBe('unreachable')
  })
})

describe('running the comparison', () => {
  const now = new Date('2026-12-14T16:00:00.000Z')

  it('asks for headers only', async () => {
    const methods: string[] = []
    await runSourceCheck(
      async (_url, init) => {
        methods.push(String(init.method))
        return new Response(null, { status: 200 })
      },
      now,
      [source],
    )
    expect(methods).toEqual(['HEAD'])
  })

  it('reports a match, a difference and a publisher that does not answer', async () => {
    const same = await runSourceCheck(
      head({ 'content-length': '1000', 'last-modified': source.lastModified }),
      now,
      [source],
    )
    expect(same.results[0].status).toBe('same')

    const differs = await runSourceCheck(head({ 'content-length': '2000' }), now, [source])
    expect(differs.results[0]).toMatchObject({ status: 'differs', publishedBytes: 2000 })

    const missing = await runSourceCheck(head({}, 404), now, [source])
    expect(missing.results[0].status).toBe('unreachable')

    const thrown = await runSourceCheck(
      async () => {
        throw new Error('network down')
      },
      now,
      [source],
    )
    expect(thrown.results[0].status).toBe('unreachable')
  })
})

describe('what the researcher is told', () => {
  const checkedAt = '2026-12-14T16:00:00.000Z'
  const result = (status: 'same' | 'differs' | 'unreachable', label: string) => ({
    filename: `${label}.pdf`,
    label,
    url: `https://example.test/${label}.pdf`,
    status,
    publishedBytes: null,
    publishedLastModified: null,
  })

  it('says all matched, gives the Halifax date, and names the form as not compared', () => {
    const reminder = sourceCheckReminder({
      checkedAt,
      results: [result('same', 'one'), result('same', 'two')],
    })
    expect(reminder.title).toBe('The documents this tool works from')
    expect(reminder.body).toContain('On 14 December 2026')
    expect(reminder.body).toContain('All 2 matched.')
    expect(reminder.body).toContain('Not compared: the application form.')
    expect(reminder.link).toBeUndefined()
  })

  it('names a document that differs and links to the published copy', () => {
    const reminder = sourceCheckReminder({
      checkedAt,
      results: [result('same', 'one'), result('differs', 'the policy')],
    })
    expect(reminder.title).toBe('A published document differs from the copy this tool holds')
    expect(reminder.body).toContain('1 matched.')
    expect(reminder.body).toContain('is different from the copy this tool holds: the policy.')
    expect(reminder.link?.href).toBe('https://example.test/the policy.pdf')
  })

  it('says so when a publisher did not answer, without calling it a difference', () => {
    const reminder = sourceCheckReminder({ checkedAt, results: [result('unreachable', 'one')] })
    expect(reminder.title).toBe('The documents this tool works from')
    expect(reminder.body).toContain('could not be compared because its publisher did not answer: one.')
  })

  it('makes no ruling on the application', () => {
    const reminder = sourceCheckReminder({ checkedAt, results: [result('differs', 'one')] })
    expect(reminder.body).not.toMatch(/out of date|invalid|must not|cannot submit|approved/i)
  })

  it('is left out of the reminders when no comparison was made', () => {
    const keys = (check: Parameters<typeof submissionReminders>[2]) =>
      submissionReminders({}, null, check).map((reminder) => reminder.key)
    expect(keys(null)).not.toContain('source_check')
    expect(keys(undefined)).not.toContain('source_check')
    expect(keys({ checkedAt, results: [result('same', 'one')] })[1]).toBe('source_check')
  })
})
