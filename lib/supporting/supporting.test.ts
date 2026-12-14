import { describe, expect, it, vi } from 'vitest'

import type { AnswerMap, Draft, Project } from '@/lib/data/types'

/**
 * Supporting document drafts: what drafting refuses, what it sends, what the word search
 * reports, and when it reaches the Word download.
 *
 * The model is mocked. What matters here is not what a model writes. It is that
 * a flagged study never reaches it, that nothing is drafted without the
 * Dalhousie template, and that an unconfirmed draft never leaves the screen.
 */

const callModel = vi.hoisted(() => vi.fn())

vi.mock('@/lib/anthropic/client', () => ({ callModel }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/kb/retrieve', () => ({ templateText: vi.fn(async () => null) }))

const { draftSupporting, supportingSources, CONSENT_SYSTEM_PROMPT, RECRUITMENT_SYSTEM_PROMPT } =
  await import('./draft')
const { checkCommitments, checkSupporting, missingCommitments, saysNone } = await import(
  './crosscheck'
)
const {
  SUPPORTING_KINDS,
  confirmedSupportingDraft,
  isSupportingConfirmed,
  supportingConfirmedKey,
  supportingDraftKey,
  supportingEligibility,
  supportingKindFor,
} = await import('./kinds')

const CONSENT_DRAFT_KEY = supportingDraftKey('consent_form')
const CONSENT_CONFIRMED_KEY = supportingConfirmedKey('consent_form')
const { assembleDraft } = await import('@/lib/draft/assemble')
const {
  PARTICIPANT_CONSENT_DISCLOSURE,
  PARTICIPANT_CONSENT_DISCLOSURE_DRAFTED,
  boardDisclosure,
} = await import('@/lib/disclosure/text')

const NOW = '2026-12-14T12:00:00.000Z'

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: 'p1',
    ownerId: 'u1',
    title: 'Community Retrofit Readiness',
    plainLanguageSummary: null,
    institution: 'Dalhousie University',
    state: 'draft',
    involvesIndigenousResearch: false,
    involvesCommunityEngagedResearch: false,
    routingNote: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  }
}

const ANSWERS: AnswerMap = {
  'triage.title': 'Community Retrofit Readiness',
  'triage.plain_summary': 'What stops rural homeowners from going ahead with energy retrofits.',
  'triage.data_source': 'direct',
  'intake.2_3.who': 'Homeowners in rural Nova Scotia.',
  'intake.2_4.how': 'Posters in community centres.',
  'intake.2_4.incentive': 'A $25 grocery gift card.',
  'intake.2_5.how': 'written',
  'intake.2_5.withdrawal':
    'At any time before 30 June by telling the interviewer. After that the data cannot be removed.',
  'intake.2_5.future_use': 'no',
  'intake.2_6.what_happens': 'One 45 minute interview at a place the participant chooses.',
  'intake.2_6.recording': 'yes',
  'intake.2_7.storage': 'On Dalhousie OneDrive, reachable by the two researchers.',
  'intake.2_7.outside_canada': 'no',
  'intake.2_7.retention': 'Five years, then deleted.',
  'intake.2_7.limits': 'A legal duty to report abuse or neglect of a child.',
  'intake.2_9.risks': 'Discomfort discussing household finances.',
}

const TEMPLATE = 'CONSENT FORM\nProject title\nWho is conducting the research\nWhat you will be asked to do'

function consentDraft(overrides: Partial<Draft> = {}): Draft {
  return {
    id: 'd1',
    projectId: 'p1',
    formSection: CONSENT_DRAFT_KEY,
    sectionTitle: 'Consent form draft',
    content: 'You can withdraw at any time. The interview will be recorded.',
    version: 1,
    isCurrent: true,
    aiGenerated: true,
    modelVersion: 'claude-opus-5',
    editedByHuman: false,
    wordCount: 11,
    wordLimit: null,
    createdAt: NOW,
    ...overrides,
  }
}

