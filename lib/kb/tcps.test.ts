import { describe, expect, it } from 'vitest'

import { getSection } from '@/lib/form/dalhousie-sections'

import { DOC_TYPE_RULES, classify } from './config'
import { SUPPORTING_SOURCES, articleCitationsFor, supportingSourcesFor } from './supporting'
import { articleCitation, splitTcpsByArticle } from './tcps'

/**
 * A made-up passage laid out the way the extractor leaves TCPS 2: a table of
 * contents with dot leaders, chapter openings in capitals, running headers in
 * the middle of sentences, and cross-references that land at the start of a line.
 */
const SAMPLE = [
  'CHAPTER 3 ............................................ 31',
  'Introduction to the whole document.',
  'CHAPTER 3',
  'THE CONSENT PROCESS',
  'Introduction',
  'Consent is given freely. See',
  'Article 3.2 The cross-reference that must not be taken for the statement,',
  'because nothing headed Application follows it.',
  'A. General Principles',
  'Article 3.1',
  'a. Consent shall be given voluntarily.',
  'b. Consent can be withdrawn at any time.',
  'Application',
  'Voluntariness matters because it respects',
  '36 TCPS 2 (2022)',
  'Chapter 3 \u2014 The Consent Process',
  'human dignity.',
  'Article 3.2 Researchers shall provide full disclosure.',
  'Application',
  'The list that follows sets out what is disclosed.',
  'B. Departures from General Principles of Consent',
  'Some research cannot be done with full disclosure.',
  'Article 3.7A The REB may approve an alteration to consent.',
  'Application',
  'Conditions apply.',
  'Article 3.7B',
  'a. Debriefing must be part of such research.',
  'CHAPTER 4',
  'Article 4.1 Researchers should be inclusive in selecting participants.',
  'Application',
  'Inclusion is a matter of justice.',
].join('\n')

describe('splitTcpsByArticle', () => {
  const pieces = splitTcpsByArticle(SAMPLE)
  const articles = pieces.filter((piece) => piece.kind === 'article')
  const find = (number: string) => articles.find((piece) => piece.article === number)

  it('finds each article once, lettered ones included', () => {
    expect(articles.map((piece) => piece.article)).toEqual(['3.1', '3.2', '3.7A', '3.7B', '4.1'])
  })

  it('takes the statement, not a cross-reference at the start of a line', () => {
    expect(find('3.2')?.text).toMatch(/^Article 3\.2 Researchers shall provide full disclosure/)
    expect(find('3.2')?.text).not.toMatch(/cross-reference/)
  })

  it('keeps an article whose statement is a lettered list on the next line', () => {
    expect(find('3.1')?.text).toMatch(/Consent shall be given voluntarily/)
    expect(find('3.7B')?.text).toMatch(/Debriefing/)
  })

  it('removes running headers from the middle of a sentence', () => {
    expect(find('3.1')?.text).toMatch(/respects\nhuman dignity/)
    expect(find('3.1')?.text).not.toMatch(/TCPS 2 \(2022\)|The Consent Process/)
  })

  it('ends an article at the next section heading', () => {
    expect(find('3.2')?.text).not.toMatch(/Departures|cannot be done/)
    const narrative = pieces.filter((piece) => piece.kind === 'narrative').map((piece) => piece.text)
    expect(narrative.some((text) => /cannot be done with full disclosure/.test(text))).toBe(true)
  })

  it('records the chapter and drops what comes before Chapter 1 opens', () => {
    expect(find('4.1')?.chapter).toBe('4')
    expect(pieces.some((piece) => /whole document/.test(piece.text))).toBe(false)
  })

  it('cites an article by edition and number', () => {
    expect(articleCitation('5.5A')).toBe('TCPS 2 (2022), Article 5.5A')
  })
})

describe('supporting sources', () => {
  it('routes only to sections the tool drafts', () => {
    for (const number of Object.keys(SUPPORTING_SOURCES)) {
      expect(getSection(number)?.generation, number).toBe('ai_assisted')
    }
  })

  it('routes nothing to the Indigenous research section', () => {
    expect(supportingSourcesFor('2.13')).toEqual({ articles: [], documents: [] })
  })

  it('names only documents the loader labels as reference guidance', () => {
    const labels = new Set(
      DOC_TYPE_RULES.filter((rule) => rule.docType === 'reference').map((rule) => rule.citationLabel),
    )
    for (const [number, sources] of Object.entries(SUPPORTING_SOURCES)) {
      for (const label of sources.documents) expect(labels.has(label), `${number}: ${label}`).toBe(true)
    }
  })

  it('turns article numbers into the citation the loader stores', () => {
    expect(articleCitationsFor('2.12')).toEqual(['TCPS 2 (2022), Article 7.4'])
  })
})

describe('classify', () => {
  it('keeps stand-alone Dalhousie guidance apart from the form instructions', () => {
    expect(classify('guide-role-of-the-supervisor.pdf').docType).toBe('reference')
    expect(classify('dalhousie-policy-ethical-conduct-research-involving-humans.pdf').docType).toBe(
      'reference',
    )
    expect(classify('reb-application-guidelines-for-prospective-research.pdf').docType).toBe('guideline')
    expect(classify('tcps2-2022-en.pdf')).toEqual({ docType: 'tcps2', citationLabel: 'TCPS 2 (2022)' })
  })
})
