import { notFound } from 'next/navigation'

import { BackLink } from '@/components/back-link'
import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import { isAnthropicConfigured } from '@/lib/env'
import { checkSupporting } from '@/lib/supporting/crosscheck'
import {
  SUPPORTING,
  currentSupportingDraft,
  isSupportingConfirmed,
  isSupportingKind,
  supportingEligibility,
  type SupportingKind,
} from '@/lib/supporting/kinds'
import { displayTitle } from '@/lib/text'

import { confirmSupportingDraft, draftSupportingWithAi, saveSupportingEdit } from './actions'

export const metadata = {
  title: 'Supporting Document Draft | Research Ethics Board Assistant',
}

/** The words that differ between one supporting document and another. */
interface Wording {
  heading: string
  /** "the consent form", as the object of a sentence. */
  thing: string
  /** Capitalised, to start a sentence. */
  Thing: string
  intro: string
  notApplicable: string
  draftButton: string
  sections: string
}

const WORDING: Record<SupportingKind, Wording> = {
  consent_form: {
    heading: 'Consent Form Draft',
    thing: 'the consent form',
    Thing: 'The consent form',
    intro:
      'A first draft of the consent form, written from your application answers under the headings of the Dalhousie template.',
    notApplicable:
      'Your answers do not describe collecting information directly from people, so there is no consent form to draft from them.',
    draftButton: 'Draft the Consent Form With AI',
    sections: '2.3 to 2.10',
  },
  consent_secondary: {
    heading: 'Consent Form Draft for Existing Records',
    thing: 'the consent form for existing records',
    Thing: 'The consent form for existing records',
    intro:
      'A first draft of the consent form that asks a person for permission to use records that already exist, written from your application answers under the headings of the Dalhousie template.',
    notApplicable:
      'Your answers do not describe using records that already exist, so there is no consent form of this kind to draft.',
    draftButton: 'Draft This Consent Form With AI',
    sections: '2.3, 2.5 and 2.7 to 2.10',
  },
  consent_future_use: {
    heading: 'Consent Draft for Keeping Data for Future Research',
    thing: 'the consent for future research',
    Thing: 'The consent for future research',
    intro:
      'A first draft of the separate consent that asks a person whether their data may be kept for research beyond this study, written from your application answers under the headings of the Dalhousie template.',
    notApplicable:
      'Your answers do not describe keeping data for research beyond this study, so there is no separate consent to draft.',
    draftButton: 'Draft This Consent With AI',
    sections: '2.5 and 2.7 to 2.9',
  },
  recruitment_materials: {
    heading: 'Recruitment Message Draft',
    thing: 'the recruitment message',
    Thing: 'The recruitment message',
    intro:
      'A first draft of one recruitment message, written from your application answers with Dalhousie’s guidance on recruitment messages. The Board needs one document for each way you reach people, so use this as the starting point for each.',
    notApplicable:
      'Your answers do not yet say how people will be found and approached, so there is no recruitment message to draft.',
    draftButton: 'Draft a Recruitment Message With AI',
    sections: '2.3, 2.4 and 2.6',
  },
}

/**
 * A supporting document draft and its review gate.
 *
 * A page of its own, reached from the list of documents to prepare. A consent
 * form or a recruitment message is not a section of the application, and putting
 * it among the sections would say that it is.
 *
 * The order on the page is the order of the work: what the draft is, the text to
 * read and change, what the application says that the word search did not find
 * in it, and only then the confirmation. The confirmation sits last because it
 * is the last thing a person reading the page should reach.
 */
