/**
 * Knowledge base configuration.
 *
 * EMBEDDING_DIMENSION must match the `vector(...)` column in
 * supabase/migrations/20260805000800_knowledge_base.sql. Changing it means a
 * migration and a full re-ingest, so it is stated in exactly two places and
 * nowhere else.
 */

export const EMBEDDING_DIMENSION = 1024

/** Source documents live here. Gitignored: they are client material. */
export const SOURCE_DIR = 'knowledge-base/source'

/** Record of what has been ingested and when. Committed. */
export const MANIFEST_PATH = 'knowledge-base/manifest.json'

/**
 * Chunking. Guidance documents like TCPS2 reward slightly larger chunks with
 * generous overlap, because an article's meaning often depends on the sentence
 * before it.
 */
export const CHUNK_TARGET_CHARS = 1800
export const CHUNK_OVERLAP_CHARS = 250

export type DocType =
  | 'form'
  | 'template'
  | 'guideline'
  | 'tcps2'
  /**
   * Dalhousie guidance that is not written against the form's numbering: the
   * university policy and the stand-alone guides. Kept apart from 'guideline'
   * because that type is split and routed by form section number, and a
   * numbered paragraph in one of these would be mistaken for a form section.
   */
  | 'reference'
  | 'test_material'
  | 'other'

/**
 * How a filename maps to a document type and a citation label. Matched in order,
 * first match wins. Extend as more source documents arrive.
 */
export const DOC_TYPE_RULES: { match: RegExp; docType: DocType; citationLabel: string }[] = [
  {
    match: /application-human-ethics-prospective-research/i,
    docType: 'form',
    citationLabel: 'Dalhousie Research Ethics Board application form (prospective research)',
  },
  {
    match: /reb-application-guidelines/i,
    docType: 'guideline',
    citationLabel: 'Dalhousie Research Ethics Board application guidelines',
  },
  { match: /^consent-form/i, docType: 'template', citationLabel: 'Consent form template' },
  {
    match: /confidentiality-agreement/i,
    docType: 'template',
    citationLabel: 'Confidentiality agreement template',
  },
  {
    // Guidance on how to write recruitment messages, not a message to fill in.
    // The difference matters at citation time: a researcher told "see the
    // recruitment template" will go looking for a document that does not exist.
    match: /hints-for-research-recruitment/i,
    docType: 'guideline',
    citationLabel: 'Recruitment message guidance',
  },
  { match: /tcps/i, docType: 'tcps2', citationLabel: 'TCPS 2 (2022)' },
  {
    match: /policy-ethical-conduct-research-involving-humans/i,
    docType: 'reference',
    citationLabel: 'Dalhousie Policy on Ethical Conduct for Research Involving Humans',
  },
  {
    match: /research-program-evaluation-and-quality-improvement/i,
    docType: 'reference',
    citationLabel:
      'Guidelines for Differentiating among Research, Program Evaluation and Quality Improvement (Dalhousie)',
  },
  {
    match: /role-of-the-supervisor/i,
    docType: 'reference',
    citationLabel: 'The Role of the Supervisor in Research Ethics (Dalhousie)',
  },
  {
    match: /personally-identifiable-research-data/i,
    docType: 'reference',
    citationLabel: 'Protecting Electronically Stored Personally Identifiable Research Data (Dalhousie)',
  },
  {
    match: /unit-level-review/i,
    docType: 'reference',
    citationLabel: 'Reporting of Unit-level Research Ethics Review (Dalhousie)',
  },
  {
    match: /participant-misrepresentation/i,
    docType: 'reference',
    citationLabel: 'Participant Misrepresentation in Research (Dalhousie)',
  },
  {
    match: /retrofit|braindump|future\s*civics/i,
    docType: 'test_material',
    citationLabel: 'Test material (not guidance)',
  },
]

export function classify(filename: string): { docType: DocType; citationLabel: string } {
  for (const rule of DOC_TYPE_RULES) {
    if (rule.match.test(filename)) {
      return { docType: rule.docType, citationLabel: rule.citationLabel }
    }
  }
  return { docType: 'other', citationLabel: filename }
}
