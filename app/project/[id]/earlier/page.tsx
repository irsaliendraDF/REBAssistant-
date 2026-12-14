import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BackLink } from '@/components/back-link'
import { EarlierAnswers } from '@/components/earlier-answers'
import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import {
  acceptedEarlierKeys,
  canBeSource,
  carryOvers,
  describeCandidate,
  earlierEligibility,
  rankCandidates,
} from '@/lib/earlier/earlier'
import { displayTitle } from '@/lib/text'

export const metadata = {
  title: 'Use Answers From an Earlier Application | Research Ethics Board Assistant',
}

/**
 * Answers from an earlier application of the researcher's own.
 *
 * Two views on one page. Without `from`, the researcher's other applications,
 * each with what it could supply. With `from`, that application's answers, one
 * card to a question. Reached from intake, like bringing in a proposal.
 */
export default async function EarlierPage(props: PageProps<'/project/[id]/earlier'>) {
  const { id } = await props.params
  const search = await props.searchParams
  const from = typeof search.from === 'string' ? search.from : null

  const session = await getSession()
  if (!session) notFound()

  const store = getStore()
  const project = await store.getProject(id, session.userId)
  if (!project) notFound()

  const eligibility = earlierEligibility(project)
  const answers = eligibility.eligible ? await store.getAnswers(id) : {}

  const others = eligibility.eligible
    ? (await store.listProjects(session.userId)).filter((other) => canBeSource(other, project))
    : []

  const source = from ? (others.find((other) => other.id === from) ?? null) : null
  if (from && eligibility.eligible && !source) notFound()

  const items = source ? carryOvers(await store.getAnswers(source.id), answers) : []
  const candidates = source
    ? []
    : rankCandidates(
        await Promise.all(
          others.map(async (other) =>
            describeCandidate(other, await store.getAnswers(other.id), answers),
          ),
        ),
      )

  const accepted = acceptedEarlierKeys(answers)

  return (
    <div className="space-y-8">
      <div>
        <BackLink
          href={source ? `/project/${project.id}/earlier` : `/project/${project.id}`}
          label={source ? 'Back to Your Earlier Applications' : 'Back to the Application'}
        />
        <h1 className="mt-4 text-2xl font-semibold text-ink">
          Use Answers From an Earlier Application
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          For {displayTitle(project.title)}. Where this study shares details with one you prepared
          here before, you can bring those answers across instead of typing them again. You read
          each one and decide whether to use it. Nothing is saved until you do.
        </p>
      </div>

      {!eligibility.eligible && eligibility.reason === 'routed' ? (
        <Notice title="This Goes to a Person, Not the Tool">
          Research Ethics Board Assistant does not carry answers into an application for research
          involving Indigenous Peoples or community-engaged research. Those applications are
          prepared with the community and the Research Ethics Office.
        </Notice>
      ) : !eligibility.eligible ? (
        <Notice title="Not at This Step">
          Earlier answers can be brought in while you are answering the intake questions.
        </Notice>
      ) : source ? (
        <>
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="text-sm font-medium text-ink">From {displayTitle(source.title)}</p>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              These are answers you gave in that application. They were written for a different
              study, so read each one against this study and change what is not true of it. An
              answer that was right for one study and is carried unchanged into another is the
              kind of gap a Board finds.
            </p>
          </div>

          {items.length === 0 ? (
            <Notice title="Nothing Left to Bring Across">
              Every answer in that application is already in this one, or does not apply to it.
            </Notice>
          ) : (
            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-ink">
                {items.length === 1 ? 'One Earlier Answer' : `${items.length} Earlier Answers`}
              </h2>
              <EarlierAnswers projectId={project.id} fromProjectId={source.id} items={items} />
            </section>
          )}
        </>
      ) : candidates.length === 0 ? (
        <Notice title="No Earlier Answers to Offer">
          {others.length === 0
            ? 'This is the only application in your account that answers can be taken from.'
            : 'Your other applications hold no answers that this one does not already have.'}
        </Notice>
      ) : (
        <>
          {accepted.length > 0 ? (
            <p className="text-xs leading-relaxed text-muted">
              {accepted.length === 1
                ? 'One answer in this application was brought in from an earlier application so far.'
                : `${accepted.length} answers in this application were brought in from an earlier application so far.`}
            </p>
          ) : null}
          <ul className="space-y-4">
            {candidates.map((candidate) => (
              <li key={candidate.project.id} className="rounded-lg border border-line bg-white p-5">
                <p className="text-sm font-medium text-ink">
                  {displayTitle(candidate.project.title)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Last changed {longDate(candidate.project.updatedAt)}.
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
                  {candidate.same > 0 ? (
                    <li>
                      {count(candidate.same, 'answer is', 'answers are')} already the same in both
                      applications.
                    </li>
                  ) : null}
                  {candidate.fills > 0 ? (
                    <li>
                      It holds {count(candidate.fills, 'answer', 'answers')} to questions you have
                      not answered here yet.
                    </li>
                  ) : null}
                  {candidate.differs > 0 ? (
                    <li>
                      {count(candidate.differs, 'answer differs', 'answers differ')} from what you
                      have entered here.
                    </li>
                  ) : null}
                </ul>
                <Link
                  href={`/project/${project.id}/earlier?from=${candidate.project.id}`}
                  className="mt-3 inline-block rounded-md border border-line bg-white px-3 py-2 text-xs font-medium text-forest transition hover:bg-surface-2"
                >
                  Look at Its Answers
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="border-t border-line pt-6 text-xs leading-relaxed text-muted">
        Research Ethics Board Assistant helps you prepare an application. It does not review,
        approve or exempt research. Every ethics determination is made by the Research Ethics Board.
      </p>
    </div>
  )
}

function count(n: number, one: string, many: string): string {
  return n === 1 ? `One ${one}` : `${n} ${many}`
}

function longDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Halifax',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(new Date(iso))
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('day')} ${part('month')} ${part('year')}`
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{children}</p>
    </div>
  )
}