describe('guardrail 4: a flagged study never reaches the model', () => {
  it.each([
    ['Indigenous research', { involvesIndigenousResearch: true }],
    ['community-engaged research', { involvesCommunityEngagedResearch: true }],
  ])('refuses for %s and builds no request', async (_label, flags) => {
    callModel.mockClear()
    const readTemplate = vi.fn(async () => TEMPLATE)
    const result = await draftSupporting({ kind: 'consent_form', project: project(flags), answers: ANSWERS, readTemplate })

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('blocked_by_guardrail')
    expect(callModel).not.toHaveBeenCalled()
    expect(readTemplate).not.toHaveBeenCalled()
    expect(supportingEligibility('consent_form', project(flags), ANSWERS)).toEqual({ eligible: false, reason: 'routed' })
  })

  it('refuses where the study collects nothing from people', async () => {
    callModel.mockClear()
    const result = await draftSupporting({
      kind: 'consent_form',
      project: project(),
      answers: { ...ANSWERS, 'triage.data_source': 'existing' },
      readTemplate: async () => TEMPLATE,
    })
    expect(result.ok).toBe(false)
    expect(callModel).not.toHaveBeenCalled()
  })
})

describe('what a consent draft is written from', () => {
  it('does not draft without the Dalhousie template', async () => {
    callModel.mockClear()
    const result = await draftSupporting({
      kind: 'consent_form',
      project: project(),
      answers: ANSWERS,
      readTemplate: async () => null,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('template_unavailable')
    expect(callModel).not.toHaveBeenCalled()
  })

  it('does not draft from a title and a summary alone', async () => {
    callModel.mockClear()
    const result = await draftSupporting({
      kind: 'consent_form',
      project: project(),
      answers: {
        'triage.title': 'A study',
        'triage.plain_summary': 'About something.',
        'triage.data_source': 'direct',
      },
      readTemplate: async () => TEMPLATE,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('no_source_material')
    expect(callModel).not.toHaveBeenCalled()
  })

  it('sends the answers and the template through the gated model call', async () => {
    callModel.mockClear()
    callModel.mockResolvedValueOnce({
      ok: true,
      text: 'CONSENT FORM\nYou are invited to take part.',
      modelVersion: 'claude-opus-5',
      redaction: { outcome: 'clean', hits: [] },
    })

    const result = await draftSupporting({
      kind: 'consent_form',
      project: project(),
      answers: ANSWERS,
      userId: 'u1',
      readTemplate: async () => TEMPLATE,
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.variant).toBe('standard')
      expect(result.modelVersion).toBe('claude-opus-5')
    }

    const request = callModel.mock.calls[0][0]
    expect(request.purpose).toBe('draft:consent_form')
    expect(request.projectId).toBe('p1')
    expect(request.messages[0].content).toContain('A legal duty to report abuse or neglect of a child.')
    expect(request.messages[0].content).toContain('Who is conducting the research')
    // A choice answer goes as the words the researcher chose, not the stored value.
    expect(request.messages[0].content).toContain('Written consent, signed before taking part')
  })

  it('uses the online survey template where consent is implied by a survey', () => {
    const eligibility = supportingEligibility('consent_form', project(), {
      ...ANSWERS,
      'intake.2_5.how': 'implied',
    })
    expect(eligibility.eligible).toBe(true)
    if (eligibility.eligible) {
      expect(eligibility.variant).toBe('survey')
      expect(eligibility.sourceFilename).toBe('consent-form-template-online-survey.pdf')
    }
  })

  it('leaves out answers from sections a consent form is not written from', () => {
    const sources = supportingSources('consent_form', { ...ANSWERS, 'intake.2_2.question': 'What blocks uptake?' })
    expect(sources.map((source) => source.answer)).not.toContain('What blocks uptake?')
  })

  it('tells the model to mark gaps, and never to say the study is approved', () => {
    expect(CONSENT_SYSTEM_PROMPT).toMatch(/Never invent a detail/)
    expect(CONSENT_SYSTEM_PROMPT).toMatch(/Never state or imply that the study is approved/)
  })
})

describe('the check against the application', () => {
  it('lists each commitment the application makes, and whether words about it were found', () => {
    const checks = checkCommitments(
      ANSWERS,
      'You can withdraw at any time. The interview will be audio recorded. You will receive a $25 gift card.',
    )
    const byId = Object.fromEntries(checks.map((check) => [check.id, check.found]))

    expect(byId).toEqual({
      confidentiality_limits: false,
      recording: true,
      incentive: true,
      withdrawal: true,
      retention: false,
    })
    expect(missingCommitments(checks).map((check) => check.id)).toEqual([
      'confidentiality_limits',
      'retention',
    ])
  })

  it('shows the researcher their own answer for each one', () => {
    const [limits] = checkCommitments(ANSWERS, '')
    expect(limits.said).toBe('A legal duty to report abuse or neglect of a child.')
    expect(limits.formSection).toBe('2.7')
  })

  it('makes no entry for a commitment the application does not make', () => {
    const checks = checkCommitments(
      { ...ANSWERS, 'intake.2_7.limits': 'None.', 'intake.2_4.incentive': 'No', 'intake.2_6.recording': 'no' },
      '',
    )
    expect(checks.map((check) => check.id)).toEqual(['withdrawal', 'retention'])
  })

  it('treats "I am not sure" as something to look for', () => {
    const checks = checkCommitments({ ...ANSWERS, 'intake.2_7.outside_canada': 'unsure' }, '')
    expect(checks.find((check) => check.id === 'outside_canada')?.said).toMatch(/I am not sure/)
  })

  it('reads a short "none" as nothing to carry over, and a long answer as something', () => {
    expect(saysNone('None')).toBe(true)
    expect(saysNone('N/A')).toBe(true)
    expect(saysNone('No one outside the team, except where the law requires us to report.')).toBe(false)
  })
})

describe('the review gate', () => {
  it('counts a draft as confirmed only for the version that was confirmed', () => {
    const draft = consentDraft()
    expect(isSupportingConfirmed('consent_form', draft, {})).toBe(false)
    expect(isSupportingConfirmed('consent_form', draft, { [CONSENT_CONFIRMED_KEY]: 'd1' })).toBe(true)
    // An edit makes a new version with a new id.
    expect(
      isSupportingConfirmed('consent_form', consentDraft({ id: 'd2', version: 2 }), {
        [CONSENT_CONFIRMED_KEY]: 'd1',
      }),
    ).toBe(false)
  })

  it('keeps an unconfirmed draft out of the Word package', () => {
    const draft = assembleDraft({ project: project(), answers: ANSWERS, drafts: [consentDraft()] })
    expect(draft.supportingDrafts).toEqual([])
  })

  it('carries a confirmed draft, with what the word search did not find', () => {
    const draft = assembleDraft({
      project: project(),
      answers: { ...ANSWERS, [CONSENT_CONFIRMED_KEY]: 'd1' },
      drafts: [consentDraft()],
    })
    const [printed] = draft.supportingDrafts
    expect(draft.supportingDrafts).toHaveLength(1)
    expect(printed.content).toContain('You can withdraw at any time.')
    expect(printed.templateLabel).toMatch(/consent form template/i)
    expect(printed.commitments.filter((check) => !check.found).map((check) => check.id)).toEqual([
      'confidentiality_limits',
      'incentive',
      'retention',
    ])
  })

  it('drops a confirmed draft if the study is flagged afterwards', () => {
    const answers = { ...ANSWERS, [CONSENT_CONFIRMED_KEY]: 'd1' }
    expect(
      confirmedSupportingDraft('consent_form', project({ involvesIndigenousResearch: true }), answers, [
        consentDraft(),
      ]),
    ).toBeNull()
  })

  it('does not treat the consent draft as a section of the form', () => {
    const draft = assembleDraft({ project: project(), answers: ANSWERS, drafts: [consentDraft()] })
    expect(draft.sections.map((section) => section.number)).not.toContain(CONSENT_DRAFT_KEY)
  })
})

describe('guardrail 8: the statements follow what was drafted', () => {
  it('tells the Board a consent form was drafted with AI, confirmed or not', () => {
    const draft = assembleDraft({ project: project(), answers: ANSWERS, drafts: [consentDraft()] })
    expect(draft.disclosure).toMatch(/Supporting documents drafted with AI assistance: consent form\./)
    expect(draft.disclosure).toMatch(/No section of the application form was drafted with AI assistance\./)
    expect(draft.disclosure).toMatch(/Model used: claude-opus-5\./)
  })

  it('says nothing about supporting documents where none was drafted', () => {
    const draft = assembleDraft({ project: project(), answers: ANSWERS })
    expect(draft.disclosure).not.toMatch(/Supporting documents/)
    expect(draft.disclosure).toMatch(/no section of it had been generated/)
  })

  it('does not call a consent form the researcher wrote themselves AI-drafted', () => {
    const draft = assembleDraft({
      project: project(),
      answers: ANSWERS,
      drafts: [consentDraft({ aiGenerated: false, modelVersion: null })],
    })
    expect(draft.disclosure).not.toMatch(/Supporting documents/)
    expect(draft.participantDisclosure).toBe(PARTICIPANT_CONSENT_DISCLOSURE)
  })

  it('changes the participant paragraph only where the tool drafted the consent form', () => {
    const without = assembleDraft({ project: project(), answers: ANSWERS })
    const withDraft = assembleDraft({ project: project(), answers: ANSWERS, drafts: [consentDraft()] })

    expect(without.participantDisclosure).toBe(PARTICIPANT_CONSENT_DISCLOSURE)
    expect(without.participantDisclosure).toMatch(/The research team wrote this consent form/)
    expect(withDraft.participantDisclosure).toBe(PARTICIPANT_CONSENT_DISCLOSURE_DRAFTED)
    expect(withDraft.participantDisclosure).toMatch(/a first draft of this consent form/)
    expect(withDraft.participantDisclosure).not.toMatch(/wrote this consent form/)
    // Neither wording states a review, which the tool cannot observe.
    expect(withDraft.participantDisclosure).not.toMatch(/reviewed/i)
  })

  it('keeps the sections line when both sections and a consent form were drafted', () => {
    const text = boardDisclosure({
      aiAssistedSections: ['2.4'],
      routedSections: [],
      supportingDocuments: ['consent form'],
    })
    expect(text).toMatch(/Sections drafted with AI assistance: 2\.4\./)
    expect(text).toMatch(/Supporting documents drafted with AI assistance: consent form\./)
  })
})

describe('the other documents the tool drafts', () => {
  const GUIDANCE = 'Hints for research recruitment messages. Keep it short. Say it is voluntary.'
  const EXISTING: AnswerMap = {
    ...ANSWERS,
    'triage.data_source': 'both',
    'intake.2_5.future_use': 'yes',
  }

  function draftOf(kind: (typeof SUPPORTING_KINDS)[number], content: string, id: string): Draft {
    return consentDraft({ id, formSection: supportingDraftKey(kind), content })
  }

  it('drafts four documents and no others', () => {
    expect(SUPPORTING_KINDS).toEqual([
      'consent_form',
      'consent_secondary',
      'consent_future_use',
      'recruitment_materials',
    ])
    expect(supportingKindFor('recruitment_materials')).toBe('recruitment_materials')
    // Assent scripts, instruments and permission letters are not drafted.
    expect(supportingKindFor('assent_form')).toBeNull()
    expect(supportingKindFor('instruments')).toBeNull()
  })

  it.each(SUPPORTING_KINDS)('guardrail 4: %s is never drafted for a flagged study', async (kind) => {
    callModel.mockClear()
    const readTemplate = vi.fn(async () => TEMPLATE)
    const result = await draftSupporting({
      kind,
      project: project({ involvesCommunityEngagedResearch: true }),
      answers: EXISTING,
      readTemplate,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('blocked_by_guardrail')
    expect(callModel).not.toHaveBeenCalled()
    expect(readTemplate).not.toHaveBeenCalled()
  })

  it('offers each consent document only where the answers call for it', () => {
    expect(supportingEligibility('consent_secondary', project(), ANSWERS).eligible).toBe(false)
    expect(supportingEligibility('consent_future_use', project(), ANSWERS).eligible).toBe(false)

    const secondary = supportingEligibility('consent_secondary', project(), EXISTING)
    expect(secondary.eligible && secondary.sourceFilename).toBe(
      'consent-form-secondary-research-existing-records.pdf',
    )
    const health = supportingEligibility('consent_secondary', project(), {
      ...EXISTING,
      'intake.2_7.health_information': 'yes',
    })
    expect(health.eligible && health.sourceFilename).toBe('consent-form-secondary-personal-records.pdf')
    const future = supportingEligibility('consent_future_use', project(), EXISTING)
    expect(future.eligible && future.sourceFilename).toBe(
      'consent-form-data-sharing-repository-future-research.pdf',
    )
  })

  it('writes a recruitment message with the guidance, from recruitment answers only', async () => {
    callModel.mockClear()
    callModel.mockResolvedValueOnce({
      ok: true,
      text: 'Do you own a home in rural Nova Scotia?',
      modelVersion: 'claude-opus-5',
      redaction: { outcome: 'clean', hits: [] },
    })
    const readTemplate = vi.fn(async () => GUIDANCE)
    const result = await draftSupporting({
      kind: 'recruitment_materials',
      project: project(),
      answers: ANSWERS,
      readTemplate,
    })

    expect(result.ok).toBe(true)
    expect(readTemplate).toHaveBeenCalledWith('hints-for-research-recruitment-messages.pdf')

    const request = callModel.mock.calls[0][0]
    expect(request.purpose).toBe('draft:recruitment_materials')
    expect(request.system).toBe(RECRUITMENT_SYSTEM_PROMPT)
    expect(request.messages[0].content).toContain('A $25 grocery gift card.')
    expect(request.messages[0].content).toContain('It is not text to copy into it.')
    // Storage and confidentiality answers are not what a recruitment message is written from.
    expect(request.messages[0].content).not.toContain('Dalhousie OneDrive')
  })

  it('does not write a recruitment message without the guidance', async () => {
    callModel.mockClear()
    const result = await draftSupporting({
      kind: 'recruitment_materials',
      project: project(),
      answers: ANSWERS,
      readTemplate: async () => null,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('template_unavailable')
    expect(callModel).not.toHaveBeenCalled()
  })

  it('tells the model not to pressure the reader or lead with payment', () => {
    expect(RECRUITMENT_SYSTEM_PROMPT).toMatch(/Never pressure the reader/)
    expect(RECRUITMENT_SYSTEM_PROMPT).toMatch(/Never invent a detail/)
  })

  it('checks a recruitment message for payment, time and that taking part is voluntary', () => {
    const checks = checkSupporting(
      'recruitment_materials',
      ANSWERS,
      'One interview of about 45 minutes. You will receive a $25 gift card.',
    )
    expect(Object.fromEntries(checks.map((check) => [check.id, check.found]))).toEqual({
      incentive: true,
      time_commitment: true,
      voluntary: false,
    })
  })

  it('checks the future research consent for fewer things than the main consent form', () => {
    const ids = checkSupporting('consent_future_use', EXISTING, '').map((check) => check.id)
    expect(ids).toEqual(['confidentiality_limits', 'withdrawal', 'future_use'])
  })

  it('prints each confirmed draft and names every AI-drafted one to the Board', () => {
    const drafts = [
      consentDraft(),
      draftOf('recruitment_materials', 'Taking part is voluntary.', 'd7'),
      draftOf('consent_future_use', 'Your data may be kept.', 'd8'),
    ]
    const draft = assembleDraft({
      project: project(),
      answers: { ...EXISTING, [supportingConfirmedKey('recruitment_materials')]: 'd7' },
      drafts,
    })

    expect(draft.supportingDrafts.map((item) => item.kind)).toEqual(['recruitment_materials'])
    expect(draft.supportingDrafts[0].isConsentDocument).toBe(false)
    expect(draft.disclosure).toMatch(
      /Supporting documents drafted with AI assistance: consent form, consent form for keeping data for future research, recruitment message\./,
    )
  })

  it('leaves the participant paragraph alone where only a recruitment message was drafted', () => {
    const draft = assembleDraft({
      project: project(),
      answers: ANSWERS,
      drafts: [draftOf('recruitment_materials', 'Taking part is voluntary.', 'd7')],
    })
    expect(draft.participantDisclosure).toBe(PARTICIPANT_CONSENT_DISCLOSURE)
    expect(draft.disclosure).toMatch(/Supporting documents drafted with AI assistance: recruitment message\./)
  })
})

describe('the recruitment instructions, after the first live draft', () => {
  it('asks for plain text and for nothing stated from a two-part yes', () => {
    expect(RECRUITMENT_SYSTEM_PROMPT).toMatch(/No Markdown/)
    expect(RECRUITMENT_SYSTEM_PROMPT).toMatch(/Do not state either thing as a fact/)
  })
})
