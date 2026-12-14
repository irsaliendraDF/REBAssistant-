import { describe, expect, it } from 'vitest'

import type { AnswerMap, Project } from '@/lib/data/types'
import { isQuestionVisible } from '@/lib/intake/questions'
import { proposalQuestions } from '@/lib/proposal/proposal'

import {
  EARLIER_ACCEPTED_KEY,
  acceptedEarlierKeys,
  canBeSource,
  carryOvers,
  describeCandidate,
  earlierEligibility,
  rankCandidates,
  wasSuggestedByAi,
} from './earlier'

/**
 * Answers from an earlier application: which applications can supply them, which
 * answers are offered, and what is never offered.
 */

const NOW = '2026-12-14T12:00:00.000Z'

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: 'new',
    ownerId: 'u1',
    title: 'A New Study',
    plainLanguageSummary: null,
    institution: 'Dalhousie University',
    state: 'intake',
    involvesIndigenousResearch: false,
    involvesCommunityEngagedResearch: false,
    routingNote: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  } as Project
}

const questions = proposalQuestions()
const longText = questions.filter((question) => question.type !== 'choice' && isQuestionVisible(question, {}))
const [first, second, third] = longText

describe('who can bring earlier answers in, and from where', () => {
  it('is open at intake only', () => {
    expect(earlierEligibility(project()).eligible).toBe(true)
    expect(earlierEligibility(project({ state: 'draft' }))).toEqual({
      eligible: false,
      reason: 'not_intake',
    })
  })

  it('is closed for a study flagged as Indigenous or community-engaged research', () => {
    expect(earlierEligibility(project({ involvesIndigenousResearch: true }))).toEqual({
      eligible: false,
      reason: 'routed',
    })
    expect(earlierEligibility(project({ involvesCommunityEngagedResearch: true }))).toEqual({
      eligible: false,
      reason: 'routed',
    })
  })

  it('never takes answers from the application itself or from a flagged one', () => {
    const current = project()
    expect(canBeSource(current, current)).toBe(false)
    expect(canBeSource(project({ id: 'old' }), current)).toBe(true)
    expect(canBeSource(project({ id: 'old', involvesIndigenousResearch: true }), current)).toBe(false)
    expect(
      canBeSource(project({ id: 'old', involvesCommunityEngagedResearch: true }), current),
    ).toBe(false)
  })
})

describe('which answers are offered', () => {
  it('offers an earlier answer to a question not answered here', () => {
    const items = carryOvers({ [first.key]: 'An earlier answer.' }, {})
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ key: first.key, suggestion: 'An earlier answer.', current: '' })
  })

  it('leaves out an answer that is already the same here', () => {
    expect(carryOvers({ [first.key]: 'Same words.' }, { [first.key]: 'Same words.' })).toEqual([])
  })

  it('offers an answer that differs, and shows what is here now', () => {
    const items = carryOvers({ [first.key]: 'Earlier words.' }, { [first.key]: 'Current words.' })
    expect(items).toHaveLength(1)
    expect(items[0].current).toBe('Current words.')
  })

  it('never offers the opening questions about activity and risk, or bookkeeping', () => {
    const items = carryOvers(
      {
        'triage.activity_type': 'research',
        'triage.risk_level': 'minimal',
        'proposal.accepted_keys': first.key,
        [EARLIER_ACCEPTED_KEY]: first.key,
        'supporting.consent_form.confirmed_draft': 'd1',
      },
      {},
    )
    expect(items).toEqual([])
  })

  it('drops a choice that is not one of the question’s own options', () => {
    const choice = questions.find((question) => question.type === 'choice' && isQuestionVisible(question, {}))!
    expect(carryOvers({ [choice.key]: 'not-an-option' }, {})).toEqual([])
    const valid = choice.options![0].value
    expect(carryOvers({ [choice.key]: valid }, {})).toHaveLength(1)
  })
})

describe('describing and ranking earlier applications', () => {
  const answers: AnswerMap = { [first.key]: 'Shared.', [second.key]: 'Mine.' }

  it('counts what is the same, what it would fill and what differs', () => {
    const described = describeCandidate(
      project({ id: 'old' }),
      { [first.key]: 'Shared.', [second.key]: 'Theirs.', [third.key]: 'Extra.' },
      answers,
    )
    expect(described).toMatchObject({ same: 1, differs: 1, fills: 1 })
  })

  it('drops an application with nothing to offer and puts the fullest first', () => {
    const nothing = describeCandidate(project({ id: 'a' }), { [first.key]: 'Shared.' }, answers)
    const one = describeCandidate(project({ id: 'b' }), { [third.key]: 'Extra.' }, answers)
    const two = describeCandidate(
      project({ id: 'c' }),
      { [third.key]: 'Extra.', [longText[3].key]: 'More.' },
      answers,
    )
    expect(rankCandidates([nothing, one, two]).map((candidate) => candidate.project.id)).toEqual([
      'c',
      'b',
    ])
  })
})

describe('the record that is kept', () => {
  it('reads the list of questions answered from an earlier application', () => {
    expect(acceptedEarlierKeys({ [EARLIER_ACCEPTED_KEY]: 'a, b,,c' })).toEqual(['a', 'b', 'c'])
    expect(acceptedEarlierKeys({})).toEqual([])
  })

  it('knows when an earlier answer was suggested from a proposal by the AI model', () => {
    const earlier = { 'proposal.accepted_keys': `${first.key},${second.key}` }
    expect(wasSuggestedByAi(first.key, earlier)).toBe(true)
    expect(wasSuggestedByAi(third.key, earlier)).toBe(false)
  })
})
