import type { AnswerMap, Draft, Project } from '@/lib/data/types'
import { suggestCompanionDocuments } from '@/lib/documents/companions'

/**
 * Supporting documents the tool can draft, and the review gate on them.
 *
 * The signed agreement asks for drafted supporting materials "subject to the
 * same human review gates". The gate here has two parts. A draft is written only
 * when the researcher asks for it, and it reaches the Word download only after
 * the researcher has confirmed that exact version. Editing or redrafting makes a
 * new version, and a new version is unconfirmed until it is confirmed again.
 *
 * A supporting draft is stored in the drafts table beside the form sections,
 * under a key that is not a form section number, so the record of what a model
 * wrote (guardrail 5) covers it without a second table.
 */

/** The key the consent form draft is stored under in the drafts table. */
export const CONSENT_DRAFT_KEY = 'supporting:consent_form'

/** Where the confirmed version is recorded: the id of the draft that was confirmed. */
export const CONSENT_CONFIRMED_KEY = 'supporting.consent_form.confirmed_draft'

export const CONSENT_DRAFT_TITLE = 'Consent form draft'

export type ConsentTemplateKind = 'prospective' | 'survey'

export type ConsentEligibility =
  | {
      eligible: true
      kind: ConsentTemplateKind
      templateFilename: string
      templateLabel: string
    }
  | {
      eligible: false
      /**
       * `routed`: guardrail 4, the study is flagged as Indigenous or
       * community-engaged research and consent wording goes to a person.
       * `not_applicable`: the answers do not describe collecting from people.
       */
      reason: 'routed' | 'not_applicable'
    }

/**
 * Whether the tool will draft a consent form for this study, and from which
 * Dalhousie template. Decided by the same rule that puts the consent form on the
 * companion documents list, so the two can never disagree.
 */
export function consentEligibility(project: Project, answers: AnswerMap): ConsentEligibility {
  const consent = suggestCompanionDocuments(project, answers).find(
    (document) => document.id === 'consent_form',
  )
  if (!consent || !consent.templateFilename || !consent.templateLabel) {
    return { eligible: false, reason: 'not_applicable' }
  }
  if (consent.routedToHuman) return { eligible: false, reason: 'routed' }

  return {
    eligible: true,
    kind: answers['intake.2_5.how'] === 'implied' ? 'survey' : 'prospective',
    templateFilename: consent.templateFilename,
    templateLabel: consent.templateLabel,
  }
}

export function currentConsentDraft(drafts: Draft[]): Draft | null {
  return drafts.find((draft) => draft.formSection === CONSENT_DRAFT_KEY) ?? null
}

/** True only when the version on file is the version the researcher confirmed. */
export function isConsentConfirmed(draft: Draft | null, answers: AnswerMap): boolean {
  if (!draft) return false
  return (answers[CONSENT_CONFIRMED_KEY] ?? '') === draft.id
}

/**
 * The consent draft as the Word download may carry it: present only when it
 * exists, is confirmed, and the study is still one the tool drafts consent for.
 * The last condition matters when a study is flagged after a draft was written.
 */
export function confirmedConsentDraft(
  project: Project,
  answers: AnswerMap,
  drafts: Draft[],
): Draft | null {
  const draft = currentConsentDraft(drafts)
  if (!isConsentConfirmed(draft, answers)) return null
  if (!consentEligibility(project, answers).eligible) return null
  return draft
}
