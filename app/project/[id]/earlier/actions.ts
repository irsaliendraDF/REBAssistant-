'use server'

import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import {
  EARLIER_ACCEPTED_KEY,
  EARLIER_SOURCE_KEY,
  acceptedEarlierKeys,
  canBeSource,
  earlierEligibility,
  earlierSourceIds,
  wasSuggestedByAi,
} from '@/lib/earlier/earlier'
import {
  PROPOSAL_ACCEPTED_KEY,
  PROPOSAL_MODEL_KEY,
  acceptedProposalKeys,
  proposalQuestions,
} from '@/lib/proposal/proposal'

/**
 * Carries one answer over from an earlier application.
 *
 * One answer per call, at the researcher's click. Both applications have to
 * belong to the person signed in: the store's `getProject` returns nothing for
 * anyone else's, so an id guessed or pasted into the request reads nothing.
 * Nothing here moves the application forward (guardrail 3).
 */

export type AcceptResult = { ok: true } | { ok: false; message: string }

export async function acceptEarlierAnswer(input: {
  projectId: string
  fromProjectId: string
  key: string
  value: string
}): Promise<AcceptResult> {
  const session = await getSession()
  if (!session) return { ok: false, message: 'Your session has ended. Sign in again.' }

  const store = getStore()
  const project = await store.getProject(input.projectId, session.userId)
  const source = await store.getProject(input.fromProjectId, session.userId)
  if (!project || !source) return { ok: false, message: 'That application could not be found.' }
  if (!earlierEligibility(project).eligible || !canBeSource(source, project)) {
    return { ok: false, message: 'Answers cannot be brought in at this step.' }
  }

  const question = proposalQuestions().find((candidate) => candidate.key === input.key)
  const value = input.value.trim()
  if (!question || value.length === 0) {
    return { ok: false, message: 'Nothing was saved, because the answer was empty.' }
  }
  if (question.type === 'choice' && !question.options?.some((option) => option.value === value)) {
    return { ok: false, message: 'Nothing was saved, because that is not one of the choices.' }
  }

  const earlier = await store.getAnswers(source.id)
  if ((earlier[question.key] ?? '').trim().length === 0) {
    return { ok: false, message: 'The earlier application has no answer to that question.' }
  }

  const answers = await store.getAnswers(project.id)
  const accepted = acceptedEarlierKeys(answers)
  if (!accepted.includes(question.key)) accepted.push(question.key)
  const sources = earlierSourceIds(answers)
  if (!sources.includes(source.id)) sources.push(source.id)

  // An earlier answer that the AI model suggested from a proposal is still an
  // AI-suggested answer here. The record of that travels with it.
  const provenance: Record<string, string> = {}
  if (wasSuggestedByAi(question.key, earlier)) {
    const fromProposal = acceptedProposalKeys(answers)
    if (!fromProposal.includes(question.key)) fromProposal.push(question.key)
    provenance[PROPOSAL_ACCEPTED_KEY] = fromProposal.join(',')
    const model = (answers[PROPOSAL_MODEL_KEY] ?? '').trim() || (earlier[PROPOSAL_MODEL_KEY] ?? '').trim()
    if (model) provenance[PROPOSAL_MODEL_KEY] = model
  }

  await store.saveAnswers({
    projectId: project.id,
    answeredBy: session.userId,
    answers: {
      [question.key]: value,
      [EARLIER_ACCEPTED_KEY]: accepted.join(','),
      [EARLIER_SOURCE_KEY]: sources.join(','),
      ...provenance,
    },
    sections: { [question.key]: question.formSection },
  })

  return { ok: true }
}
