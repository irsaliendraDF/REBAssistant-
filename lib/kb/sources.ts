/**
 * Where each document in the knowledge base is published, and what the published
 * copy looked like when it was compared with the copy this tool holds.
 *
 * The build plan attached to the agreement asks for "a check that Dal's form and
 * policy versions have not changed since last ingested, flagging when the
 * knowledge base needs a refresh". This list is what that check reads.
 *
 * WHAT IS COMPARED. The size of the published file in bytes, and the date the
 * publisher's server gives for it. Both come from the file's headers, so nothing
 * is downloaded. A document reworded to exactly the same size and re-published
 * with the same date would pass. That is unlikely, and it is the limit.
 *
 * WHAT CANNOT BE COMPARED. The application form. Dalhousie publishes it from a
 * SharePoint site that asks for a Dalhousie sign-in, so the tool cannot read
 * even its headers. It is listed in `UNCHECKABLE` so every result says so.
 *
 * THE POLICY. Recorded against the address Dalhousie's Research Ethics page
 * links to. On 14 December 2026 the file at that address was 220,987 bytes,
 * dated 4 August 2026. The copy this tool holds is 216,201 bytes and came from
 * a second Dalhousie address, where the file is dated 16 April 2024. The check
 * therefore reports the policy as different until the newer file is loaded.
 *
 * WHEN A DOCUMENT IS RELOADED. Update its `bytes` and `lastModified` here in the
 * same change, from `npm run kb:check`, which prints what is published now.
 */

export interface KnowledgeSource {
  /** The filename in the knowledge base record. */
  filename: string
  /** How the document is named to a researcher. */
  label: string
  url: string
  /** Size of the copy this tool holds. */
  bytes: number
  /** The publisher's date for that copy, as its server states it. */
  lastModified: string
}

const DAL = 'https://www.dal.ca/content/dam/www/research-and-innovation/support-for-researchers/human-ethics'

