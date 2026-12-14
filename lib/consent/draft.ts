import 'server-only'

import { callModel } from '@/lib/anthropic/client'
import { consentEligibility, type ConsentTemplateKind } from '@/lib/consent/supporting'
import type { AnswerMap, Project } from '@/lib/data/types'
import { countWords } from '@/lib/form/dalhousie-sections'
import { allQuestions, isQuestionVisible } from '@/lib/intake/questions'
import { templateText } from '@/lib/kb/retrieve'

/**
 * Model-assisted drafting of a consent form.
 *
 * Built the way section drafting is built: what the tool refuses is refused in
 * code before a request exists, the request goes through `callModel` so the
 * personal-details check and the audit record apply, and the result is text for
 * the researcher to read and change, never a finished document.
 *
 * The draft follows the Dalhousie template's own headings. The template text is
 * read from the knowledge base. Without it nothing is drafted: a consent form
 * written from a model's idea of what Dalhousie asks for is the thing the
 * knowledge base exists to prevent.
 */

export type ConsentRefusal =
  /** Guardrail 4, or a study that does not collect from people. */
  | 'blocked_by_guardrail'
  /** The answers the consent form is written from are not there yet. */
  | 'no_source_material'
  /** The Dalhousie template could not be read from the knowledge base. */
  | 'template_unavailable'
  | 'refused_by_redaction_gate'
  | 'declined_by_model'

export type ConsentDraftResult =
  | {
      ok: true
      content: string
      modelVersion: string
      wordCount: number
      kind: ConsentTemplateKind
      templateLabel: string
    }
  | { ok: false; reason: ConsentRefusal; message: string }

/** The form sections a consent form is written from. */
export const CONSENT_SOURCE_SECTIONS = ['2.3', '2.4', '2.5', '2.6', '2.7', '2.8', '2.9', '2.10']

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

export interface DraftConsentInput {
  project: Project
  answers: AnswerMap
  userId?: string
  /**
   * Reads the template. Injected so the function can be exercised without the
   * knowledge base; the default reads it from the database.
   */
  readTemplate?: (filename: string) => Promise<string | null>
}

/** The researcher's answers the consent form is written from, in the order asked. */
export function consentSources(answers: AnswerMap): { question: string; answer: string }[] {
  const sources: { question: string; answer: string }[] = []

  for (const question of allQuestions()) {
    const inScope =
      STUDY_KEYS.includes(question.key) ||
      (question.formSection !== undefined && CONSENT_SOURCE_SECTIONS.includes(question.formSection))
    if (!inScope) continue
    if (!isQuestionVisible(question, answers)) continue

    const value = (answers[question.key] ?? '').trim()
    if (value.length === 0) continue

    const option = question.options?.find((candidate) => candidate.value === value)
    sources.push({ question: question.label, answer: option?.label ?? value })
  }

  return sources
}

export async function draftConsentForm({
  project,
  answers,
  userId,
  readTemplate = templateText,
}: DraftConsentInput): Promise<ConsentDraftResult> {
  // Guardrail 4, in code, before anything else is read.
  const eligibility = consentEligibility(project, answers)
  if (!eligibility.eligible) {
    return {
      ok: false,
      reason: 'blocked_by_guardrail',
      message:
        eligibility.reason === 'routed'
          ? 'Research Ethics Board Assistant does not draft consent wording for research involving Indigenous Peoples or community-engaged research. That wording is worked out with the community and the Research Ethics Office.'
          : 'Your answers do not describe collecting information directly from people, so there is no consent form to draft from them.',
    }
  }

  const sources = consentSources(answers)
  // The title and summary alone are not a study a participant can consent to.
  const fromIntake = sources.length - STUDY_KEYS.filter((key) => (answers[key] ?? '').trim()).length
  if (fromIntake < 3) {
    return {
      ok: false,
      reason: 'no_source_material',
      message:
        'There are not enough answers in sections 2.3 to 2.10 yet to draft a consent form from.',
    }
  }

  const template = await readTemplate(eligibility.templateFilename)
  if (!template || template.trim().length === 0) {
    return {
      ok: false,
      reason: 'template_unavailable',
      message:
        'The Dalhousie consent form template could not be read, so nothing was drafted. Ask the Research Ethics Office for the current template.',
    }
  }

  const result = await callModel({
    purpose: 'draft:consent_form',
    projectId: project.id,
    userId,
    system: CONSENT_SYSTEM_PROMPT,
    effort: 'high',
    maxTokens: 6000,
    allow: RESEARCH_ETHICS_CONTACT,
    messages: [
      {
        role: 'user',
        content: [
          eligibility.kind === 'survey'
            ? 'This study obtains consent by a participant completing an online survey. Draft the consent page participants read before they start.'
            : 'Draft the consent form for this study.',
          '',
          'The researcher answered the following in their application:',
          '',
          ...sources.map((source) => `Q: ${source.question}\nA: ${source.answer}`),
          '',
          `The university's template follows (${eligibility.templateLabel}).`,
          'Its headings and order are what the draft follows. Its notes to researchers are not text for the participant.',
          '',
          template,
          '',
          'Write the consent form for this study from the answers above, under the template’s headings.',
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
    kind: eligibility.kind,
    templateLabel: eligibility.templateLabel,
  }
}
