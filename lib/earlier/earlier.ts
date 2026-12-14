import type { AnswerMap, Project } from '@/lib/data/types'
import {
  acceptedProposalKeys,
  proposalQuestions,
  toSuggestions,
  type ProposalSuggestion,
} from '@/lib/proposal/proposal'

/**
 * Answers from an earlier application: the rules, with no server in them.
 *
 * The signed agreement asks the tool to "identify whether the user has
 * previously used the assistant for another research project with overlapping
 * details, and reference that earlier context for the user to validate rather
 * than gathering it again". Until 14 December 2026 the tool carried over the
 * researcher's own saved details and nothing about the study.
 *
 * This is the study half. The researcher's other applications are listed, with
 * how many intake answers each one holds that this application does not. They
 * pick one, and each of its answers is shown beside the question it belongs to.
 * An answer is carried over when the researcher uses it, one question at a time.
 *
 * No AI model is involved. The earlier answers are the researcher's own words,
 * read from their own account, so nothing is sent anywhere. Where an earlier
 * answer was itself suggested from a proposal by the AI model, that fact is
 * carried over with it, so the statement to the Board stays true.
 */

/** The question keys answered from an earlier application, comma separated. */
export const EARLIER_ACCEPTED_KEY = 'earlier.accepted_keys'
/** The earlier applications answers were taken from, comma separated ids. */
export const EARLIER_SOURCE_KEY = 'earlier.source_projects'

export type EarlierEligibility =
  | { eligible: true }
  | { eligible: false; reason: 'routed' | 'not_intake' }

/** The same two conditions as bringing in a proposal, for the same reasons. */
export function earlierEligibility(project: Project): EarlierEligibility {
  if (project.involvesIndigenousResearch || project.involvesCommunityEngagedResearch) {
    return { eligible: false, reason: 'routed' }
  }
  if (project.state !== 'intake') return { eligible: false, reason: 'not_intake' }
  return { eligible: true }
}

/**
 * Whether an application can be a source of answers.
 *
 * Not the application itself, and not one flagged as research involving
 * Indigenous Peoples or community-engaged research: answers written with a
 * community for one study are not offered to another study by a tool.
 */
export function canBeSource(candidate: Project, current: Project): boolean {
  if (candidate.id === current.id) return false
  if (candidate.involvesIndigenousResearch || candidate.involvesCommunityEngagedResearch) {
    return false
  }
  return true
}

/**
 * The answers an earlier application could supply to this one.
 *
 * Built by the same rules as a proposal's suggestions: intake questions only,
 * never the opening questions about the kind of activity and level of risk, a
 * choice only where it is one of the question's own options, and a follow-up
 * only where it applies. An answer this application already holds, word for
 * word, is left out.
 */
export function carryOvers(earlier: AnswerMap, answers: AnswerMap): ProposalSuggestion[] {
  const raw = proposalQuestions()
    .map((question) => ({ key: question.key, answer: earlier[question.key] ?? '' }))
    .filter((item) => item.answer.trim().length > 0)

  return toSuggestions(raw, answers).filter((item) => item.suggestion !== item.current)
}

export interface EarlierCandidate {
  project: Project
  /** Answers it holds for questions this application has not answered. */
  fills: number
  /** Answers it holds that differ from one this application already has. */
  differs: number
  /** Answers that are word for word the same in both. */
  same: number
}

/**
 * Describes one earlier application against this one.
 *
 * `same` is the overlap already on record: questions both applications have
 * answered identically. It is what tells a researcher that an earlier study is
 * close to this one before they open it.
 */
export function describeCandidate(
  project: Project,
  earlier: AnswerMap,
  answers: AnswerMap,
): EarlierCandidate {
  const items = carryOvers(earlier, answers)
  const same = proposalQuestions().filter((question) => {
    const theirs = (earlier[question.key] ?? '').trim()
    return theirs.length > 0 && theirs === (answers[question.key] ?? '').trim()
  }).length

  return {
    project,
    fills: items.filter((item) => item.current.length === 0).length,
    differs: items.filter((item) => item.current.length > 0).length,
    same,
  }
}

/** Most to offer first, then most in common. An application with neither is dropped. */
export function rankCandidates(candidates: EarlierCandidate[]): EarlierCandidate[] {
  return candidates
    .filter((candidate) => candidate.fills + candidate.differs > 0)
    .sort((a, b) => b.fills - a.fills || b.same - a.same || b.differs - a.differs)
}

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

/** The keys recorded as answered from an earlier application. */
export function acceptedEarlierKeys(answers: AnswerMap): string[] {
  return list(answers[EARLIER_ACCEPTED_KEY])
}

export function earlierSourceIds(answers: AnswerMap): string[] {
  return list(answers[EARLIER_SOURCE_KEY])
}

/**
 * Whether an earlier answer was suggested from a proposal by the AI model.
 *
 * True where the earlier application records the question as answered from a
 * proposal, directly or because it in turn took the answer from an application
 * that did. Carrying that over keeps the count in the Board statement honest.
 */
export function wasSuggestedByAi(key: string, earlier: AnswerMap): boolean {
  return acceptedProposalKeys(earlier).includes(key)
}