export default async function SupportingDraftPage(
  props: PageProps<'/project/[id]/supporting/[kind]'>,
) {
  const { id, kind } = await props.params
  const search = await props.searchParams
  if (!isSupportingKind(kind)) notFound()

  const session = await getSession()
  if (!session) notFound()

  const store = getStore()
  const project = await store.getProject(id, session.userId)
  if (!project) notFound()

  const words = WORDING[kind]
  const isConsent = SUPPORTING[kind].isConsentDocument

  const open =
    project.state === 'draft' || project.state === 'gap_analysis' || project.state === 'complete'

  const answers = await store.getAnswers(id)
  const eligibility = supportingEligibility(kind, project, answers)
  const draft = open ? currentSupportingDraft(kind, await store.listDrafts(id)) : null
  const confirmed = isSupportingConfirmed(kind, draft, answers)
  const checks = draft ? checkSupporting(kind, answers, draft.content) : []
  const missing = checks.filter((check) => !check.found)
  const found = checks.filter((check) => check.found)
  const markers = draft ? (draft.content.match(/\[[^\]\n]{3,}\]/g) ?? []).length : 0

  const failed = readOne(search.failed)
  const canDraft = open && eligibility.eligible && isAnthropicConfigured
  const follows = eligibility.eligible
    ? isConsent
      ? `Follows the ${eligibility.sourceLabel}.`
      : `Written with the ${eligibility.sourceLabel}.`
    : ''

  return (
    <div className="space-y-8">
      <div>
        <BackLink href={`/project/${project.id}`} label="Back to the Application" />
        <h1 className="mt-4 text-2xl font-semibold text-ink">{words.heading}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          For {displayTitle(project.title)}. {words.intro} It is yours to change. The Board reviews
          the wording participants are given, and the tool does not decide whether that wording is
          acceptable.
        </p>
      </div>

      {failed ? (
        <p className="rounded-md border border-alert/40 bg-alert-soft px-4 py-3 text-xs leading-relaxed text-alert">
          {failureMessage(failed, words)}
        </p>
      ) : null}

      {readOne(search.drafted) ? (
        <p className="rounded-md border border-forest/40 bg-lime-soft/40 px-4 py-3 text-xs leading-relaxed text-ink">
          Drafted. Read it against what you intend to do, complete the items in square brackets, and
          confirm it when it says what you mean.
        </p>
      ) : null}

      {readOne(search.saved) ? (
        <p className="rounded-md border border-line bg-white px-4 py-3 text-xs text-muted">
          Your edit is saved. An edited draft needs confirming again before it is added to the
          download.
        </p>
      ) : null}

      {readOne(search.confirmed) ? (
        <p className="rounded-md border border-forest/40 bg-lime-soft/40 px-4 py-3 text-xs leading-relaxed text-ink">
          Confirmed. This version is now printed in the Word download, after the application.
        </p>
      ) : null}

      {!open ? (
        <Notice title="Not Yet">
          {words.Thing} is drafted from your answers to sections {words.sections}, so it becomes
          available once you reach the drafting step.
        </Notice>
      ) : !eligibility.eligible && eligibility.reason === 'routed' ? (
        <Notice title="This Goes to a Person, Not the Tool">
          Research Ethics Board Assistant does not draft wording for participants in research
          involving Indigenous Peoples or community-engaged research. That wording is worked out
          with the community and the Research Ethics Office.
        </Notice>
      ) : !eligibility.eligible ? (
        <Notice title="Nothing to Draft">{words.notApplicable}</Notice>
      ) : (
        <>
          {!draft ? (
            <div className="rounded-lg border border-line bg-white p-6">
              <p className="text-sm font-medium text-ink">Nothing Has Been Drafted Yet</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {isConsent
                  ? `The draft will follow the ${eligibility.sourceLabel}.`
                  : `The draft will be written with the ${eligibility.sourceLabel}.`}{' '}
                Names and contact details of the research team are not sent to the AI model, so the
                draft leaves a marked space wherever one belongs.
              </p>
              {canDraft ? (
                <form action={draftSupportingWithAi} className="mt-4">
                  <input type="hidden" name="projectId" value={project.id} />
                  <input type="hidden" name="kind" value={kind} />
                  <button
                    type="submit"
                    className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark"
                  >
                    {words.draftButton}
                  </button>
                </form>
              ) : (
                <p className="mt-4 text-xs leading-relaxed text-muted">
                  The AI model is not connected, so nothing can be drafted here.
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                    draft.aiGenerated ? 'bg-forest text-white' : 'bg-surface-2 text-muted'
                  }`}
                >
                  {draft.aiGenerated ? 'AI-assisted draft' : 'Written by you'}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                    confirmed ? 'bg-lime-soft text-ink' : 'bg-alert-soft text-alert'
                  }`}
                >
                  {confirmed ? 'Confirmed, in the download' : 'Not confirmed, not in the download'}
                </span>
                <span className="text-xs text-faint">
                  Version {draft.version}. {follows}
                </span>
              </div>

              <form action={saveSupportingEdit} className="space-y-2">
                <input type="hidden" name="projectId" value={project.id} />
                <input type="hidden" name="kind" value={kind} />
                <label htmlFor="supporting-draft" className="block text-sm font-medium text-ink">
                  The Draft. Edit It Freely: What Participants Read Is Yours.
                </label>
                {markers > 0 ? (
                  <p className="text-xs leading-relaxed text-muted">
                    {markers === 1
                      ? 'One item in square brackets is waiting for you to complete it.'
                      : `${markers} items in square brackets are waiting for you to complete them.`}
                  </p>
                ) : null}
                <textarea
                  id="supporting-draft"
                  name="content"
                  defaultValue={draft.content}
                  rows={isConsent ? 32 : 18}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="rounded-md border border-line bg-white px-3 py-2 text-xs font-medium text-muted transition hover:bg-surface-2"
                  >
                    Save Edit
                  </button>
                  <span className="text-xs text-faint">{draft.wordCount ?? 0} words</span>
                </div>
              </form>

              <section className="rounded-lg border border-line bg-white p-5">
                <h2 className="text-sm font-medium text-ink">
                  Checked Against Your Application
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                  The tool searched the draft above for words about each of these. This is a word
                  search, not a reading: it can show that wording is absent, and it cannot show
                  that wording is right.
                </p>

                {checks.length === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Your application answers did not include any of the items this check looks for.
                  </p>
                ) : null}

                {missing.length > 0 ? (
                  <ul className="mt-4 space-y-3">
                    {missing.map((check) => (
                      <li
                        key={check.id}
                        className="rounded-md border border-alert/40 bg-alert-soft px-4 py-3"
                      >
                        <p className="text-xs font-medium text-alert">
                          No wording found: {check.label} (section {check.formSection})
                        </p>
                        <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap text-ink">
                          {check.said}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {found.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {found.map((check) => (
                      <li key={check.id} className="text-xs leading-relaxed text-muted">
                        <span className="font-medium text-ink">Wording found:</span> {check.label}{' '}
                        (section {check.formSection}). Read it against: {check.said}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>

              <div className="rounded-lg border border-line bg-white p-5">
                {confirmed ? (
                  <>
                    <p className="text-sm font-medium text-ink">You Confirmed This Version</p>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                      It is printed in the Word download after the application, labelled as a draft
                      to adapt. If you edit it or draft it again, the new version needs confirming.
                    </p>
                    <a
                      href={`/project/${project.id}/export`}
                      className="mt-4 inline-block rounded-md border border-line bg-white px-4 py-2.5 text-sm font-medium text-muted transition hover:bg-surface-2"
                    >
                      Download Draft (.docx)
                    </a>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-ink">Confirm Before It Is Added</p>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
                      Until you confirm, this draft stays on this page and is not in the Word
                      download. Confirming says you have read this version and want it carried into
                      the document. It does not say the document is finished or acceptable to the
                      Board.
                      {missing.length > 0
                        ? ' The items marked above are printed with it, so they are in front of you when you edit it.'
                        : ''}
                    </p>
                    <form action={confirmSupportingDraft} className="mt-4">
                      <input type="hidden" name="projectId" value={project.id} />
                      <input type="hidden" name="kind" value={kind} />
                      <input type="hidden" name="draftId" value={draft.id} />
                      <button
                        type="submit"
                        className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark"
                      >
                        I Have Read This Version. Add It to the Download.
                      </button>
                    </form>
                  </>
                )}
              </div>

              {canDraft ? (
                <form action={draftSupportingWithAi}>
                  <input type="hidden" name="projectId" value={project.id} />
                  <input type="hidden" name="kind" value={kind} />
                  <button
                    type="submit"
                    className="rounded-md border border-line bg-white px-3 py-2 text-xs font-medium text-muted transition hover:bg-surface-2"
                  >
                    Draft It Again From My Answers
                  </button>
                  <span className="ml-3 text-xs text-faint">
                    This replaces the text above, including your edits.
                  </span>
                </form>
              ) : null}
            </>
          )}
        </>
      )}

      <p className="border-t border-line pt-6 text-xs leading-relaxed text-muted">
        Research Ethics Board Assistant helps you prepare an application. It does not review,
        approve or exempt research. Every ethics determination is made by the Research Ethics Board.
      </p>
    </div>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{children}</p>
    </div>
  )
}

function readOne(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function failureMessage(reason: string, words: Wording): string {
  const notDrafted = `${words.Thing} was not drafted.`
  switch (reason) {
    case 'blocked_by_guardrail':
      return `${notDrafted} This study is one the tool does not draft this wording for.`
    case 'no_source_material':
      return `${notDrafted} There are not enough answers in sections ${words.sections} yet to write it from.`
    case 'template_unavailable':
      return `${notDrafted} The Dalhousie document it is written from could not be read, and the tool does not draft without it. Ask the Research Ethics Office for the current version.`
    case 'refused_by_redaction_gate':
      return `${notDrafted} Your answers contain something the tool will not send to the AI model, such as a health number or a Social Insurance Number. Remove it from your answers and try again.`
    case 'declined_by_model':
      return `The AI model declined to draft ${words.thing}. That can happen with legitimate research that discusses risk or harm. Write it from the Dalhousie document, or rephrase the underlying answers and try again.`
    case 'empty_edit':
      return 'Nothing was saved, because the text was empty.'
    case 'stale':
      return 'Nothing was confirmed, because the draft changed after this page was opened. Read the version below and confirm it.'
    default:
      return notDrafted
  }
}