export const KNOWLEDGE_SOURCES: KnowledgeSource[] = [
  {
    filename: 'tcps2-2022-en.pdf',
    label: 'TCPS 2 (2022)',
    url: 'https://ethics.gc.ca/eng/documents/tcps2-2022-en.pdf',
    bytes: 1930740,
    lastModified: 'Wed, 11 Jan 2023 16:42:54 GMT',
  },
  {
    filename: 'dalhousie-policy-ethical-conduct-research-involving-humans.pdf',
    label: 'Dalhousie policy on the ethical conduct of research involving humans',
    url: 'https://www.dal.ca/content/dam/www/about/leadership-and-governance/university-policies/ethical-conduct-research-involving-humans.pdf',
    bytes: 216201,
    lastModified: 'Tue, 16 Apr 2024 14:07:39 GMT',
  },
  {
    filename: 'reb-application-guidelines-for-prospective-research.pdf',
    label: 'Guidance for submitting an application (prospective research)',
    url: `${DAL}/human-ethics-guide-reb-application-prospective-research.pdf`,
    bytes: 925787,
    lastModified: 'Tue, 01 Dec 2026 14:08:35 GMT',
  },
  {
    filename: 'hints-for-research-recruitment-messages.pdf',
    label: 'Hints for research recruitment messages',
    url: `${DAL}/human-ethics-guide-hints-for-research-recruitment-messages.pdf`,
    bytes: 1305467,
    lastModified: 'Wed, 27 Aug 2025 12:32:26 GMT',
  },
  {
    filename: 'guide-research-program-evaluation-and-quality-improvement.pdf',
    label: 'Guide on research, program evaluation and quality improvement',
    url: `${DAL}/human-ethics-guide-research-program-evaluation-and-quality-improvement.pdf`,
    bytes: 764837,
    lastModified: 'Tue, 03 Jun 2025 13:30:22 GMT',
  },
  {
    filename: 'guide-electronically-stored-personally-identifiable-research-data.pdf',
    label: 'Guide on electronically stored personally identifiable research data',
    url: `${DAL}/human-ethics-guide-electronically-stored-personally-identifiable-research-data.pdf`,
    bytes: 723288,
    lastModified: 'Tue, 01 Dec 2026 14:08:35 GMT',
  },
  {
    filename: 'guide-participant-misrepresentation-in-research.pdf',
    label: 'Guide on participant misrepresentation in research',
    url: `${DAL}/human-ethics-guide-participant-misrepresentation-in-research.pdf`,
    bytes: 212822,
    lastModified: 'Tue, 03 Jun 2025 13:32:33 GMT',
  },
  {
    filename: 'guide-role-of-the-supervisor.pdf',
    label: 'Guide on the role of the supervisor',
    url: `${DAL}/human-ethics-guide-role-of-the-supervisor.pdf`,
    bytes: 734000,
    lastModified: 'Thu, 26 Nov 2026 14:17:12 GMT',
  },
  {
    filename: 'guide-unit-level-review.pdf',
    label: 'Guide on unit-level review',
    url: `${DAL}/human-ethics-guide-unit-level-review.pdf`,
    bytes: 632585,
    lastModified: 'Tue, 03 Jun 2025 13:39:53 GMT',
  },
  {
    filename: 'consent-form-prospective-research-data-collection.pdf',
    label: 'Consent form template (prospective research)',
    url: `${DAL}/human-ethics-form-consent-prospective-research-data-collection.pdf`,
    bytes: 670479,
    lastModified: 'Thu, 10 Sep 2026 17:58:44 GMT',
  },
  {
    filename: 'consent-form-template-online-survey.pdf',
    label: 'Consent form template (online survey)',
    url: `${DAL}/human-ethics-form-consent-template-online-survey.pdf`,
    bytes: 493449,
    lastModified: 'Thu, 10 Sep 2026 17:58:52 GMT',
  },
  {
    filename: 'consent-form-secondary-personal-records.pdf',
    label: 'Consent form template (secondary use of personal records)',
    url: `${DAL}/human-ethics-form-consent-secondary-personal-records.pdf`,
    bytes: 557382,
    lastModified: 'Thu, 10 Sep 2026 17:58:57 GMT',
  },
  {
    filename: 'consent-form-secondary-research-existing-records.pdf',
    label: 'Consent form template (secondary research with existing records)',
    url: `${DAL}/human-ethics-form-consent-secondary-research-existing-records.pdf`,
    bytes: 635614,
    lastModified: 'Thu, 10 Sep 2026 17:59:02 GMT',
  },
  {
    filename: 'consent-form-data-sharing-repository-future-research.pdf',
    label: 'Consent form template (data sharing, repositories and future research)',
    url: `${DAL}/human-ethics-form-consent-data-sharing-repository-future-research.pdf`,
    bytes: 658333,
    lastModified: 'Thu, 10 Sep 2026 17:59:08 GMT',
  },
  {
    filename: 'confidentiality-agreement-template.pdf',
    label: 'Confidentiality agreement template',
    url: `${DAL}/human-ethics-form-confidentiality-agreement-template.pdf`,
    bytes: 633019,
    lastModified: 'Wed, 27 Aug 2025 12:30:58 GMT',
  },
]

/** Held by the tool, and not published where the tool can read it. */
export const UNCHECKABLE = [
  {
    filename: 'application-human-ethics-prospective-research.docx',
    label: 'the application form',
  },
]

export type SourceStatus = 'same' | 'differs' | 'unreachable'

export interface SourceResult {
  filename: string
  label: string
  url: string
  status: SourceStatus
  /** What the publisher's server reported, where it answered. */
  publishedBytes: number | null
  publishedLastModified: string | null
}

export interface SourceCheck {
  /** ISO time the comparison was made. */
  checkedAt: string
  results: SourceResult[]
}

/**
 * Compares one published file's headers with the record of the held copy.
 *
 * A missing size or date is not treated as a difference: some servers leave one
 * out, and a check that cried change every time that happened would be ignored.
 * No size and no date together is `unreachable`, because nothing was compared.
 */
export function compareSource(
  source: KnowledgeSource,
  published: { ok: boolean; bytes: number | null; lastModified: string | null },
): SourceResult {
  const base = {
    filename: source.filename,
    label: source.label,
    url: source.url,
    publishedBytes: published.bytes,
    publishedLastModified: published.lastModified,
  }
  if (!published.ok || (published.bytes === null && published.lastModified === null)) {
    return { ...base, status: 'unreachable' }
  }

  const sizeDiffers = published.bytes !== null && published.bytes !== source.bytes
  const dateDiffers =
    published.lastModified !== null &&
    Date.parse(published.lastModified) !== Date.parse(source.lastModified)

  return { ...base, status: sizeDiffers || dateDiffers ? 'differs' : 'same' }
}

export function summarise(check: SourceCheck) {
  return {
    same: check.results.filter((result) => result.status === 'same'),
    differs: check.results.filter((result) => result.status === 'differs'),
    unreachable: check.results.filter((result) => result.status === 'unreachable'),
  }
}
