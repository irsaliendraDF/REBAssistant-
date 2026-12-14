import manifest from '@/knowledge-base/manifest.json'
import type { AnswerMap, Profile } from '@/lib/data/types'
import { UNCHECKABLE, summarise, type SourceCheck } from '@/lib/kb/sources'

/**
 * What a researcher has to do around the application, as opposed to in it.
 *
 * The form is one part of a submission. Dalhousie also expects a ROMEO
 * registration, a supervisor's review for learners, and a submission that lands
 * when the Boards are sitting. None of that is a form question, so none of it
 * was anywhere in the tool until 11 December 2026.
 *
 * ON WORDING. Every statement below about what Dalhousie requires is taken from
 * one of three Dalhousie sources and says no more than the source does: the
 * application form, the application instructions, and the Research Ethics page
 * on applying for approval. Guardrail 6 applies here as everywhere: these are
 * reminders, and nothing in this file says a study is or is not ready, in scope,
 * or at a given level of risk.
 *
 * ON DATES. No deadline dates are written here. Dalhousie publishes a new list
 * each year, and a tool that printed last year's dates would be worse than one
 * that printed none. The reminder points at the page that holds them.
 */

export const DALHOUSIE_ETHICS_PAGE =
  'https://www.dal.ca/research-and-innovation/support-for-researchers/responsible-conduct-research/human-ethics/ethics-board-approval.html'

export const RESEARCH_ETHICS_EMAIL = 'ethics@dal.ca'

const DALHOUSIE_ETHICS_FILES =
  'https://www.dal.ca/content/dam/www/research-and-innovation/support-for-researchers/human-ethics'

/** Two Dalhousie guides held in the knowledge base since 14 December 2026. */
export const EVALUATION_GUIDE = {
  title: 'Guidelines for Differentiating among Research, Program Evaluation and Quality Improvement',
  href: `${DALHOUSIE_ETHICS_FILES}/human-ethics-guide-research-program-evaluation-and-quality-improvement.pdf`,
}
export const SUPERVISOR_GUIDE = {
  title: 'The Role of the Supervisor in Research Ethics',
  href: `${DALHOUSIE_ETHICS_FILES}/human-ethics-guide-role-of-the-supervisor.pdf`,
}

/** The version mark printed on the form this tool was set up with. */
export const FORM_VERSION_LABEL = 'April 2025'

const FORM_FILENAME = 'application-human-ethics-prospective-research.docx'

/** The day the form was loaded into the tool, read from the knowledge base record. */
export function formLoadedOn(): string | null {
  const entry = manifest.documents.find((document) => document.filename === FORM_FILENAME)
  return entry ? entry.ingestedAt.slice(0, 10) : null
}

function longDate(isoDay: string): string {
  const [year, month, day] = isoDay.split('-').map(Number)
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ]
  return `${day} ${months[month - 1]} ${year}`
}

export interface SubmissionReminder {
  key: string
  title: string
  body: string
  /** Shown as a link under the reminder, where a page holds the detail. */
  link?: { href: string; label: string }
}

export const ACTIVITY_KEY = 'triage.activity_type'
export const RISK_KEY = 'triage.risk_level'

/**
 * What the two opening questions about the kind of work and its risk lead to.
 *
 * Advice, and a pointer to the people who decide. Whether work needs review, and
 * whether it goes to a Board meeting or to delegated review, is settled by
 * Research Ethics and the Boards. The tool reports what the researcher said and
 * who to ask.
 */
export function triageReadings(answers: AnswerMap): string[] {
  const readings: string[] = []
  const activity = answers[ACTIVITY_KEY]
  const risk = answers[RISK_KEY]

  if (activity === 'evaluation') {
    readings.push(
      `You described this work as program evaluation or quality improvement. TCPS 2 (Chapter 2) treats work done only to assess, manage or improve a program differently from research. Dalhousie's ${EVALUATION_GUIDE.title} set out how the three differ, and say that program evaluation or quality improvement with a research component needs research ethics review. Whether that applies to your project is for Dalhousie Research Ethics to say, not for you or this tool. Write to ${RESEARCH_ETHICS_EMAIL} with a short description before you put more time into this application.`,
    )
  } else if (activity === 'unsure') {
    readings.push(
      `You were not sure whether this is research or program evaluation. The line between them is drawn in TCPS 2 (Chapter 2), and Dalhousie Research Ethics applies it. Dalhousie's ${EVALUATION_GUIDE.title} set out how the three differ. Read them, then write to ${RESEARCH_ETHICS_EMAIL} with a short description and ask. You can keep working here in the meantime.`,
    )
  }

  if (risk === 'minimal') {
    readings.push(
      'You described the research as minimal risk. Describe the risks in section 2.9 against that definition. Research Ethics decides whether a submission goes to a full Board meeting or to delegated review; your own description does not settle it.',
    )
  } else if (risk === 'above_minimal') {
    readings.push(
      'You described the research as more than minimal risk. Dalhousie applies its submission deadlines to projects that need review at a Board meeting, so check the current deadline list before you plan your start date. Research Ethics decides how a submission is reviewed.',
    )
  } else if (risk === 'unsure') {
    readings.push(
      'You were not sure whether the research is minimal risk. The application instructions say: when in doubt about whether research may be considered minimal risk, consult with Research Ethics.',
    )
  }

  return readings
}

