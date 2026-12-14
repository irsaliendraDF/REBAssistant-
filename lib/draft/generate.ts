import 'server-only'

import { callModel } from '@/lib/anthropic/client'
import type { AnswerMap, Project } from '@/lib/data/types'
import {
  SECTIONS_BY_NUMBER,
  countWords,
  isGenerationBlocked,
  wordLimitFor,
} from '@/lib/form/dalhousie-sections'
import {
  FORM_QUESTIONS,
  formNumbersFor,
  printSectionFor,
  toolCoveredNumbers,
} from '@/lib/form/dalhousie-questions'
import { GATE_KEYS, allQuestions, isQuestionVisible } from '@/lib/intake/questions'
import { guidanceForSection, supportingForSection } from '@/lib/kb/retrieve'

/**
 * Model-assisted drafting of one form section.
 *
 * Everything the tool refuses to do is enforced here in code, before a request
 * can be constructed, rather than asked for in the prompt. A prompt is a request;
 * a guard is a guarantee, and guardrails 4 and 6 are contractual.
 */

export type DraftRefusal =
  /** Guardrail 4. The section is routed to a person, or triage flagged the project. */
  | 'blocked_by_guardrail'
  /** Nothing was captured for this section, so there is nothing to draft from. */
  | 'no_source_material'
  /** The redaction gate stopped the request. */
  | 'refused_by_redaction_gate'
  /** The model declined. */
  | 'declined_by_model'

export type SectionDraftResult =
  | {
      ok: true
      content: string
      modelVersion: string
      wordCount: number
      wordLimit?: number
      overWordLimit: boolean
    }
  | { ok: false; reason: DraftRefusal; message: string }

const SYSTEM_PROMPT = `
You help researchers at a Canadian university prepare Research Ethics Board applications.
You are drafting one section of a specific application form, from answers the researcher
has already given.

How to write:

- Write as the research team, in the voice a researcher would use on the form itself.
  Prose, not bullet points, unless the section is genuinely a list.
- Use only what the researcher supplied. If something the section needs is missing, say
  what is missing in one plain sentence rather than inventing a plausible detail. A
  fabricated methodology detail in a research ethics application is a serious problem,
  and a visible gap is not.
- Plain language. A Board member outside the discipline should follow it.
- No headings, no preamble, no "Here is the draft". Return only the section text. The one
  exception: if you are asked to put a question number in double square brackets, such as
  [[2.3.1]], before each answer, do that exactly. It marks where each answer belongs on the
  form and is not a heading.

What you must never do:

- Never state or imply that the research is approved, compliant, exempt, adequate, low
  risk, or that it meets any requirement. You are not the Board and cannot make an ethics
  determination. Describe what the research does; leave every judgement to the Board.
- Never write a participant's name, contact details, or any other identifying information,
  even if it appears in the material you are given.
- Never soften or omit a risk the researcher described. If they named a discomfort, it
  belongs in the draft.

You may be given the Research Ethics Board's own guidance for this section. Use it to know
what the section is expected to cover, so that anything the researcher has not addressed
shows up as a stated gap rather than being quietly left out. Do not quote it, do not
restate it as though it were the researcher's own plan, and never claim the application
meets it. Whether the section satisfies the Board is the Board's judgement, not yours.
`.trim()

export interface DraftSectionInput {
  project: Project
  answers: AnswerMap
  /** Form section number, e.g. '2.4'. */
  formSection: string
  userId?: string
}

