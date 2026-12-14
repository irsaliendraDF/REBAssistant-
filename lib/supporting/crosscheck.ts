import type { AnswerMap } from '@/lib/data/types'
import type { SupportingKind } from '@/lib/supporting/kinds'

/**
 * Checks a supporting draft against what the application commits to.
 *
 * By rule, never by a model. The decision record of September 2026 kept consent
 * forms out of scope for one reason: a consent form generated from an
 * application is how a limit on confidentiality declared at 2.7 fails to appear
 * in front of a participant. This is the answer to that reason. Each commitment
 * the researcher made in the application is looked for in the consent draft by a
 * plain word search, and each one not found is put in front of the researcher.
 *
 * Guardrail 6 applies. A word search can observe that wording is absent. It
 * cannot observe that wording is adequate, so nothing here says a commitment is
 * covered, only that words about it were or were not found. The screen and the
 * Word file say so in those terms.
 */

export interface CommitmentCheck {
  id: string
  /** What the commitment is, in plain words. */
  label: string
  /** The form section the commitment was made in. */
  formSection: string
  /** The researcher's own answer, shown verbatim so they can compare. */
  said: string
  /** Whether words about it were found in the consent draft. */
  found: boolean
}

interface Rule {
  id: string
  label: string
  formSection: string
  /** Returns the researcher's answer when the commitment applies, or null. */
  applies: (answers: AnswerMap) => string | null
  /** Any one of these appearing in the draft counts as found. */
  patterns: RegExp[]
}

function text(answers: AnswerMap, key: string): string {
  return (answers[key] ?? '').trim()
}

/** "No", "None", "N/A" and the like: an answer that says there is nothing to carry over. */
export function saysNone(answer: string): boolean {
  const value = answer.trim().toLowerCase()
  if (value.length === 0) return true
  if (value.length > 60) return false
  return /^(no|none|nil|n\/a|na|not applicable|nothing|there are none|there are no)\b/.test(value)
}

function described(answers: AnswerMap, key: string): string | null {
  const value = text(answers, key)
  return saysNone(value) ? null : value
}

function yesOrUnsure(answers: AnswerMap, key: string, said: string): string | null {
  const value = answers[key]
  if (value === 'yes') return said
  if (value === 'unsure') return `${said} (answered "I am not sure")`
  return null
}

const RULES: Rule[] = [
  {
    id: 'confidentiality_limits',
    label: 'Limits on confidentiality',
    formSection: '2.7',
    applies: (answers) => described(answers, 'intake.2_7.limits'),
    patterns: [
      /limits? (on|to|of) (the )?confidentiality/i,
      /cannot (be )?(guarantee|promise|keep)/i,
      /(duty|obligat\w+|required|requirement) (by law )?to (report|disclose)/i,
      /required by law/i,
      /legal(ly)? (duty|obligat\w+|requir\w+)/i,
    ],
  },
  {
    id: 'recording',
    label: 'Audio or video recording, or outside transcription',
    formSection: '2.6',
    applies: (answers) =>
      yesOrUnsure(answers, 'intake.2_6.recording', 'Something will be recorded or transcribed'),
    patterns: [/record(ed|ing|ings)?\b/i, /transcri(be|bed|ption|ptionist)/i],
  },
  {
    id: 'incentive',
    label: 'Payment or compensation',
    formSection: '2.4',
    applies: (answers) => described(answers, 'intake.2_4.incentive'),
    patterns: [
      /compensat\w+/i,
      /honorari\w+/i,
      /gift ?cards?/i,
      /\bpaid\b|\bpayment\b/i,
      /\bdraw\b|\bprize\b/i,
      /reimburse\w*/i,
      /\$\s?\d/,
    ],
  },
  {
    id: 'withdrawal',
    label: 'How to withdraw, and what happens to the data',
    formSection: '2.5',
    applies: (answers) => described(answers, 'intake.2_5.withdrawal'),
    patterns: [/withdr[ae]w\w*/i, /stop (taking part|participating)/i],
  },
  {
    id: 'outside_canada',
    label: 'Storage or processing outside Canada',
    formSection: '2.7',
    applies: (answers) =>
      yesOrUnsure(
        answers,
        'intake.2_7.outside_canada',
        'Some information will be stored or processed outside Canada',
      ),
    patterns: [/outside (of )?canada/i, /united states/i, /another country|other countries/i, /foreign/i],
  },
  {
    id: 'retention',
    label: 'How long the information is kept and how it is destroyed',
    formSection: '2.7',
    applies: (answers) => described(answers, 'intake.2_7.retention'),
    patterns: [/destroy\w*/i, /delet\w+/i, /\bretain\w*|\bretention\b/i, /kept for/i, /\d+\s+(years?|months?)/i],
  },
  {
    id: 'future_use',
    label: 'Keeping the data for future research',
    formSection: '2.5',
    applies: (answers) =>
      yesOrUnsure(
        answers,
        'intake.2_5.future_use',
        'The data may be kept for use in future research beyond this study',
      ),
    patterns: [/future (research|use|stud\w+|projects?)/i, /\bre-?use\b/i, /repositor\w+/i],
  },
]