/** True where the researcher's saved affiliation reads as a learner's. */
function looksLikeLearner(profile: Profile | null | undefined): boolean {
  return /student|postdoc|post-doc|resident|fellow/i.test(profile?.affiliation ?? '')
}

/** The day a comparison was made, as a date in Halifax. */
function checkedOn(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Halifax',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(new Date(iso))
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('day')} ${part('month')} ${part('year')}`
}

function joined(labels: string[]): string {
  return labels.join('; ')
}

/**
 * What the comparison with the published documents found, as one reminder.
 *
 * It states what was compared and what was found, and stops there. A document
 * that differs is named so the researcher can open the published copy. Whether
 * the difference matters to their application is for them and Dalhousie.
 */
export function sourceCheckReminder(check: SourceCheck): SubmissionReminder {
  const { same, differs, unreachable } = summarise(check)
  const total = check.results.length
  const parts: string[] = []

  parts.push(
    `On ${checkedOn(check.checkedAt)} this tool compared the ${total} guidance documents and templates it holds with the copies published by Dalhousie and the Panel on Research Ethics, by file size and date.`,
  )

  if (differs.length === 0 && unreachable.length === 0) {
    parts.push(`All ${total} matched.`)
  } else {
    if (same.length > 0) parts.push(`${same.length} matched.`)
    if (differs.length > 0) {
      parts.push(
        (differs.length === 1
          ? 'The published copy of one document is different from the copy this tool holds: '
          : `The published copies of ${differs.length} documents are different from the copies this tool holds: `) +
          `${joined(differs.map((result) => result.label))}. What this tool says may not reflect the published version. Read the published copy before you rely on it.`,
      )
    }
    if (unreachable.length > 0) {
      parts.push(
        (unreachable.length === 1
          ? 'One document could not be compared because its publisher did not answer: '
          : `${unreachable.length} documents could not be compared because their publisher did not answer: `) +
          `${joined(unreachable.map((result) => result.label))}.`,
      )
    }
  }

  parts.push(
    `Not compared: ${joined(UNCHECKABLE.map((item) => item.label))}. Dalhousie publishes it behind a Dalhousie sign-in, so this tool cannot read it. Check its version yourself, as the reminder above says.`,
  )

  return {
    key: 'source_check',
    title:
      differs.length > 0
        ? 'A published document differs from the copy this tool holds'
        : 'The documents this tool works from',
    body: parts.join(' '),
    link: differs.length === 1 ? { href: differs[0].url, label: `Published copy: ${differs[0].label}` } : undefined,
  }
}

export function submissionReminders(
  answers: AnswerMap,
  profile?: Profile | null,
  sourceCheck?: SourceCheck | null,
): SubmissionReminder[] {
  const reminders: SubmissionReminder[] = []
  const loaded = formLoadedOn()

  reminders.push({
    key: 'form_version',
    title: 'Check you have the current form',
    body:
      `This tool follows the Dalhousie prospective research application form, version ${FORM_VERSION_LABEL}` +
      (loaded ? `, loaded on ${longDate(loaded)}` : '') +
      '. Download the form from Dalhousie on the day you copy your answers across. If its version is newer, compare the question numbers before you paste.',
    link: { href: DALHOUSIE_ETHICS_PAGE, label: 'Dalhousie: apply for Research Ethics Board approval' },
  })

  if (sourceCheck) reminders.push(sourceCheckReminder(sourceCheck))

  reminders.push({
    key: 'romeo',
    title: 'ROMEO Researcher Portal registration',
    body:
      (profile?.romeoRegistered
        ? 'Your saved details say you are registered on the Dalhousie ROMEO Researcher Portal. '
        : 'Your saved details do not say you are registered on the Dalhousie ROMEO Researcher Portal. ') +
      'Lead researchers, student supervisors and contact persons must be registered before the application is submitted, and each one checks the ROMEO box in section 1 of the form. The form says the box must be checked for the submission to be accepted.',
  })

  reminders.push({
    key: 'deadlines',
    title: 'Submission deadlines, and no reviews in August',
    body: 'Dalhousie accepts submissions at any time and conducts no ethical reviews in August. Projects that need review at a Board meeting have deadlines, and a complete submission must be received by 4:00 p.m. on the deadline day. The dates change every year, so read them from the Dalhousie page.',
    link: { href: DALHOUSIE_ETHICS_PAGE, label: 'Current submission deadlines' },
  })

  reminders.push({
    key: 'supervisor',
    title: looksLikeLearner(profile)
      ? 'Your supervisor reviews it first, and is copied when you submit'
      : 'If you are a student or learner: your supervisor',
    body: `Students and learners must have their supervisor review and approve the application package before it goes to the Board. Students and postdoctoral fellows must copy their supervisor on the electronic submission. The supervisor also completes the supervisor attestation in section 1.5. Dalhousie's guide, ${SUPERVISOR_GUIDE.title}, lists what a supervisor is responsible for and how a supervisor can prepare a student for review.`,
    link: { href: SUPERVISOR_GUIDE.href, label: `Dalhousie: ${SUPERVISOR_GUIDE.title}` },
  })

  for (const reading of triageReadings(answers)) {
    reminders.push({
      key: `triage_${reminders.length}`,
      title: 'From your opening answers',
      body: reading,
      // Only the reading about the kind of work names the guide.
      link: reading.includes(EVALUATION_GUIDE.title)
        ? { href: EVALUATION_GUIDE.href, label: `Dalhousie: ${EVALUATION_GUIDE.title}` }
        : undefined,
    })
  }

  return reminders
}
