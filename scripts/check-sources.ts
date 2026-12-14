import { runSourceCheck } from '@/lib/kb/source-check'
import { KNOWLEDGE_SOURCES, UNCHECKABLE } from '@/lib/kb/sources'

/**
 * `npm run kb:check`
 *
 * Compares every document in the knowledge base with the copy its publisher has
 * up now, and prints one line each. Reads headers only and writes nothing.
 *
 * Run it before a term starts, and after any notice from Dalhousie's Research
 * Ethics office that a form or guide has changed. A line marked DIFFERENT is a
 * document to download and load again; when that is done, copy the size and date
 * printed here into `lib/kb/sources.ts`.
 */
async function main() {
  const check = await runSourceCheck()
  const held = new Map(KNOWLEDGE_SOURCES.map((source) => [source.filename, source]))

  for (const result of check.results) {
    const source = held.get(result.filename)!
    const mark =
      result.status === 'same' ? 'same     ' : result.status === 'differs' ? 'DIFFERENT' : 'NO ANSWER'
    console.log(`${mark}  ${result.filename}`)
    if (result.status === 'differs') {
      console.log(`           held:      ${source.bytes} bytes, ${source.lastModified}`)
      console.log(
        `           published: ${result.publishedBytes ?? 'size not given'} bytes, ${result.publishedLastModified ?? 'date not given'}`,
      )
      console.log(`           ${result.url}`)
    }
  }
  for (const item of UNCHECKABLE) {
    console.log(`NOT CHECKED  ${item.filename} (published behind a Dalhousie sign-in)`)
  }

  const count = (status: string) => check.results.filter((result) => result.status === status).length
  console.log(
    `\n${count('same')} the same, ${count('differs')} different, ${count('unreachable')} with no answer, ${UNCHECKABLE.length} not checked.`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
