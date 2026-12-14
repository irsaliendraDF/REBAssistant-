import { notFound } from 'next/navigation'

import { BackLink } from '@/components/back-link'
import { getSession } from '@/lib/auth/session'
import { checkCommitments } from '@/lib/consent/crosscheck'
import {
  consentEligibility,
  currentConsentDraft,
  isConsentConfirmed,
} from '@/lib/consent/supporting'
import { getStore } from '@/lib/data'
import { isAnthropicConfigured } from '@/lib/env'
import { displayTitle } from '@/lib/text'

import { confirmConsentDraft, draftConsentWithAi, saveConsentEdit } from './actions'

export const metadata = {
  title: 'Consent Form Draft | Research Ethics Board Assistant',
}

/**
 * The consent form draft and its review gate.
 *
 * A page of its own, reached from the list of documents to prepare. A consent
 * form is not a section of the application, and putting it among the sections
 * would say that it is.
 *
 * The order on the page is the order of the work: what the draft is, the text to
 * read and change, what the application says that the word search did not find
 * in it, and only then the confirmation. The confirmation sits last because it
 * is the last thing a person reading the page should reach.
 */
export default async function ConsentDraftPage(props: PageProps<'/project/[id]/consent'>) {
  const { id } = await props.params
  const search = await props.searchParams

  const session = await getSession()
  if (!session) notFound()

  const store = getStore()
  const project = await store.getProject(id, session.userId)
  if (!project) notFound()

  const open =
    project.state === 'draft' || project.state === 'gap_analysis' || project.state === 'complete'

  const answers = await store.getAnswers(id)
  const eligibility = consentEligibility(project, answers)
  const draft = open ? currentConsentDraft(await store.listDrafts(id)) : null
  const confirmed = isConsentConfirmed(draft, answers)
  const checks = draft ? checkCommitments(answers, draft.content) : []
  const missing = checks.filter((check) => !check.found)
  const found = checks.filter((check) => check.found)
  const markers = draft ? (draft.content.match(/\[[^\]\n]{3,}\]/g) ?? []).length : 0

  const failed = readOne(search.failed)
  const canDraft = open && eligibility.eligible && isAnthropicConfigured

  return (
    <div className="space-y-8">
      <div>
        <BackLink href={`/project/${project.id}`} label="Back to the Application" />
        <h1 className="mt-4 text-2xl font-semibold text-ink">Consent Form Draft</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          For {displayTitle(project.title)}. A first draft of the consent form, written from your
          application answers under the headings of the Dalhousie template. It is yours to change.
          The Board reviews the wording participants are given, and the tool does not decide whether
          that wording is acceptable.
        </p>
      </div>

      {failed ? (
        <p className="rounded-md border border-alert/40 bg-alert-soft px-4 py-3 text-xs leading-relaxed text-alert">
          {failureMessage(failed)}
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
          A consent form is drafted from your answers to sections 2.3 to 2.10, so it becomes
          available once you reach the drafting step.
        </Notice>
      ) : !eligibility.eligible && eligibility.reason === 'routed' ? (
        <Notice title="This Goes to a Person, Not the Tool">
          Research Ethics Board Assistant does not draft consent wording for research involving
          Indigenous Peoples or community-engaged research. That wording is worked out with the
          community and the Research Ethics Office.
        </Notice>
      ) : !eligibility.eligible ? (
        <Notice title="No Consent Form to Draft">
          Your answers do not describe collecting information directly from people, so there is no
          consent form to draft from them.
        </Notice>
      ) : (
        <>
          {!draft ? (
            <div className="rounded-lg border border-line bg-white p-6">
              <p className="text-sm font-medium text-ink">Nothing Has Been Drafted Yet</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                The draft will follow the {eligibility.templateLabel}. Names and contact details of
                the research team are not sent to the AI model, so the draft leaves a marked space
                wherever one belongs.
              </p>
              {canDraft ? (
                <form action={draftConsentWithAi} className="mt-4">
                  <input type="hidden" name="projectId" value={project.id} />
                  <button
                    type="submit"
                    className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark"
                  >
                    Draft the Consent Form With AI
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
                  Version {draft.version}. Follows the {eligibility.templateLabel}.
                </span>
              </div>

              <form action={saveConsentEdit} className="space-y-2">
                <input type="hidden" name="projectId" value={project.id} />
                <label htmlFor="consent-draft" className="block text-sm font-medium text-ink">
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
                  id="consent-draft"
                  name="content"
                  defaultValue={draft.content}
                  rows={32}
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
                  Each of these is something your application says. The tool searched the draft
                  above for words about it. This is a word search, not a reading: it can show that
                  wording is absent, and it cannot show that wording is right.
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
                          In your application you wrote: {check.said}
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
                        (section {check.formSection}). Read it against your answer: {check.said}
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
                      the document. It does not say the consent form is finished or acceptable to
                      the Board.
                      {missing.length > 0
                        ? ' The items marked above are printed with it, so they are in front of you when you edit the form.'
                        : ''}
                    </p>
                    <form action={confirmConsentDraft} className="mt-4">
                      <input type="hidden" name="projectId" value={project.id} />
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
                <form action={draftConsentWithAi}>
                  <input type="hidden" name="projectId" value={project.id} />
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

function failureMessage(reason: string): string {
  switch (reason) {
    case 'blocked_by_guardrail':
      return 'The consent form was not drafted. This study is one the tool does not draft consent wording for.'
    case 'no_source_material':
      return 'The consent form was not drafted. There are not enough answers in sections 2.3 to 2.10 yet to write it from.'
    case 'template_unavailable':
      return 'The consent form was not drafted. The Dalhousie template could not be read, and the tool does not draft without it. Ask the Research Ethics Office for the current template.'
    case 'refused_by_redaction_gate':
      return 'The consent form was not drafted. Your answers contain something the tool will not send to the AI model, such as a health number or a Social Insurance Number. Remove it from your answers and try again.'
    case 'declined_by_model':
      return 'The AI model declined to draft the consent form. That can happen with legitimate research that discusses risk or harm. Write it from the Dalhousie template, or rephrase the underlying answers and try again.'
    case 'empty_edit':
      return 'Nothing was saved, because the text was empty.'
    case 'stale':
      return 'Nothing was confirmed, because the draft changed after this page was opened. Read the version below and confirm it.'
    default:
      return 'The consent form was not drafted.'
  }
}
