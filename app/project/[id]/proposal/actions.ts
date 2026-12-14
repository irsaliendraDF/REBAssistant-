'use server'

import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import {
  PROPOSAL_ACCEPTED_KEY,
  PROPOSAL_MODEL_KEY,
  acceptedProposalKeys,
  proposalEligibility,
  proposalQuestions,
  type ProposalSuggestion,
} from '@/lib/proposal/proposal'
import { suggestFromProposal } from '@/lib/proposal/suggest'

/**
 * Bringing in a proposal: ask for suggestions, then accept them one at a time.
 *
 * Two actions, and the first one saves nothing. The suggestions go back to the
 * researcher's screen and exist only there until one is accepted. Accepting
 * saves that one answer and records which question it was for. Neither action
 * moves the application forward (guardrail 3).
 */

export type SuggestState =
  | { status: 'idle' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; suggestions: ProposalSuggestion[]; modelVersion: string }

export async function suggestProposalAnswers(
  _previous: SuggestState,
  formData: FormData,
): Promise<SuggestState> {
  const session = await getSession()
  if (!session) return { status: 'failed', message: 'Your session has ended. Sign in again.' }

  const projectId = String(formData.get('projectId') ?? '')
  const text = String(formData.get('proposal') ?? '')

  const store = getStore()
  const project = await store.getProject(projectId, session.userId)
  if (!project) return { status: 'failed', message: 'That application could not be found.' }

  const answers = await store.getAnswers(projectId)
  const result = await suggestFromProposal({ project, answers, text, userId: session.userId })

  if (!result.ok) return { status: 'failed', message: result.message }
  return { status: 'ready', suggestions: result.suggestions, modelVersion: result.modelVersion }
}

export type AcceptResult = { ok: true } | { ok: false; message: string }

export async function acceptProposalSuggestion(input: {
  projectId: string
  key: string
  value: string
  modelVersion: string
}): Promise<AcceptResult> {
  const session = await getSession()
  if (!session) return { ok: false, message: 'Your session has ended. Sign in again.' }

  const store = getStore()
  const project = await store.getProject(input.projectId, session.userId)
  if (!project) return { ok: false, message: 'That application could not be found.' }
  if (!proposalEligibility(project).eligible) {
    return { ok: false, message: 'Answers cannot be brought in at this step.' }
  }

  // Only an intake question can be answered this way, and a choice question
  // only with one of its own options.
  const question = proposalQuestions().find((candidate) => candidate.key === input.key)
  const value = input.value.trim()
  if (!question || value.length === 0) {
    return { ok: false, message: 'Nothing was saved, because the answer was empty.' }
  }
  if (question.type === 'choice' && !question.options?.some((option) => option.value === value)) {
    return { ok: false, message: 'Nothing was saved, because that is not one of the choices.' }
  }

  const answers = await store.getAnswers(input.projectId)
  const accepted = acceptedProposalKeys(answers)
  if (!accepted.includes(question.key)) accepted.push(question.key)

  const modelVersion = /^[A-Za-z0-9.\-_:]{1,80}$/.test(input.modelVersion) ? input.modelVersion : ''

  await store.saveAnswers({
    projectId: input.projectId,
    answeredBy: session.userId,
    answers: {
      [question.key]: value,
      [PROPOSAL_ACCEPTED_KEY]: accepted.join(','),
      ...(modelVersion ? { [PROPOSAL_MODEL_KEY]: modelVersion } : {}),
    },
    sections: { [question.key]: question.formSection },
  })

  return { ok: true }
}
