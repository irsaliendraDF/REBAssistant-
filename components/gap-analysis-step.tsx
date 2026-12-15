import Link from 'next/link'

import { advanceWorkflow } from '@/app/project/[id]/actions'
import { countBySeverity, type GapFinding, type GapSeverity } from '@/lib/gaps/analyse'

/**
 * Step 5. What looks missing, thin or worth another look.
 *
 * Guardrail 6 shapes the whole screen. Nothing here blocks the researcher, and
 * nothing here passes judgement. There is no score, no traffic light, and no
 * "ready to submit" claim, because every one of those would be read as a verdict
 * the tool is not entitled to give. Continuing is always available, including
 * with findings outstanding, because the Board decides what matters and the
 * researcher decides what to act on.
 *
 * The counts are filters. Eighteen findings in one list is a wall; taking the
 * five incomplete sections first, finishing them, then looking at the rest is
 * how people actually work through a list this long. Filtering is a query
 * parameter rather than client state, so a filtered view survives a reload, can
 * be left open in a tab, and can be sent to a supervisor as a link.
 *
 * Findings are grouped under a heading per kind, so the kind is said once rather
 * than on every finding. The section number is text, not a link: answers can
 * only be changed in intake, and a link from here had nowhere to go.
 */

const SEVERITY_ORDER: GapSeverity[] = ['missing', 'worth_reviewing', 'thin']

const FILTER_LABELS: Record<GapSeverity, string> = {
  missing: 'not complete',
  worth_reviewing: 'worth reviewing',
  thin: 'brief',
}

const GROUP_HEADINGS: Record<GapSeverity, string> = {
  missing: 'Not Complete',
  worth_reviewing: 'Worth Reviewing',
  thin: 'Brief',
}

export function GapAnalysisStep({
  projectId,
  findings,
  activeSeverity,
  modelConnected,
}: {
  projectId: string
  findings: GapFinding[]
  /** Undefined shows everything. */
  activeSeverity?: GapSeverity
  modelConnected: boolean
}) {
  const counts = countBySeverity(findings)
  const visible = activeSeverity
    ? findings.filter((finding) => finding.severity === activeSeverity)
    : findings

  return (
    <div className="space-y-6">
      {!modelConnected ? (
        <p className="rounded-md border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted">
          <span className="font-medium">These are rule-based checks.</span> They catch missing
          sections, brief answers, and answers that contradict each other. Once TCPS2 is loaded, the
          findings will also cite the specific guidance behind them, and a model will look for the
          things a rule cannot anticipate.
        </p>
      ) : null}

      {findings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line bg-white p-10 text-center">
          <p className="text-sm font-medium text-ink">Nothing Flagged</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
            These checks did not find anything to raise. That is not the same as the application
            being complete or approvable, which is the Board’s judgement, not this tool’s.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <FilterLink
              projectId={projectId}
              label="all findings"
              value={findings.length}
              active={activeSeverity === undefined}
            />
            {SEVERITY_ORDER.map((severity) => (
              <FilterLink
                key={severity}
                projectId={projectId}
                severity={severity}
                label={FILTER_LABELS[severity]}
                value={counts[severity]}
                active={activeSeverity === severity}
              />
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-white p-8 text-center">
              <p className="text-sm text-muted">
                Nothing in this group. Choose another, or show all findings.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {SEVERITY_ORDER.filter((severity) =>
                visible.some((finding) => finding.severity === severity),
              ).map((severity) => (
                <section key={severity}>
                  <h2 className="text-base font-semibold text-ink">{GROUP_HEADINGS[severity]}</h2>
                  <ul className="mt-3 divide-y divide-line border-t border-line">
                    {visible
                      .filter((finding) => finding.severity === severity)
                      .map((finding, index) => (
                        <li key={index} className="flex flex-col gap-1 py-4 sm:flex-row sm:gap-6">
                          <p className="text-sm leading-relaxed text-muted sm:w-24 sm:shrink-0">
                            {finding.formSection ? `Section ${finding.formSection}` : 'General'}
                          </p>
                          <div className="min-w-0">
                            <p className="text-sm leading-relaxed text-ink">{finding.finding}</p>
                            {finding.tcps2Reference ? (
                              <p className="mt-1 text-xs text-muted">{finding.tcps2Reference}</p>
                            ) : null}
                            {finding.principles.length > 0 ? (
                              <p className="mt-1 text-xs text-muted">
                                {finding.principles.length === 1
                                  ? 'TCPS 2 core principle: '
                                  : 'TCPS 2 core principles: '}
                                {finding.principles.join(', ')}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <form action={advanceWorkflow} className="border-t border-line pt-6">
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="to" value="complete" />
        <button
          type="submit"
          className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark"
        >
          Review Before Finishing
        </button>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted">
          You can continue with findings outstanding. These are observations for you to weigh, not
          conditions to satisfy.
        </p>
      </form>
    </div>
  )
}

function FilterLink({
  projectId,
  severity,
  label,
  value,
  active,
}: {
  projectId: string
  severity?: GapSeverity
  label: string
  value: number
  active: boolean
}) {
  const href = severity ? `/project/${projectId}?severity=${severity}` : `/project/${projectId}`

  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      className={
        active
          ? 'font-medium text-ink underline decoration-forest decoration-2 underline-offset-8'
          : 'text-muted underline-offset-8 hover:text-ink hover:underline'
      }
    >
      {value} {label}
    </Link>
  )
}
