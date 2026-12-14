import 'server-only'

import { callModel } from '@/lib/anthropic/client'
import type { AnswerMap, Project } from '@/lib/data/types'
import { countWords } from '@/lib/form/dalhousie-sections'
import { allQuestions, isQuestionVisible } from '@/lib/intake/questions'
import { templateText } from '@/lib/kb/retrieve'

import { SUPPORTING, supportingEligibility, type SupportingKind } from './kinds'

/**
 * Model-assisted drafting of a supporting document.
 *
 * Built the way section drafting is built: what the tool refuses is refused in
 * code before a request exists, the request goes through `callModel` so the
 * personal-details check and the audit record apply, and the result is text for
 * the researcher to read and change, never a finished document.
 *
 * Every draft is written with a Dalhousie document in front of the model: a
 * consent template whose headings the draft follows, or Dalhousie's guidance on
 * recruitment messages. That document is read from the knowledge base. Without
 * it nothing is drafted: a consent form written from a model's idea of what
 * Dalhousie asks for is the thing the knowledge base exists to prevent.
 */

export type SupportingRefusal =
  /** Guardrail 4, or a study the document does not apply to. */
  | 'blocked_by_guardrail'
  /** The answers the document is written from are not there yet. */
  | 'no_source_material'
  /** The Dalhousie document could not be read from the knowledge base. */
  | 'template_unavailable'
  | 'refused_by_redaction_gate'
  | 'declined_by_model'

export type SupportingDraftResult =
  | {
      ok: true
      content: string
      modelVersion: string
      wordCount: number
      variant: 'survey' | 'standard'
      sourceLabel: string
    }
  | { ok: false; reason: SupportingRefusal; message: string }

/** The form sections each document is written from. */
export const SOURCE_SECTIONS: Record<SupportingKind, string[]> = {
  consent_form: ['2.3', '2.4', '2.5', '2.6', '2.7', '2.8', '2.9', '2.10'],
  consent_secondary: ['2.3', '2.5', '2.7', '2.8', '2.9', '2.10', '2.15'],
  consent_future_use: ['2.5', '2.7', '2.8', '2.9'],
  recruitment_materials: ['2.3', '2.4', '2.6'],
}

/** How many answers from those sections are needed before anything is drafted. */
const MINIMUM_ANSWERS: Record<SupportingKind, number> = {
  consent_form: 3,
  consent_secondary: 3,
  consent_future_use: 2,
  recruitment_materials: 2,
}

/**
 * Dalhousie Research Ethics' own public contact details, as printed in the
 * consent templates. They are an office's, not a person's, and every consent
 * form carries them, so they are let through the personal-details check. Every
 * other email address and telephone number in the request is still removed.
 */
const RESEARCH_ETHICS_CONTACT = ['ethics@dal.ca', '(902) 494-3423']

/** Triage answers that say what the study is. */
const STUDY_KEYS = ['triage.title', 'triage.plain_summary']

export const CONSENT_SYSTEM_PROMPT = `
You help researchers at a Canadian university prepare the documents that go with a Research
Ethics Board application. You are drafting a consent form for the people who will take part
in a study, from answers the researcher has already given in their application.

How to write:

- Write to the participant, in the second person, in plain language a member of the public
  can read. Short sentences. No jargon, and no wording taken from the application form.
- Follow the university's template you are given: keep its headings, in its order, and write
  under each one for this study. Leave out a heading only where the template itself says it
  applies to some studies and this study is not one of them.
- Use only what the researcher supplied. Where the template asks for something the researcher
  has not said, write a marker in square brackets that says what is needed, for example
  [Add: how long the interview takes]. Never invent a detail to fill a heading. An invented
  detail in a consent form is a promise to a participant that nobody made.
- Names, telephone numbers, email addresses and titles of the research team are not given to
  you. Write a marker in square brackets wherever one belongs, for example
  [Add: name and contact details of the lead researcher].
- Carry across every commitment and every limit the researcher described: how to withdraw and
  what happens to the data, any limit on confidentiality, any recording, any payment, where the
  information is stored and whether that is outside Canada, how long it is kept, and any use in
  future research. If the researcher named a risk or a discomfort, it belongs in the form in
  words as plain as theirs. Do not soften it and do not leave it out.
- Keep the template's signature or agreement section as the template gives it.
- Return only the consent form text. Put each heading on a line of its own. No preamble and no
  closing note.

What you must never do:

- Never state or imply that the study is approved, safe, low risk or compliant, or that the
  Research Ethics Board has reviewed it, beyond any standard sentence the template itself gives.
- Never write a participant's name, contact details or any other identifying information.
- Never copy the template's instructions to researchers into the form. They are guidance for
  the person writing it, not text for the participant.
`.trim()

