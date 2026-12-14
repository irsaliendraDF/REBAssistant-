import type { AnswerMap, Draft, Project } from '@/lib/data/types'
import { suggestCompanionDocuments } from '@/lib/documents/companions'

/**
 * The supporting documents the tool can draft, and the review gate on them.
 *
 * The signed agreement asks for drafted supporting materials, "such as
 * recruitment scripts and consent form drafts, subject to the same human review
 * gates". The gate has two parts. A draft is written only when the researcher
 * asks for it, and it reaches the Word download only after the researcher has
 * confirmed that exact version. Editing or redrafting makes a new version, and
 * a new version is unconfirmed until it is confirmed again.
 *
 * Whether a document applies to a study, and which Dalhousie document it
 * follows, is decided by the rule that puts it on the companion documents list
 * (`lib/documents/companions.ts`). Nothing here restates those rules, so the
 * list and the drafting can never disagree.
 *
 * A supporting draft is stored in the drafts table beside the form sections,
 * under a key that is not a form section number, so the record of what a model
 * wrote (guardrail 5) covers it without a second table.
 *
 * Not drafted, on purpose: assent scripts for children and people with reduced
 * capacity to consent, survey instruments and interview guides, permission
 * letters, and anything for a study flagged as Indigenous or community-engaged
 * research (guardrail 4).
 */

export type SupportingKind =
  | 'consent_form'
  | 'consent_secondary'
  | 'consent_future_use'
  | 'recruitment_materials'

export interface SupportingDefinition {
  kind: SupportingKind
  /** The id of the companion document this is the draft of. */
  companionId: string
  /** Heading on the page and in the Word download. */
  title: string
  /** How the statement to the Board names it, in plain lower-case words. */
  disclosureName: string
  /** What the document is, for the sentence under the page heading. */
  describes: string
  /** True for a consent document, which changes the participant paragraph. */
  isConsentDocument: boolean
  /**
   * How the Dalhousie document is used. A `template` is followed heading by
   * heading. `guidance` says how to write the document and is not copied.
   */
  sourceUse: 'template' | 'guidance'
}

export const SUPPORTING: Record<SupportingKind, SupportingDefinition> = {
  consent_form: {
    kind: 'consent_form',
    companionId: 'consent_form',
    title: 'Consent form draft',
    disclosureName: 'consent form',
    describes: 'the consent form',
    isConsentDocument: true,
    sourceUse: 'template',
  },
  consent_secondary: {
    kind: 'consent_secondary',
    companionId: 'consent_secondary',
    title: 'Consent form draft for the use of existing records',
    disclosureName: 'consent form for the use of existing records',
    describes: 'the consent form for using records that already exist',
    isConsentDocument: true,
    sourceUse: 'template',
  },
  consent_future_use: {
    kind: 'consent_future_use',
    companionId: 'consent_future_use',
    title: 'Consent form draft for keeping data for future research',
    disclosureName: 'consent form for keeping data for future research',
    describes: 'the separate consent for keeping data for future research',
    isConsentDocument: true,
    sourceUse: 'template',
  },
  recruitment_materials: {
    kind: 'recruitment_materials',
    companionId: 'recruitment_materials',
    title: 'Recruitment message draft',
    disclosureName: 'recruitment message',
    describes: 'a recruitment message',
    isConsentDocument: false,
    sourceUse: 'guidance',
  },
}

export const SUPPORTING_KINDS = Object.keys(SUPPORTING) as SupportingKind[]

export function isSupportingKind(value: string): value is SupportingKind {
  return Object.prototype.hasOwnProperty.call(SUPPORTING, value)
}

/** The supporting kind a companion document can be drafted as, if any. */
export function supportingKindFor(companionId: string): SupportingKind | null {
  return SUPPORTING_KINDS.find((kind) => SUPPORTING[kind].companionId === companionId) ?? null
}

/** The key a supporting draft is stored under in the drafts table. */
export function supportingDraftKey(kind: SupportingKind): string {
  return `supporting:${kind}`
}

/** Where the confirmed version is recorded: the id of the draft that was confirmed. */
export function supportingConfirmedKey(kind: SupportingKind): string {
  return `supporting.${kind}.confirmed_draft`
}

export type SupportingEligibility =
  | {
      eligible: true
      /** The Dalhousie document the draft follows or is written with. */
      sourceFilename: string
      sourceLabel: string
      /** Distinguishes the online survey consent page from a signed consent form. */
      variant: 'survey' | 'standard'
    }
  | {
      eligible: false
      /**
       * `routed`: guardrail 4, the study is flagged as Indigenous or
       * community-engaged research and this wording goes to a person.
       * `not_applicable`: the answers do not call for this document.
       */
      reason: 'routed' | 'not_applicable'
    }

export function supportingEligibility(
  kind: SupportingKind,
  project: Project,
  answers: AnswerMap,
): SupportingEligibility {
  const companion = suggestCompanionDocuments(project, answers).find(
    (document) => document.id === SUPPORTING[kind].companionId,
  )
  if (!companion || !companion.templateFilename || !companion.templateLabel) {
    return { eligible: false, reason: 'not_applicable' }
  }
  if (companion.routedToHuman) return { eligible: false, reason: 'routed' }

  return {
    eligible: true,
    sourceFilename: companion.templateFilename,
    sourceLabel: companion.templateLabel,
    variant:
      kind === 'consent_form' && answers['intake.2_5.how'] === 'implied' ? 'survey' : 'standard',
  }
}

export function currentSupportingDraft(kind: SupportingKind, drafts: Draft[]): Draft | null {
  return drafts.find((draft) => draft.formSection === supportingDraftKey(kind)) ?? null
}

/** True only when the version on file is the version the researcher confirmed. */
export function isSupportingConfirmed(
  kind: SupportingKind,
  draft: Draft | null,
  answers: AnswerMap,
): boolean {
  if (!draft) return false
  return (answers[supportingConfirmedKey(kind)] ?? '') === draft.id
}

/**
 * A supporting draft as the Word download may carry it: present only when it
 * exists, is confirmed, and the study is still one the tool drafts it for. The
 * last condition matters when a study is flagged after a draft was written.
 */
export function confirmedSupportingDraft(
  kind: SupportingKind,
  project: Project,
  answers: AnswerMap,
  drafts: Draft[],
): Draft | null {
  const draft = currentSupportingDraft(kind, drafts)
  if (!isSupportingConfirmed(kind, draft, answers)) return null
  if (!supportingEligibility(kind, project, answers).eligible) return null
  return draft
}

/** Supporting documents a model drafted, for the statement to the Board. */
export function aiDraftedSupporting(drafts: Draft[]): SupportingKind[] {
  return SUPPORTING_KINDS.filter((kind) => currentSupportingDraft(kind, drafts)?.aiGenerated)
}

/** True where a model drafted any consent document, which changes the participant paragraph. */
export function consentDocumentDrafted(drafts: Draft[]): boolean {
  return aiDraftedSupporting(drafts).some((kind) => SUPPORTING[kind].isConsentDocument)
}
