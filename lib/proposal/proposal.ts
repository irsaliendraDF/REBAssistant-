import type { AnswerMap, Project } from '@/lib/data/types'
import {
  INTAKE_SECTIONS,
  isQuestionVisible,
  type Question,
  type QuestionOption,
} from '@/lib/intake/questions'

/**
 * Bringing in a proposal: the rules, with no model and no server in them.
 *
 * The signed agreement asks the tool to "offer the option to connect to relevant
 * folders or files for context". This is the files half. A researcher pastes the
 * text of a proposal, or picks one Word, PDF or text file, and the tool suggests
 * answers to the intake questions from it.
 *
 * Three things keep it inside the guardrails. The text goes through the same
 * personal-details check as every other request. A suggestion is only a
 * suggestion: it becomes an answer when the researcher accepts it, one question
 * at a time, and nothing advances when they do. And the application's statement
 * to the Board says that answers were suggested this way.
 *
 * The proposal itself is not stored. What is kept is the accepted answers and
 * the list of questions they were accepted for.
 */

/** Long enough for a full proposal, short enough to send in one request. */
export const PROPOSAL_MAX_CHARS = 80_000
/** Below this there is not a proposal to read. */
export const PROPOSAL_MIN_CHARS = 200

/** The question keys answered from a proposal, comma separated, in the order accepted. */
export const PROPOSAL_ACCEPTED_KEY = 'proposal.accepted_keys'
/** The model that made the suggestions that were accepted. */
export const PROPOSAL_MODEL_KEY = 'proposal.model_version'

export type ProposalEligibility =
  | { eligible: true }
  | {
      eligible: false
      /**
       * `routed`: guardrail 4. `not_intake`: the application is not at the step
       * where answers are being gathered.
       */
      reason: 'routed' | 'not_intake'
    }

export function proposalEligibility(project: Project): ProposalEligibility {
  if (project.involvesIndigenousResearch || project.involvesCommunityEngagedResearch) {
    return { eligible: false, reason: 'routed' }
  }
  if (project.state !== 'intake') return { eligible: false, reason: 'not_intake' }
  return { eligible: true }
}

/** The questions a proposal can suggest answers to: the intake questions, never triage. */
export function proposalQuestions(): (Question & { sectionTitle: string })[] {
  return INTAKE_SECTIONS.flatMap((section) =>
    section.questions.map((question) => ({ ...question, sectionTitle: section.title })),
  )
}

export interface ProposalSuggestion {
  key: string
  formSection: string
  sectionTitle: string
  label: string
  type: Question['type']
  options?: QuestionOption[]
  /** What the model suggests. For a choice question, the option's value. */
  suggestion: string
  /** What the researcher has already answered, or an empty string. */
  current: string
}

/**
 * Turns a model's reply into suggestions the researcher can be shown.
 *
 * Dropped here, in code: a key that is not an intake question, an empty answer,
 * a choice that is not one of the question's options, a repeat of a key, and a
 * follow-up question that does not apply given the answers and the suggestions
 * together.
 */
export function toSuggestions(
  raw: { key: string; answer: string }[],
  answers: AnswerMap,
): ProposalSuggestion[] {
  const questions = proposalQuestions()
  const byKey = new Map(questions.map((question) => [question.key, question]))
  const kept = new Map<string, string>()

  for (const item of raw) {
    const question = byKey.get(item.key)
    const answer = (item.answer ?? '').trim()
    if (!question || answer.length === 0 || kept.has(item.key)) continue
    if (question.type === 'choice' && !question.options?.some((option) => option.value === answer)) {
      continue
    }
    kept.set(item.key, answer)
  }

  // A follow-up shows only when the question before it was answered a certain
  // way. The suggestions count towards that, so a follow-up is offered together
  // with the answer that makes it apply.
  const combined: AnswerMap = { ...Object.fromEntries(kept), ...answers }

  return questions
    .filter((question) => kept.has(question.key))
    .filter((question) => isQuestionVisible(question, combined))
    .map((question) => ({
      key: question.key,
      formSection: question.formSection ?? '',
      sectionTitle: question.sectionTitle,
      label: question.label,
      type: question.type,
      options: question.options,
      suggestion: kept.get(question.key)!,
      current: (answers[question.key] ?? '').trim(),
    }))
}

/** The keys recorded as answered from a proposal. */
export function acceptedProposalKeys(answers: AnswerMap): string[] {
  return (answers[PROPOSAL_ACCEPTED_KEY] ?? '')
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean)
}
