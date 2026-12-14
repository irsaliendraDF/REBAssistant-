import { getSession } from '@/lib/auth/session'
import { getStore } from '@/lib/data'
import { assembleDraft } from '@/lib/draft/assemble'
import { renderDocx } from '@/lib/draft/docx'
import { currentSourceCheck } from '@/lib/kb/source-check'

/**
 * Downloads the working draft as a Word document.
 *
 * Available from intake onwards rather than only at the end, because a partial
 * document that shows the real structure is the fastest way to find out whether
 * the structure is right. The document labels every undrafted section, so an
 * early download cannot be mistaken for a finished application.
 */
export async function GET(request: Request, ctx: RouteContext<'/project/[id]/export'>) {
  const { id } = await ctx.params

  const session = await getSession()
  if (!session) {
    return new Response('Not signed in', { status: 401 })
  }

  const store = getStore()
  const project = await store.getProject(id, session.userId)
  if (!project) {
    return new Response('Not found', { status: 404 })
  }

  const answers = await store.getAnswers(id)
  // Guardrail 8. The downloaded document is the copy that reaches the Board, so
  // it has to carry the drafted sections and the disclosure built from them. An
  // export that skipped the drafts would state that nothing was AI-generated.
  const drafts = await store.listDrafts(id)
  // Guardrail 7. The researcher's saved details go into the document only where
  // they said yes, for this project, to carrying them over.
  const profile = (await store.consentGranted(id, 'tombstone_reuse'))
    ? await store.getProfile(session.userId)
    : null
  // The comparison with the published documents, so the copy that leaves the
  // tool says how current its sources were on the day it was downloaded.
  const sourceCheck = await currentSourceCheck()
  const draft = assembleDraft({ project, answers, drafts, profile, sourceCheck })
  const file = await renderDocx(draft)

  return new Response(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename(project.title)}"`,
      // A draft reflects answers as they stood at download. Never cache it.
      'Cache-Control': 'no-store',
    },
  })
}

function filename(title: string): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'application'

  return `${slug}-research-ethics-board-draft.docx`
}
