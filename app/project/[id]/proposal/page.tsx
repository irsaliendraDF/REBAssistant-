import { notFound } from 'next/navigation'

import { BackLink } from '@/components/back-link'
import { ProposalImport } from '@/components/proposal-import'
import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import { isAnthropicConfigured } from '@/lib/env'
import { acceptedProposalKeys, proposalEligibility } from '@/lib/proposal/proposal'
import { displayTitle } from '@/lib/text'

export const metadata = {
  title: 'Bring In a Proposal | Research Ethics Board Assistant',
}

/**
 * Bringing in a proposal the researcher has already written.
 *
 * A page of its own, reached from intake, so that intake itself stays a plain
 * form. What the page says before anything is sent is what happens to the text:
 * which details are removed, which are not, and that the text is not kept.
 */
export default async function ProposalPage(props: PageProps<'/project/[id]/proposal'>) {
  const { id } = await props.params

  const session = await getSession()
  if (!session) notFound()

  const store = getStore()
  const project = await store.getProject(id, session.userId)
  if (!project) notFound()

  const eligibility = proposalEligibility(project)
  const accepted = eligibility.eligible ? acceptedProposalKeys(await store.getAnswers(id)) : []

  return (
    <div className="space-y-8">
      <div>
        <BackLink href={`/project/${project.id}`} label="Back to the Application" />
        <h1 className="mt-4 text-2xl font-semibold text-ink">Bring In a Proposal</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          For {displayTitle(project.title)}. If you have already written a proposal for this study,
          the tool can read it and suggest answers to the intake questions. You read each
          suggestion and decide whether to use it. Nothing is saved until you do.
        </p>
      </div>

      {!eligibility.eligible && eligibility.reason === 'routed' ? (
        <Notice title="This Goes to a Person, Not the Tool">
          Research Ethics Board Assistant does not suggest answers for research involving Indigenous
          Peoples or community-engaged research. Those applications are prepared with the community
          and the Research Ethics Office.
        </Notice>
      ) : !eligibility.eligible ? (
        <Notice title="Not at This Step">
          A proposal can be brought in while you are answering the intake questions.
        </Notice>
      ) : !isAnthropicConfigured ? (
        <Notice title="Not Available">
          The AI model is not connected, so a proposal cannot be read here.
        </Notice>
      ) : (
        <>
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="text-sm font-medium text-ink">Before You Send Anything</p>
            <ul className="mt-2 max-w-2xl list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
              <li>
                The text is sent to the AI model. Email addresses, telephone numbers, postal codes
                and street addresses are removed first.
              </li>
              <li>
                Names are not removed. Take out the name of any participant, community member or
                other person you do not want sent.
              </li>
              <li>
                A text that holds a social insurance number, a health number or a date of birth is
                not sent at all.
              </li>
              <li>
                Research Ethics Board Assistant does not keep the proposal. It keeps the answers
                you choose to use, and the application’s statement to the Board says that answers
                were suggested from a proposal.
              </li>
            </ul>
          </div>

          {accepted.length > 0 ? (
            <p className="text-xs leading-relaxed text-muted">
              {accepted.length === 1
                ? 'One answer in this application was brought in from a proposal so far.'
                : `${accepted.length} answers in this application were brought in from a proposal so far.`}
            </p>
          ) : null}

          <ProposalImport projectId={project.id} />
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
