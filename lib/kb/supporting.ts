import { articleCitation } from './tcps'

/**
 * Which TCPS 2 articles and Dalhousie guidance documents bear on which section
 * of the application form.
 *
 * This is a list a person wrote, not a similarity score, for the same reason the
 * Dalhousie guidelines are routed by section number: anyone can read what
 * section 2.5 is given and correct it. It is a first draft by DigitalFlow, made
 * by reading each article's statement against each section's questions. It has
 * not been reviewed by a research ethics specialist, and `docs/handover.md` says
 * so. A section with no entry is drafted from the researcher's answers and the
 * Dalhousie instructions alone, as before.
 *
 * Section 2.13 (research involving Indigenous peoples) has no entry on purpose.
 * The tool does not draft it, so nothing is routed to it.
 */

export interface SupportingSources {
  /** TCPS 2 article numbers, as printed, e.g. '3.2' or '5.5A'. */
  articles: string[]
  /** Citation labels of Dalhousie documents, as set in `lib/kb/config.ts`. */
  documents: string[]
}

export const PII_GUIDE = 'Protecting Electronically Stored Personally Identifiable Research Data (Dalhousie)'
export const MISREPRESENTATION_GUIDE = 'Participant Misrepresentation in Research (Dalhousie)'

export const SUPPORTING_SOURCES: Record<string, SupportingSources> = {
  // Who is included and who is left out.
  '2.3': { articles: ['4.1', '4.7'], documents: [] },
  // Voluntariness, undue influence and incentives sit in Article 3.1.
  '2.4': { articles: ['3.1', '4.1'], documents: [MISREPRESENTATION_GUIDE] },
  // What is disclosed, that consent is ongoing, and how it is evidenced.
  '2.5': { articles: ['3.1', '3.2', '3.3', '3.12'], documents: [] },
  // Safeguarding, confidentiality and the life cycle of the information.
  '2.7': { articles: ['5.1', '5.2', '5.3'], documents: [PII_GUIDE] },
  // Retention through the life cycle, and broad consent for future use.
  '2.8': { articles: ['5.3', '3.13'], documents: [PII_GUIDE] },
  // Proportionate review and how foreseeable risks are described.
  '2.9': { articles: ['2.9', '2.10'], documents: [] },
  '2.10': { articles: ['4.8'], documents: [] },
  '2.12': { articles: ['7.4'], documents: [] },
  '2.14': { articles: ['11.6', '11.10'], documents: [] },
  '2.15': { articles: ['5.1', '5.5A'], documents: [] },
}

export function supportingSourcesFor(formSection: string): SupportingSources {
  return SUPPORTING_SOURCES[formSection] ?? { articles: [], documents: [] }
}

export function articleCitationsFor(formSection: string): string[] {
  return supportingSourcesFor(formSection).articles.map(articleCitation)
}

/**
 * A ceiling on how much supporting text one draft request carries. The longest
 * single article is about 20,000 characters; a section's own answers must never
 * be crowded out by the Policy that surrounds them.
 */
export const SUPPORTING_CHAR_LIMIT = 36000
