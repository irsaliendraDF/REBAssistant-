/**
 * Splitting TCPS 2 into its articles.
 *
 * TCPS 2 is written as numbered articles, each a short statement followed by an
 * "Application" passage that explains it. That is the unit a Board cites and the
 * unit a researcher can look up, so it is the unit stored: one row per article,
 * cited by its number. Text that sits between articles (chapter introductions,
 * section preambles, endnotes) is kept as well, cut by size and cited to its
 * chapter, so the whole Policy is in the knowledge base and nothing is cited
 * more precisely than it can be found.
 *
 * As with the Dalhousie guidelines, there is no similarity search here. Which
 * articles bear on which form section is a list a person wrote and can correct,
 * in `lib/kb/supporting.ts`.
 */

export const TCPS_EDITION = 'TCPS 2 (2022)'

export interface TcpsPiece {
  /** 'article' for a numbered article, 'narrative' for the text around them. */
  kind: 'article' | 'narrative'
  /** Chapter number, as printed. */
  chapter: string
  /** Article number, e.g. '3.2'. Only on articles. */
  article?: string
  text: string
}

/** A chapter opening in the body: the word alone on its line, in capitals. */
const CHAPTER_OPENING = /^CHAPTER (\d{1,2})$/

/**
 * The start of an article: its number (3.7A and 3.7B carry a letter), then the
 * statement, which opens with a capital, or nothing where the statement is a
 * lettered list that starts on the next line.
 */
const ARTICLE_START = /^Article (\d{1,2}\.\d{1,2}[A-Z]?)(?:\s+[A-Z].*)?$/

/** Every article is followed by a passage headed with this word alone on its line. */
const APPLICATION = /^Application$/

/** How far below an article's first line its Application heading may sit. */
const APPLICATION_WITHIN_LINES = 40

/**
 * Running headers and footers, which the extractor leaves in the middle of
 * sentences wherever a page turns: "36 TCPS 2 (2022)", "TCPS 2 (2022) 37" and
 * the chapter title line ("Chapter 3", a long dash, the title).
 */
function isPageFurniture(line: string): boolean {
  return (
    /^\d{1,3} TCPS 2 \(2022\)$/.test(line) ||
    /^TCPS 2 \(2022\) \d{1,3}$/.test(line) ||
    /^Chapter \d{1,2} \u2014 \S.*$/.test(line)
  )
}

export function splitTcpsByArticle(raw: string): TcpsPiece[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => !isPageFurniture(line.trim()))

  // An article is cross-referenced far more often than it is stated, and a
  // cross-reference can land at the start of a line. The statement is the one
  // with an Application heading under it.
  //
  // A few articles share one Application passage with the article after them,
  // or have none. For those the statement is the first line that opens with the
  // number inside the article's own chapter.
  const withApplication = new Map<string, number>()
  const inOwnChapter = new Map<string, number>()
  let scanChapter = ''
  for (let index = 0; index < lines.length; index += 1) {
    const opening = CHAPTER_OPENING.exec(lines[index].trim())
    if (opening) scanChapter = opening[1]

    const match = ARTICLE_START.exec(lines[index])
    if (!match || !scanChapter) continue
    const number = match[1]

    if (number.split('.')[0] === scanChapter && !inOwnChapter.has(number)) {
      inOwnChapter.set(number, index)
    }
    if (withApplication.has(number)) continue

    for (let ahead = index + 1; ahead <= index + APPLICATION_WITHIN_LINES; ahead += 1) {
      const line = lines[ahead]
      if (line === undefined || ARTICLE_START.test(line)) break
      if (APPLICATION.test(line.trim())) {
        withApplication.set(number, index)
        break
      }
    }
  }

  const starts = new Map<number, string>()
  for (const [number, index] of inOwnChapter) {
    starts.set(withApplication.get(number) ?? index, number)
  }

  const pieces: TcpsPiece[] = []
  let chapter = ''
  let open: { kind: 'article' | 'narrative'; article?: string; lines: string[] } | null = null

  const close = () => {
    if (!open) return
    const text = tidy(open.lines)
    if (text && chapter) pieces.push({ kind: open.kind, chapter, article: open.article, text })
    open = null
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]

    const opening = CHAPTER_OPENING.exec(line.trim())
    if (opening) {
      close()
      chapter = opening[1]
      continue
    }

    // Front matter and the table of contents come before Chapter 1 and are dropped.
    if (!chapter) continue

    const article = starts.get(index)
    if (article) {
      close()
      open = { kind: 'article', article, lines: [line] }
      continue
    }

    // A lettered section heading ("B. Departures from General Principles of
    // Consent") ends the article above it. What follows is the next section's
    // preamble, not that article's Application.
    if (open?.kind === 'article' && /^[A-H]\. [A-Z]/.test(line) && line.length < 110) {
      close()
    }

    if (!open) open = { kind: 'narrative', lines: [] }
    open.lines.push(line)
  }
  close()

  return pieces
}

function tidy(lines: string[]): string {
  return lines
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function articleCitation(article: string): string {
  return `${TCPS_EDITION}, Article ${article}`
}

export function chapterCitation(chapter: string, part: number): string {
  return `${TCPS_EDITION}, Chapter ${chapter}, part ${part}`
}