/**
 * Looked for in a recruitment message. The first two are things the application
 * says. The third is asked of every recruitment message, so it has no answer
 * behind it and says so.
 */
const RECRUITMENT_RULES: Rule[] = [
  RULES.find((rule) => rule.id === 'incentive')!,
  {
    id: 'time_commitment',
    label: 'How long taking part takes',
    formSection: '2.6',
    applies: (answers) => {
      const value = text(answers, 'intake.2_6.what_happens')
      return /\d+\s*-?\s*(minutes?|mins?|hours?|hrs?)\b/i.test(value) ? value : null
    },
    patterns: [/\d+\s*-?\s*(minutes?|mins?|hours?|hrs?)\b/i, /\b(an|one|two|half an) hours?\b/i],
  },
  {
    id: 'voluntary',
    label: 'That taking part is voluntary',
    formSection: '2.4',
    applies: () => 'Dalhousie expects every recruitment message to say this.',
    patterns: [/voluntar\w+/i, /your (own )?(choice|decision)/i, /up to you/i, /do not have to/i],
  },
]

/** Which commitments are looked for in which document. */
const RULES_BY_KIND: Record<SupportingKind, string[] | 'recruitment'> = {
  consent_form: RULES.map((rule) => rule.id),
  consent_secondary: ['confidentiality_limits', 'outside_canada', 'retention', 'future_use'],
  consent_future_use: ['confidentiality_limits', 'withdrawal', 'outside_canada', 'future_use'],
  recruitment_materials: 'recruitment',
}

/** The check for one kind of supporting document. */
export function checkSupporting(
  kind: SupportingKind,
  answers: AnswerMap,
  draft: string,
): CommitmentCheck[] {
  const selection = RULES_BY_KIND[kind]
  const rules =
    selection === 'recruitment' ? RECRUITMENT_RULES : RULES.filter((rule) => selection.includes(rule.id))
  return runRules(rules, answers, draft)
}

/**
 * One entry per commitment the application makes. A commitment the application
 * does not make produces no entry, so an empty list means there was nothing to
 * look for, not that everything was found.
 */
export function checkCommitments(answers: AnswerMap, consentDraft: string): CommitmentCheck[] {
  return runRules(RULES, answers, consentDraft)
}

function runRules(rules: Rule[], answers: AnswerMap, consentDraft: string): CommitmentCheck[] {
  const checks: CommitmentCheck[] = []
  for (const rule of rules) {
    const said = rule.applies(answers)
    if (said === null) continue
    checks.push({
      id: rule.id,
      label: rule.label,
      formSection: rule.formSection,
      said,
      found: rule.patterns.some((pattern) => pattern.test(consentDraft)),
    })
  }
  return checks
}

export function missingCommitments(checks: CommitmentCheck[]): CommitmentCheck[] {
  return checks.filter((check) => !check.found)
}
