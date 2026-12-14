import { describe, expect, it } from 'vitest'

import type { Profile } from '@/lib/data/types'

import { formLoadedOn, submissionReminders, triageReadings } from './submission'

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'u1',
    fullName: 'Sample Researcher',
    email: null,
    role: null,
    department: null,
    institution: 'Dalhousie University',
    coreCertificateStatus: null,
    coreCertificateDate: null,
    phone: null,
    bannerNumber: null,
    romeoRegistered: false,
    affiliation: null,
    updatedAt: '2026-12-11T12:00:00.000Z',
    ...overrides,
  }
}

const EVERY_ANSWER = ['research', 'evaluation', 'unsure'].flatMap((activity) =>
  ['minimal', 'above_minimal', 'unsure'].map((risk) => ({
    'triage.activity_type': activity,
    'triage.risk_level': risk,
  })),
)

describe('the reminders around a submission', () => {
  it('always covers the form version, ROMEO, deadlines and the supervisor', () => {
    expect(submissionReminders({}).map((reminder) => reminder.key)).toEqual([
      'form_version',
      'romeo',
      'deadlines',
      'supervisor',
    ])
  })

  it('reads the day the form was loaded from the knowledge base record', () => {
    expect(formLoadedOn()).toBe('2026-08-06')
    expect(submissionReminders({})[0].body).toContain('version April 2025, loaded on 6 August 2026')
  })

  it('says what the saved details say about ROMEO, either way', () => {
    const romeo = (saved: Profile | null) =>
      submissionReminders({}, saved).find((reminder) => reminder.key === 'romeo')!.body

    expect(romeo(profile({ romeoRegistered: true }))).toMatch(/^Your saved details say you are/)
    expect(romeo(profile())).toMatch(/^Your saved details do not say/)
    expect(romeo(null)).toMatch(/^Your saved details do not say/)
  })

  it('prints no deadline dates, which change every year', () => {
    const text = submissionReminders({})
      .filter((reminder) => reminder.key !== 'form_version')
      .map((reminder) => reminder.body)
      .join(' ')
    expect(text).not.toMatch(/\b20\d\d\b/)
    expect(text).toContain('no ethical reviews in August')
  })

  it('addresses a learner directly when the saved affiliation is one', () => {
    const title = (affiliation: string | null) =>
      submissionReminders({}, profile({ affiliation })).find(
        (reminder) => reminder.key === 'supervisor',
      )!.title

    expect(title('PhD Student')).toMatch(/^Your supervisor/)
    expect(title('Faculty')).toMatch(/^If you are a student/)
  })
})

describe('guardrail 6 on the opening questions', () => {
  it('says nothing for research described as such', () => {
    expect(triageReadings({ 'triage.activity_type': 'research' })).toEqual([])
    expect(triageReadings({})).toEqual([])
  })

  it('never decides scope or level of review, whatever was answered', () => {
    for (const answers of EVERY_ANSWER) {
      const text = [
        ...triageReadings(answers),
        ...submissionReminders(answers).map((reminder) => `${reminder.title} ${reminder.body}`),
      ].join(' ')

      expect(text).not.toMatch(
        /\b(exempt|compliant|adequate|sufficient|does not need review|not required|you do not need|will be delegated|qualifies)\b/i,
      )
      // An article number is not cited until TCPS 2 itself is loaded.
      expect(text).not.toMatch(/Article/)
    }
  })

  it('sends program evaluation and uncertainty to Research Ethics by name', () => {
    expect(triageReadings({ 'triage.activity_type': 'evaluation' })[0]).toContain('ethics@dal.ca')
    expect(triageReadings({ 'triage.activity_type': 'unsure' })[0]).toContain('ethics@dal.ca')
    expect(triageReadings({ 'triage.risk_level': 'unsure' })[0]).toContain(
      'consult with Research Ethics',
    )
  })

  it('names the Dalhousie guide on research and evaluation, with a link, only where it applies', () => {
    const title = 'Guidelines for Differentiating among Research, Program Evaluation and Quality Improvement'
    for (const activity of ['evaluation', 'unsure']) {
      const reminder = submissionReminders({ 'triage.activity_type': activity }).find((r) =>
        r.key.startsWith('triage_'),
      )
      expect(reminder?.body).toContain(title)
      expect(reminder?.link?.href).toMatch(/^https:\/\/www\.dal\.ca\/.*quality-improvement\.pdf$/)
    }
    const risk = submissionReminders({ 'triage.risk_level': 'minimal' }).find((r) =>
      r.key.startsWith('triage_'),
    )
    expect(risk?.link).toBeUndefined()
  })

  it('points the supervisor reminder at the Dalhousie guide for supervisors', () => {
    const supervisor = submissionReminders({}).find((r) => r.key === 'supervisor')
    expect(supervisor?.body).toContain('The Role of the Supervisor in Research Ethics')
    expect(supervisor?.link?.href).toMatch(/role-of-the-supervisor\.pdf$/)
  })
})