export const RECRUITMENT_SYSTEM_PROMPT = `
You help researchers at a Canadian university prepare the documents that go with a Research
Ethics Board application. You are drafting one recruitment message, the text a person reads
when they are first invited to take part in a study, from answers the researcher has already
given in their application.

How to write:

- Write to the person being invited, in plain language a member of the public can read. Short.
  A recruitment message is read in under a minute.
- Follow the university's guidance on recruitment messages you are given. It says what a
  message should contain and what it should avoid. Do not quote it.
- Say what the study is about, who can take part, what taking part involves and roughly how
  long it takes, any payment exactly as the researcher described it, that taking part is
  voluntary, and how to get in touch.
- Use only what the researcher supplied. Where something is needed and the researcher has not
  said it, write a marker in square brackets that says what is needed, for example
  [Add: how long the interview takes]. Never invent a detail.
- Names, telephone numbers and email addresses of the research team are not given to you.
  Write a marker in square brackets wherever one belongs, for example
  [Add: name and contact details of the lead researcher]. Write
  [Add: Research Ethics Board file number] where the file number belongs.
- Write the message for the first way of reaching people the researcher described. If they
  described more than one, add one line at the end in square brackets naming the others, so the
  researcher knows a version is needed for each.
- Some questions the researcher answered ask about two things at once, and the answer is only
  yes or no. Do not state either thing as a fact from that answer. A yes to "recorded, or
  transcribed by someone outside the research team" tells you something is recorded or
  transcribed, not who transcribes it. Say only what the other answers settle, and leave the
  rest out of a recruitment message.
- Write plain text only. No Markdown: no # marks, no asterisks for bold, no other formatting
  marks. Put a heading on a line of its own and start list items with a hyphen.
- Return only the message text. No preamble and no closing note.

What you must never do:

- Never pressure the reader, overstate a benefit, or present payment as the reason to take
  part. Never write that the study is approved, safe or low risk.
- Never write a participant's name, contact details or any other identifying information.
`.trim()

function systemPrompt(kind: SupportingKind): string {
  return kind === 'recruitment_materials' ? RECRUITMENT_SYSTEM_PROMPT : CONSENT_SYSTEM_PROMPT
}

function opening(kind: SupportingKind, variant: 'survey' | 'standard'): string {
  switch (kind) {
    case 'consent_form':
      return variant === 'survey'
        ? 'This study obtains consent by a participant completing an online survey. Draft the consent page participants read before they start.'
        : 'Draft the consent form for this study.'
    case 'consent_secondary':
      return 'This study uses records that already exist. Draft the consent form that asks a person for permission to use their records in this study.'
    case 'consent_future_use':
      return 'This study may keep data for research beyond this study. Draft the separate consent that asks a person whether their data may be kept and shared for future research. Someone who says no must still be able to take part in the study.'
    case 'recruitment_materials':
      return 'Draft a recruitment message for this study.'
  }
}

function closing(kind: SupportingKind): string[] {
  if (kind === 'recruitment_materials') {
    return ['Write the recruitment message for this study from the answers above.']
  }
  return ['Write the consent form for this study from the answers above, under the template’s headings.']
}

export interface DraftSupportingInput {
  kind: SupportingKind
  project: Project
  answers: AnswerMap
  userId?: string
  /**
   * Reads the Dalhousie document. Injected so the function can be exercised
   * without the knowledge base; the default reads it from the database.
   */
  readTemplate?: (filename: string) => Promise<string | null>
}