export async function draftSection({
  project,
  answers,
  formSection,
  userId,
}: DraftSectionInput): Promise<SectionDraftResult> {
  const section = SECTIONS_BY_NUMBER[formSection]
  if (!section) {
    return { ok: false, reason: 'no_source_material', message: 'Unknown form section.' }
  }

  // Guardrail 4, checked in code before a prompt exists. There is deliberately
  // no path from a blocked section to a constructed request: the check cannot
  // be talked around, which is what makes it a guarantee rather than a request.
  const blocked = isGenerationBlocked(formSection, {
    indigenous: project.involvesIndigenousResearch,
    communityEngaged: project.involvesCommunityEngagedResearch,
  })

  if (blocked || section.generation === 'routed_to_human') {
    return {
      ok: false,
      reason: 'blocked_by_guardrail',
      message:
        section.routingNote ??
        'This section is not drafted by Research Ethics Board Assistant. Your answers are yours to write up, with the Research Ethics Office and, where relevant, the community.',
    }
  }

  if (section.generation !== 'ai_assisted') {
    return {
      ok: false,
      reason: 'blocked_by_guardrail',
      message: 'This section is completed from your saved details, not drafted.',
    }
  }

  const sources = sourcesFor(formSection, answers)
  if (sources.length === 0) {
    return {
      ok: false,
      reason: 'no_source_material',
      message: 'There are no answers for this section yet, so there is nothing to draft from.',
    }
  }

  const wordLimit = wordLimitFor(formSection)

  // The Board's own notes on what this section should cover. Absent is a normal
  // state, not an error: the knowledge base may be unreachable, or a section may
  // simply have no guidance written for it. Drafting proceeds either way, from
  // the researcher's answers, which are the only thing it is ever obliged to
  // have.
  const guidance = await guidanceForSection(formSection)

  // The TCPS 2 articles and Dalhousie guidance that bear on this section. Same
  // standing as the guidance above: useful when present, never required.
  const supporting = await supportingForSection(formSection)

  const result = await callModel({
    purpose: `draft:${formSection}`,
    projectId: project.id,
    userId,
    system: SYSTEM_PROMPT,
    effort: 'high',
    maxTokens: 4000,
    messages: [
      {
        role: 'user',
        content: [
          `Section ${formSection}: ${section.title}`,
          '',
          wordLimit
            ? `This section has a hard limit of ${wordLimit} words. Stay under it.`
            : 'Match the length to what the section needs. Do not pad.',
          '',
          'The researcher answered the following:',
          '',
          ...sources.map((source) => `Q: ${source.question}\nA: ${source.answer}`),
          '',
          // After the answers, deliberately. The researcher's own words are what
          // the section is built from; the guidance only says what it should
          // cover. Leading with the guidance invites a draft that reads like the
          // Board's checklist rather than this study.
          ...(guidance.length > 0
            ? [
                'The Research Ethics Board publishes the following guidance for this section.',
                'It describes what the section should cover. It is not the researcher’s answer.',
                '',
                ...guidance.map(
                  (chunk) => `${chunk.citation ?? chunk.docTitle}:\n${chunk.content}`,
                ),
                '',
              ]
            : []),
          ...(supporting.length > 0
            ? [
                'The following passages from TCPS 2 and from Dalhousie guidance bear on this section.',
                'Use them only to see what the section is expected to address and which terms the Board uses.',
                'Do not say, suggest or imply that the study meets, satisfies or complies with any of them: that is the Board’s decision.',
                'Do not add anything about the study that the researcher did not say, and do not copy these passages into the section.',
                '',
                ...supporting.map((chunk) => `${chunk.citation ?? chunk.docTitle}:\n${chunk.content}`),
                '',
              ]
            : []),
          ...questionLayoutInstruction(formSection, answers),
          `Write section ${formSection} of the application from these answers.`,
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

  const wordCount = countWords(result.text)

  return {
    ok: true,
    content: result.text,
    modelVersion: result.modelVersion,
    wordCount,
    wordLimit,
    // Reported, never enforced by truncation. Cutting a researcher's section at
    // the word limit would silently remove content they are responsible for.
    overWordLimit: wordLimit !== undefined && wordCount > wordLimit,
  }
}

/**
 * Asks for the draft in the form's own numbered questions.
 *
 * The form asks several numbered questions inside most sections, and the Word
 * document prints each answer under its number. Only the questions the
 * researcher's answers feed are listed, so the model is never invited to write an
 * answer to a question nobody asked. A section with one such question needs no
 * markers. If the model ignores the format, the text still prints whole; nothing
 * is lost, only the layout.
 */
export function questionLayoutInstruction(formSection: string, answers: AnswerMap = {}): string[] {
  // A question is listed when the researcher answered something under it, or when
  // it is asked of every applicant. A question that only applies in some studies
  // and was not answered is left out, so the model is never invited to write a
  // gap sentence about something that does not apply.
  const covered = toolCoveredNumbers(formSection).filter((number) => {
    const feeding = allQuestions().filter((question) => formNumbersFor(question.key).includes(number))
    const answered = feeding.some(
      (question) => isQuestionVisible(question, answers) && (answers[question.key] ?? '').trim().length > 0,
    )
    const askedOfEveryone = feeding.some((question) => !question.showWhen && !GATE_KEYS.has(question.key))
    return answered || askedOfEveryone
  })
  if (covered.length < 2) return []

  const labels = covered.map((number) => {
    const question = FORM_QUESTIONS.find((candidate) => candidate.number === number)
    return `${number} ${question?.label ?? ''}`.trim()
  })

  return [
    'The form asks this section as separate numbered questions. Write one answer for each of the',
    'following, and put its number in double square brackets on a line of its own immediately',
    'before that answer, for example [[' + covered[0] + ']]. Write nothing outside these answers.',
    'Where the researcher has not addressed a question, state the gap in one sentence under its number.',
    '',
    ...labels.map((label) => `- ${label}`),
    '',
  ]
}

/** The researcher's answers that feed one section, in the order they were asked. */
export function sourcesFor(
  formSection: string,
  answers: AnswerMap,
): { question: string; answer: string }[] {
  return allQuestions()
    .filter((question) => printSectionFor(question.key, question.formSection) === formSection)
    .filter((question) => isQuestionVisible(question, answers))
    .map((question) => {
      const answer = answers[question.key]
      if (!answer || answer.trim().length === 0) return null

      const option = question.options?.find((candidate) => candidate.value === answer)
      return { question: question.label, answer: option ? option.label : answer.trim() }
    })
    .filter((entry): entry is { question: string; answer: string } => entry !== null)
}
