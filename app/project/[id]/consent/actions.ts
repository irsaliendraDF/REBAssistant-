'use server'

import { redirect } from 'next/navigation'

import { getSession } from '@/lib/auth/session'
import { draftConsentForm } from '@/lib/consent/draft'
import {
  CONSENT_CONFIRMED_KEY,
  CONSENT_DRAFT_KEY,
  CONSENT_DRAFT_TITLE,
  currentConsentDraft,
} from '@/lib/consent/supporting'
import { getStore } from '@/lib/data'
import type { Project } from '@/lib/data/types'
import { countWords } from '@/lib/form/dalhousie-sections'

/**
 * The consent form draft: ask for it, edit it, confirm it.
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

function consentUrl(projectId: string, query = ''): string {
  return `/project/${projectId}/consent${query}`
}

export async function draftConsentWithAi(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/sign-in')

  const projectId = String(formData.get('projectId') ?? '')
  const store = getStore()
  const project = await store.getProject(projectId, session.userId)
  if (!project) redirect('/dashboard')
  if (!open(project)) redirect(`/project/${projectId}`)

  const answers = await store.getAnswers(projectId)
  const result = await draftConsentForm({ project, answers, userId: session.userId })

  if (!result.ok) {
    redirect(consentUrl(projectId, `?failed=${result.reason}`))
  }

  await store.saveDraft(projectId, {
    formSection: CONSENT_DRAFT_KEY,
    sectionTitle: CONSENT_DRAFT_TITLE,
    content: result.content,
    aiGenerated: true,
    modelVersion: result.modelVersion,
    wordCount: result.wordCount,
    wordLimit: null,
    createdBy: session.userId,
  })

  redirect(consentUrl(projectId, '?drafted=1'))
}

export async function saveConsentEdit(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/sign-in')

  const projectId = String(formData.get('projectId') ?? '')
  const content = String(formData.get('content') ?? '').trim()

  const store = getStore()
  const project = await store.getProject(projectId, session.userId)
  if (!project) redirect('/dashboard')
  if (!open(project)) redirect(`/project/${projectId}`)

  if (content.length === 0) {
    // Saving nothing would replace a real draft with a blank one.
    redirect(consentUrl(projectId, '?failed=empty_edit'))
  }

  const prior = currentConsentDraft(await store.listDrafts(projectId))

  await store.saveDraft(projectId, {
    formSection: CONSENT_DRAFT_KEY,
    sectionTitle: CONSENT_DRAFT_TITLE,
    content,
    // Stays recorded as AI-assisted once a model has written any version of it.
    aiGenerated: prior?.aiGenerated ?? false,
    modelVersion: prior?.modelVersion ?? null,
    editedByHuman: true,
    wordCount: countWords(content),
    wordLimit: null,
    createdBy: session.userId,
  })

  redirect(consentUrl(projectId, '?saved=1'))
}

export async function confirmConsentDraft(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/sign-in')

  const projectId = String(formData.get('projectId') ?? '')
  const draftId = String(formData.get('draftId') ?? '')

  const store = getStore()
  const project = await store.getProject(projectId, session.userId)
  if (!project) redirect('/dashboard')
  if (!open(project)) redirect(`/project/${projectId}`)

  // The version confirmed is the version that was on the screen. If the draft
  // changed in another tab in the meantime, this confirms nothing.
  const current = currentConsentDraft(await store.listDrafts(projectId))
  if (!current || current.id !== draftId) {
    redirect(consentUrl(projectId, '?failed=stale'))
  }

  await store.saveAnswers({
    projectId,
    answeredBy: session.userId,
    answers: { [CONSENT_CONFIRMED_KEY]: current.id },
    sections: {},
  })

  redirect(consentUrl(projectId, '?confirmed=1'))
}