/** The researcher's answers a supporting document is written from, in the order asked. */
export function supportingSources(
  kind: SupportingKind,
  answers: AnswerMap,
): { question: string; answer: string; fromIntake: boolean }[] {
  const sections = SOURCE_SECTIONS[kind]
  const sources: { question: string; answer: string; fromIntake: boolean }[] = []

  for (const question of allQuestions()) {
    const isStudy = STUDY_KEYS.includes(question.key)
    const inScope =
      isStudy || (question.formSection !== undefined && sections.includes(question.formSection))
    if (!inScope) continue
    if (!isQuestionVisible(question, answers)) continue

    const value = (answers[question.key] ?? '').trim()
    if (value.length === 0) continue

    const option = question.options?.find((candidate) => candidate.value === value)
    sources.push({ question: question.label, answer: option?.label ?? value, fromIntake: !isStudy })
  }

  return sources
}

function refusalMessage(kind: SupportingKind, reason: 'routed' | 'not_applicable'): string {
  if (reason === 'routed') {
    return 'Research Ethics Board Assistant does not draft wording for participants in research involving Indigenous Peoples or community-engaged research. That wording is worked out with the community and the Research Ethics Office.'
  }
  return `Your answers do not call for ${SUPPORTING[kind].describes}, so there is nothing to draft.`
}

export async function draftSupporting({
  kind,
  project,
  answers,
  userId,
  readTemplate = templateText,
}: DraftSupportingInput): Promise<SupportingDraftResult> {
  // Guardrail 4, in code, before anything else is read.
  const eligibility = supportingEligibility(kind, project, answers)
  if (!eligibility.eligible) {
    return { ok: false, reason: 'blocked_by_guardrail', message: refusalMessage(kind, eligibility.reason) }
  }

  const sources = supportingSources(kind, answers)
  // The title and summary alone are not a study a person can be asked to join.
  if (sources.filter((source) => source.fromIntake).length < MINIMUM_ANSWERS[kind]) {
    return {
      ok: false,
      reason: 'no_source_material',
      message: `There are not enough answers in sections ${SOURCE_SECTIONS[kind].join(', ')} yet to draft this from.`,
    }
  }

  const source = await readTemplate(eligibility.sourceFilename)
  if (!source || source.trim().length === 0) {
    return {
      ok: false,
      reason: 'template_unavailable',
      message:
        'The Dalhousie document this draft follows could not be read, so nothing was drafted. Ask the Research Ethics Office for the current version.',
    }
  }

  const sourceLines =
    SUPPORTING[kind].sourceUse === 'template'
      ? [
          `The university's template follows (${eligibility.sourceLabel}).`,
          'Its headings and order are what the draft follows. Its notes to researchers are not text for the participant.',
        ]
      : [
          `The university's guidance follows (${eligibility.sourceLabel}).`,
          'It says how to write the message. It is not text to copy into it.',
        ]

  const result = await callModel({
    purpose: `draft:${kind}`,
    projectId: project.id,
    userId,
    system: systemPrompt(kind),
    effort: 'high',
    maxTokens: 6000,
    allow: RESEARCH_ETHICS_CONTACT,
    messages: [
      {
        role: 'user',
        content: [
          opening(kind, eligibility.variant),
          '',
          'The researcher answered the following in their application:',
          '',
          ...sources.map((item) => `Q: ${item.question}\nA: ${item.answer}`),
          '',
          ...sourceLines,
          '',
          source,
          '',
          ...closing(kind),
        ].join('\n'),
      },
    ],
  })

  if (!result.ok) {
    return {
      ok: false,
      reason:
        result.reason === 'refused_by_redaction_gate'
          ? 'refused_by_redaction_gate'
          : 'declined_by_model',
      message: result.message,
    }
  }

  return {
    ok: true,
    content: result.text,
    modelVersion: result.modelVersion,
    wordCount: countWords(result.text),
    variant: eligibility.variant,
    sourceLabel: eligibility.sourceLabel,
  }
}
