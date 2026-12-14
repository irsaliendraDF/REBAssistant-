'use server'

import { redirect } from 'next/navigation'

import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import type { Project } from '@/lib/data/types'
import { countWords } from '@/lib/form/dalhousie-sections'
import { draftSupporting } from '@/lib/supporting/draft'
import {
  SUPPORTING,
  currentSupportingDraft,
  isSupportingKind,
  supportingConfirmedKey,
  supportingDraftKey,
  type SupportingKind,
} from '@/lib/supporting/kinds'

/**
 * A supporting document draft: ask for it, edit it, confirm it.
 *
 * Three separate actions for the same reason section drafting has separate
 * buttons (guardrail 3). Nothing is drafted until the researcher asks, saving an
 * edit confirms nothing, and confirming is its own press. A confirmation names
 * one version of the draft, so an edit or a redraft after it leaves the new
 * version unconfirmed and out of the Word download until it is confirmed again.
 */

/** Supporting documents are drafted once the application's answers are in. */
function open(project: Project): boolean {
  return project.state === 'draft' || project.state === 'gap_analysis' || project.state === 'complete'
}

function pageUrl(projectId: string, kind: SupportingKind, query = ''): string {
  return `/project/${projectId}/supporting/${kind}${query}`
}

async function context(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/sign-in')

  const projectId = String(formData.get('projectId') ?? '')
  const kind = String(formData.get('kind') ?? '')
  if (!isSupportingKind(kind)) redirect(`/project/${projectId}`)

  const store = getStore()
  const project = await store.getProject(projectId, session.userId)
  if (!project) redirect('/dashboard')
  if (!open(project)) redirect(`/project/${projectId}`)

  return { session, store, project, projectId, kind }
}

export async function draftSupportingWithAi(formData: FormData) {
  const { session, store, project, projectId, kind } = await context(formData)

  const answers = await store.getAnswers(projectId)
  const result = await draftSupporting({ kind, project, answers, userId: session.userId })

  if (!result.ok) {
    redirect(pageUrl(projectId, kind, `?failed=${result.reason}`))
  }

  await store.saveDraft(projectId, {
    formSection: supportingDraftKey(kind),
    sectionTitle: SUPPORTING[kind].title,
    content: result.content,
    aiGenerated: true,
    modelVersion: result.modelVersion,
    wordCount: result.wordCount,
    wordLimit: null,
    createdBy: session.userId,
  })

  redirect(pageUrl(projectId, kind, '?drafted=1'))
}

export async function saveSupportingEdit(formData: FormData) {
  const { session, store, projectId, kind } = await context(formData)
  const content = String(formData.get('content') ?? '').trim()

  if (content.length === 0) {
    // Saving nothing would replace a real draft with a blank one.
    redirect(pageUrl(projectId, kind, '?failed=empty_edit'))
  }

  const prior = currentSupportingDraft(kind, await store.listDrafts(projectId))

  await store.saveDraft(projectId, {
    formSection: supportingDraftKey(kind),
    sectionTitle: SUPPORTING[kind].title,
    content,
    // Stays recorded as AI-assisted once a model has written any version of it.
    aiGenerated: prior?.aiGenerated ?? false,
    modelVersion: prior?.modelVersion ?? null,
    editedByHuman: true,
    wordCount: countWords(content),
    wordLimit: null,
    createdBy: session.userId,
  })

  redirect(pageUrl(projectId, kind, '?saved=1'))
}

export async function confirmSupportingDraft(formData: FormData) {
  const { session, store, projectId, kind } = await context(formData)
  const draftId = String(formData.get('draftId') ?? '')

  // The version confirmed is the version that was on the screen. If the draft
  // changed in another tab in the meantime, this confirms nothing.
  const current = currentSupportingDraft(kind, await store.listDrafts(projectId))
  if (!current || current.id !== draftId) {
    redirect(pageUrl(projectId, kind, '?failed=stale'))
  }

  await store.saveAnswers({
    projectId,
    answeredBy: session.userId,
    answers: { [supportingConfirmedKey(kind)]: current.id },
    sections: {},
  })

  redirect(pageUrl(projectId, kind, '?confirmed=1'))
}
