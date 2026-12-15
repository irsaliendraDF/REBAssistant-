'use client'

import { useEffect } from 'react'

/**
 * What a researcher sees when a page fails.
 *
 * The framework's own crash page says nothing about their work, which is the one
 * thing they need to know. The error itself goes to the console and the server
 * log, never to the screen.
 */
export function ErrorNotice({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-ink">Something Went Wrong</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        The problem is on our side, not with your answers. Answers and drafts you saved before this are still there.
        Try again, or go back to your applications and open this one from the list.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-dark"
        >
          Try Again
        </button>
        <a
          href="/dashboard"
          className="text-sm font-medium text-forest underline-offset-4 hover:underline"
        >
          All Applications
        </a>
      </div>
    </div>
  )
}
